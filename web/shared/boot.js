// URL parameters can select only entries from the trusted, local catalogue.
const course = Learning.select(catalog, new URLSearchParams(location.search).get('course'))
const progressStore = Learning.progress(course)
async function bootCourse() {
  if (document.querySelector('meta[name="learning-media"][content="blob"]') && !globalThis.LEARNING_MEDIA)
    throw Error('Missing media index')
  const find = id => document.getElementById(id)
  const picker = find('languages')
  if (catalog.length > 1) {
    picker.hidden = false
    picker.className = 'wrap'
    for (const item of catalog) {
      const link = document.createElement('a')
      link.textContent = item.languageName + ' · ' + item.title
      link.href = '?course=' + encodeURIComponent(item.id)
      if (item === course) link.setAttribute('aria-current','page')
      picker.append(link, ' ')
    }
  }
  document.title = course.title + ' · ' + course.languageName
  find('brand').setAttribute('aria-label', document.title + ' home')
  const sub = document.createElement('small')
  sub.textContent = course.languageName
  find('course-title').append(course.title, ' ', sub)
  find('course-name').textContent = course.languageName
  find('mark').src = course.root + 'mark.svg'
  for (const href of course.styles) {
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = course.root + href
    document.head.append(sheet)
  }
  // Fetch course files in parallel, preserving catalogue execution order.
  // Classic scripts also work when opened from an extracted offline ZIP.
  const load = file => new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.async = false
    script.onload = resolve
    script.onerror = reject
    script.src = course.root + file
    document.head.append(script)
  })
  await Promise.all(course.scripts.slice(0,-1).map(load))
  await load(course.scripts.at(-1))
}
bootCourse().catch(() => {
  document.getElementById('app').textContent = 'A course file could not load. Open index.html with the complete course folder, or reload the page.'
}).finally(() => document.getElementById('app').removeAttribute('aria-busy'))
