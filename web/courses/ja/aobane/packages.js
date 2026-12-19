// Only generated catalogue entries may select a script. Keep classic scripts so
// learners can also open a complete ZIP via file:// without a development server.
SessionPackages.load = (() => {
  const pending=new Map()
  function load(id) {
    const version=SessionPackages.revision(id)
    if (SessionPackages.has(id)) return Promise.resolve(SessionPackages.get(id))
    if (!pending.has(id)) {
      const request=new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.onload=()=>SessionPackages.has(id) ? resolve(SessionPackages.get(id)) : reject(Error('Stale lesson package'))
        script.onerror=()=>reject(Error('Could not load lesson package'))
        script.src=course.root+'packages/'+id+'.js?v='+version
        document.head.append(script)
      })
      pending.set(id,request.finally(()=>pending.delete(id)))
    }
    return pending.get(id)
  }
  return load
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
