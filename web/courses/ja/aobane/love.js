tracks.push({
 id:'love',title:'Language of love',long:'The language of love',icon:'heart',hours:[100,200,300],
 heading:'Speak as Ren and Aki',description:`Read all ${chapters.length} scenes from either side of the conversation, or try a short spoken lesson at each level.`,
 bands:['From a shared table to a first date','Getting to know the person you love','Working out a future together'],
 goals:['Ask to sit down, make an invitation, notice a change in tone and express affection without assuming how the other person feels.','Share a childhood memory, introduce a partner to family and listen after a missed call.','Stay close across two cities, talk about individual ambitions and decide what sharing a home could look like.']
})
function loveLesson(ref,ep,min,role,about,ruby,notice,practice){
 const m=curriculum.find(a=>a.id===ref),e=m.episodes[ep-1]
 return {ref,ep,min,icon:'heart',title:m.title,title2:e.title,role,about,phrase:e.example,meaning:e.gloss,ruby,notice,...practice,
 cards:[[e.gloss,e.example,practice.phon],...practice.cards]}
}
scenes.push(
 loveLesson('LB04',2,6,'Invite Aki out after game night.',
 'As Nao puts the controllers away, Ren lingers by the door. He wants to see Aki again before the club meets next week.',
 '<ruby>今度<rt>こんど</rt></ruby>、<ruby>二人<rt>ふたり</rt></ruby>でお<ruby>茶<rt>ちゃ</rt></ruby>しませんか。',
 '二人で makes it clear who is invited. しませんか leaves the answer open. お茶 can be a casual café outing even if you both end up ordering coffee.',{
 phon:'こんど、ふたりでおちゃしませんか。',romaji:'Kondo, futari de ocha shimasen ka?',
 read:{q:'Who is Ren inviting?',context:'Read the message he almost sends to the whole club.',text:'あきさん、今度、二人でお茶しませんか。',
 opts:['Everyone at the club','Just Aki, to go with him','Aki and one other guest'],correct:1,hint:'Count Ren as one of the 二人.',explain:'The two people in 二人で are Ren and Aki. Aki can still decide whether she wants to go.'},
 listen:{q:'What does Aki suggest?',context:'Ren asks about Saturday. Listen for a second day after the pause.',jp:'土曜はちょっと……。日曜の午後はどうですか。',voice:'どようはちょっと……。にちようのごごはどうですか。',
 opts:['Saturday morning','Waiting for the next club meeting','Sunday afternoon'],correct:2,hint:'午後 means afternoon. Which day comes just before it?',explain:'Aki hesitates over Saturday and offers Sunday afternoon. The alternative is the useful clue.'},
 speak:'You’re Ren. Invite Aki to the café, just the two of you. Suggest Saturday and pause for her answer.',
 answer:'今度、二人でお茶しませんか。土曜日はどうですか。',reply:'土曜は仕事なんです。日曜の午後はどうですか。',follow:'Sunday works for you. Suggest meeting at two and check that it suits her.',last:'いいですね。日曜の２時はどうですか。',lastEn:'Sounds good. How about two on Sunday?',
 alt:{reply:'ありがとう。でも、みんなで会うほうがいいです。',follow:'Aki prefers meeting in the group. Accept her answer and say you’ll see her at the club.',last:'わかりました。じゃあ、またクラブで。',lastEn:'I understand. See you at the club, then.'},
 criteria:['I made it clear who I was inviting.','I asked instead of deciding for Aki.','I responded to her actual preference.'],
 cards:[['How about Saturday?','土曜日はどうですか。','どようびはどうですか。'],['How about Sunday afternoon?','日曜の午後はどうですか。','にちようのごごはどうですか。']]
 }),
 loveLesson('LI05',3,8,'Tell Ren what you needed from the call.',
 'Aki has to redraw Mori’s winter map by morning. Ren missed her call during his shift. When he rings back he already has three ideas for the map.',
 '<ruby>解決<rt>かいけつ</rt></ruby>してほしかったんじゃなくて、ただ<ruby>聞<rt>き</rt></ruby>いてほしかったんだ。',
 'Aki uses 〜てほしかった twice. The first half corrects an assumption. The second names what she wanted Ren to do. Try a brief pause after じゃなくて.',{
 read:{q:'What did Aki ask Ren for?',context:'Read the message that arrived while he was working.',text:'森さんから、明日の朝までに地図を直してほしいって。仕事が終わったら、少し話を聞いてくれる？',
 opts:['Some time to listen after his shift','A new map from him by morning','A call to Mori during his break'],correct:0,hint:'Separate Mori’s request ending in って from Aki’s question.',explain:'Mori wants a revision. Aki wants Ren to listen when he finishes work.'},
 listen:{q:'Where has Ren misunderstood?',context:'Listen to the first thing Ren says when he calls back.',jp:'電話に出られなくてごめん。地図、曲がり角に矢印を足したらどうかな。',voice:'でんわにでられなくてごめん。ちず、まがりかどにやじるしをたしたらどうかな。',
 opts:['He thinks the deadline was extended.','He thinks she wants advice on the drawing.','He thinks she is asking for directions.'],correct:1,hint:'Listen for the suggestion about an arrow, 矢印.',explain:'He apologises, then proposes adding an arrow at a turn. Aki has barely begun to tell him what happened.'},
 speak:'You’re Aki. Thank Ren for calling back. Explain what you hoped for when you rang him.',
 answer:'かけ直してくれてありがとう。解決してほしかったんじゃなくて、ただ聞いてほしかったんだ。',reply:'途中で口を挟んでごめん。続きを聞かせて。',follow:'Ren has made room for you. Tell him how it felt to have to start over just as you thought you were done.',last:'やっと描けたと思ったら、また最初からでさ。ちょっと泣きそうになった。',lastEn:'Just when I thought I’d finished, I had to start again. I nearly cried.',
 alt:{reply:'うん、聞きたい。あと５分で家に着くから、かけ直してもいい？',follow:'Ren would like to call again in five minutes. Accept and tell him what you’ll do while you wait.',last:'うん。じゃあ、お茶でもいれて待ってるね。',lastEn:'Sure. I’ll make some tea while I wait.'},
 criteria:['I acknowledged that Ren called back.','I described what I needed in my own words.','I noticed whether Ren could listen right away.'],
 cards:[['Sorry I interrupted you.','途中で口を挟んでごめん。'],['Tell me the rest.','続きを聞かせて。']]
 }),
 loveLesson('LA07',3,10,'Talk through the idea of a shared home.',
 'Aki’s train is due. Ren asks if they could live together when he comes back from Sendai. She wants to say yes to the idea and keep the date open.',
 '一緒に暮らしたい気持ちはあるけど、今すぐとは言い切れない。',
 'Listen for where the qualification lands. 言い切れない limits what Aki can say with certainty about 今すぐ. She has already told Ren what she wants.',{
 read:{q:'What is still undecided?',context:'Ren reads Aki’s message twice on the platform.',text:'一緒に暮らしたい気持ちはあるけど、今すぐとは言い切れない。仕事場のことも、きちんと考えたいんだ。',
 opts:['Whether Aki wants to keep drawing','Whether Ren has a job in Sendai','When a move would work for both of them'],correct:2,hint:'What comes directly before とは言い切れない?',explain:'Aki is uncertain about the timing. She also needs to consider her workspace.'},
 listen:{q:'What does Ren recognise?',context:'Listen for what he had been treating as a deadline.',voice:'そっか。ぼくがあおばねにもどるひまでに、ふたりでこたえをださなきゃって、ぼくがひとりできめつけてたね。',jp:'そっか。僕が青羽に戻る日までに、二人で答えを出さなきゃって、僕がひとりで決めつけてたね。',
 opts:['He had assumed they needed to decide by his return.','He has agreed to delay his return.','Aki had already chosen a date for both of them.'],correct:0,hint:'僕がひとりで tells you who made the assumption.',explain:'He realises he turned a travel date into a deadline without checking with Aki.'},
 speak:'You’re Aki. Say what you hope for, where your certainty ends and what you need time to consider.',
 answer:'一緒に暮らしたい気持ちはあるけど、今すぐとは言い切れない。家で仕事をする場所も考えたいんだ。',reply:'急がせちゃったね。次の勤務表が出たら、もう一度話そうか。',follow:'Agree to that conversation. Suggest comparing a typical workday before making any decision.',last:'うん。その時に、お互いの平日の過ごし方を比べてみない？　決めるのはその後でもいいと思う。',lastEn:'Yes. Why don’t we compare our usual weekdays then? I think we can decide afterwards.',
 alt:{reply:'そっか。じゃあ、一緒に暮らす話は、もうしないほうがいいのかな。',follow:'Ren hears a permanent no. Clarify what you meant and offer one concrete time to talk again.',last:'話したくないわけじゃないよ。今は日を決められないだけ。日曜にもう一度話せる？',lastEn:'I do want to talk about it. I just can’t set a date yet. Can we talk again on Sunday?'},
 criteria:['I expressed affection and uncertainty together.','I distinguished a decision from a date to talk.','I adjusted my response to what Ren understood.'],
 cards:[['Shall we talk again when the next rota comes out?','次の勤務表が出たら、もう一度話そうか。'],['It’s not that I don’t want to talk about it.','話したくないわけじゃないよ。']]
 })
)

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
