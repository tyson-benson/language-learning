// The disposable integration host serves both the test page and this API.
// No URL from a lesson, profile, query string or response can select a server.
import {activityStore} from '../../platform/sync/activity-store.ts'
import {journal} from '../../platform/sync/device.ts'
import {SyncError, type Ack, type Page, type Partition, type Transport} from '../../platform/sync/protocol.ts'

type Connection = Transport & {
  register(request:Partition):Promise<void>
  retire(request:Partition):Promise<void>
}

export function localSync(learnerId:string, deviceId:string, token:string, session:AbortSignal):Connection {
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

  let registered = false
  async function send<T extends Partition>(operation:string, message:Partition):Promise<T> {
    if (session.aborted) throw new SyncError('expired')
    if (operation!=='register' && !registered) throw new SyncError('invalid')
    let reply:Response
    try {
      reply = await fetch(origin+'/v1/sync/'+operation,{
        method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',credentials:'omit',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        signal:AbortSignal.any([session,AbortSignal.timeout(30000)]),
        body:JSON.stringify(message)
      })
    } catch { throw new SyncError(session.aborted ? 'expired' : 'offline') }
    if (session.aborted || reply.status===401) throw new SyncError('expired')
    if (reply.status>=500) throw new SyncError('offline')
    const data = await reply.json().catch(()=>undefined)
    if (session.aborted) throw new SyncError('expired')
    if (!reply.ok) {
      if (reply.status===409 && (data?.issue==='stale' || data?.issue==='conflict')) throw new SyncError(data.issue)
      // Clearing the local partition requires an explicit retirement response.
      if (reply.status===410 && data?.issue==='deleted') {
        if (operation==='register') {
          if (data.version!==1 || data.learnerId!==learnerId || data.deviceId!==deviceId ||
              data.language!==message.language || data.courseId!==message.courseId ||
              data.generation!==message.generation) throw new SyncError('invalid')
          await retireStored(message)
        }
        throw new SyncError('deleted')
      }
      throw new SyncError('invalid')
    }
    if (data?.version!==1 || data.language!==message.language || data.courseId!==message.courseId ||
        data.generation!==message.generation) throw new SyncError('invalid')
    return data
  }

  return {
    learnerId,
    async register(message) {
      registered = false
      const result = await send<Partition & {learnerId:string;deviceId:string}>('register',message)
      if (result.learnerId!==learnerId || result.deviceId!==deviceId) throw new SyncError('invalid')
      registered = true
    },
    async retire(message) { await send('retire',message) },
    push:message=>send<Ack>('push',message),
    pull:message=>send<Page>('pull',message)
  }
}
