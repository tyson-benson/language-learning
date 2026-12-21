// The disposable host serves the page and the API on the same loopback port.
// This wrapper never enters the deployed browser build.
import {deviceConnection, type Connection} from '../../platform/sync/http.ts'
import {SyncError} from '../../platform/sync/protocol.ts'
import {deviceKey} from './sync-key.ts'

export function localSync(learnerId:string, deviceId:string, token:string, session:AbortSignal,
  keyFor = deviceKey):Connection {
  const origin = location.origin
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) || !token) throw new SyncError('invalid')
  return deviceConnection(learnerId,deviceId,session,(operation,options)=>
    fetch(origin+'/v1/sync/'+operation,{
      ...options,mode:'same-origin',headers:{...options.headers,Authorization:'Bearer '+token}
    }),keyFor)
}
