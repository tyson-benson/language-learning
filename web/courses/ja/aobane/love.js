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
 db.cards[id]={stage:0,at:0};save();nav();studioView.refresh();signal('Added to your review deck.')
}
let storyCursor=0,storyPlaying=false
function showStoryPlayback(playing){
 storyPlaying=playing
 if(studioView.reading)studioView.refresh()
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
  if(token===storyPlayback && studioView.reading)playLines(cursor)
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
function toggleSet(set,i){if(set.has(i))set.delete(i);else set.add(i);studioView.refresh()}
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
 studioView.showReader(main,readerSnapshot)
}
function readerSnapshot(){
 const n=db.lastChapter,order=courseMap.readingOrder,position=order.indexOf(n)
 const scene=chapters[n],{module:m,band}=courseMap.byId.get(scene.id)
 const lessons=m.episodes.flatMap(episode=>episode.sessions).map(id=>CourseReader.sessions.get(id))
   .filter(item=>item.kind==='pilot').map(({index})=>({index,title:scenes[index].title2}))
 return {
  slot:n,groups:readerGroups(),completed:Object.keys(db.readChapters).length+' of '+chapters.length+' read',
  heading:levels[band]+' · Scene '+(position+1)+(db.readChapters[scene.id]?' · Read':''),
  title:m.title,setting:scene.setting,roles:['','Aki','Ren'],role:roleMode,playing:storyPlaying,
  recorded:scene.lines.every((_,i)=>storyClip(n,i)),english:englishAll,kana:band===0?showKana:undefined,
  lines:readerLines(n),note:scene.note,links:practiceReferences(foundationTopics[scene.id],roleMode?undefined:'story-'+scene.id),
  lessons,previous:order[position-1],
  nextLabel:position===order.length-1?'Finish scene':db.readChapters[scene.id]?'Next scene':'Mark read & continue',
  leave:()=>go('learn'),open:slot=>openChapter(Number(slot)),
  chooseRole(role){roleMode=role;openChapter(n)},
  play:()=>playLines(),
  setEnglish(value){englishAll=value;englishLines.clear();studioView.refresh()},
  setKana(value){showKana=value;studioView.refresh()},
  reveal:i=>toggleSet(openedLines,i),translate:i=>toggleSet(englishLines,i),
  listen(i){stopLines();playCard(getStoryCard(n,i))},
  save:saveLine,practise:start,next:()=>markRead(n)
 }
}
