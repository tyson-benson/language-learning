// Only generated catalogue entries may select a script. A classic script also
// loads from an extracted course via file:// without a development server.
SessionPackages.load = (() => {
  const pending=new Map()
  function load(id) {
    const version=SessionPackages.revision(id)
    if (SessionPackages.has(id)) return Promise.resolve(SessionPackages.get(id))
    if (!pending.has(id)) {
      const script=document.createElement('script')
      let timer
      const request=new Promise((resolve,reject)=>{
        // Hints, the player and practice share this request. A stalled hint
        // must also release the pending entry so the learner can try again.
        timer=setTimeout(()=>reject(Error('Lesson package timed out')),15000)
        script.onload=()=>SessionPackages.has(id) ? resolve(SessionPackages.get(id)) : reject(Error('Stale lesson package'))
        script.onerror=()=>reject(Error('Could not load lesson package'))
        script.src=course.root+'packages/'+id+'.js?v='+version
        document.head.append(script)
      })
      pending.set(id,request.finally(()=>{
        clearTimeout(timer)
        script.onload=script.onerror=null
        script.remove?.()
        pending.delete(id)
      }))
    }
    return pending.get(id)
  }
  return load
})()

let resumePackage
function loadSession(id,open,resume=open) {
  cleanup()
  const request=nonce
  resumePackage=()=>loadSession(id,resume)
  const loading='Loading lesson…'
  if (!studioView?.showLoading(main,loading))
    main.innerHTML='<section class="narrow"><p role="status">'+loading+'</p></section>'
  return SessionPackages.load(id).then(()=>{
    if (nonce!==request) return
    resumePackage=undefined
    return open()
  },()=>{
    if (nonce!==request) return
    const message='The lesson could not load. Check your connection or reload the course.'
    const retry=()=>{if (nonce===request) return loadSession(id,open,resume)}
    const back=()=>{if (nonce===request) go('learn')}
    if (studioView?.showFailure(main,message,retry,back,'retry-session')) return
    main.innerHTML='<section class="narrow"><p role="alert">'+message+'</p>'+
      '<button class="btn" id="retry-session">Try again</button> <button class="link" id="back-session">All lessons</button></section>'
    $('retry-session').onclick=retry
    $('back-session').onclick=back
  })
}
