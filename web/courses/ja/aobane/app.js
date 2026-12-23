if (document.getElementById('reload-course')?.id === 'reload-course') throw Error('Course startup expired')
const $=x=>document.getElementById(x), main=$('app')
// Use the same generated course map as production and the dashboard.
for (const scene of scenes) {
 const entry=courseMap.byId.get(scene.moduleId)
 scene.trackId=tracks[entry.track].id
 scene.levelIndex=entry.band
}
let guestSettings = progressStore.study ? progressStore.settings : LearningShell.guestLanguage(course.language)
function applyReadingAid() {
 document.documentElement.classList.toggle('plain-reading',guestSettings?.readingAid==='none')
}
if(guestSettings)applyReadingAid()
const fresh = () => ({current:0, tracks:tracks.map(t=>scenes.findIndex(s=>s.trackId===t.id)), readChapters:{}, arrivals:{},
  sessions:scenes.map(()=>({})), cards:{}, slow:guestSettings?.speechSpeed==='slow',
  ...(guestSettings ? {hideRoman:guestSettings.readingAid!=='romaji'} : {}), history:0})
const progressIds=ProgressIds.create({aliases:courseMap.aliases,scenes,arrivals,chapters,tracks,legacySlots,audioLessons})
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
function practiceLog() {
  const entries = []
  for (const s of arrivals) {
    const {track,band} = courseMap.byId.get(s.moduleId)
    if (track===selected) entries.push({title:s.title,ref:s.id,level:band,session:db.arrivals[s.id]||{}})
  }
  for (const i of scenes.map((_,i)=>i).filter(i=>sceneTrack(i)===selected).sort((a,b)=>sceneLevel(a)-sceneLevel(b)||scenes[a].ep-scenes[b].ep)) {
    entries.push({title:scenes[i].title2,ref:scenes[i].ref,level:sceneLevel(i),session:db.sessions[i]})
  }
  return entries
}

db.tracks??=[]
tracks.forEach((track,t)=>db.tracks[t]??=scenes.findIndex(s=>s.trackId===track.id))
db.readChapters??={}
while(db.sessions.length<scenes.length)db.sessions.push({})
let selected=sceneTrack(db.current),variant=0,filter=-1
function fromLink(){
 const {track,level}=LearningShell.resolveTrack(location.hash,CourseReader)
 if(track>=0){selected=track;db.current=db.tracks[track]}
 return level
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

function rememberSession(id){
 if(!id)return
 db.lastSession??={}
 db.lastSession[tracks[selected].id]=id
}
const saveLabels={
 account:'Account study · See sync status above',
 device:'Progress saved on this device',
 saving:'Saving on this device…',
 local:'Saved in this browser · activity journal pending',
 conflict:'Conflicting saves · local copies preserved · session only',
 protected:'Session only · original progress preserved',
 temporary:'Session only · storage unavailable'
}
let savedMessage='', noticeMessage='', noticeTimer
function reportStatus(){
 studioView.showStatus({saved:savedMessage,notice:noticeMessage})
}
function saveState(){
 const health=progressStore.health
 if(health==='conflict')return 'conflict'
 if(health==='invalid'||!progressIds.canSave(db))return 'protected'
 if(health==='unavailable'||!persistent)return 'temporary'
 if(progressStore.study)return 'account'
 if(health==='opening')return 'saving'
 if(health==='local-only')return 'local'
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
 if(changed||afterSave)studioView.refresh()
}
function save(action,reset=false){
 persistent=progressIds.canSave(db) && (reset===true && progressStore.reset
   ? progressStore.reset(progressIds.snapshot(db))
   : progressStore.save(progressIds.snapshot(db),action ? [action] : []))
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
let page='learn', level=0,step=0,idx=0,activeCard=null,revealed=false,nonce=0
function pronounce(t){return t.replaceAll('snow.deal','スノーディール').replaceAll('何話','なんわ').replaceAll('１話','いちわ').replaceAll('２話','にわ').replaceAll('３話','さんわ').replaceAll('青羽行き','あおばねゆき').replaceAll('青羽','あおばね').replaceAll('桜台行き','さくらだいゆき').replaceAll('金沢行き','かなざわゆき').replaceAll('上演日','じょうえんび')}
const voice=()=>window.speechSynthesis?.getVoices().find(v=>v.lang.startsWith('ja'))
let voiceMessage='This browser has no Japanese voice. Use the transcript or enable Japanese speech on your device.'
function unavailable(){
 if(Shelf.message("This device has no Japanese voice for this item. You can still use the printed reading."))return
 if(storyPlaying)stopLines()
 audioWarning(voiceMessage)
}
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
// A close event is queued, so an immediate reopen can precede the old event.
const courseDialog = $('modal')
let dialogView
function releaseDialog(){
 dialogView?.destroy()
 dialogView=undefined
 courseDialog.replaceChildren()
}
function showCourseDialog(model){
 releaseDialog()
 courseDialog.setAttribute('aria-label',model.kind==='audio'?'Audio settings':'Clear this device?')
 dialogView=studioView.openDialog(courseDialog,model)
 courseDialog.showModal()
}
function closeCourseDialog(){courseDialog.close()}
courseDialog.addEventListener('close',()=>{
 if(courseDialog.open)return
 stopAudio()
 releaseDialog()
})
function audioWarning(message){
 if(courseDialog.open && dialogView)dialogView.warn(message)
 else signal(message)
}
function sampleVoice(clip){
 audioWarning('')
 playRecorded(clip)
}
function setExampleSpeed(slow){db.slow=slow;save()}
function settings(){
 // Invalidate the next scheduled line as well as stopping the current clip.
 if(storyPlaying)stopLines()
 else stopAudio()
 lessonDeck?.pause()
 const clips=Object.keys(recordings)
 const samples=Object.entries(cast).map(([key,actor])=>({
   name:actor.name,clip:clips.find(id=>recordings[id].speaker===key)
 }))
 const example={name:'Ren',clip:'intro-0'}
 showCourseDialog({
   kind:'audio',language:course.languageName,slow:db.slow,samples,example,
   play:sampleVoice,setSlow:setExampleSpeed,close:closeCourseDialog
 })
}

const courseName='青羽 · '+course.languageName
const studioView = LearningShell.connect({
 courseName,settings,trackChanged,reference:(topic,trigger)=>Shelf.open(topic,trigger),
 course, catalog:progressStore.study ? [course] : catalog, content:CourseReader, times:studyTimes.sessions,
 selected:()=>selected, progress:()=>db, bookmark:savedLesson,
 duration:lesson=>lesson.short?lessonLength(lesson.chapters):lessonDuration(lesson),
 clock:lessonClock, mediaURL:Learning.mediaURL, warmLesson, openLesson, openArrival, start,
 chooseTrack:index=>chooseTrack(index,false), go, openOutline, openChapter:readChapter, read:()=>openChapter(nextChapter()),
 status(){const state=saveState();return state==='protected'?'temporary':state},
 accountTools:progressStore.study && progressStore.words ? {
   accountKey:progressStore.accountKey, preferences:progressStore.preferences,
   evidence:progressStore.evidence, words:progressStore.words, wordAudio:WordGuide.wordAudio,
   openReference(topic){
     if(!CourseReader.sheets.has(topic))return false
     Shelf.open(topic,main)
     return true
   }
 } : undefined,
 guestTools:progressStore.study ? undefined : {
   async evidence(){
     try {
       const {events,baseline}=await progressStore.syncSource()
       return {events,baseline}
     }catch{return undefined}
   },
   wordAudio:WordGuide.wordAudio,
   conversationClip:id=>Object.hasOwn(recordings,id) ? Learning.mediaURL(course.root+'audio/'+id+'.mp3') : undefined,
   conversationMic:createMicrophone
 },
 backup:progressStore.backup?.bind(progressStore),
 manage:progressStore.recovery && manageLearner,
 changeCourse(id){
   if(progressStore.study || !catalog.some(entry=>entry.id===id))return
   const next=new URL(location.href)
   next.search=LearningShell.courseLink(catalog,id)
   next.hash=''
   location.assign(next)
 }
}, currentStudioPage)
function manageLearner(panel,autoStudy=false) {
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
   store:progressStore, content:CourseReader, progressIds, fresh, cardText:slot=>cardContent(slot).text,
   loadSession:id=>SessionPackages.load(id)
 }, autoStudy)
}
function cleanup({retainClips=false}={}){
 microphone.clear()
 activePractice=undefined
 resumePackage=undefined
 Shelf.dismiss(false)
 leaveLesson(retainClips)
 studioView.hide()
 nonce++
 storyPlayback++
 storyPlaying=false
 stopArrival()
 stopAudio()
 setStationNoise(false)
}
function nav(){
 if(page!=='curriculum' && location.hash.includes('/')) {
   try { history.replaceState(null,'','#'+tracks[selected].id) } catch {}
 }
 studioView.showNavigation({page,due:due().length})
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
function readChapter(index) {
 if(!Number.isInteger(index) || !chapters[index])return
 const {track}=courseMap.byId.get(chapters[index].id)
 if(selected!==track)chooseTrack(track,false)
 lessonLink()
 openChapter(index)
}
function openOutline(moduleId,episodeId) {
 const item=courseMap.byId.get(moduleId)
 if(!item || (episodeId!==undefined && !item.module.episodes.some(e=>e.id===episodeId)))return
 if(selected!==item.track)chooseTrack(item.track,false)
 go('curriculum',item.band,-1,{moduleId,episodeId})
}
function go(v,band=sceneLevel(db.current),reviewTrack=-1,outline){
 pausedReviews=new Set()
 cleanup();page=v;activeCard=null;revealed=false;level=band;filter=reviewTrack;nav()
 if (v!=='curriculum') lessonLink()
 if(v==='curriculum')map(outline)
 else showStudio()
 topPage()
}
for (const type of ['focusin','pointerover']) {
 main.addEventListener(type,event=>{
   const id=event.target.closest('[data-warm-lesson]')?.dataset.warmLesson
   if(id)warmLesson(id)
 })
}
function showStudio(){studioView.show(main,page)}

const totalHours=t=>t.hours.reduce((a,b)=>a+b,0).toLocaleString('en')
function trackTime(t) {
 const estimate = studyTimes.tracks[t.id]
 return estimate?.complete ? 'about '+estimate.time : totalHours(t)+' planned hours'
}
function addExample(ref,e){
 const id='ex-'+ref+'-'+e
 if(db.cards[id])return
 const line=courseMap.byId.get(ref).module.episodes.find(ep=>ep.sourceSlot===e+1)
 const text=line.example.replace(/\s/g,'')
 if(Object.keys(db.cards).some(k=>cardContent(k).text.replace(/\s/g,'')===text)){
  signal('This expression is already in your shared review deck.')
  return
 }
 db.cards[id]={stage:0,at:0}
 save();nav()
 signal('Added to your review deck.')
}

let outlineTarget
function map(target) {
 outlineTarget=target
 const t=tracks[selected]
 try {
   const url=new URL(location.href)
   url.searchParams.delete('lesson')
   url.searchParams.delete('reference')
   url.hash=t.id+'/'+levels[level].toLowerCase()
   history.replaceState(null,'',url)
 } catch {}
 showStudio()
}

function start(i){
 cleanup();page='learn';idx=i;selected=sceneTrack(i);db.tracks[selected]=db.current=i;const d=db.sessions[i];step=d.step||0;variant=(d.visits||0)%2;rememberSession(scenes[i].sessionId);lessonLink(scenes[i].ref);nav();move(step)
}
function addLessonCards(){
 const s=scenes[idx]
 s.cards.forEach(([prompt,t],j)=>{
  const prev=Object.keys(db.cards).find(k=>cardContent(k).text.replace(/\s/g,'')===t.replace(/\s/g,''))
  if(!prev)db.cards[idx+'-'+j]={stage:0,at:0}
 })
}
function move(n,action){
 cleanup()
 step=n
 const d=db.sessions[idx]
 d.step=n
 if(n===0){d.attempt={}}if(n===4){d.done=true;d.visits=(d.visits||0)+1;d.step=0;addLessonCards()}
 save(action);nav();lesson()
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
 return {kind:'complete',summary:pilotSummary(d),checkpoint:courseMap.byId.get(s.moduleId).module.checkpoint,
  next:followingActivity(s)}
}
function lesson(){
 const s=scenes[idx],d=db.sessions[idx]
 const {phrase,listen:reply}=lessonAudio[s.ref]
 const audio=[...audioLessons.values()].find(lesson=>lesson.practice===s.ref && !lesson.short)
 if(step===0)lessonPlayer.warm([phrase])
 if(step===2)lessonPlayer.warm([slotId(idx,'listen')])
 if(step===3)lessonPlayer.warm(['reply','answer','last'].map(slot=>slotId(idx,slot)))
 renderPractice('pilot',{
  level:levels[sceneLevel(idx)],ref:s.moduleId,context:s.audioRef ?? s.ref,episode:s.ep,title:s.title,subtitle:s.title2,step,
  audio:audio ? {label:lessonLabel(audio.id),open:()=>openLesson(true,audio.id)} : undefined,
  links:practiceReferences(pilotTopics[s.ref]),activity:pilotActivity(s,d,phrase,reply),
  leave:()=>go('learn'),review:()=>go('review'),move,play:speakSlot,listen,markTranscript,
  choose:gradeChoice,record:recordClip,markModel,turn:pilotTurn,rate:rateSpeech
 },undefined,lesson)
}
function listen(slow){const n=nonce;speakSlot('listen',slow,()=>{if(n===nonce){db.sessions[idx].attempt.heard=true;save()}})}
// The original short exercises have one fixed activity per skill. Longer
// sequences carry authored activity IDs, independent of their display order.
function practiceAttempt(session,skillId,result,turnId){
 return {type:'attempt',sessionId:session.sessionId,activityId:skillId,skillId,
   ...(turnId ? {turnId} : {}),outcome:result==='later'?'ungraded':result}
}
function practiceHelp(session,activityId,source,turnId){
 return {type:'help',sessionId:session.sessionId,activityId,source,...(turnId ? {turnId} : {})}
}
function markTranscript(){
 const a=db.sessions[idx].attempt
 if(a.text)return
 a.text=true
 save(practiceHelp(scenes[idx],'listen','transcript'))
}
function gradeChoice(i){
 const d=db.sessions[idx],a=d.attempt,tag=step===1?'read':'listen',q=scenes[idx][tag],yes=q.correct===i
 const assisted=a[tag]===false || (step===2 && a.text)
 if(a[tag]===undefined){
  a[tag]=yes
  d[tag]=step===2&&a.text?'Transcript used':step===2&&!a.heard?'No audio evidence':yes?'First try':'Retried'
 }
 const outcome=!yes?'miss':assisted?'supported':step===2&&!a.heard?'ungraded':'independent'
 save(practiceAttempt(scenes[idx],tag,outcome))
 const hints={
  B01:['Look for the two characters 青羽.','Listen for はい or いいえ.'],
  I05:['Match the time as well as the city.','Listen for the number before に.'],
  A07:['Allow time to clean up and walk.','Listen for the qualification at the very end.']
 }
 const scene=scenes[idx]
 return {correct:yes,message:yes?q.explain:q.hint||hints[scene.audioRef ?? scene.ref]?.[step-1]||'Try another answer.'}
}
function markModel(){
 const a=db.sessions[idx].attempt
 if(a.model)return
 a.model=true
 save(practiceHelp(scenes[idx],'speak','example'))
}
function turnData(){const s=scenes[idx];return variant&&s.alt?{...s,...s.alt}:s}
function pilotTurn(swap){
 if(swap)variant=1-variant
 const s=turnData()
 return {speaker:actor('reply'),clip:slotId(idx,'reply'),follow:s.follow,alternate:!!s.alt,
   example:slotId(idx,'last'),criteria:s.criteria}
}
function rateSpeech(v){
 if(step!==3)return
 const d=db.sessions[idx]
 d.spoke=v
 d.model=!!d.attempt.model
 move(4,practiceAttempt(scenes[idx],'speak',v))
}
function recordClip(){return microphone.toggle()}
function renderRecording(state){
 studioView.renderRecording?.(state)
}

function cardContent(id){
 if(id.startsWith('way:'))return Ways.card(id)
 if(id.startsWith('fd:'))return Foundations.card(id)
 const bits=id.split('-')
 if(bits[0]==='intro'){
   const item=arrivals[Number(bits[1])], card=item.cards[Number(bits[2])], line=item.lines[card.line]
   const {track,band}=courseMap.byId.get(item.moduleId)
   return {track,ref:item.id,title:item.title,level:levels[band],prompt:card.prompt,text:line.ja,clip:line.clip}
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
// Temporary queue choices live only while Review is open. A paused card is
// still due and still counted in every view, with its original schedule intact.
let pausedReviews=new Set()
function reviewSnapshot(){
 // Resolve each due card once so all six counts share a clock, even on a large deck.
 const now=Date.now(), list=[], held=[]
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
   if(included){
     if(pausedReviews.has(id))held.push(id)
     else list.push(id)
   }
 }
 list.sort((a,b)=>db.cards[a].at-db.cards[b].at)
 let card
 if(!list.length){activeCard=null;revealed=false;lessonPlayer.clear()}
 else{
   activeCard=list.includes(activeCard)?activeCard:list[0]
   const c=cardContent(activeCard)
   const stage=Math.max(0,Math.min(gaps.length-1,db.cards[activeCard].stage|0))
   card={...c,id:activeCard,track:c.track===4?'Foundations':tracks[c.track].title,
     due:list.length+held.length,interval:gaps[stage]}
   lessonPlayer.warm([c.clip])
 }
 const next=total && !card?new Date(first).toLocaleString('en-AU',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''
 const queue=progressStore.study && !progressStore.words ? undefined : {
   held,
   draw(excluded,id=null){
     stopAudio()
     pausedReviews=new Set(excluded)
     activeCard=id;revealed=false
     review()
   },
   // Interleave lessons where possible without changing which cards are due.
   rate(value){
     if(!card || activeCard!==card.id || !revealed)return
     const other=list.find(id=>id!==card.id && cardContent(id).ref!==card.ref)
     grade(value,other)
   },
   replay(id){if(Object.hasOwn(db.cards,id))playCard(cardContent(id))},
   stop:stopAudio
 }
 return {filter,filters,total,foundations:filter===4,card,next,revealed,queue}
}
function review(){showStudio()}
function grade(g,next=null) {
 if (!revealed || !activeCard) return
 stopAudio()
 const slot=activeCard
 revealed=false;activeCard=next
 sessionProgress.grade(slot,g)
 nav();review()
}
function progress(){showStudio()}
function confirmReset(){
 showCourseDialog({kind:'reset',confirm:resetPractice,close:closeCourseDialog})
}
function resetPractice(){
 db=fresh()
 selected=0
 roleMode=''
 try{history.replaceState(null,'','#core')}catch{}
 save(undefined,true)
 closeCourseDialog()
 go('progress')
}
let restoreStudio=false, restoreLesson, restorePractice, restoreReader, restorePackage
window.addEventListener('pagehide',()=>{
 if(courseDialog.open){closeCourseDialog();releaseDialog()}
 restorePackage=resumePackage
 restoreReader=studioView.reading
 restorePractice=activePractice?.draw
 restoreLesson=currentAudioLesson?.id
 restoreStudio=studioView.visible
 cleanup()
})
// The hint never selects a learner or authorizes a write. The profile
// must verify the active identity and enrolment before account study starts.
function returnToAccount() {
 if(progressStore.study || !$('learning-shell')?.dataset?.accountPage || location.protocol!=='https:')return false
 try { if(sessionStorage.getItem('aobane.study.active')!=='1' && localStorage.getItem('aobane.study.active')!=='1')return false }
 catch { return false }
 go('learn')
 manageLearner('profile',true)
 return true
}
window.addEventListener('pageshow',e=>{
 if(!e.persisted || returnToAccount())return
 refreshStatus()
 if(restorePackage)return restorePackage()
 if(restoreReader)return renderReader()
 if(restorePractice)return restorePractice()
 if(restoreLesson)return openLesson(false,restoreLesson)
 if(restoreStudio)showStudio()
})

function openCourseLink(route=LearningShell.resolveCourseLink(location.search,CourseReader)) {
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
 if(progressStore.study){
   const {resume,review}=progressStore
   const clock=LearningShell.observePractice()
   progressStore.ready(()=>{ clock?.close(); cleanup() },clock?.measure)
   refreshStatus()
   if(review)return go('review')
   if(resume?.kind==='audio')return openLesson(false,resume.slug)
   if(resume?.kind==='practice'){
     const session=CourseReader.sessions.get(resume.sessionId)
     if(session?.kind==='arrival')return openArrival(session.index)
     if(session?.kind==='pilot')return start(session.index)
   }
   return go('learn')
 }
 if(returnToAccount())return
 save()
 openCourseLink()
}
