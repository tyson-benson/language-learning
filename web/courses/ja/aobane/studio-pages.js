// Adapt the active course to the Angular screens. The same player, review
// scheduler, shelf and guest record serve both views. No HTML is passed across.
function currentStudioPage() {
  const track = tracks[selected]
  const picker = {
    options: tracks,
    selected: track.id,
    select(id) {
      const index = tracks.findIndex(t => t.id === id)
      if (index >= 0 && selected !== index) chooseTrack(index)
    }
  }
  if (page === 'curriculum') {
    return {name:page, api:{
      tracks:picker, track, level, levels, trackTime:trackTime(track),
      paths:courseMap.paths[selected], times:studyTimes, scenes, arrivals,
      sample:scenes.findIndex(s => s.trackId === track.id && s.levelIndex === level),
      arrivalEpisode:'B01-E01', audio:[...audioLessons.values()],
      topics:foundationTopics, sheets:Foundations.sheets, ways:Ways.entries, labels:Ways.labels,
      saved:id => !!db.cards[id],
      selectLevel(index) {
        stopAudio()
        level = index
        map()
      },
      stopAudio, openChapter, start, arrivalMenu, listen:id => openLesson(true,id),
      playExample, addExample, openShelf:Shelf.open
    }}
  }
  if (page === 'progress') {
    return {name:page, api:{
      tracks:picker, title:track.long, languageName:course.languageName, history:db.history,
      totalCards:cardsFor(selected).length, dueCards:due(selected).length,
      entries:practiceLog().map(({ref,title,level,session}) => ({ref,title,level:levels[level],session})),
      ways:Object.entries(db.speechPractice || {})
        .filter(([key]) => Ways.entries.get(key)?.track === selected).map(([,value]) => value),
      skills:Foundations.skills,
      topics:[...Foundations.sheets.values()].filter(s => db.foundationPractice?.[s.id])
        .map(s => ({id:s.id,title:s.title,scores:Foundations.skills.map((_,i) => Foundations.results(s.id,i))})),
      practice(ref) {
        const arrival = arrivals.findIndex(a => a.id === ref)
        if (arrival >= 0) return openArrival(arrival)
        const scene = scenes.findIndex(s => s.ref === ref)
        if (scene >= 0) start(scene)
      },
      review:() => go('review',level,selected), openTopic:Shelf.open, confirmReset,
      manage:progressStore.recovery && manageLearner
    }}
  }
  if (page === 'review') {
    return {name:page, api:{
      ...reviewSnapshot(),
      selectFilter(id) {
        stopAudio()
        filter = id
        activeCard = null
        revealed = false
        review()
      },
      reveal() { revealed = true; review() },
      listen:() => playCard(cardContent(activeCard)), grade,
      startLesson:() => start(filter < 0 ? db.current : db.tracks[filter]),
      browse() {
        if (filter >= 0) chooseTrack(filter,false)
        go('curriculum')
      },
      explore:button => Shelf.open('topics',button)
    }}
  }
  return {name:'learn'}
}

function practiceReferences(ids,key) {
  const style = key && Ways.entries.get(key).options[0].style
  return {
    topics:ids.map(id=>({id,title:Foundations.sheets.get(id).title})),
    way:key ? {id:'ways:'+key, style, label:Ways.labels[style]} : undefined,
    open:(id,trigger)=>Shelf.open(id,trigger)
  }
}

function practiceWords(host,kind,clip,settings) {
  switch (kind) {
    case 'japanese': host.innerHTML=WordGuide.japanese(clip,settings.furigana,true); break
    case 'english': host.innerHTML=WordGuide.english(clip,settings.context); break
    case 'pair': host.innerHTML=WordGuide.pair(clip,settings); break
    case 'controls': host.innerHTML=WordGuide.controls(settings.showEnglish); break
  }
}

let activePractice
function renderPractice(kind,api,ready,draw) {
  const view = activePractice = {draw,pending:true}
  function mounted() {
    view.pending = false
    view.afterReady?.()
  }
  return studioView.showPractice(main,{kind,api,words:practiceWords},()=>{
    ready()
    mounted()
  },()=>{
    activePractice = undefined
    draw()
    signal('Practice unavailable in the dashboard. Your lesson is open in classic view.')
    mounted()
  })
}
