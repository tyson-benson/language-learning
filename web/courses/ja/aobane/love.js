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
function stopLines(){
 storyPlayback++;stopAudio()
 if($('playlines'))$('playlines').innerHTML=icon('audio')+' Play scene'
}
let storyCursor = 0
function playLines(from=0){
 if($('playlines').textContent.includes('Stop')){stopLines();return}
 const run=++storyPlayback,n=db.lastChapter
 $('playlines').innerHTML='Stop playback'
 const play=i=>{
  if(run!==storyPlayback)return
  if(i===chapters[n].lines.length){stopLines();return}
  storyCursor=i
  playCard(getStoryCard(n,i),()=>setTimeout(()=>play(i+1),330))
 }
 play(from)
}
function toggleSet(set,i){if(set.has(i))set.delete(i);else set.add(i);drawLines()}
function drawLines(){
 const n=db.lastChapter
 $('lines').innerHTML=chapters[n].lines.map(([who,ja,en,kana],i)=>{
  const hidden=roleMode===who&&!openedLines.has(i)
  const gloss=englishAll||englishLines.has(i)||roleMode===who
  const saved=!!db.cards['line-'+n+'-'+i]
  return `<div class="utterance ${who.toLowerCase()}"><div class="wholabel">${who}${roleMode===who?' · You':''}</div>
  <div class="words">${hidden?'':`<div class="jp" lang="ja">${ja}</div>${kana&&showKana&&kana!==ja?`<p class="kana" lang="ja">${kana}</p>`:''}`}
  ${gloss?`<p>${en}</p>`:''}
  <div class="linetools">
  ${roleMode===who?`<button class="link" onclick="toggleSet(openedLines,${i})">${hidden?'Reveal Japanese':'Hide Japanese'}</button>`:''}
  ${!hidden?`<button class="link" onclick="stopLines();playCard(getStoryCard(${n},${i}))" aria-label="Listen to line ${i+1}">${icon('audio')} Listen</button>
  ${!englishAll&&roleMode!==who?`<button class="link" onclick="toggleSet(englishLines,${i})">${gloss?'Hide English':'English'}</button>`:''}
  <button class="link" data-review-id="line-${n}-${i}" onclick="saveLine(${i})" ${saved?'disabled':''}>${saved?'In review deck':'Add to review'}</button>`:''}</div></div></div>`
 }).join('')
}
function markRead(n){
 db.readChapters[chapters[n].id]=true;save()
 const order=courseMap.readingOrder
 const next=order[order.indexOf(n)+1]
 if(next!==undefined)openChapter(next)
 else {go('learn');signal(Object.keys(db.readChapters).length+' of '+chapters.length+' scenes read. Your place has been saved.')}
}
function chapterOptions(n){
 const paths=courseMap.paths[tracks.findIndex(t=>t.id==='love')]
 return paths.map((path,band)=>{
   const options=path.items.map(({module:m,chapter})=>
     `<option value="${chapter}" ${n===chapter?'selected':''}>${m.id} · ${m.title}${db.readChapters[m.id]?' ✓':''}</option>`
   ).join('')
   return `<optgroup label="${levels[band]}">${options}</optgroup>`
 }).join('')
}
function openChapter(n){
 const order=courseMap.readingOrder, position=order.indexOf(n)
 cleanup();stopLines();page='learn';nav()
 db.lastChapter=n;openedLines.clear();englishLines.clear();save()
 const scene=chapters[n],m=courseMap.byId.get(scene.id).module,lessonId=scenes.findIndex(s=>s.ref===scene.id)
 main.innerHTML=`<section class="narrow reader">
 <div class="between"><button class="link" onclick="go('learn')">Back to lessons</button><span class="small">${Object.keys(db.readChapters).length} of ${chapters.length} read</span></div>
 <select aria-label="Choose a scene" onchange="openChapter(Number(this.value))">${chapterOptions(n)}</select>
 <div class="box">
 <div class="label">${levels[courseMap.byId.get(scene.id).band]} · Scene ${position+1} ${db.readChapters[scene.id]?' · Read':''}</div>
 <h1>${m.title}</h1><p>${scene.setting}</p>
 <div class="tabs modes">${['','Aki','Ren'].map(v=>`<button class="${v===roleMode?'on':''}" aria-pressed="${v===roleMode}" onclick="roleMode='${v}';openChapter(${n})">${v?'Be '+v:'Read both'}</button>`).join('')}</div>
 ${roleMode?'<p class="small">Say your lines in Japanese from the English cues. Reveal each model when you’re ready.</p>':''}
 <p class="small gap">${scene.lines.every((_,i)=>storyClip(n,i))?"Recorded with the Aobane cast":"Practice reading · browser voice for unrecorded lines"}</p><div class="readtools">${roleMode?'':`<button class="link" id="playlines" onclick="playLines()">${icon('audio')} Play scene</button>`}
 <label><input type="checkbox" ${englishAll?'checked':''} onchange="englishAll=this.checked;englishLines.clear();drawLines()"> English</label>
 ${courseMap.byId.get(scene.id).band===0?`<label><input type="checkbox" ${showKana?'checked':''} onchange="showKana=this.checked;drawLines()"> Kana</label>`:''}</div>
 <div id="lines"></div>
 <div class="note"><b>Listen for this</b>${scene.note}</div>
 ${roleMode ? '' : Ways.button('story-'+scene.id)}
 ${Foundations.links(foundationTopics[scene.id])}
 ${lessonId>=0?`<button class="link stack" onclick="start(${lessonId})">Try the lesson · ${scenes[lessonId].title2}</button>`:''}
 <div class="actions">${position>0?`<button class="link" onclick="openChapter(${order[position-1]})">Previous</button>`:''}<button class="btn hot" onclick="markRead(${n})">${position===order.length-1?'Finish scene':db.readChapters[scene.id]?'Next scene':'Mark read & continue'}</button></div></div></section>`
 drawLines();topPage()
}
