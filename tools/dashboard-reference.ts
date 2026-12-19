// Minimal DOM baseline for the four controls compared in #1288. Never shipped.
import {dashboard, type Mount} from '../platform/studio.ts'

export const mount: Mount = async (host, studio) => {
  const label = document.createElement('label')
  label.textContent = 'Course'
  const select = document.createElement('select')
  for (const c of studio.reader.catalog) select.add(new Option(c.languageName + ' · ' + c.title, c.id))
  select.value = studio.reader.course.id
  select.onchange = () => studio.changeCourse(select.value)
  label.append(select)
  const resume = document.createElement('button')
  const review = document.createElement('button')
  review.onclick = () => studio.reviews.open()
  const status = document.createElement('span')
  status.role = 'status'
  host.replaceChildren(resume, review, label, status)
  function refresh() {
    const {next, reviews, status:save} = dashboard(studio, Date.now())
    resume.textContent = next?.started ? 'Resume practice' : 'Start practice'
    resume.disabled = !next
    resume.onclick = () => studio.practice(next!.id)
    review.textContent = reviews.due + ' due for review'
    status.textContent = (navigator.onLine ? '' : 'Offline · ') +
      (save === 'device' ? 'Progress saved on this device only' : 'Session only')
  }
  refresh()
  return {refresh, destroy:()=>host.replaceChildren()}
}
