// IDs here are public links and bookmark keys. All playlists use the same
// timed bilingual player. Short scenes reuse intact recordings, one per turn.
const audioLessons = (() => {
  const lessons = new Map()
  function register(lesson) {
    if (lessons.has(lesson.id)) throw Error('Duplicate audio lesson '+lesson.id)
    lessons.set(lesson.id,lesson)
  }
  register({
    id:'meet-ren', track:'core', title:'Meet Ren', subtitle:'Japanese with Ellie & Tom',
    badge:'Beginner · B01 · Session 1', path:'lessons/meet-ren/', chapters:meetRen,
    practice:'B01-01', invitation:'Ready to introduce yourself?', finish:'Now try greeting Ren yourself.',
    replay:7, samples:GuideData.samples, cast:'Emi and Ren only', guidance:'Follow Ellie and Tom’s cues',
    leadIn:{1:'By the station map…'}, topics:Foundations.podcast, ways:Ways.podcastKeys,
    // Keep bookmarks from before there were multiple deliveries and a shorter outro.
    migrate(bookmark,mixes) {
      const old = meetRen[bookmark.index]
      if (!bookmark.examples && old?.versions?.guided && Number.isFinite(bookmark.position)) {
        const line = old.cues.findLastIndex(c=>c.at<=bookmark.position)
        if (line>=0) bookmark.position += mixes[bookmark.index].cues[line].at - old.cues[line].at
      }
      if (bookmark.index===6 && !bookmark.scene && bookmark.position>=38.582) {
        bookmark.index = 7
        bookmark.position = 0
      }
    }
  })
  register({
    id:'badge-mix-up', track:'core', title:'The badge mix-up', subtitle:'Japanese with Ellie & Tom',
    badge:'Beginner · B01 · Session 9', path:'lessons/badge-mix-up/', chapters:badgePodcast,
    practice:'B01-09', invitation:'Ready to run the desk?', finish:'Find Haru’s guest and introduce him on air.',
    replay:7, cast:'Haru, Emi and Ren', guidance:'Follow Ellie and Tom’s cues',
    leadIn:{1:'Beside the station microphone…'},
    topics:[['names','scripts'],['names','beats'],['names','questions'],['names','politeness'],
      ['questions','beats'],['names','desu'],['politeness','names'],['beats','scripts']],
    ways:['name','who','greet','who','confirm','ren','who','who']
  })
  function dialogue(id,ref,track,art,alt,title,invitation,parts) {
    const scene = scenes.find(s=>s.ref===ref)
    const chapters = parts.map(([slot,summary,duration,audioRevision])=>{
      const model = lessonAudio[ref][slot]
      const {text,ja} = GuideData.lines.get(model)
      const who = cast[recordings[model].speaker].name
      const reading = ja.map((w,i)=>i===0 || w.role==='name'
        ? w.roman[0].toUpperCase()+w.roman.slice(1) : w.roman).join(' ')
      return {title:who,summary,duration,audioRevision,file:model+'.mp3',
        slides:[{file:art,alt,at:0}], cues:[{at:0,model,who,text,reading,context:ref}]}
    })
    register({id,track,title,subtitle:'Short dialogue',badge:'Beginner · '+ref,practice:ref,
      path:'audio/',artPath:'',chapters,short:true,invitation,finish:invitation,
      topics:parts.map(()=>pilotTopics[ref]),ways:parts.map(()=>Ways.pilotKey(scene))})
  }
  dialogue('club-chat','FB01','fandom','cafe.webp','Friends at a table in the café.',
    'In the club chat','Ready to introduce yourself to the club?',[
      ['phrase','The artist says hello',1.92,'04ff4dfe3b0c'],
      ['answer','A new voice joins in',1.92,'5845c0e3a078'],
      ['reply','A question for Ren',2.48,'29b8724e5695'],
      ['last','A shared interest',2,'b8de6e6bcd5a']
    ])
  dialogue('lodge-introductions','SB01','snow','lodge.webp','A winter meeting inside the lodge.',
    'At the lodge','Ready to greet a business contact?',[
      ['phrase','A first greeting',2,'09a8d54c1d93'],
      ['answer','A formal introduction',2.56,'f1024a0bf525'],
      ['reply','Addressing a new contact',2.08,'eb73dfd08bfb'],
      ['last','Returning the greeting',2.48,'e698d0ad9732']
    ])
  dialogue('window-seat','LB01','love','window.webp','Ren and Aki at the window table in Emi’s café.',
    'The window seat','Ready to ask for the seat beside Aki?',[
      ['phrase','An empty chair',2.72,'716e07fd4605'],
      ['listen','A bus goes past',3.2,'d7cb34e9c405'],
      ['answer','The sketch',2.08,'a0c489f092e6'],
      ['reply','A small gift',1.92,'e68a6c59170f'],
      ['last','A word of thanks',1.36,'13a9ab76ff31']
    ])
  return lessons
})()
