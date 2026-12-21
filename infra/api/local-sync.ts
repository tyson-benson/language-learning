// The disposable integration host serves both the test page and this API.
// No URL from a lesson, profile, query string or response can select a server.
import {activityStore} from '../../platform/sync/activity-store.ts'
import {journal} from '../../platform/sync/device.ts'
import {SyncError, type Ack, type Page, type Partition, type Transport} from '../../platform/sync/protocol.ts'
import {deviceKey} from './sync-key.ts'

type Course = Omit<Partition,'generation'>
type Connection = Transport & {
  status(request:Course):Promise<number>
  register(request:Partition):Promise<void>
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

export function localSync(learnerId:string, deviceId:string, token:string, session:AbortSignal,
  keyFor = deviceKey):Connection {
  const origin = location.origin
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) || !learnerId || !deviceId || !token) throw new SyncError('invalid')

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
    const headers:Record<string,string> = {'Content-Type':'application/json',Authorization:'Bearer '+token}
    if (!enrol && operation!=='status') {
      if (!registered || !matches(registered,message)) throw new SyncError('invalid')
      headers['X-Learner-Device-Ticket'] = registered.ticket
    }
    let reply:Response
    try {
      reply = await fetch(origin+'/v1/sync/'+operation,{
        method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',credentials:'omit',headers,
        signal:AbortSignal.any([session,AbortSignal.timeout(30000)]),
        body:JSON.stringify(message)
      })
    } catch { throw new SyncError(session.aborted ? 'expired' : 'offline') }
    if (session.aborted || reply.status===401) throw new SyncError('expired')
    if (reply.status>=500) throw new SyncError('offline')
    const data = await reply.json().catch(()=>undefined)
    if (session.aborted) throw new SyncError('expired')
    if (!reply.ok) {
      if (reply.status===403 && data?.issue==='expired') {
        if (operation==='push' || operation==='pull') throw new ExpiredTicket()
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
  async function exchange<T extends Partition>(operation:'push'|'pull',request:Partition):Promise<T> {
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
    async register(request) {
      registered = undefined
      registered = await prove(request,false)
    },
    async retire(message) { await send('retire',message) },
    push:message=>exchange<Ack>('push',message),
    pull:message=>exchange<Page>('pull',message)
  }
}
