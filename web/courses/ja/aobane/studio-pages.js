// Angular screens receive structured course data and actions.
function currentStudioPage() {
  const track = tracks[selected]
  function practice(ref) {
    const session = CourseReader.sessions.get(courseMap.aliases['session:'+ref] ?? ref)
    if (session?.kind === 'arrival') return openArrival(session.index)
    if (session) return start(session.index)
  }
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
      tracks:picker, track, level, levels, trackTime:trackTime(track), outline: outlineTarget,
      paths:courseMap.paths[selected], times:studyTimes, sessions:CourseReader.sessions,
      sample:scenes.findIndex(s => s.trackId === track.id && s.levelIndex === level),
      arrivalEpisode:'B01-E01', audio:[...audioLessons.values()],
      topics:foundationTopics, sheets:Foundations.sheets, ways:Ways.entries, labels:Ways.labels,
      saved:id => !!db.cards[id],
      selectLevel(index) {
        stopAudio()
        level = index
        map()
      },
      stopAudio, openChapter, start, arrivalMenu, practice, listen:id => openLesson(true,id),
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
      practice,
      review:() => go('review',level,selected), openTopic:Shelf.open, confirmReset:progressStore.study ? undefined : confirmReset,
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
      explore:returnTarget => Shelf.open('topics',returnTarget)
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

let activePractice
function renderPractice(kind,api,ready,draw) {
  const view = activePractice = {draw,pending:true}
  function mounted() {
    view.pending = false
    view.afterReady?.()
  }
  const words = {parts:WordGuide.parts,roles:Object.entries(WordGuide.roles)}
  studioView.showPractice(main,{kind,api,words},ui=>{
    if (ui.guideRoot) lessonGuide = WordGuide.practice(ui.guideRoot)
    ready?.()
    ui.focus()
    mounted()
  })
}
