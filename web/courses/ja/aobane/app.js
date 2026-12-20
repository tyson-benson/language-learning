if (document.getElementById('reload-course')?.id === 'reload-course') throw Error('Course startup expired')
const $=x=>document.getElementById(x), main=$('app')
const icons={play:'<path fill="currentColor" stroke="none" d="M6 3.8Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z"/>',audio:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 4q7 8 0 16"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',chev:'<path d="m6 9 6 6 6-6"/>',bus:'<rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 12h16M4 7h16M7 19v3m10-3v3M8 15.5h.5m7 0h.5"/>',train:'<rect x="5" y="2" width="14" height="16" rx="4"/><path d="M5 11h14M5 6h14M9 18l-4 4m10-4 4 4M8 21h8M12 6v5M9 14h.4m5.2 0h.4"/>',talk:'<path d="M5 15H3V4h14v3M8 8h13v10h-3l-4 4v-4H8zM11 12h7m-7 3h4"/>',check:'<path d="m4 12 5 5L20 6"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',book:'<path d="M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14"/>'}
function icon(i){return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[i]}</svg>`}
Object.assign(icons,{
 plus:'<path d="M6 12h12M12 6v12"/>',
 heart:'<path d="M12 20.8 3.4 12.2A5.9 5.9 0 0 1 12 4.3a5.9 5.9 0 0 1 8.6 7.9Z"/>',
 pad:'<path d="M7 5c-3 0-4 3-5 10-1 6 3 5 6 0h8c3 5 7 6 6 0-1-7-2-10-5-10zM6 10h4m-2-2v4m7-1h.1m2.4-2h.1"/>',
 screen:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="m10 8 5 3-5 3zM8 21h8"/>',
 ridge:'<path d="M1 19 10 4l5 8 3-5 5 12ZM7 10l3 2 3-2m-2 9 4-7"/>'
})
// Use the same generated course map as production and the dashboard.
for (const scene of scenes) {
 const entry=courseMap.byId.get(scene.ref)
 scene.trackId=tracks[entry.track].id
 scene.levelIndex=entry.band
}
let guestSettings = globalThis.LearningShell?.guestLanguage?.(course.language)
function applyReadingAid() {
 document.documentElement.classList.toggle('plain-reading',guestSettings?.readingAid==='none')
}
if(guestSettings)applyReadingAid()
const fresh = () => ({current:0, tracks:tracks.map(t=>scenes.findIndex(s=>s.trackId===t.id)), readChapters:{}, arrivals:{},
  sessions:scenes.map(()=>({})), cards:{}, slow:guestSettings?.speechSpeed==='slow',
  ...(guestSettings ? {hideRoman:guestSettings.readingAid!=='romaji'} : {}), history:0})
const progressIds=ProgressIds.create({aliases:courseMap.aliases,scenes,arrivals,chapters,tracks,legacySlots})
let db=progressIds.restore(progressStore.load(fresh)),persistent=true
if (!Array.isArray(db.sessions) || !Number.isInteger(db.current) || !scenes[db.current]) db=fresh()
const sceneTrack = i => tracks.findIndex(t => t.id === scenes[i].trackId)
const sceneLevel = i => scenes[i].levelIndex

const sessionProgress = createSessionProgress({
  read:()=>db, save, now:()=>Date.now(), nextReview:Learning.nextReview,
  cardText:slot=>cardContent(slot).text, markAudio:ProgressIds.markAudio
})
function addArrivalCards(i) {
  sessionProgress.addReviews(i,arrivals[i])
}
function stationFeature(heroAudio) {
  const audio = stationAudio.find(a=>a.id!==heroAudio.id)
  if (!audio) return ''
  const i = arrivals.findIndex(s=>s.id===audio.practice)
  const practice = db.arrivals?.[audio.practice]?.inProgress ? 'Resume practice' : 'Practice'
  return `<section class="box station-feature">
    <img src="${Learning.mediaURL(course.root+audio.cover)}" alt="">
    <div><div class="label">Audio lesson · Session ${i+1}</div>
      <h2>${audio.title}</h2><p>${arrivals[i].goal} About ${studyTimes.sessions[audio.practice]} with practice.</p></div>
    <div class="entry-actions">
      <button class="btn" data-warm-lesson="${audio.id}" onclick="openLesson(true,'${audio.id}')">${icon('audio')} Listen</button>
      <button class="link" onclick="openArrival(${i})">${practice}</button>
    </div></section>`
}
function pilotStart() {
  const p = arrivalStats()
  const i = selected === 0 ? p.next : scenes.findIndex(s=>s.trackId===tracks[selected].id && s.ep===1 && s.levelIndex===0)
  if (!selected) {
    const label = p.inProgress ? 'Resume' : p.done === p.total ? 'Replay' : 'Start'
    const next = arrivals[i]
    const audio = stationLesson(i) || audioLessons.get('meet-ren')
    const paired = audio.practice === next.id
    const audioFirst = paired && !p.inProgress
    const caption = paired
      ? lessonLabel(audio.id) + ' · ' + lessonDuration(audio)
      : audio.title + ' · Audio lesson'
    const listen = `<button class="${audioFirst?'btn hot':'all-stops'}" data-warm-lesson="${audio.id}" onclick="openLesson(true,'${audio.id}')">${icon('audio')} ${caption}</button>`
    const practise = `<button class="${audioFirst?'all-stops':'btn hot'}" onclick="openArrival(${i})">${audioFirst?'Go to practice':label + ' session ' + (i+1)}</button>`
    return `<section class="hero track0"><div><div class="eyebrow">Beginner · The bus to Aobane · ${p.done} of ${p.total} complete</div>
      <h1>${next.title}</h1><p>${next.goal}</p>
      <p class="study-time">About ${studyTimes.sessions[next.id]} for ${paired?'audio and practice':'this session'}.</p>
      <div class="entry-actions">${audioFirst?listen+practise:practise+listen}</div>
      <button class="pod-stops" onclick="arrivalMenu()">All ${p.total} sessions ${icon('chev')}</button></div></section>` + stationFeature(audio)
  }
  const chapter = scenes[i], entry = db.sessions[i]
  const audio = [...audioLessons.values()].find(a=>a.practice===chapter.ref)
  const listen = audio ? `<button class="all-stops" data-warm-lesson="${audio.id}" onclick="openLesson(true,'${audio.id}')">${icon('audio')} ${lessonLabel(audio.id)} · ${lessonLength(audio.chapters)}</button>` : ''
  const label = entry.step ? 'Resume' : entry.done ? 'Replay' : 'Start'
  const extra = selected === 3 ? `<button class="all-stops" onclick="openChapter(${nextChapter()})">${db.lastChapter==null?'Read the story':'Continue reading'}</button>` : ''
  return `<section class="hero track${selected}"><div>
    <div class="eyebrow">Beginner · ${chapter.ref} · About ${studyTimes.sessions[chapter.ref]} with practice</div><h1>${chapter.title}</h1><p>${chapter.about}</p>
    <div class="entry-actions"><button class="btn hot" onclick="start(${i})">${icon('play')} ${label} lesson</button>${listen}${extra}</div>
  </div></section>`
}
function practiceLog() {
  const entries = selected === 0 ? arrivals.map((s,i)=>({title:s.title,ref:s.id,level:0,open:'openArrival('+i+')',session:db.arrivals[s.id]||{}})) : []
  for (const i of scenes.map((_,i)=>i).filter(i=>sceneTrack(i)===selected).sort((a,b)=>sceneLevel(a)-sceneLevel(b)||scenes[a].ep-scenes[b].ep)) {
    entries.push({title:scenes[i].title2,ref:scenes[i].ref,level:sceneLevel(i),open:'start('+i+')',session:db.sessions[i]})
  }
  return entries
}

db.tracks??=[db.current,3,6]
tracks.forEach((_,t)=>db.tracks[t]??=t*3)
db.readChapters??={}
while(db.sessions.length<scenes.length)db.sessions.push({})
let selected=sceneTrack(db.current),variant=0,filter=-1
function fromLink(){
 if(globalThis.LearningShell){
   const {track,level}=LearningShell.resolveTrack(location.hash,CourseReader)
   if(track>=0){selected=track;db.current=db.tracks[track]}
   return level
 }
 const [name,band]=location.hash.slice(1).split('/')
 const match=tracks.findIndex(t=>t.id===name)
 if(match<0)return -1
 selected=match
 db.current=db.tracks[match]
 return levels.findIndex(l=>l.toLowerCase()===band)
}
const linkedLevel=fromLink()
function trackChanged(){
 const band=fromLink()
 save()
 go(band>=0?'curriculum':'learn',band)
}

function chooseTrack(t,redraw=true){
 selected=t;db.current=db.tracks[t];save()
 try{history.replaceState(null,'','#'+tracks[t].id)}catch{}
 if(redraw)go(page)
}
function switcher(){
 return `<div class="routes" role="group" aria-label="Course track">${tracks.map((t,i)=>`<button class="route" aria-pressed="${selected===i}" onclick="chooseTrack(${i})">${icon(t.icon)}<span>${t.title}</span></button>`).join('')}</div>`
}

function rememberSession(id){
 if(!id)return
 db.lastSession??={}
 db.lastSession[tracks[selected].id]=id
}
const saveLabels={
 device:'Progress saved on this device',
 conflict:'Conflicting saves · local copies preserved · session only',
 protected:'Session only · original progress preserved',
 temporary:'Session only · storage unavailable'
}
let savedMessage='', noticeMessage='', noticeTimer
function reportStatus(){
 const state={saved:savedMessage,notice:noticeMessage}
 function classic(){
  const saved=$('save'),notice=$('notice')
  if(saved.textContent!==state.saved)saved.textContent=state.saved
  if(notice.textContent!==state.notice)notice.textContent=state.notice
  notice.hidden=!state.notice
 }
 if(studioView)studioView.showStatus(state,classic)
 else classic()
}
function saveState(){
 const health=progressStore.health
 if(health==='conflict')return 'conflict'
 if(health==='invalid'||!progressIds.canSave(db))return 'protected'
 if(health==='unavailable'||!persistent)return 'temporary'
 return 'device'
}
// Checking a mirror or another tab must never write a new snapshot.
function refreshStatus(afterSave=false){
 const message=saveLabels[saveState()]
 const changed=savedMessage!==message
 if(changed){
  savedMessage=message
  reportStatus()
 }
 if(changed||afterSave)studioView?.refresh()
}
function save(reset=false){
 persistent=progressIds.canSave(db) && (reset===true && progressStore.reset
   ? progressStore.reset(progressIds.snapshot(db))
   : progressStore.save(progressIds.snapshot(db)))
 refreshStatus(true)
 progressStore.flush?.().then(()=>refreshStatus())
}
window.addEventListener('storage',event=>{
 if(event.key===null || event.key===progressStore.key || event.key===course.legacyKey)refreshStatus()
})
window.addEventListener('focus',()=>refreshStatus())
function signal(message){
 clearTimeout(noticeTimer)
 noticeMessage=message
 reportStatus()
 noticeTimer=setTimeout(()=>{
  noticeMessage=''
  reportStatus()
 },5000)
}
let page='learn', level=0,step=0,idx=0,show=false,follow=false,answer=false,feedback='',activeCard=null,revealed=false,nonce=0
function pronounce(t){return t.replaceAll('snow.deal','スノーディール').replaceAll('何話','なんわ').replaceAll('１話','いちわ').replaceAll('２話','にわ').replaceAll('３話','さんわ').replaceAll('青羽行き','あおばねゆき').replaceAll('青羽','あおばね').replaceAll('桜台行き','さくらだいゆき').replaceAll('金沢行き','かなざわゆき').replaceAll('上演日','じょうえんび')}
const voice=()=>window.speechSynthesis?.getVoices().find(v=>v.lang.startsWith('ja'))
let voiceMessage='This browser has no Japanese voice. Use the transcript or enable Japanese speech on your device.'
function unavailable(){if(Shelf.message("This device has no Japanese voice for this item. You can still use the printed reading."))return;if($('playlines'))stopLines();if($('transcript'))transcript();audioWarning(voiceMessage)}
function say(t,slow=false,done=null){
 stopAudio()
 const ss=window.speechSynthesis
 if(!ss||!window.SpeechSynthesisUtterance||(!voice()&&ss.getVoices().length)){unavailable();return}
 ss.cancel()
 const u=new SpeechSynthesisUtterance(pronounce(t));u.lang=course.locale;if(voice())u.voice=voice()
 u.rate=(slow||db.slow) ? .74 : .97
 u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))unavailable()}
 u.onend=()=>{if(done)done()}
 try{ss.speak(u)}catch{unavailable()}
}
// Keep the native dialog and its focus/keyboard behaviour in both views.
// A close event is queued, so an immediate reopen can precede the old event.
const courseDialog = $('modal')
let dialogView
function releaseDialog(){
 dialogView?.destroy()
 dialogView=undefined
 courseDialog.replaceChildren()
}
function showCourseDialog(model,classic){
 releaseDialog()
 courseDialog.setAttribute('aria-label',model.kind==='audio'?'Audio settings':'Clear this device?')
 dialogView=studioView?.openDialog(courseDialog,model)
 if(!dialogView)courseDialog.innerHTML=classic()
 courseDialog.showModal()
}
function closeCourseDialog(){courseDialog.close()}
courseDialog.addEventListener('close',()=>{
 if(courseDialog.open)return
 stopAudio()
 releaseDialog()
})
function audioWarning(message){
 const status=courseDialog.open && courseDialog.querySelector('[role="status"]')
 if(!status)return signal(message)
 if(dialogView)dialogView.warn(message)
 else{status.textContent=message;status.hidden=!message}
}
function sampleVoice(clip){
 audioWarning('')
 playRecorded(clip)
}
function setExampleSpeed(slow){db.slow=slow;save()}
function settings(){
 interruptRecording()
 lessonDeck?.pause()
 const clips=Object.keys(recordings)
 const samples=Object.entries(cast).map(([key,actor])=>({
   name:actor.name,clip:clips.find(id=>recordings[id].speaker===key)
 }))
 const example={name:'Ren',clip:'intro-0'}
 showCourseDialog({
   kind:'audio',language:course.languageName,slow:db.slow,samples,example,
   play:sampleVoice,setSlow:setExampleSpeed,close:closeCourseDialog
 },()=>`<div class="between"><h2>Japanese audio</h2><button class="iconbtn" aria-label="Close" onclick="closeCourseDialog()">${icon('close')}</button></div>
 <p>All pilot lessons use the recorded cast. Outside the pilots, the curriculum and story reader use a Japanese device voice for lines still awaiting recording.</p>
 <p><label><input type="checkbox" ${db.slow?'checked':''} onchange="setExampleSpeed(this.checked)"> Slow down all examples</label></p>
 <div class="actions"><button class="btn" onclick="sampleVoice('${example.clip}')">${icon('audio')} Hear ${example.name}</button></div>
 <p role="status" hidden></p>
 <p class="small">Your microphone is optional. Recordings stay in this tab and are discarded when you leave the exercise.</p>
 <details><summary>Meet the ${samples.length} voices</summary><div class="cast-list">${samples.map(({name,clip})=>
   `<button class="link" onclick="sampleVoice('${clip}')">${icon('audio')} ${name}</button>`
 ).join('')}</div></details>`)
}

if(!globalThis.LearningShell?.enabled){
 window.addEventListener('hashchange',trackChanged)
 $('sound').innerHTML=icon('audio')+'<span>Audio</span>'
 Shelf.mount()
 $('brand').addEventListener('click',()=>go('learn'))
 $('sound').addEventListener('click',settings)
 $('nav').addEventListener('click',event=>{
  const target=event.target.closest('[data-page]')
  if(target)go(target.dataset.page)
 })
}

// Switching renderers is an explicit, temporary escape hatch. Keep unsaved
// sessions in this document instead of reloading over a protected snapshot.
async function switchView(view){
 await progressStore.flush?.()
 if(saveState()!=='device')return signal('Progress is only in this tab. Keep this view open to continue studying.')
 const url=new URL(location.href)
 url.searchParams.set('view',view)
 location.replace(url)
}
// Keep a single set of player controllers and one progress record across views.
// The raw course and the ZIP still open without a server or module loader.
const courseName='青羽 · '+course.languageName
const studioView = globalThis.LearningShell?.connect({
 courseName,settings,trackChanged,reference:(topic,trigger)=>Shelf.open(topic,trigger),
 course, catalog, content:CourseReader, times:studyTimes.sessions,
 selected:()=>selected, progress:()=>db, bookmark:savedLesson,
 duration:lesson=>lesson.short?lessonLength(lesson.chapters):lessonDuration(lesson),
 clock:lessonClock, mediaURL:Learning.mediaURL, warmLesson, openLesson, openArrival, start,
 chooseTrack:index=>chooseTrack(index,false), go, read:()=>openChapter(nextChapter()),
 status(){const state=saveState();return state==='protected'?'temporary':state},
 backup:progressStore.backup?.bind(progressStore),
 manage:progressStore.recovery && manageLearner,
 changeCourse(id){
   if(!catalog.some(entry=>entry.id===id))return
   const next=new URL(location.href)
   next.search=globalThis.LearningShell.courseLink(catalog,id,location.search)
   next.hash=''
   location.assign(next)
 },
 useClassic(){switchView('classic')}
}, currentStudioPage)
function manageLearner(panel) {
 studioView.openLearner(panel,{
   profile:{courseId:course.id,catalog,slow:db.slow,
     readingAid:db.hideRoman ? (guestSettings?.readingAid==='none'?'none':'kana') : 'romaji',
     onSaved(settings){
       guestSettings=settings
       applyReadingAid()
       const slow=settings.speechSpeed==='slow', hideRoman=settings.readingAid!=='romaji'
       if(db.slow!==slow || !!db.hideRoman!==hideRoman) {
         db.slow=slow
         db.hideRoman=hideRoman
         save()
       }
     }
   },
   store:progressStore, content:CourseReader, progressIds, fresh, loadSession:id=>SessionPackages.load(id)
 })
}
function cleanup({retainClips=false}={}){
 microphone.clear()
 activePractice=undefined
 resumePackage=undefined
 Shelf.dismiss(false)
 leaveLesson(retainClips)
 studioView?.hide()
 nonce++
 storyPlayback++
 stopArrival()
 stopAudio()
 setStationNoise(false)
}
function nav(){
 if(page!=='curriculum' && location.hash.includes('/')) {
   try { history.replaceState(null,'','#'+tracks[selected].id) } catch {}
 }
 const n=due().length
 function classic(){
  $('nav').innerHTML=['learn','curriculum','review','progress'].map((x,i)=>`<button ${page===x?'aria-current="page"':''} data-page="${x}">${['Learn','Curriculum','Review','Progress'][i]}${i===2&&n?'<span class="badge">'+n+'</span>':''}</button>`).join('')
 }
 if(studioView)studioView.showNavigation({page,due:n},classic)
 else classic()
}
function topPage(){window.scrollTo(0,0);main.focus({preventScroll:true})}
function lessonLink(id) {
 try {
   const url=new URL(location.href)
   if (id) url.searchParams.set('lesson',id)
   else url.searchParams.delete('lesson')
   url.searchParams.delete('reference')
   url.hash=tracks[selected].id
   history.replaceState(null,'',url)
 } catch {}
}
function go(v,band=sceneLevel(db.current),reviewTrack=-1){
 cleanup();page=v;activeCard=null;revealed=false;level=band;filter=reviewTrack;nav()
 if (v!=='curriculum') lessonLink()
 const draw={learn:home,curriculum:map,review:review,progress:progress}
 draw[v]()
 topPage()
}
for (const type of ['focusin','pointerover']) {
 main.addEventListener(type,event=>{
   const id=event.target.closest('[data-warm-lesson]')?.dataset.warmLesson
   if(id)warmLesson(id)
 })
}
function showStudio(){
 return studioView?.show(main,page)
}
function home(){
 if(showStudio())return
 const t=tracks[selected]
 const order=scenes.map((_,i)=>i).filter(i=>sceneTrack(i)===selected && (selected===0 || scenes[i].ep!==1))
 main.innerHTML=switcher()+pilotStart()+`
 <div class="section"><div class="between"><h2>${t.heading}</h2><button class="link" onclick="go('curriculum')">Explore ${trackTime(t)}</button></div><p>${t.description}</p></div>
 <div class="grid">${order.map(i=>{
   const c=scenes[i],d=db.sessions[i],band=sceneLevel(i)
   return `<button class="tile i${band}" onclick="start(${i})"><span class="between"><span class="levelicon">${icon(c.icon)}</span><span class="tag">${levels[band]}</span></span><span class="cardtitle">${c.title2}</span><span style="color:var(--muted)">${c.role}</span><span class="meta">${d.step?'Resume':d.done?icon('check')+' Completed':icon('time')+' About '+studyTimes.sessions[c.ref]} &nbsp; · &nbsp; ${c.ref} / ${c.ep}</span></button>`
 }).join('')}</div>`
 if(studioView){
   const button=document.createElement('button')
   button.textContent='Open learner dashboard'
   button.addEventListener('click',()=>switchView('dashboard'))
   button.className='link dashboard-open'
   main.querySelector('.section .between').append(button)
 }
}

const totalHours=t=>t.hours.reduce((a,b)=>a+b,0).toLocaleString('en')
function trackTime(t) {
 const estimate = studyTimes.tracks[t.id]
 return estimate?.complete ? 'about '+estimate.time : totalHours(t)+' planned hours'
}
function intro(label,title,desc){return `<div class="intro"><div class="label">${label}</div><h1>${title}</h1><p>${desc}</p></div>`}
function addExample(ref,e,button){
 const id='ex-'+ref+'-'+e
 if(!db.cards[id]){
 const line=courseMap.byId.get(ref).module.episodes.find(ep=>ep.sourceSlot===e+1)
 const other=Object.keys(db.cards).find(k=>cardContent(k).text.replace(/\s/g,'')===line.example.replace(/\s/g,''))
 if(other){signal('This expression is already in your shared review deck.');return}
 db.cards[id]={stage:0,at:0}
 save();nav()
 if(button){button.textContent='In review deck';button.disabled=true}
 signal('Added to your review deck.')
 }
}
function episodeLink(id,i){
 const station=id==='B01' && !i
 const index=scenes.findIndex(s=>s.ref===id && s.ep===i+1)
 const practice=station ? `<button class="link" onclick="arrivalMenu()">Open ${arrivals.length} beginner sessions</button>`
   : index<0 ? '' : `<button class="link" onclick="start(${index})">Open voiced pilot</button>`
 const links=[...audioLessons.values()].filter(a=>
   station && arrivals.some(s=>s.id===a.practice) || index>=0 && a.practice===id)
 return practice+links.map(a=>
   ` <button class="link" data-warm-lesson="${a.id}" onclick="openLesson(true,'${a.id}')">${icon('audio')} ${a.title}</button>`).join('')
}
function timeGuide(estimate,target) {
 if (estimate?.complete) return 'About '+estimate.time
 return target+' h planned'+(estimate?' · About '+estimate.time+' available':'')
}
function moduleOutline(item) {
 const {module:a, theme, number, chapter} = item
 const badge = String(number).padStart(2,'0')
 const estimate = studyTimes.modules[a.id]
 const skills = {reading:'Reading', listening:'Listening', speaking:'Speaking', language:'Grammar & usage', script:'Script & literacy'}
 return `<details class="plan-module"><summary><span class="tag">${badge}</span>
   <span>${a.title}<small>${theme} · ${a.id}</small><small>${timeGuide(estimate,a.targetMinutes/60)}</small></span>
   ${icon('chev')}</summary>
   <div class="inside"><p>${a.story}</p>
   ${chapter!==undefined ? `<button class="link gap" onclick="openChapter(${chapter})">${icon('book')} Read this scene</button>` : ''}
   <div class="skills">${Object.entries(skills).map(([tag,label])=>`<p><strong>${label}</strong>${a[tag]}</p>`).join('')}</div>
   ${Foundations.links(foundationTopics[a.id])}
   ${a.episodes.map((e,position)=>{
     // Only the displayed episode number follows the current story order.
     const i = e.sourceSlot-1
     const saved = db.cards['ex-'+a.id+'-'+i]
     const time = studyTimes.episodes[e.id]
     return `<div class="ep" data-episode="${e.id}"><strong><small>${e.id===a.checkpointId?'Independent task':'Episode '+(position+1)} · ${timeGuide(time,e.targetMinutes/60)}</small>${e.title}</strong>
       <div><p>${e.task}</p>${episodeLink(a.id,i)}</div>
       <div class="row"><button class="iconbtn" aria-label="Listen to example" onclick="playExample('${a.id}',${i})">${icon('audio')}</button>
         <div><span class="jp" lang="ja">${e.example}</span><p class="small">${e.gloss}</p>
         ${Ways.button(a.id+'-'+(i+1))}
         <button data-review-id="ex-${a.id}-${i}" onclick="addExample('${a.id}',${i},this)" class="link gap" ${saved?'disabled>In review deck':'>Add to review'}</button></div>
       </div></div>`
   }).join('')}
   <div class="note"><b>Independent checkpoint</b>${a.checkpoint}</div></div></details>`
}

function outline(path, choice='') {
 let count=0
 const groups=path.arcs.map((arc,i)=>{
   const entries = arc.entries.filter(item=>!choice || choice==='arc-'+i || choice===item.theme)
   if (!entries.length) return ''
   count+=entries.length
   const heading = `<div class="story-heading">
     <div class="label">Story arc ${i+1}</div><h3>${arc.title}</h3><p>${arc.focus}</p></div>`
   return `<section>${heading}${entries.map(moduleOutline).join('')}</section>`
 }).join('')
 const status = choice ? `<p class="gap">Showing ${count} of ${path.items.length} modules · <button class="link" onclick="$('plan-filter').value='';filterPlan('');$('plan-filter').focus()">Show all</button></p>` : ''
 return status+groups
}

function filterPlan(choice) {
 stopAudio()
 $('plan-list').innerHTML=outline(courseMap.paths[selected][level],choice)
}

function planTools(path) {
 const themes=[...new Set(path.items.map(item=>item.theme))].sort()
 return `<div class="plan-tools">
   <label for="plan-filter">Explore by story or theme</label>
   <select id="plan-filter" onchange="filterPlan(this.value)">
     <option value="">All ${path.items.length} modules</option>
     <optgroup label="Story arcs">${path.arcs.map((arc,i)=>`<option value="arc-${i}">${i+1}. ${arc.title}</option>`).join('')}</optgroup>
     <optgroup label="Themes">${themes.map(name=>`<option>${name}</option>`).join('')}</optgroup>
   </select>
   ${level>0 ? `<details class="pace"><summary>Inside a typical ${path.moduleHours}-hour module ${icon('chev')}</summary>
      <div class="pace-list">${path.pace.map(([name,h])=>`<div class="between">${name}<b>${h} h</b></div>`).join('')}</div>
      <p>These estimates cover all five episodes. A lesson takes only part of an episode.</p>
    </details>` : ''}
 </div>`
}

function map() {
 const t=tracks[selected]
 try {
   const url=new URL(location.href)
   url.searchParams.delete('lesson')
   url.searchParams.delete('reference')
   url.hash=t.id+'/'+levels[level].toLowerCase()
   history.replaceState(null,'',url)
 } catch {}
 if(showStudio())return
 const paths=courseMap.paths[selected], path=paths[level]
 const count=paths.reduce((sum,p)=>sum+p.episodes,0)
 const modules=paths.reduce((sum,p)=>sum+p.items.length,0)
 const sample=scenes.findIndex(s=>s.trackId===t.id && s.levelIndex===level)
 const timed = studyTimes.levels[t.id+'-'+levels[level]]
 const duration = timed?.complete ? 'About '+timed.time : path.hours.toLocaleString('en')+' hours'
 const available = !timed?.complete && timed ? ' About '+timed.time+' of study is available at this level.' : ''
 const description=`Each module has five episodes. Study time includes practice and review.${available} Try what you’ve learnt in a new situation at the end.`
 main.innerHTML=switcher()+intro(`${trackTime(t)} · ${modules} modules · ${count} episodes`,t.long,description)+
 `<div class="tabs">${levels.map((a,i)=>`<button aria-pressed="${level===i}" class="${level===i?'on':''}" onclick="stopAudio();level=${i};map()">${a}</button>`).join('')}</div>
 <section class="mapintro between"><div><div class="label">${duration} · ${path.items.length} modules · ${path.episodes} episodes${timed?.complete?'':' planned'}</div>
 <h2 class="gap">${t.bands[level]}</h2><p>${t.goals[level]}</p></div>
 <button class="btn white" onclick="start(${sample})">${icon('play')} Try sample lesson</button></section>
 ${planTools(path)}
 <p class="small plan-info"><b>Ways to say it</b> · ${['Start by recognising what sounds familiar and what suits a first meeting.', 'Try each idea with a different listener. Notice how the relationship changes your choice of words.', 'Listen for changes in role, distance and intent. Try to explain the choice before checking the note.'][level]} Pilot lessons are playable. The other episodes are plans with examples you can hear and save for review.</p>
 <div id="plan-list">${outline(path)}</div>`
}
function start(i){
 cleanup();page='learn';idx=i;selected=sceneTrack(i);db.tracks[selected]=db.current=i;const d=db.sessions[i];step=d.step||0;variant=(d.visits||0)%2;rememberSession(scenes[i].sessionId??courseMap.aliases['session:'+scenes[i].ref]);lessonLink(scenes[i].ref);nav();move(step)
}
function addLessonCards(){
 const s=scenes[idx]
 s.cards.forEach(([prompt,t],j)=>{
  const prev=Object.keys(db.cards).find(k=>cardContent(k).text.replace(/\s/g,'')===t.replace(/\s/g,''))
  if(!prev)db.cards[idx+'-'+j]={stage:0,at:0}
 })
}
function move(n){
 cleanup();step=n;show=follow=answer=false;feedback='';const d=db.sessions[idx];d.step=n
 if(n===0){d.attempt={}}if(n===4){d.done=true;d.visits=(d.visits||0)+1;d.step=0;addLessonCards()}
 save();nav();lesson();topPage()
}

function pilotSummary(d){
 return d.spoke==='independent'?'You reported completing both turns on your own.':d.spoke==='supported'?'You practised with support. Try both turns again later with the model hidden.':'You saved speaking for later. Repeat this scene when you can speak aloud.'
}
function pilotActivity(s,d,phrase,reply) {
 if(step===0) return {
  kind:'expression',speaker:actor('phrase'),phrase,about:s.about,romaji:s.romaji,
  notice:s.notice,ways:practiceReferences([],Ways.pilotKey(s))
 }
 if(step===1||step===2){
  const q=step===1?s.read:s.listen
  return {kind:'quiz',question:{q:q.q,context:q.context,opts:q.opts,ja:q.ja,lines:q.text?.split('<br>')},
    reply:step===2?reply:undefined}
 }
 if(step===3)return {kind:'speaking',prompt:s.speak,model:slotId(idx,'answer')}
 return {kind:'complete',summary:pilotSummary(d),checkpoint:curriculum.find(a=>a.id===s.ref).checkpoint}
}
function lesson(){
 const s=scenes[idx],d=db.sessions[idx]
 const {phrase,listen:reply}=lessonAudio[s.ref]
 if(step===0)lessonPlayer.warm([phrase])
 if(step===2)lessonPlayer.warm([slotId(idx,'listen')])
 if(step===3)lessonPlayer.warm(['reply','answer','last'].map(slot=>slotId(idx,slot)))
 function ready(){
  if(step===0 || step===2 || step===3) lessonGuide = WordGuide.practice(main.querySelector('.lesson'))
 }
 if(studioView?.enabled && renderPractice('pilot',{
  level:levels[sceneLevel(idx)],ref:s.ref,episode:s.ep,title:s.title,subtitle:s.title2,step,
  links:practiceReferences(pilotTopics[s.ref]),activity:pilotActivity(s,d,phrase,reply),
  leave:()=>go('learn'),review:()=>go('review'),move,play:speakSlot,listen,markTranscript,
  choose:gradeChoice,focusAnswer,record:recordClip,markModel,turn:pilotTurn,hearReply,
  compare:scrollComparison,rate:rateSpeech
 },ready,lesson))return
 let html=''
 if(step===0)html=`<div class="label">Meet the expression · ${actor('phrase')}</div><h2>${s.title2}</h2><p>${s.about}</p>
 <div class="sample">${WordGuide.pair(phrase,{furigana:true})}<div class="audio"><button class="btn" onclick="speakSlot('phrase')">${icon('audio')} Listen</button><button class="btn outline" onclick="speakSlot('phrase',true)">Slow</button>${s.romaji?`<button class="link" onclick="this.nextElementSibling.hidden=!this.nextElementSibling.hidden">Rōmaji</button><span hidden>${s.romaji}</span>`:''}</div>${WordGuide.controls()}</div>
 ${Ways.button(Ways.pilotKey(s))}
 <p>${s.notice}</p><div class="actions"><button class="btn hot" onclick="move(1)">Try reading</button></div>`
 if(step===1||step===2){
 const isL=step===2,q=isL?s.listen:s.read
 html=`<div class="label">${isL?'Listening':'Reading'}</div><h2>${q.q}</h2><p>${q.context}</p>
 ${q.text?`<div class="jp sample" lang="ja">${q.text}</div>`:''}
 ${isL?`<div class="audio"><button class="btn" onclick="listen(false)">${icon('audio')} Play reply</button><button class="btn outline" onclick="listen(true)">Slow</button><button class="link" onclick="transcript()">Show transcript</button></div>
 <div id="transcript" class="sample" hidden>
   ${WordGuide.pair(reply,{optional:true})}${WordGuide.controls(true)}
 </div>`:''}
 <div id="answers">${q.opts.map((o,i)=>`<button class="choice" onclick="choose(${i})"><span class="letter">${'ABC'[i]}</span><span ${q.ja?'class="jp" lang="ja"':''}>${o}</span></button>`).join('')}</div>
 <div id="feedback" aria-live="polite"></div>`
 }
 if(step===3)html=`<div class="label">Speaking · Two turns</div><h2>Talk it through</h2><p>${s.speak}</p>
 <div class="tools"><button id="record" class="btn outline" onclick="recordClip()">${icon('mic')} Record myself</button><button class="link" onclick="showModel()">See one possible answer</button></div><div id="clip"></div><p class="small gap">Say it aloud or record up to 45 seconds. Recording is optional and stays in this tab.</p>
 <div id="model" hidden class="sample">${WordGuide.pair(slotId(idx,'answer'),{optional:true})}<button class="link gap" onclick="speakSlot('answer')">${icon('audio')} Listen to the model</button></div>
 <div class="actions" id="turn"><button class="btn hot" onclick="nextTurn()">Hear the reply</button></div><div id="reply"></div>${WordGuide.controls(true)}`
 if(step===4)html=`<div class="label">${icon('check')} Pilot complete</div><h2>${s.title2}</h2><p>${pilotSummary(d)}</p><div class="note stack"><b>Next time, change the situation</b>${curriculum.find(a=>a.id===s.ref).checkpoint}</div><p class="gap">Three expressions from this lesson are in your review deck.</p><div class="actions"><button class="link" onclick="go('learn')">All lessons</button><button class="btn hot" onclick="go('review')">Review expressions</button></div>`
 main.innerHTML=`<section class="narrow"><div class="lessonbar"><div class="between"><div><div class="label">${levels[sceneLevel(idx)]} · ${s.ref} / ${s.ep}</div><h2>${s.title}</h2></div><button class="iconbtn" aria-label="Exit lesson" onclick="go('learn')">${icon('close')}</button></div><div class="steps">${Array.from({length:4},(_,i)=>`<span class="${i<step?'done':i===step?'current':''}"></span>`).join('')}</div></div><div class="box lesson">${html}${Foundations.links(pilotTopics[s.ref])}</div>${step>0&&step<4?`<button class="link stack" onclick="move(${step-1})">Previous step</button>`:''}</section>`
 ready()
}
function listen(slow){const n=nonce;speakSlot('listen',slow,()=>{if(n===nonce){db.sessions[idx].attempt.heard=true;save()}})}
function markTranscript(){db.sessions[idx].attempt.text=true;save()}
function transcript(){$('transcript').hidden=false;markTranscript()}
function gradeChoice(i){
 const d=db.sessions[idx],a=d.attempt,tag=step===1?'read':'listen',q=scenes[idx][tag],yes=q.correct===i
 if(a[tag]===undefined){a[tag]=yes;d[tag]=step===2&&a.text?'Transcript used':step===2&&!a.heard?'No audio evidence':yes?'First try':'Retried';save()}
 return {correct:yes,message:yes?q.explain:q.hint||[['Look for the two characters 青羽.','Listen for はい or いいえ.'],['Match the time as well as the city.','Listen for the number before に.'],['Allow time to clean up and walk.','Listen for the qualification at the very end.']][idx][step-1]}
}
function focusAnswer(){
 const next=$('feedback').querySelector('button') || $('answers').querySelector('button:enabled')
 next?.focus({preventScroll:true})
 $('feedback').scrollIntoView({block:'nearest'})
 next?.scrollIntoView({block:'nearest'})
}
function choose(i){
 const {correct,message}=gradeChoice(i)
 if(correct&&step===2)$('transcript').hidden=false
 const btns=[...$('answers').children];btns[i].classList.add(correct?'right':'wrong')
 btns[i].disabled=true
 if(correct)btns.forEach(b=>b.disabled=true)
 $('feedback').innerHTML=correct
  ? `<div class="feedback yes"><b>That’s right.</b> ${message}</div><div class="actions"><button class="btn hot" onclick="move(${step+1})">${step===1?'Try listening':'Practise speaking'}</button></div>`
  : `<div class="feedback">Try again. ${message}</div>`
 focusAnswer()
}
function markModel(){db.sessions[idx].attempt.model=true;save()}
function showModel(){$('model').hidden=false;markModel()}
function turnData(){const s=scenes[idx];return variant&&s.alt?{...s,...s.alt}:s}
function pilotTurn(swap){
 if(swap)variant=1-variant
 const s=turnData()
 return {speaker:actor('reply'),clip:slotId(idx,'reply'),follow:s.follow,alternate:!!s.alt,
   example:slotId(idx,'last'),criteria:s.criteria}
}
function nextTurn(){
 const s=turnData()
 $('turn').hidden=true;$('turn').style.display='none'
 $('reply').innerHTML=`<div class="divider"></div><h3>Your second turn</h3><p class="label">${actor('reply')}</p><div class="sample">${WordGuide.pair(slotId(idx,'reply'),{optional:true})}<button class="link gap" onclick="speakSlot('reply')">${icon('audio')} Replay</button></div><p>${s.follow}</p><div class="actions"><button class="btn" onclick="compare()">Compare and self-assess</button></div>${s.alt?'<button class="link gap" onclick="variant=1-variant;nextTurn()">Try a different reply</button>':''}<div id="compare"></div>`
 hearReply()
}
function hearReply(){
 speakSlot('reply');$('reply').scrollIntoView({block:'nearest'})
}
function compare(){
 const s=turnData()
 $('compare').innerHTML=`<div class="sample">${WordGuide.pair(slotId(idx,'last'),{context:s.ref})}<button class="link gap" onclick="speakSlot('last')">${icon('audio')} Hear example</button></div><h3>How did you do?</h3><ul class="checklist">${s.criteria.map(x=>'<li>'+x+'</li>').join('')}</ul><p class="small">Different wording is fine. Choose the option that matches your attempt.</p><div class="tools"><button class="btn" onclick="rateSpeech('independent')">On my own</button><button class="btn outline" onclick="rateSpeech('supported')">With help</button><button class="link" onclick="rateSpeech('later')">Practise later</button></div>`
 scrollComparison()
}
function scrollComparison(){
 $('compare').scrollIntoView({block:'nearest'})
}
function rateSpeech(v){const d=db.sessions[idx];d.spoke=v;d.model=!!d.attempt.model;move(4)}
function recordClip(){return microphone.toggle()}
function renderRecording(state){
 const render=studioView?.renderRecording
 if(render)return render(state)
 const {phase,url,message}=state
 const button=$('record'),clip=$('clip')
 button.disabled=phase==='requesting'||phase==='stopping'
 button.setAttribute('aria-live','polite')
 if(phase==='idle')button.innerHTML=icon('mic')+(url?' Record again':' Record myself')
 else button.textContent=phase==='requesting'?'Waiting for microphone…':phase==='stopping'?'Finishing recording…':'Stop recording'
 let audio=clip.querySelector('audio')
 if(url){
  if(!audio){
   audio=document.createElement('audio')
   audio.controls=true
   audio.setAttribute('aria-label','Your recording')
   clip.append(audio)
  }
  if(audio.src!==url)audio.src=url
  audio.hidden=phase!=='idle'
 }
 clip.querySelector('[role=status]')?.remove()
 if(message){
  const status=document.createElement('p')
  status.className='gap'
  status.setAttribute('role','status')
  status.textContent=message
  clip.append(status)
 }
}
function cardContent(id){
 if(id.startsWith('way:'))return Ways.card(id)
 if(id.startsWith('fd:'))return Foundations.card(id)
 const bits=id.split('-')
 if(bits[0]==='intro'){
   const item=arrivals[Number(bits[1])], card=item.cards[Number(bits[2])], line=item.lines[card.line]
   return {track:0,ref:item.id,title:item.title,level:levels[0],prompt:card.prompt,text:line.ja,clip:line.clip}
 }
 if(bits[0]==='line')return getStoryCard(Number(bits[1]),Number(bits[2]))
 if(bits[0]==='ex'){
  return Ways.card('way:'+bits[1]+'-'+(Number(bits[2])+1)+':0')
 }
 const [i,j]=bits.map(Number),s=scenes[i],c=s.cards[j]
 return {track:sceneTrack(i),clip:lessonAudio[s.ref]["card"+j],ref:s.ref,title:s.title,level:levels[sceneLevel(i)],prompt:c[0],text:c[1],voice:c[2]||c[1]}
}
const gaps=Learning.intervals
function cardsFor(t=-1){return Object.keys(db.cards).filter(k=>t<0||cardContent(k).track===t)}
function due(t=-1){return cardsFor(t).filter(k=>db.cards[k].at<=Date.now()).sort((a,b)=>db.cards[a].at-db.cards[b].at)}
function reviewSnapshot(){
 // Resolve each due card once so all six counts share a clock, even on a large deck.
 const now=Date.now(), list=[]
 const filters=['All tracks','Aobane','Anime & gaming','Snow partners','Love','Foundations']
   .map((label,i)=>({id:i-1,label,due:0}))
 let total=0,first=Infinity
 for(const [id,entry] of Object.entries(db.cards)){
   const owner=cardContent(id).track
   const included=filter===-1 || filter===owner
   if(included){total++;first=Math.min(first,entry.at)}
   if(entry.at>now)continue
   filters[0].due++
   filters[owner+1].due++
   if(included)list.push(id)
 }
 list.sort((a,b)=>db.cards[a].at-db.cards[b].at)
 let card
 if(!list.length)lessonPlayer.clear()
 else{
   activeCard=list.includes(activeCard)?activeCard:list[0]
   const c=cardContent(activeCard)
   const stage=Math.max(0,Math.min(gaps.length-1,db.cards[activeCard].stage|0))
   card={...c,id:activeCard,track:c.track===4?'Foundations':tracks[c.track].title,
     due:list.length,interval:gaps[stage]}
   lessonPlayer.warm([c.clip])
 }
 const next=total && !card?new Date(first).toLocaleString('en-AU',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''
 return {filter,filters,total,foundations:filter===4,card,next,revealed}
}
function review(){
 if(showStudio())return
 const {filters,total,card:c,next}=reviewSnapshot()
 let html=intro('Spaced repetition','Review expressions','Say the Japanese aloud before revealing the model. Each rating sets the next review time.')
 html+=`<div class="tabs filters">${filters.map(({label,id,due})=>`<button class="${filter===id?'on':''}" onclick="filter=${id};activeCard=null;revealed=false;review()" aria-pressed="${filter===id}">${label} · ${due}</button>`).join('')}</div>`
 if(!c && filter===4) {
 html+=`<div class="box"><h2>${total?'All caught up':'Build a Foundations deck'}</h2><p class="gap">${total?'Your next review here is due '+next+'.':'Use + beside a word or phrase to add it to Review.'}</p><div class="tools"><button class="btn" onclick="Shelf.open('topics',this)">Explore Foundations</button></div></div>`
 }else if(!c){
 html+=`<div class="box"><h2>${total?'All caught up':'Build your first deck'}</h2><p class="gap">${total?'Your next review here is due '+next+'.':'Complete a pilot lesson or save any example from the curriculum.'}</p><div class="tools"><button class="btn hot" onclick="start(${filter<0?db.current:db.tracks[filter]})">${total?'Practise a lesson':'Start lesson'}</button><button class="link" onclick="if(filter>=0){selected=filter;db.current=db.tracks[filter]};go('curriculum')">Browse examples</button></div></div>`
 }else{
 const interval=c.interval
 html+=`<div class="box"><div class="between"><span class="tag">${c.track} · ${c.ref}</span><b>${c.due} due</b></div><div class="flash"><div class="label center">${c.level} · ${c.title}</div><p>${c.prompt}</p>
 ${revealed?`<div class="jp gap" lang="ja">${c.text}</div>${c.style?`<b class="small">${c.style}</b><br>`:''}${c.reading && c.reading!==c.text?`<span lang="ja">${c.reading}</span><br>`:''}<button class="link gap" onclick="playCard(cardContent(activeCard))">${icon('audio')} Listen</button>${c.note?`<p class="small gap">${c.note}</p>`:''}`:`<button class="btn stack" onclick="revealed=true;review()">Reveal answer</button>`}</div>
 ${revealed?`<p class="center">How easily did you recall it?</p><div class="rating"><button class="btn outline" onclick="grade(0)">Again<small>10 min</small></button><button class="btn outline" onclick="grade(1)">Hard<small>1 day</small></button><button class="btn" onclick="grade(2)">Good<small>${interval} day${interval>1?'s':''}</small></button></div>`:''}</div>`
 }
 main.innerHTML='<section class="narrow">'+html+'</section>'
}
function grade(g) {
 if (!revealed || !activeCard) return
 stopAudio()
 const slot=activeCard
 revealed=false;activeCard=null
 sessionProgress.grade(slot,g)
 nav();review()
}
function progress(){
 if(showStudio())return
 const list=practiceLog()
 const n=list.filter(x=>x.session.done).length
 main.innerHTML=switcher()+intro('Practice log',tracks[selected].long,'Speaking is self-assessed. Your deck has '+db.history+' review attempt'+(db.history===1?'':'s')+' across all tracks.')+
 `<div class="grid">${[[n+' / '+list.length,'Pilots completed'],[cardsFor(selected).length,'Expressions in this track'],[due(selected).length,'Cards due in this track']].map(m=>`<div class="box" style="margin:0"><div class="metric">${m[0]}</div><p>${m[1]}</p></div>`).join('')}</div>
 <div class="box">${list.map(({title,ref,level,session:d,open})=>`<div class="line between"><div><div class="label">${ref} · ${levels[level]}</div><h3>${title}</h3><p class="gap"><b>Reading</b> · ${d.read||'No attempt'} &nbsp; <b>Listening</b> · ${d.listen||'No attempt'}<br><b>Speaking</b> · ${({independent:'Self-rated independent',supported:'With help',later:'Deferred'})[d.spoke]||'No attempt'}</p></div><button class="btn outline" onclick="${open}">${d.inProgress||d.step?'Resume':d.done?'Replay':'Start'}</button></div>`).join('')}</div>
 ${Ways.progress(selected)}
 ${Foundations.progress()}
 <div class="tools"><button class="btn" onclick="go('review',level,selected)">Review this track</button>
 ${progressStore.recovery?`<button class="link" aria-haspopup="dialog" onclick="manageLearner('profile')">Learner profile</button>
 <button class="link" aria-haspopup="dialog" onclick="manageLearner('recovery')">Restore progress</button>`:''}
 <button class="link" aria-haspopup="dialog" onclick="confirmReset()">Reset Japanese progress</button></div>`
}

function confirmReset(){
 showCourseDialog({kind:'reset',confirm:resetPractice,close:closeCourseDialog},()=>
   `<h2>Clear this device?</h2><p>Remove reading progress, pilot lesson history and scheduled reviews for all four tracks stored in this browser.</p>
   <div class="actions"><button class="link" onclick="closeCourseDialog()">Cancel</button><button class="btn hot" onclick="resetPractice()">Clear practice data</button></div>`)
}
function resetPractice(){
 db=fresh()
 selected=0
 roleMode=''
 try{history.replaceState(null,'','#core')}catch{}
 save(true)
 closeCourseDialog()
 go('progress')
}
let restoreStudio=false, restoreLesson, restorePractice, restoreReader, restorePackage
window.addEventListener('pagehide',()=>{
 if(courseDialog.open){closeCourseDialog();releaseDialog()}
 restorePackage=resumePackage
 restoreReader=studioView?.reading
 restorePractice=activePractice?.draw
 restoreLesson=currentAudioLesson?.id
 restoreStudio=!!studioView?.visible
 cleanup()
})
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return
 refreshStatus()
 if(restorePackage)return restorePackage()
 if(restoreReader)return renderReader()
 if(restorePractice)return restorePractice()
 if(restoreLesson)return openLesson(false,restoreLesson)
 if(restoreStudio)return ({learn:home,curriculum:map,progress,review})[page]()
 if(main.querySelector('.arrival[data-session] .wg-scope, .arrival.wg-scope'))openArrival(arrivals.findIndex(s=>s.id===main.querySelector('.arrival').dataset.session))
 else if(main.querySelector('.lesson.wg-scope'))lesson()
})
if(!studioView?.enabled){
 $('course-name').textContent=courseName
 $('course-name').lang=course.language
}
// The raw authoring preview can still run without the compiled bridge.
function previewLink(){
 const params = new URLSearchParams(location.search)
 const key = params.get('lesson')
 const reference = params.get('reference')
 const session = courseMap.aliases['lesson:'+key] || courseMap.aliases['session:'+key] || key
 const arrival = arrivals.findIndex(s=>s.sessionId===session)
 const audio = audioLessons.get(key) || [...audioLessons.values()].find(a=>courseMap.aliases['lesson:'+a.id]===key)
 const pilot = scenes.findIndex(s=>s.ref===key || courseMap.aliases['session:'+s.ref]===session)
 const packageId = audio?.sessionId || (arrivals[arrival]?.kind==='sequence' && session)
 const kind=audio?'audio':arrival>=0?'arrival':pilot>=0?'pilot':'home'
 const valid=reference==='topics'||Foundations.sheets.has(reference)||(reference?.startsWith('ways:')&&Ways.entries.has(reference.slice(5)))
 return {kind,id:audio?.id,index:arrival>=0?arrival:pilot,packageId,reference:valid?reference:undefined}
}
function openCourseLink(route=globalThis.LearningShell?.resolveCourseLink(location.search,CourseReader) ?? previewLink()) {
 const {packageId,reference}=route
 if(packageId && !SessionPackages.has(packageId))return loadSession(packageId,()=>openCourseLink(route))
 if(route.kind==='audio')return openLesson(false,route.id,openReference)
 if(route.kind==='arrival')openArrival(route.index)
 else if(route.kind==='pilot')start(route.index)
 else if(linkedLevel>=0)go('curriculum',linkedLevel)
 else go('learn')
 if(activePractice?.pending)activePractice.afterReady=openReference
 else openReference()
 function openReference() {
  if(reference)Shelf.open(reference,main)
 }
}
const startLearningCourse=()=>{
 save()
 openCourseLink()
}
// Standalone catalogue consumers load the scripts without the site bootstrap.
if(typeof bootCourse==='undefined')startLearningCourse()
