// URL parameters can select only entries from the trusted, local catalogue.
let course, progressStore
const find = id => document.getElementById(id)
async function bootCourse() {
  course = Learning.select(catalog, new URLSearchParams(location.search).get('course'))
  if (document.querySelector('meta[name="learning-media"][content="blob"]') && !globalThis.LEARNING_MEDIA)
    throw Error('Missing media index')
  const tag = find('learning-shell')
  const shell = globalThis.LearningShell
  // Refuse partial releases before opening the original guest progress.
  if (!tag || !shell?.revision || shell.revision !== tag.dataset.revision ||
      typeof shell.prepare !== 'function' || typeof shell.openGuestStore !== 'function' ||
      typeof shell.connect !== 'function' || typeof shell.resolveCourseLink !== 'function' ||
      typeof shell.resolveTrack !== 'function' || typeof shell.guestLanguage !== 'function')
    throw Error('Incompatible progress service')
  const account = tag.hasAttribute('data-account-study')
  if (account) {
    const store = window.frameElement?.aobaneStudy
    if (!store?.study || !store.active() || store.revision!==shell.revision || course.id!=='ja-aobane')
      throw Error('Account study requires an active session')
    progressStore = store
  } else {
    if (window.frameElement?.aobaneStudy || location.pathname.endsWith('/account-study.html'))
      throw Error('Missing account bootstrap')
    progressStore = Learning.progress(course)
  }
  document.title = course.title + ' · ' + course.languageName
  for (const href of course.styles) {
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = course.root + href + '?v=18'
    document.head.append(sheet)
  }
  // Fetch course files in parallel, preserving catalogue execution order.
  // Ordered scripts keep direct file access available for an extracted course.
  const load = file => new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.async = false
    const timer = setTimeout(() => reject(Error('Course download timed out')), 15000)
    script.onload = () => { clearTimeout(timer); resolve() }
    script.onerror = () => { clearTimeout(timer); reject(Error('Course download failed')) }
    script.src = course.root + file + '?v=28'
    document.head.append(script)
  })
  const scripts = course.scripts
  const prepare = !account && course.guestStore === 'aobane-v1'
    ? shell.openGuestStore(progressStore, {...course, revision:shell.revision})
    : progressStore
  const [ready, start] = await Promise.all([prepare, shell.prepare(), ...scripts.slice(0,-1).map(load)])
  progressStore = ready
  await start()
  await load(scripts.at(-1))
  // A script's load event alone cannot establish that its entry point ran.
  // This is the only place that authorizes the first progress write.
  if (account && !progressStore.active()) throw Error('Session ended')
  startLearningCourse()
}
bootCourse().catch(() => {
  // Keep the requested URL intact. A late entry script must not start a writer.
  const main = find('app') || document.createElement('main')
  main.id = 'app'
  main.className = 'wrap'
  const message = document.createElement('p')
  message.setAttribute('role','alert')
  message.textContent = find('learning-shell')
    ? 'A course file could not load. Check your connection or open the complete course folder.'
    : 'This is the course source. Run npm run build and open dist/site/index.html to preview it.'
  const reload = document.createElement('button')
  reload.className = 'btn'
  reload.id = 'reload-course'
  reload.textContent = 'Reload'
  reload.addEventListener('click', () => location.reload())
  main.replaceChildren(message,reload)
  document.body.replaceChildren(main)
}).finally(() => find('app').removeAttribute('aria-busy'))
