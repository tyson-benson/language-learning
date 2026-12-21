// Only the loopback sync rehearsal imports this module. Device keys are
// independent of guest saves, activity snapshots and account credentials.
export async function deviceKey(index:string[]):Promise<CryptoKeyPair> {
  // Generate outside the transaction. Two tabs racing for a new key must
  // both use the first durable pair, even if its registration reply is lost.
  const candidate = await crypto.subtle.generateKey(
    {name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
  const db = await new Promise<IDBDatabase>((resolve,reject)=>{
    const request = indexedDB.open('language-learning.sync-device.v1',1)
    let blocked = false
    request.onupgradeneeded = ()=>request.result.createObjectStore('keys')
    request.onsuccess = ()=>blocked ? request.result.close() : resolve(request.result)
    request.onerror = ()=>reject(request.error)
    request.onblocked = ()=>{ blocked=true; reject() }
  })
  try {
    return await new Promise<CryptoKeyPair>((resolve,reject)=>{
      const tx = db.transaction('keys','readwrite')
      const keys = tx.objectStore('keys')
      const read = keys.get(index)
      read.onsuccess = ()=>{
        if (read.result===undefined) keys.add(candidate,index)
      }
      tx.oncomplete = ()=>resolve(read.result===undefined ? candidate : read.result)
      tx.onabort = ()=>reject(tx.error)
    })
  } finally { db.close() }
}
