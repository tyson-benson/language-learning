// Story order is independent of the permanent references used for cards and recordings.
// Each arc carries a communication skill through several different situations.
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

const fandomStories = [
  [
    {
      title: 'A seat in the media club',
      focus: 'Introduce yourself to Nao and Sōta. Check what a friend has seen before discussing a scene, then find each other in the game lobby.',
      modules: { FB01:'Club conversations', FB02:'Watching together', FB03:'Game controls', FB04:'Watching together', FB05:'Club conversations' }
    },
    {
      title: 'Your turn to welcome someone',
      focus: 'Try a line from Cloud Train in everyday speech. Guide a teammate through Moonlit Post and make space for a player who is new to both stories.',
      modules: { FB06:'Character voices', FB07:'Team play', FB08:'Recommendations', FB09:'Team play', FB10:'Club conversations' }
    }
  ],
  [
    {
      title: 'What the screen leaves out',
      focus: 'Hear words missing from captions, spot a route missing from a guide and check exactly what a player wants to trade.',
      modules: { FI01:'Listening beyond subtitles', FI11:'Listening beyond subtitles', FI02:'Game systems', FI12:'Game systems' }
    },
    {
      title: 'Getting into character',
      focus: 'Hear a rival drop the act. Adapt your own tone when giving directions to a teammate, planning a costume or recommending a game.',
      modules: { FI03:'Character voices', FI04:'Team play', FI13:'Fan culture', FI05:'Recommendations' }
    },
    {
      title: 'The second time through',
      focus: 'Compare two memories of the same journey. Follow a familiar song, retrace a decision and explain why a different team might need different skills.',
      modules: { FI06:'Story and interpretation', FI14:'Fan culture', FI07:'Story and interpretation', FI15:'Team play' }
    },
    {
      title: 'From festival to club night',
      focus: 'Talk to an artist, check what can go on a stream and introduce a new fan to a story that moves from screen to controller.',
      modules: { FI08:'Fan events', FI16:'Fan events', FI09:'Streaming', FI10:'Watching together' }
    }
  ],
  [
    {
      title: 'Clues in a single word',
      focus: 'A name, a title and an object description each change what the club thinks happened. Defend your reading and make room for a second one.',
      modules: { FA01:'Character voices', FA11:'Character voices', FA02:'Story and interpretation', FA12:'Story and interpretation' }
    },
    {
      title: 'What a voice can do',
      focus: 'Pick up a joke on the second listen. Test how a different delivery changes a scene and how a teammate hears a call under pressure.',
      modules: { FA03:'Humour and culture', FA13:'Team play', FA14:'Performance', FA04:'Team play' }
    },
    {
      title: 'The detail everyone missed',
      focus: 'Follow an entire mystery, separate voices in the background and put a theory to the club. Then narrate a fast run while the evidence changes on screen.',
      modules: { FA05:'Listening beyond subtitles', FA15:'Listening beyond subtitles', FA16:'Story and interpretation', FA17:'Streaming' }
    },
    {
      title: 'Across the page and screen',
      focus: 'Choose what must survive a translation or adaptation. Test a menu label, defend a pun and discuss a divisive ending without spoiling it.',
      modules: { FA06:'Localisation', FA18:'Localisation', FA19:'Adaptation and criticism', FA07:'Adaptation and criticism' }
    },
    {
      title: 'A place on the team',
      focus: 'Make a call during a match and explain a rule change afterwards. Hear when teasing stings and adapt the next round so everyone can follow.',
      modules: { FA20:'Team play', FA08:'Game systems', FA21:'Humour and culture', FA22:'Accessibility' }
    },
    {
      title: 'Handing over the club',
      focus: 'Shift registers between an artist interview, a private aside and a welcome for newcomers. Nao and Sōta hand you the final club night.',
      modules: { FA09:'Character voices', FA23:'Fan events', FA24:'Humour and culture', FA10:'Fan events' }
    }
  ]
]

const snowStories = [
  [
    {
      title: 'Meeting people on the mountain',
      focus: 'Introduce yourself, notice when the lodge gets busy and ask Mori about the trip from a guest’s point of view before asking for an introduction.',
      modules: { SB01:'Introductions', SB02:'Timing and courtesy', SB03:'Building rapport', SB04:'Guest journeys', SB05:'Introductions' }
    },
    {
      title: 'An invitation to come back',
      focus: 'Explain snow.deal in a few sentences, listen to Ishii at the desk and agree with Kato on a specific reason to reconnect.',
      modules: { SB06:'Explaining the platform', SB07:'Partner needs', SB08:'Following up', SB09:'Timing and courtesy', SB10:'Following up' }
    }
  ],
  [
    {
      title: 'Back after the season',
      focus: 'Renew an introduction when roles change. From a quiet lunch to a busy front desk, find out who answers a guest and how much work that takes.',
      modules: { SI01:'Building rapport', SI11:'Building rapport', SI02:'Guest journeys', SI03:'Front desk operations' }
    },
    {
      title: 'One guest, several businesses',
      focus: 'Walk a partner through the prototype. Check what you can show and whether the school, rental shop and shuttle can serve the same group.',
      modules: { SI04:'Demonstrations', SI05:'Permissions', SI06:'Capacity and logistics', SI12:'Capacity and logistics' }
    },
    {
      title: 'A proposal worth discussing',
      focus: 'Discuss a sample fee, rehearse the work behind an enquiry and follow up on a courteous reply without treating it as approval.',
      modules: { SI07:'Commercial terms', SI08:'Front desk operations', SI09:'Following up', SI10:'Partner proposals' }
    }
  ],
  [
    {
      title: 'Before the formal meeting',
      focus: 'Seek out quieter voices before a decision. Ask what the price covers, respond to a request for exclusivity and spot a promise hidden in a photograph.',
      modules: { SA01:'Building consensus', SA11:'Building consensus', SA02:'Commercial terms', SA12:'Commercial terms', SA03:'Guest expectations' }
    },
    {
      title: 'A trial the desk can run',
      focus: 'Set the limits of the trial and check who approves changes. Move from a private conversation over dinner to a handover that works on the first shift.',
      modules: { SA13:'Approvals and scope', SA04:'Approvals and scope', SA14:'Partner relationships', SA05:'Front desk operations', SA15:'Guest expectations' }
    },
    {
      title: 'A difficult weekend',
      focus: 'Handle competing requests for a room and a lesson. When services change, distinguish what staff have checked from what a guest has been promised.',
      modules: { SA06:'Availability and logistics', SA16:'Availability and logistics', SA17:'Service disruptions', SA07:'Service disruptions', SA08:'Repairing trust' }
    },
    {
      title: 'Another winter together?',
      focus: 'Hear the staff’s account before presenting results. Decide what you can offer next season and leave a partner free to decline without closing the door.',
      modules: { SA18:'Repairing trust', SA09:'Evaluating the trial', SA19:'Joint campaigns', SA20:'Partner relationships', SA10:'Renewal and exit' }
    }
  ]
]

const loveStories = [
  [
    {
      title: 'One seat, two coffees',
      focus: 'Aki’s sketch gives Ren a reason to talk again. Move from asking about a seat to suggesting a day and a place for two.',
      modules: { LB01:'First meetings', LB02:'Playful conversation', LB03:'Friends and games', LB04:'Making plans', LB05:'Small gestures' }
    },
    {
      title: 'Two passengers',
      focus: 'Try a nickname, offer help and check when a message is welcome. Find a gentle way to ask before reaching for someone’s hand.',
      modules: { LB06:'Names and closeness', LB07:'Small gestures', LB08:'Everyday messages', LB09:'Comfort and boundaries', LB10:'Making plans' }
    }
  ],
  [
    {
      title: 'The things you keep',
      focus: 'A faded receipt and an old song bring back different memories. Learn to pick out the small details that make a partner feel remembered.',
      modules: { LI01:'Shared memories', LI11:'Shared memories', LI02:'Time together', LI12:'Everyday routines' }
    },
    {
      title: 'When the microphone is on',
      focus: 'Say what feels private and admit a moment of jealousy. Aki’s new commission tests whether Ren can listen before offering a solution.',
      modules: { LI03:'Privacy and trust', LI13:'Privacy and trust', LI04:'Work and independence', LI05:'Listening and support' }
    },
    {
      title: 'Meeting each other’s people',
      focus: 'Ask before giving feedback, find the humour in an imperfect gift and decide how to introduce someone you care about to family and colleagues.',
      modules: { LI06:'Listening and support', LI14:'Small gestures', LI07:'Friends and family', LI15:'Work and independence' }
    },
    {
      title: 'What a day together costs',
      focus: 'Compare two ideas of a lovely day out. Set a spending limit, protect a private detail in a public drawing and talk about a future that may involve Sendai.',
      modules: { LI08:'Money and choices', LI16:'Time together', LI09:'Privacy and trust', LI10:'Friends and family' }
    }
  ],
  [
    {
      title: 'The date left blank',
      focus: 'Distinguish a fear from a settled plan. Decide what to tell friends and find a way for Ren to share opening night from Sendai.',
      modules: { LA01:'Uncertainty and change', LA11:'Privacy and trust', LA12:'Small gestures', LA02:'Life at a distance' }
    },
    {
      title: 'Two rooms, one evening',
      focus: 'Make a date out of an ordinary evening apart. Listen for the difference between wanting company, needing quiet and wanting to keep something private.',
      modules: { LA03:'Life at a distance', LA13:'Time together', LA14:'Listening and support', LA04:'Privacy and trust' }
    },
    {
      title: 'Counting down to the visit',
      focus: 'Read the warmth and limits of a family invitation. Give time, money and a creative opportunity equal weight when planning the next visit.',
      modules: { LA15:'Friends and family', LA05:'Money and choices', LA16:'Work and independence', LA17:'Time together' }
    },
    {
      title: 'Which way is home?',
      focus: 'Find out what a gesture means to the person receiving it. A visit in Sendai ends with a question about what going home means to each of them.',
      modules: { LA06:'Listening and support', LA18:'Friends and family', LA19:'Small gestures', LA07:'Living together' }
    },
    {
      title: 'A drawer and a little space',
      focus: 'Separate an invitation from a decision. Talk about other people’s expectations and try dividing small responsibilities before making a bigger commitment.',
      modules: { LA08:'Uncertainty and change', LA20:'Friends and family', LA21:'Everyday routines', LA22:'Living together' }
    },
    {
      title: 'The return journey',
      focus: 'Imagine an ordinary Tuesday, protect individual ambitions and meet again in Aobane. At Emi’s window table, the little bus has one more stop.',
      modules: { LA09:'Living together', LA23:'Work and independence', LA24:'Time together', LA10:'Shared memories' }
    }
  ]
]

// Activity mix for a 25-hour module. Shorter modules use the same proportions.
const modulePace = [
  ['Story and explanation', 4], ['Listening and shadowing', 4],
  ['Vocabulary and grammar', 3], ['Reading', 3],
  ['Speaking and role-play', 4], ['Spaced review', 3],
  ['Cultural context', 2], ['Independent assessment', 2]
]

const courseMap = (() => {
  const content = new Map(curriculum.map(m => [m.id, m]))
  const byId = new Map()
  const storiesByTrack = {core:coreStories, fandom:fandomStories, snow:snowStories, love:loveStories}
  // Chapter numbers in storage and review keys are permanent, even when new
  // scenes are inserted between two older ones in the narrative.
  const chapterSlots = new Map(chapters.map((c,i)=>[c.id,i]))
  const readingOrder = []
  const paths = tracks.map((track, trackIndex) => levels.map((_, band) => {
    const stories = storiesByTrack[track.id][band]
    const items = []
    const arcs = stories.map(({title, focus, modules}) => {
      const entries = Object.entries(modules).map(([id, theme]) => {
        const chapter = chapterSlots.get(id)
        if (chapter !== undefined) readingOrder.push(chapter)
        const entry = {module:content.get(id), theme, track:trackIndex, band, chapter, number:items.length + 1}
        byId.set(id, entry)
        items.push(entry)
        return entry
      })
      return {title, focus, entries}
    })
    const episodes = items.reduce((sum, item) => sum + item.module.episodes.length, 0)
    const hours = track.hours[band]
    const moduleHours = hours / items.length
    const pace = modulePace.map(([activity,h])=>[activity, h * moduleHours / 25])
    return {arcs, items, episodes, hours, moduleHours, pace}
  }))
  return {byId, paths, readingOrder}
})()
