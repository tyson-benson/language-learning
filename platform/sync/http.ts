import {NetworkError} from '../profile/store.ts'
import type {Identity} from '../identity/session.ts'
import {activityStore} from './activity-store.ts'
import {journal} from './device.ts'
import {SyncError, type Ack, type Page, type Partition, type Transport} from './protocol.ts'
import {deviceKey} from './device-key.ts'

type Course = Omit<Partition,'generation'>
export type Connection = Transport & {
  words(request:import('./words.ts').WordRequest):Promise<import('./words.ts').WordResponse>
  status(request:Course):Promise<number>
  register(request:Partition, activeJournal?:boolean):Promise<void>
  retire(request:Partition):Promise<void>
}
class ExpiredTicket extends SyncError {
  constructor() { super('expired') }
}
type Active = Partition & {ticket:string;renewing?:Promise<void>}
type Registration = Partition & {learnerId:string;deviceId:string}
const hex = (value:unknown):value is string => typeof value==='string' && /^[A-F0-9]{64}$/.test(value)
const base64 = (bytes:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
const matches = (a:Partition,b:Course & {generation?:number})=>a.version===b.version && a.language===b.language &&
  a.courseId===b.courseId && a.generation===b.generation

type Post = (operation:string, options:RequestInit & {headers:Record<string,string>})=>Promise<Response>

// Match the build's bare HTTPS origin. Neither lesson data, browser location,
// caller-supplied paths nor API responses can redirect a learner's token.
const api = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
export function accountSync(identity:Pick<Identity,'session'|'token'|'apiOrigin'>, learnerId:string,
  deviceId:string, keyFor = deviceKey):Connection {
  const {apiOrigin,session} = identity
  if (typeof apiOrigin!=='string' || !api.test(apiOrigin)) throw new SyncError('invalid')
  const tokenFor = identity.token.bind(identity)
  return deviceConnection(learnerId,deviceId,session,async (operation,options)=>{
    // The account-bound provider may refresh an access token asynchronously.
    // Sign-out during that wait must prevent the request from leaving the tab.
    let token:string|null
    try { token = await tokenFor() }
    catch (error) { throw new SyncError(!session.aborted && error instanceof NetworkError ? 'offline' : 'expired') }
    if (session.aborted || typeof token!=='string' || !/^[A-Za-z0-9._~+/-]+=*$/.test(token))
      throw new SyncError('expired')
    return fetch(apiOrigin+'/api/v1/sync/'+operation,{
      ...options,mode:'cors',headers:{...options.headers,Authorization:'Bearer '+token}
    })
  },keyFor)
}

// The wire protocol and durable key are shared with the loopback test host.
// Only the caller's transport knows its destination and bearer credentials.
export function deviceConnection(learnerId:string, deviceId:string, session:AbortSignal, post:Post,
  keyFor = deviceKey):Connection {
  if (!learnerId || !deviceId) throw new SyncError('invalid')

  async function retireStored(request:Partition) {
    const {language,courseId,generation} = request
    const scope = {learnerId,language,courseId}
    const store = activityStore(scope,deviceId)
    const prior = await store.read()
    if (prior && !prior.value.retired && prior.value.generation===generation) {
      session.throwIfAborted()
      await store.write(prior.revision,{...journal(scope,deviceId,generation),retired:true})
    }
  }

  let registered:Active|undefined
  session.addEventListener('abort',()=>{ registered=undefined },{once:true})

  async function send<T extends Partition>(operation:string,message:Course & {generation?:number},renewal=false):Promise<T> {
    if (session.aborted) throw new SyncError('expired')
    if (message.version!==1) throw new SyncError('invalid')
    const enrol = operation==='challenge' || operation==='register'
    const headers:Record<string,string> = {'Content-Type':'application/json'}
    if (!enrol && operation!=='status') {
      if (!registered || !matches(registered,message)) throw new SyncError('invalid')
      headers['X-Learner-Device-Ticket'] = registered.ticket
    }
    let reply:Response
    try {
      reply = await post(operation,{
        method:'POST',redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',headers,
        signal:AbortSignal.any([session,AbortSignal.timeout(30000)]),
        body:JSON.stringify(message)
      })
    } catch (error) {
      if (error instanceof SyncError) throw error
      throw new SyncError(session.aborted ? 'expired' : 'offline')
    }
    if (session.aborted || reply.status===401) throw new SyncError('expired')
    if (reply.status>=500) throw new SyncError('offline')
    const data = await reply.json().catch(()=>undefined)
    if (session.aborted) throw new SyncError('expired')
    if (!reply.ok) {
      if (reply.status===403 && data?.issue==='expired') {
        if (operation==='push' || operation==='pull' || operation==='words') throw new ExpiredTicket()
        throw new SyncError('expired')
      }
      if (reply.status===409 && (data?.issue==='stale' || data?.issue==='conflict')) throw new SyncError(data.issue)
      // Clearing the local partition requires an explicit retirement response.
      if (reply.status===410 && data?.issue==='deleted' && operation!=='status') {
        if (enrol) {
          if (data.learnerId!==learnerId || data.deviceId!==deviceId || !matches(data,message))
            throw new SyncError('invalid')
          // An active journal handles its own retirement in its serial
          // write queue. A cold login has no journal open yet.
          if (!renewal) await retireStored(data)
        }
        throw new SyncError('deleted')
      }
      throw new SyncError('invalid')
    }
    if (data?.version!==1 || data.language!==message.language || data.courseId!==message.courseId ||
        !Number.isSafeInteger(data.generation) || data.generation<=0 ||
        (operation!=='status' && data.generation!==message.generation) ||
        ((enrol || operation==='status') && data.learnerId!==learnerId) ||
        (enrol && data.deviceId!==deviceId)) throw new SyncError('invalid')
    return data
  }

  async function prove({version,language,courseId,generation}:Partition,renewal:boolean):Promise<Active> {
    const request = {version,language,courseId,generation,deviceId}
    const {challenge} = await send<Registration & {challenge:string}>('challenge',request,renewal)
    if (!hex(challenge)) throw new SyncError('invalid')
    let publicKey:string, signature:string
    try {
      const pair = await keyFor([learnerId,language,courseId,deviceId])
      if (session.aborted || pair.privateKey.extractable) throw new SyncError('invalid')
      publicKey = base64(await crypto.subtle.exportKey('spki',pair.publicKey))
      signature = base64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,
        new TextEncoder().encode('Aobane sync v1\n'+challenge)))
    } catch { throw new SyncError(session.aborted ? 'expired' : 'invalid') }
    const proof = {...request,challenge,publicKey,signature}
    const {ticket} = await send<Registration & {ticket:string}>('register',proof,renewal)
    if (!hex(ticket)) throw new SyncError('invalid')
    return {version,language,courseId,generation,ticket}
  }

  // A rejected device ticket can be renewed once under the same live
  // sign-in. Never retry a bearer failure, infer a new generation or
  // re-issue a retirement. Keep the original request for idempotent retry.
  async function exchange<T extends Partition>(operation:'push'|'pull'|'words',request:Partition):Promise<T> {
    const current = registered
    const message = structuredClone(request)
    try { return await send<T>(operation,message) }
    catch (error) {
      if (!(error instanceof ExpiredTicket) || !current || session.aborted) throw error
      if (current===registered) {
        current.renewing ??= prove(current,true).then(next=>{
          if (current!==registered || session.aborted) throw new SyncError('expired')
          registered = next
        }).finally(()=>{ delete current.renewing })
        await current.renewing
      }
      return send<T>(operation,message)
    }
  }

  return {
    learnerId,
    // Only a brand new device discovers the generation. Never rebase an
    // existing journal or a pending upload after an account reset.
    async status({version,language,courseId}) {
      return (await send<Partition>('status',{version,language,courseId})).generation
    },
    async register(request, activeJournal = false) {
      registered = undefined
      registered = await prove(request,activeJournal)
    },
    async retire(message) { await send('retire',message) },
    words:message=>exchange<import('./words.ts').WordResponse>('words',message),
    push:message=>exchange<Ack>('push',message),
    pull:message=>exchange<Page>('pull',message)
  }
}
