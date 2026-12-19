// Only generated catalogue entries may select a script. Keep classic scripts so
// learners can also open a complete ZIP via file:// without a development server.
const SessionPackages = (() => {
  const loaded=new Map(), pending=new Map()
  function revision(id) {
    if (!Object.hasOwn(sessionRevisions,id)) throw Error('Unknown lesson package')
    return sessionRevisions[id]
  }
  function register(id,version,payload) {
    if (version!==revision(id)) throw Error('Lesson version mismatch')
    loaded.set(id,payload)
  }
  function get(id) {
    if (!loaded.has(id)) throw Error('Lesson package unavailable '+id)
    return loaded.get(id)
  }
  function load(id) {
    const version=revision(id)
    if (loaded.has(id)) return Promise.resolve(get(id))
    if (!pending.has(id)) {
      const request=new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.onload=()=>loaded.has(id) ? resolve(get(id)) : reject(Error('Stale lesson package'))
        script.onerror=()=>reject(Error('Could not load lesson package'))
        script.src=course.root+'packages/'+id+'.js?v='+version
        document.head.append(script)
      })
      pending.set(id,request.finally(()=>pending.delete(id)))
    }
    return pending.get(id)
  }
  return {register,get,has:id=>loaded.has(id),load}
})()

function loadSession(id,open) {
  cleanup()
  const request=nonce
  main.innerHTML='<section class="narrow"><p role="status">Loading lesson…</p></section>'
  return SessionPackages.load(id).then(()=>{
    if (nonce===request) return open()
  },()=>{
    if (nonce!==request) return
    main.innerHTML='<section class="narrow"><p role="alert">The lesson could not load. Check your connection or reload the course.</p>'+
      '<button class="btn" id="retry-session">Try again</button> <button class="link" onclick="go(\'learn\')">All lessons</button></section>'
    $('retry-session').onclick=()=>loadSession(id,open)
  })
}
