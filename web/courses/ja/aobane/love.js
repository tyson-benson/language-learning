let roleMode='',showKana=false,englishAll=false,openedLines=new Set(),englishLines=new Set(),storyPlayback=0
function nextChapter(){
 const order=courseMap.readingOrder
 const here=Math.max(0,order.indexOf(db.lastChapter))
 for(let offset=0;offset<order.length;offset++){
   const slot=order[(here+offset)%order.length]
   if(!db.readChapters[chapters[slot].id])return slot
 }
 return order[0]
}

function getStoryCard(n,i){
 const scene=chapters[n],line=scene.lines[i]
 if (storyWays[scene.id][0]===i) return Ways.card('way:story-'+scene.id+':0')
 return {track:3,ref:scene.id,level:levels[courseMap.byId.get(scene.id).band],title:courseMap.byId.get(scene.id).module.title,clip:storyClip(n,i),prompt:line[2],text:line[1],voice:line[3]||line[1]}
}
function saveLine(i){
 const n=db.lastChapter,id='line-'+n+'-'+i,t=getStoryCard(n,i).text.replace(/\s/g,'')
 if(Object.keys(db.cards).some(k=>cardContent(k).text.replace(/\s/g,'')===t)){signal('This line is already in your review deck.');return}
 db.cards[id]={stage:0,at:0};save();nav();drawLines();signal('Added to your review deck.')
}
let storyCursor=0,storyPlaying=false
function showStoryPlayback(playing){
 storyPlaying=playing
 if(studioView){
  if(studioView.reading)studioView.refresh()
 }else if($('playlines'))$('playlines').innerHTML=playing?'Stop playback':icon('audio')+' Play scene'
}
function stopLines(){
 storyPlayback++;stopAudio();showStoryPlayback(false)
}
// A reference can pause a scene, but only that same scene may resume it.
// Changing roles, leaving the page or starting another line invalidates it.
function interruptStory(){
 if(!storyPlaying)return
 const cursor=storyCursor
 stopLines()
 const token=storyPlayback
 return ()=>{
  if(token===storyPlayback && (!studioView || studioView.reading))playLines(cursor)
 }
}
function playLines(from=0){
 if(storyPlaying){stopLines();return}
 const run=++storyPlayback,n=db.lastChapter
 showStoryPlayback(true)
 const play=i=>{
  if(run!==storyPlayback)return
  if(i===chapters[n].lines.length){stopLines();return}
  storyCursor=i
  playCard(getStoryCard(n,i),()=>setTimeout(()=>play(i+1),330))
 }
 play(from)
}
function toggleSet(set,i){if(set.has(i))set.delete(i);else set.add(i);drawLines()}
function readerText(value){
 return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function readerLines(n){
 return chapters[n].lines.map(([speaker,ja,en,kana],i)=>{
  const mine=roleMode===speaker, hidden=mine&&!openedLines.has(i)
  const card='line-'+n+'-'+i
  return {
   speaker,mine,card,saved:!!db.cards[card],
   japanese:hidden?undefined:ja,
   reading:!hidden&&showKana&&kana!==ja?kana:undefined,
   english:englishAll||englishLines.has(i)||mine?en:undefined
  }
 })
}
function drawLines(){
 if(studioView?.enabled)return studioView.refresh()
 const n=db.lastChapter
 $('lines').innerHTML=readerLines(n).map(({speaker,mine,card,saved,japanese,reading,english},i)=>
  `<div class="utterance ${readerText(speaker.toLowerCase())}"><div class="wholabel">${readerText(speaker)}${mine?' · You':''}</div>
  <div class="words">${japanese?`<div class="jp" lang="ja">${readerText(japanese)}</div>`:''}
  ${reading?`<p class="kana" lang="ja">${readerText(reading)}</p>`:''}
  ${english?`<p>${readerText(english)}</p>`:''}
  <div class="linetools">
  ${mine?`<button class="link" onclick="toggleSet(openedLines,${i})">${japanese?'Hide Japanese':'Reveal Japanese'}</button>`:''}
  ${japanese?`<button class="link" onclick="stopLines();playCard(getStoryCard(${n},${i}))" aria-label="Listen to line ${i+1}">${icon('audio')} Listen</button>
  ${!englishAll&&!mine?`<button class="link" onclick="toggleSet(englishLines,${i})">${english?'Hide English':'English'}</button>`:''}
  <button class="link" data-review-id="${card}" onclick="saveLine(${i})" ${saved?'disabled':''}>${saved?'In review deck':'Add to review'}</button>`:''}</div></div></div>`
 ).join('')
}
function markRead(n){
 db.readChapters[chapters[n].id]=true;save()
 const order=courseMap.readingOrder
 const next=order[order.indexOf(n)+1]
 if(next!==undefined)openChapter(next)
 else {go('learn');signal(Object.keys(db.readChapters).length+' of '+chapters.length+' scenes read. Your place has been saved.')}
}
function readerGroups(){
 const paths=courseMap.paths[tracks.findIndex(t=>t.id==='love')]
 return paths.map((path,band)=>({
  level:levels[band],
  options:path.items.map(({module:m,chapter})=>({
   slot:chapter,label:m.id+' · '+m.title+(db.readChapters[m.id]?' ✓':'')
  }))
 }))
}
function chapterOptions(n){
 return readerGroups().map(({level,options})=>
  `<optgroup label="${level}">${options.map(({slot,label})=>
    `<option value="${slot}" ${n===slot?'selected':''}>${readerText(label)}</option>`
  ).join('')}</optgroup>`
 ).join('')
}
function openChapter(n){
 cleanup();stopLines();page='learn';nav()
 db.lastChapter=n;openedLines.clear();englishLines.clear();save()
 renderReader()
 topPage()
}
// Restoring the page or retrying a blocked script must keep the
// current role and revealed lines, without counting a new chapter visit.
function renderReader(){
 storyPlaying=false
 if(studioView?.showReader(main,readerSnapshot))return
 classicReader()
}
function readerSnapshot(){
 const n=db.lastChapter,order=courseMap.readingOrder,position=order.indexOf(n)
 const scene=chapters[n],{module:m,band}=courseMap.byId.get(scene.id)
 const lesson=scenes.findIndex(s=>s.ref===scene.id)
 return {
  slot:n,groups:readerGroups(),completed:Object.keys(db.readChapters).length+' of '+chapters.length+' read',
  heading:levels[band]+' · Scene '+(position+1)+(db.readChapters[scene.id]?' · Read':''),
  title:m.title,setting:scene.setting,roles:['','Aki','Ren'],role:roleMode,playing:storyPlaying,
  recorded:scene.lines.every((_,i)=>storyClip(n,i)),english:englishAll,kana:band===0?showKana:undefined,
  lines:readerLines(n),note:scene.note,links:practiceReferences(foundationTopics[scene.id],roleMode?undefined:'story-'+scene.id),
  lesson:scenes[lesson]?.title2,previous:order[position-1],
  nextLabel:position===order.length-1?'Finish scene':db.readChapters[scene.id]?'Next scene':'Mark read & continue',
  leave:()=>go('learn'),open:slot=>openChapter(Number(slot)),
  chooseRole(role){roleMode=role;openChapter(n)},
  play:()=>playLines(),
  setEnglish(value){englishAll=value;englishLines.clear();drawLines()},
  setKana(value){showKana=value;drawLines()},
  reveal:i=>toggleSet(openedLines,i),translate:i=>toggleSet(englishLines,i),
  listen(i){stopLines();playCard(getStoryCard(n,i))},
  save:saveLine,practise:()=>start(lesson),next:()=>markRead(n)
 }
}
function classicReader(){
 const n=db.lastChapter,order=courseMap.readingOrder,position=order.indexOf(n)
 const scene=chapters[n],m=courseMap.byId.get(scene.id).module,lessonId=scenes.findIndex(s=>s.ref===scene.id)
 main.innerHTML=`<section class="narrow reader">
 <div class="between"><button class="link" onclick="go('learn')">Back to lessons</button><span class="small">${Object.keys(db.readChapters).length} of ${chapters.length} read</span></div>
 <select aria-label="Choose a scene" onchange="openChapter(Number(this.value))">${chapterOptions(n)}</select>
 <div class="box">
 <div class="label">${levels[courseMap.byId.get(scene.id).band]} · Scene ${position+1} ${db.readChapters[scene.id]?' · Read':''}</div>
 <h1>${readerText(m.title)}</h1><p>${readerText(scene.setting)}</p>
 <div class="tabs modes">${['','Aki','Ren'].map(v=>`<button class="${v===roleMode?'on':''}" aria-pressed="${v===roleMode}" onclick="roleMode='${v}';openChapter(${n})">${v?'Be '+v:'Read both'}</button>`).join('')}</div>
 ${roleMode?'<p class="small">Say your lines in Japanese from the English cues. Reveal each model when you’re ready.</p>':''}
 <p class="small gap">${scene.lines.every((_,i)=>storyClip(n,i))?"Recorded with the Aobane cast":"Practice reading · browser voice for unrecorded lines"}</p><div class="readtools">${roleMode?'':`<button class="link" id="playlines" onclick="playLines()">${icon('audio')} Play scene</button>`}
 <label><input type="checkbox" ${englishAll?'checked':''} onchange="englishAll=this.checked;englishLines.clear();drawLines()"> English</label>
 ${courseMap.byId.get(scene.id).band===0?`<label><input type="checkbox" ${showKana?'checked':''} onchange="showKana=this.checked;drawLines()"> Kana</label>`:''}</div>
 <div id="lines"></div>
 <div class="note"><b>Listen for this</b>${readerText(scene.note)}</div>
 ${roleMode ? '' : Ways.button('story-'+scene.id)}
 ${Foundations.links(foundationTopics[scene.id])}
 ${lessonId>=0?`<button class="link stack" onclick="start(${lessonId})">Try the lesson · ${readerText(scenes[lessonId].title2)}</button>`:''}
 <div class="actions">${position>0?`<button class="link" onclick="openChapter(${order[position-1]})">Previous</button>`:''}<button class="btn hot" onclick="markRead(${n})">${position===order.length-1?'Finish scene':db.readChapters[scene.id]?'Next scene':'Mark read & continue'}</button></div></div></section>`
 drawLines()
}
