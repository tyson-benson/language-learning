import type {openActivity} from './activity.ts'
import type {Schedule} from './device.ts'
import {exportStudy, maxStudyBytes, readStudy} from './portable.ts'
import type {Study} from './study-window.ts'

// A file can be inspected without trusting it as an account or an upload.
// There is no import path into a live device sequence here.
export function studyFiles(study:Study, client:Awaited<ReturnType<typeof openActivity>>, schedule:Schedule) {
  const panel = document.createElement('details')
  const summary = document.createElement('summary')
  summary.textContent = 'Study files'
  const info = document.createElement('p')
  info.className = 'hint'
  info.textContent = 'Includes your saved profile, all enrolments and Aobane history through the last successful sync. Keep this file private.'
  const result = document.createElement('p')
  result.style.overflowWrap = 'anywhere'
  result.setAttribute('role','status')
  const download = document.createElement('button')
  download.className = 'btn outline'
  download.type = 'button'
  download.textContent = 'Download account study'
  download.onclick = () => {
    if (!panel.isConnected) return
    try {
      const profile = study.profile()
      if (!profile || !study.settings()) throw Error('Missing saved profile')
      const text = exportStudy(profile,[client.studySource()])
      const url = URL.createObjectURL(new Blob([text],{type:'application/json'}))
      const link = document.createElement('a')
      link.href = url
      link.download = 'aobane-study-'+new Date().toISOString().slice(0,10)+'.json'
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      link.click()
      result.textContent = 'Study file prepared. Check the download before leaving this device.'
    } catch {
      result.textContent = 'Could not prepare the file. Check sync and the file size limit, then try again.'
    }
  }

  const label = document.createElement('label')
  label.style.cssText = 'display:grid;gap:6px;margin-top:14px'
  label.textContent = 'Check a study file'
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.style.maxWidth = '100%'
  label.append(input)
  const hint = document.createElement('p')
  hint.className = 'hint'
  hint.textContent = 'Check a JSON file up to '+(maxStudyBytes/1048576)+' MB on this device. This only checks the file format and totals. It does not upload or replace anything.'
  let request = 0
  input.onchange = async () => {
    const current = ++request
    const file = input.files?.[0]
    input.value = ''
    if (!file || !panel.isConnected) return
    result.textContent = 'Checking the file…'
    try {
      if (file.size>maxStudyBytes) throw Error('File too large')
      const text = await file.text()
      if (current!==request || !panel.isConnected) return
      const {courses,exportedAt} = readStudy(text,schedule)
      const lines = courses.map(({courseId,progress:p})=>{
        const time = p.activeMs===null ? 'Time unavailable' : 'Minutes '+(p.activeMs/60000).toFixed(1)
        return [courseId,'Sessions complete '+p.completed.size,'Reviews '+p.reviewCount,
          'Audio bookmarks '+p.audio.size,'Saved words '+p.senses.size,time].join(' · ')
      })
      result.style.whiteSpace = 'pre-line'
      result.textContent = ['Study file from '+new Date(exportedAt).toLocaleString(),...lines].join('\n')
    } catch {
      if (current===request && panel.isConnected)
        result.textContent = 'Could not read this study file. Your account and guest saves are unchanged.'
    }
  }
  panel.append(summary,info,download,label,hint,result)
  return panel
}
