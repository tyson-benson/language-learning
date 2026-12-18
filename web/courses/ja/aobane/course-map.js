// Story order is independent of the permanent references used for cards and recordings.
// Each arc carries one communication skill through five different situations.
const coreStories = [
  [
    {
      title: 'A first week in Aobane',
      focus: 'Start by checking a destination with Ren. Use the same question patterns to find your room, order breakfast and make plans.',
      modules: { B01:'Transport', B02:'Accommodation', B03:'Food and drink', B04:'Getting around', B05:'Making plans' }
    },
    {
      title: 'From guest to host',
      focus: 'Learn to explain what changed. By festival weekend, your friends will be looking to you for help.',
      modules: { B06:'Shopping and rentals', B07:'Weather', B08:'Family and memories', B09:'Lost property', B10:'Hosting visitors' }
    }
  ],
  [
    {
      title: 'A place of your own',
      focus: 'Compare what you expected with what happened. Take that skill from a rental viewing to a shop counter and a supper with neighbours.',
      modules: { I01:'Home and neighbourhood', I02:'Home and neighbourhood', I11:'Home and neighbourhood', I12:'Shopping and services', I03:'Food and social life' }
    },
    {
      title: 'Finding a routine',
      focus: 'Describe a problem in your own words, check what you heard and explain the next step to someone else.',
      modules: { I13:'Culture and recreation', I14:'Health and wellbeing', I15:'Health and wellbeing', I04:'Employment', I16:'Employment' }
    },
    {
      title: 'Sounds worth bringing home',
      focus: 'Follow a change of plans in Kanazawa, then piece together two memories of a local festival. Practise asking what someone meant before you act.',
      modules: { I05:'Travel and exploration', I06:'Culture and recreation', I17:'Food and social life', I18:'Travel and exploration', I07:'Relationships and communication' }
    },
    {
      title: 'A town on the air',
      focus: 'Check details with one person, then speak for a wider group. The year ends with live questions from Haru’s listeners.',
      modules: { I19:'Shopping and services', I08:'Travel and exploration', I20:'Relationships and communication', I09:'Community participation', I10:'Integrated adventure' }
    }
  ],
  [
    {
      title: 'After the broadcast',
      focus: 'An edit changes how Emi sounds on air. Learn to hear a reservation behind a joke or a polite reply, then check before passing it on.',
      modules: { A01:'News and journalism', A11:'News and journalism', A12:'Humour and subtext', A13:'Family and friendships', A14:'Housing and finances' }
    },
    {
      title: 'Postcards from Onomichi',
      focus: 'Listen to how people tell the same story in different places. Decide whose account you can share and what needs another question.',
      modules: { A02:'History and identity', A15:'Regional travel and dialects', A16:'History and identity', A17:'Literature, film and art', A18:'Family and friendships' }
    },
    {
      title: 'The waiting room comes to life',
      focus: 'A short story becomes a play. Hear what a line suggests, try another delivery and settle a disagreement without speaking for a friend.',
      modules: { A03:'Literature, film and art', A19:'Literature, film and art', A20:'Humour and subtext', A21:'Family and friendships', A22:'Integrated challenges' }
    },
    {
      title: 'At the Osaka studio',
      focus: 'Find out what a client expects, what a colleague is reluctant to say and what a visitor actually needs from your map.',
      modules: { A04:'Professional life', A23:'Professional life', A24:'Housing and finances', A25:'Professional life', A05:'Regional travel and dialects' }
    },
    {
      title: 'The first snow forecast',
      focus: 'Read the small print behind a claim. Explain uncertainty to a specialist, a radio audience and friends trying to pick a date.',
      modules: { A26:'Technology, science and environment', A27:'Technology, science and environment', A28:'News and journalism', A06:'Technology, science and environment', A29:'Regional travel and dialects' }
    },
    {
      title: 'After the café closes',
      focus: 'Follow Chika from a hiring promise to a late shift. Take a colleague’s concerns to the dispatcher, then work out a different compromise at the bakery.',
      modules: { A30:'Professional life', A31:'Disputes and mediation', A07:'Disputes and mediation', A32:'Housing and finances', A33:'Integrated challenges' }
    },
    {
      title: 'A call from Sendai',
      focus: 'Ren has news he is still weighing up. Practise asking what support someone wants, respecting privacy and explaining options clearly.',
      modules: { A08:'Family and friendships', A34:'Health, ageing and wellbeing', A35:'Health, ageing and wellbeing', A36:'Health, ageing and wellbeing', A37:'Public services and civic life' }
    },
    {
      title: 'Opening night',
      focus: 'Bring the postcards, the play and the last bus together. Respond to objections in the room and take what you learn to another town.',
      modules: { A38:'History and identity', A39:'Disputes and mediation', A09:'Public services and civic life', A40:'Public services and civic life', A10:'Integrated challenges' }
    }
  ]
]

const modulePace = [
  ['Story and explanation', 4], ['Listening and shadowing', 4],
  ['Vocabulary and grammar', 3], ['Reading', 3],
  ['Speaking and role-play', 4], ['Spaced review', 3],
  ['Cultural context', 2], ['Independent assessment', 2]
]

const courseMap = (() => {
  const content = new Map(curriculum.map(m => [m.id, m]))
  const byId = new Map()
  const prefixes = {fandom:'F', snow:'S', love:'L'}
  function storiesFor(trackId, band) {
    if (trackId === 'core') return coreStories[band]
    const prefix = prefixes[trackId] + 'BIA'[band]
    const refs = curriculum.filter(m => m.id.startsWith(prefix)).map(m => [m.id, ''])
    return [{modules:Object.fromEntries(refs)}]
  }
  const paths = tracks.map((track, trackIndex) => levels.map((_, band) => {
    const stories = storiesFor(track.id, band)
    const items = []
    const arcs = stories.map(({title, focus, modules}) => {
      const entries = Object.entries(modules).map(([id, theme]) => {
        const entry = {module:content.get(id), theme, track:trackIndex, band, number:items.length + 1}
        byId.set(id, entry)
        items.push(entry)
        return entry
      })
      return {title, focus, entries}
    })
    const episodes = items.reduce((sum, item) => sum + item.module.episodes.length, 0)
    return {arcs, items, episodes, hours:track.hours[band], moduleHours:track.hours[band] / items.length}
  }))
  return {byId, paths}
})()
