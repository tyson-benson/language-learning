import type {Connection} from './http.ts'
import {SyncError, type Partition, type Transport} from './protocol.ts'

// A saved reader has a known generation. Open its durable queue first and
// establish a fresh ticket only when the first exchange can actually run.
// Device serializes calls, retries transient failures and handles retirement.
export function readerTransport(connection:Connection, original:Partition,
  verify:()=>Promise<void>, signal:AbortSignal):Transport {
  let registered = false
  async function ready() {
    if (signal.aborted) throw new SyncError('expired')
    if (registered) return
    await verify()
    if (signal.aborted) throw new SyncError('expired')
    await connection.register(original,true)
    registered = true
  }
  return {
    learnerId:connection.learnerId,
    async pull(message) { await ready(); return connection.pull(message) },
    async push(message) { await ready(); return connection.push(message) }
  }
}
