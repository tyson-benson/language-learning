// URL parameters can select only entries from the trusted, local catalogue.
let course, progressStore
const find = id => document.getElementById(id)
function startClassic(shell) {
  document.body.replaceChildren(find('classic-frame').content)
  const picker = find('languages')
  if (catalog.length > 1) {
    picker.hidden = false
    picker.className = 'wrap'
    for (const item of catalog) {
      const link = document.createElement('a')
      link.textContent = item.languageName + ' · ' + item.title
      link.href = shell ? shell.courseLink(catalog,item.id,location.search) : '?course=' + encodeURIComponent(item.id)
      if (item === course) link.setAttribute('aria-current','page')
      picker.append(link, ' ')
    }
  }
  find('brand').setAttribute('aria-label', document.title + ' home')
  const sub = document.createElement('small')
  sub.textContent = course.languageName
  find('course-title').append(course.title, ' ', sub)
  find('course-name').textContent = course.languageName
  find('mark').src = course.root + 'mark.svg'
}

async function bootCourse() {
  course = Learning.select(catalog, new URLSearchParams(location.search).get('course'))
  progressStore = Learning.progress(course)
  if (document.querySelector('meta[name="learning-media"][content="blob"]') && !globalThis.LEARNING_MEDIA)
    throw Error('Missing media index')
  const tag = find('learning-shell')
  const shell = globalThis.LearningShell
  // Refuse partial releases before opening the original guest progress.
  if (tag && (!shell?.revision || shell.revision !== tag.dataset.revision ||
      typeof shell.prepare !== 'function' || typeof shell.openGuestStore !== 'function' ||
      typeof shell.connect !== 'function' || typeof shell.enabled !== 'boolean'))
    throw Error('Incompatible progress service')
  document.title = course.title + ' · ' + course.languageName
  for (const href of course.styles) {
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = course.root + href + '?v=16'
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
    script.src = course.root + file + '?v=22'
    document.head.append(script)
  })
  const scripts = course.scripts
  const prepare = shell && course.guestStore === 'aobane-v1'
    ? shell.openGuestStore(progressStore, {...course, revision:shell.revision})
    : progressStore
  const [ready, start] = await Promise.all([prepare, shell?.prepare(), ...scripts.slice(0,-1).map(load)])
  progressStore = ready
  if (shell?.enabled) await start()
  else startClassic(shell)
  await load(scripts.at(-1))
  // A script's load event alone cannot establish that its entry point ran.
  // This is the only place that authorizes the first progress write.
  startLearningCourse()
}
bootCourse().catch(() => {
  // Keep the requested URL intact. A late entry script must not start a writer.
  const main = find('app') || document.createElement('main')
  main.id = 'app'
  main.className = 'wrap'
  const message = document.createElement('p')
  message.setAttribute('role','alert')
  message.textContent = 'A course file could not load. Check your connection or open the complete course folder.'
  const reload = document.createElement('button')
  reload.className = 'btn'
  reload.id = 'reload-course'
  reload.textContent = 'Reload'
  reload.onclick = () => location.reload()
  main.replaceChildren(message,reload)
  document.body.replaceChildren(main)
}).finally(() => find('app').removeAttribute('aria-busy'))
