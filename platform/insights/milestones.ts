import type {LearningEvent, LearningScope} from '../learning-events.ts'
import type {Session} from '../studio.ts'

const labels = {read:'Reading', listen:'Listening', speak:'Speaking', recall:'Recall'} as const
type Skill = keyof typeof labels
export type Milestone = {
  session: Session
  skill: typeof labels[Skill]
  statement: string
  basis: string
}

// Each short lesson has one exercise per skill. Describe what its prompt asks
// the learner to do, which can be narrower than the lesson's overall goal.
const lessons = new Map<string, Record<'read' | 'listen' | 'speak', string>>([
  ['B01-E01-S001', {
    read:'find Ren’s name on a badge',
    listen:'pick out Ren’s name in his introduction',
    speak:'say hello and give my name'
  }],
  ['B01-E01-S002', {
    read:'find the missing kana in the vowel row',
    listen:'match all five vowel sounds to their kana',
    speak:'say the five Japanese vowels'
  }],
  ['B01-E01-S003', {
    read:'spot ん as the second beat of a name',
    listen:'match Emi’s spoken name to her badge',
    speak:'introduce Ren to someone else'
  }],
  ['B01-E01-S004', {
    read:'find the name in a written introduction',
    listen:'tell when someone says hello without giving a name',
    speak:'return a greeting and introduce myself'
  }],
  ['B01-E01-S005', {
    read:'match names on a hiragana list to katakana badges',
    listen:'tell whose name Emi is checking',
    speak:'ask someone if they’re Ren'
  }],
  ['B01-E01-S006', {
    read:'recognise the words for “one more time” in a request',
    listen:'choose the right badge after hearing a name',
    speak:'ask politely to hear a name again'
  }],
  ['B01-E01-S007', {
    read:'recognise a polite question asking for a name',
    listen:'recognise a reply confirming a name',
    speak:'ask a visitor’s name and give my own'
  }],
  ['B01-E01-S008', {
    read:'match a name on a note to a badge in another script',
    listen:'tell when someone wants me to point out Ren',
    speak:'introduce myself and then introduce Ren'
  }],
  ['B01-E02-S001', {
    read:'distinguish 青羽 from similar names on bus signs',
    listen:'tell when someone reads a bus destination aloud',
    speak:'say Aobane and then read the full destination aloud'
  }],
  ['B01-E03-S001', {
    read:'find the bus to Aobane by its destination sign',
    listen:'tell when a driver points me to another bus',
    speak:'ask a driver if the bus goes to Aobane'
  }],
  ['B01-E04-S001', {
    read:'find a polite request to repeat a direction',
    listen:'recognise that the bus for Aobane is somewhere else',
    speak:'ask for a repeat and check the destination with another driver'
  }],
  ['I05-E02-S001', {
    read:'find a train platform by departure time and destination',
    listen:'pick out the new platform in a station announcement',
    speak:'check a platform change with station staff'
  }],
  ['A07-E04-S001', {
    read:'work out which bus staff can catch after closing',
    listen:'identify the condition for a later bus service',
    speak:'request a later bus and offer to send passenger numbers'
  }],
  ['FB01-E01-S001', {
    read:'find the artist’s name on a club list',
    listen:'identify the next speaker by their introduction',
    speak:'introduce myself to a club for the first time'
  }],
  ['FB02-E02-S001', {
    read:'tell which episodes a fan has seen from their message',
    listen:'tell where to stop a discussion to avoid spoilers',
    speak:'ask how far someone has watched before discussing a show'
  }],
  ['FI04-E03-S001', {
    read:'work out when to pull a lever from game instructions',
    listen:'identify the new signal a teammate suggests',
    speak:'tell a teammate which lever to pull and when'
  }],
  ['FA01-E03-S001', {
    read:'spot a gesture in a story that suggests a welcome',
    listen:'follow Nao’s explanation for a pause in conversation',
    speak:'suggest two ways to interpret an invitation'
  }],
  ['SB01-E01-S001', {
    read:'identify Mori’s name on a staff badge',
    listen:'recognise Ono’s name in a greeting',
    speak:'introduce myself formally at the lodge'
  }],
  ['SB02-E03-S001', {
    read:'find the busiest hours on a reception notice',
    listen:'pick out the time Mori suggests for a chat',
    speak:'ask when it would be convenient to talk'
  }],
  ['SI03-E03-S001', {
    read:'identify the task staff repeat after each booking',
    listen:'recognise a concern about double bookings',
    speak:'ask which booking task would add the most work'
  }],
  ['SA04-E04-S001', {
    read:'identify the limits of an approved trial in meeting notes',
    listen:'tell when a manager wants a trial paused',
    speak:'confirm the scope of a trial and propose weekly reviews'
  }],
  ['LB01-E01-S001', {
    read:'find Aki’s name on a coffee cup',
    listen:'recognise an invitation to take a seat',
    speak:'ask to sit down and comment on a sketch'
  }],
  ['LB04-E02-S001', {
    read:'recognise an invitation for just two people',
    listen:'pick out the alternative time Aki suggests',
    speak:'invite someone for coffee and suggest a day'
  }],
  ['LI05-E03-S001', {
    read:'identify a request to listen in a personal message',
    listen:'tell when Ren offers advice after Aki asks him to listen',
    speak:'explain that I wanted someone to listen'
  }],
  ['LA07-E03-S001', {
    read:'tell what a couple has yet to decide about moving in',
    listen:'recognise an assumption about a decision deadline',
    speak:'express a wish to live together while asking for time'
  }]
])

// Each sequence has distinct prompts within each skill. A rating on
// one prompt says nothing about how the learner handled the others.
const badge = new Map<string, [Skill, string]>([
  ['A001', ['read','match a guest’s written name to a badge']],
  ['A002', ['read','find a badge collector’s name on a list']],
  ['A003', ['read','choose the question that checks a guest’s name']],
  ['A004', ['listen','distinguish a speaker’s name from the name they ask about']],
  ['A005', ['listen','identify the guest from a spoken introduction']],
  ['A006', ['listen','tell when someone repeats their name on request']],
  ['A007', ['listen','identify a guest from a question and its reply']],
  ['A008', ['speak','return a greeting and give the name on my badge']],
  ['A009', ['speak','confirm my name and repeat it when asked']],
  ['A010', ['speak','ask who Ren is and check with him directly']],
  ['A011', ['speak','greet an interviewer and point out the guest']],
  ['A012', ['recall','recall how to ask a visitor’s name politely']],
  ['A013', ['recall','recall how to ask to hear a name again']],
  ['A014', ['recall','recall how to ask which person is Ren']],
  ['A015', ['recall','recall how to introduce Ren to an interviewer']]
])

// The ten-activity sessions share these permanent IDs. Keep the mapping
// independent of activity order so inserting a new task cannot shift a rating.
type Pair = [string, string]
type Triple = [string, string, string]
function sequence(read: Pair, listen: Pair, speak: Triple, recall: Triple) {
  return new Map<string, [Skill, string]>([
    ['A001',['read',read[0]]], ['A002',['read',read[1]]],
    ['A003',['listen',listen[0]]], ['A004',['listen',listen[1]]],
    ['A005',['speak',speak[0]]], ['A006',['speak',speak[1]]], ['A007',['speak',speak[2]]],
    ['A008',['recall',recall[0]]], ['A009',['recall',recall[1]]], ['A010',['recall',recall[2]]]
  ])
}
const routes = sequence(
  [
    'match the name on a route card to the bus for Sakuradai',
    'find Hoshikawa on a board of bus destinations'
  ],
  [
    'tell when a dispatcher directs me to a different bus for Hoshikawa',
    'recognise confirmation that the bus goes to Sakuradai'
  ],
  [
    'ask about Sakuradai and thank the person who confirms the route',
    'ask to hear a direction again and check the next bus for Hoshikawa',
    'ask about the same route casually with family and politely with a driver'
  ],
  [
    'recall how to ask if a bus goes to Hoshikawa',
    'recall how to ask for a repeat and check another bus for Sakuradai',
    'recall how to get a driver’s attention, check the Aobane bus and say thanks'
  ]
)
const checkIn = sequence(
  [
    'find Tanaka on a guest list',
    'match the kana label for Tanabe to the name on a booking'
  ],
  ['hear when a host checks the wrong surname', 'hear a request to repeat my name'],
  [
    'answer a name check as Tanaka',
    'check in and confirm my name as Tanabe',
    'introduce myself formally at a hotel and confirm my surname'
  ],
  [
    'introduce myself to claim a booking',
    'recall how to correct Tanabe to Tanaka politely',
    'repeat and confirm my surname'
  ]
)
const keys = sequence(
  ['match a key tag to Tanabe’s written surname', 'recognise the words for “my key” in a caption'],
  [
    'tell whose key the host means by それ',
    'follow a host’s cue to take a key'
  ],
  [
    'check my key after a correction',
    'ask about keys near me and across the room',
    'ask a roommate and a host about a key'
  ],
  [
    'ask if a nearby key is mine',
    'ask if a distant key is Tanabe’s',
    'check the mountain key and say thanks'
  ]
)
const room = sequence(
  [
    'find the second floor on a directory',
    'match 二〇三号室 to door 203'
  ],
  [
    'tell when I hear only a floor number',
    'hear another guest’s room number, 205'
  ],
  [
    'ask separately about my floor and my room number',
    'confirm my floor and room together',
    'check my room with a friend and a clerk'
  ],
  [
    'ask from memory which floor my room is on',
    'ask which room on my floor is mine',
    'recall how to check room 203 on the second floor politely'
  ]
)
const bath = sequence(
  [
    'read entrance and exit signs',
    'read bath and dining room signs'
  ],
  [
    'follow directions to the bath',
    'direct another guest to the dining room after hearing the host'
  ],
  [
    'point out the stairs on a plan',
    'check which floor the bath is on',
    'ask a friend and a host where the bath is'
  ],
  [
    'ask a host where the bath is',
    'check the stairs and first floor from memory',
    'ask about the bath casually and politely'
  ]
)
const hostel = sequence(
  [
    'match a guest card to a hostel booking',
    'read 三〇一 on a key'
  ],
  [
    'catch a key mismatch and find the correct room on the right',
    'follow directions upstairs and left'
  ],
  [
    'check in and flag a wrong key',
    'check the key to 205 and say thanks',
    'point out a key mix-up to a friend and a hostel clerk'
  ],
  [
    'recall how to check in as Yamamoto',
    'correct room 301 to 205',
    'confirm the room on the right and say thanks'
  ]
)
const specials = sequence(
  [
    'match a picture of a rice ball to おにぎり',
    'find the price of jam toast'
  ],
  [
    'pick out Emi’s second special',
    'hear when rice balls are available'
  ],
  [
    'ask about specials and rice balls',
    'explain when rice balls are available',
    'ask a friend and a server about food'
  ],
  [
    'ask about today’s specials',
    'ask about rice balls two ways',
    'say rice balls are available from lunch'
  ]
)
const coffees = sequence(
  ['spot both long vowels in コーヒー', 'read a ticket for one tea'],
  [
    'hear that a café serves coffee as well as tea',
    'hear the drink, size and cup count'
  ],
  [
    'order coffee for two',
    'offer two sizes and check a coffee order',
    'ask a friend and a server for two coffees'
  ],
  [
    'ask if tea is available',
    'order two small coffees from memory',
    'count one large tea and two small coffees'
  ]
)
const fillings = sequence(
  ['read strawberry and egg labels', 'find a savoury food label'],
  [
    'choose a sandwich after hearing which fruit Ren likes',
    'recognise a change from a sweet to a savoury preference'
  ],
  [
    'discuss a breakfast preference and a choice of filling',
    'agree on a sweet breakfast',
    'tell a close friend and a new companion that I like sweet things'
  ],
  [
    'recall how to share a preference and ask about Ren’s in return',
    'explain from memory why I chose the strawberry filling',
    'suggest fruit sandwiches for two'
  ]
)
const toast = sequence(
  [
    'read a sold-out sign at breakfast',
    'total two breakfasts from a slip'
  ],
  [
    'hear Emi offer a replacement',
    'recognise that only one sandwich is left'
  ],
  [
    'change a sandwich order',
    'order toast and check the full bill',
    'ask a friend and a server for a replacement'
  ],
  [
    'recall how to ask politely for two fruit sandwiches',
    'recall how to point to a replacement and ask for one',
    'recall how to check a bill of 900 yen'
  ]
)
const kiosk = sequence(
  [
    'read a sold-out sign at a kiosk',
    'plan lunch for 550 yen'
  ],
  [
    'match another passenger’s spoken order to the right bag and payment',
    'choose coins for a spoken total'
  ],
  [
    'order lunch within a budget',
    'add tea and check a three-item order',
    'check a shared bill with a friend and a cashier'
  ],
  [
    'switch to two rice balls',
    'add tea and confirm 800 yen',
    'recall how to check the price of a smaller lunch order'
  ]
)
const lake = sequence(
  ['find Naka Station in katakana', 'read arrows for the bridge and market'],
  ['place the market to the right of the station', 'locate a stop across the river'],
  [
    'ask Ren about the market and return stop',
    'give both left and right directions',
    'point out a stop to a friend and a guide'
  ],
  [
    'ask where the market is',
    'say the bus stop is across the river',
    'say there’s a stop near the bridge'
  ]
)
const weekend = sequence(
  ['find Saturday on a timetable', 'read the weekend departure'],
  ['match half past nine to 9時30分', 'spot a missed Friday bus'],
  [
    'ask about Saturday and confirm a departure',
    'ask which day and give the weekday time',
    'ask a clerk and a friend about Saturday'
  ],
  ['ask when the Naka bus runs', 'check the nine thirty departure', 'confirm a quarter past nine']
)
const outing = sequence(
  ['trace a walk from station to market', 'read two walking times'],
  ['hear where a bus ride ends', 'hear when someone plans to walk from the inn'],
  [
    'explain a route or a change of plan',
    'compare two walks aloud',
    'explain a bus ride to a guide and a friend'
  ],
  ['ask how to reach the market', 'describe a bus ride and a walk', 'say I’ll walk from the inn']
)
const bridge = sequence(
  ['find the return stop on a plan', 'trace a left turn facing west'],
  ['follow a voice note across a bridge', 'hear which turn leads to the café'],
  [
    'check and correct a turn',
    'guide a visitor past a wrong turn',
    'check a turn with a guide and a friend'
  ],
  [
    'ask about the stop outside the station',
    'give and check a left turn',
    'say a bus stop will come into view'
  ]
)
const coast = sequence(
  ['find the taxi exit', 'read a departure and plan a meeting'],
  ['recognise Sakai in an announcement', 'hear when to leave the coast'],
  [
    'check the exit and departure time',
    'agree on a meeting before the bus leaves',
    'suggest a meeting casually and politely'
  ],
  ['correct west to east', 'suggest meeting at the east exit', 'check a departure from the coast at four thirty']
)
const morning = sequence(
  ['find the next live show on a weekly schedule', 'read the end of a Friday shift'],
  ['work out how long Haru is up before his show', 'hear a different Sunday wake-up time'],
  [
    'tell an interviewer about my mornings and Sundays',
    'ask a radio guest about their morning routine',
    'tell a housemate and an interviewer when I get up'
  ],
  [
    'say I get up at five on weekdays',
    'describe a seven o’clock routine casually and politely',
    'correct a Sunday wake-up time'
  ]
)
const poster = sequence(
  ['recognise Cherry Bell in katakana', 'tell rehearsal and concert times apart on a flyer'],
  ['hear a correction from the fourth to the fourteenth', 'pick out the twenty-fourth as the next gig date'],
  [
    'check a band name or clarify a concert date',
    'give a concert date, weekday and start time',
    'share a date with a close friend and a new fan'
  ],
  ['give the date of the next gig', 'ask and answer when the show starts', 'correct a date to Friday the fourteenth']
)
const invitation = sequence(
  ['recognise a polite written invitation', 'find an acceptance in a group chat'],
  ['hear an acceptance and a question about where to meet', 'recognise a hesitant reply about Friday'],
  [
    'invite Emi to a concert and handle a reply',
    'accept an invitation and suggest meeting at six',
    'invite a close friend and a new acquaintance along'
  ],
  [
    'open a message with my name and news of a gig',
    'invite someone and practise a gentle refusal',
    'suggest the station and agree on six'
  ]
)
const call = sequence(
  ['allow time after a shift on a rota', 'find a message agreeing to meet at six'],
  ['hear a work commitment behind a hesitation', 'distinguish two agreed times in spoken replies'],
  [
    'work around a late shift on the phone',
    'invite someone and confirm a revised plan',
    'suggest a later lift to a friend and an acquaintance'
  ],
  ['say six works for me', 'decline six gently and offer seven', 'confirm seven in front of the station']
)
const museum = sequence(
  ['fit a full hour into museum opening times', 'match two calendars to a museum’s hours'],
  ['hear an alternative day for a visit', 'spot a proposed meeting at closing time'],
  [
    'change a plan to fit a visitor’s schedule',
    'confirm the hour and agree on a meeting place',
    'settle on Sunday afternoon with a friend and a visitor'
  ],
  [
    'ask when to visit a museum and offer Saturday afternoon',
    'give a closing time and suggest an earlier visit',
    'confirm the day, hour and meeting point for a museum visit'
  ]
)
const snowboard = sequence(
  ['find a snowboard package sign', 'read which item a rental tag lists separately'],
  ['match a spoken list of gear to a picture', 'hear which pair comes with a rental'],
  [
    'ask about a package and check an extra item',
    'explain which gear is included and which is separate',
    'check about boots with a friend and a rental clerk'
  ],
  [
    'invite someone to go snowboarding together',
    'ask to hire a snowboard and check what comes with it',
    'check whether boots and gloves are included'
  ]
)
const sizes = sequence(
  ['find a boot size on a rack labelled in kanji', 'recognise a polite request to try on a jacket'],
  ['pick out the size the owner recommends first', 'hear a request to try on the 27 cm boots'],
  [
    'check a boot size and ask for the pair I want',
    'correct a size and show a customer where to try it on',
    'ask to try on a jacket with a friend and in a shop'
  ],
  [
    'list two boot sizes and suggest the smaller one first',
    'ask for the 26 cm boots and request a fitting',
    'ask permission to try on the 27 cm pair'
  ]
)
const fit = sequence(
  ['match a board’s length to its size label', 'recognise a note about a perfect fit'],
  ['hear which colour is left in a given size', 'recognise a request for a smaller pair'],
  [
    'ask to see another pair of boots that might fit better',
    'compare two pairs and describe a perfect fit',
    'ask a friend and a shop owner for bigger boots'
  ],
  [
    'say the boots are tight and ask for a larger pair',
    'ask to see the black ones without naming the item again',
    'explain why I prefer the second pair of boots'
  ]
)
const deadline = sequence(
  ['find the cheaper rental from price notes', 'check a holiday rate against my budget'],
  ['hear a morning rental price and deadline', 'correct a return time after hearing a full-day offer'],
  [
    'say I’d like to use the gear in the afternoon too',
    'quote a full-day rental and give the return deadline',
    'check a return deadline with a friend and a shop owner'
  ],
  [
    'ask a package price and give the morning rate',
    'give two customers their different return deadlines',
    'check and confirm a five o’clock return'
  ]
)
const bikes = sequence(
  ['choose a bike within budget from a new rate card', 'compare return rules at two desks'],
  ['hear the hourly rate and deadline for a bike', 'work out how long I have after a deadline changes'],
  [
    'change bikes and explain which is easier to ride',
    'check a rental price and deadline and pass them on',
    'compare bikes for a friend and a clerk'
  ],
  [
    'explain that a saddle is high and ask to switch bikes',
    'state and confirm an earlier return time',
    'recall the cost and deadline for a bike and tell a friend'
  ]
)
const forecast = sequence(
  ['find the day snow is forecast', 'use a weather report to choose where to photograph snow'],
  ['identify the day and town in a radio forecast', 'match a second forecast to its day and location'],
  [
    'report falling snow and answer a follow-up question',
    'ask about the view and point out an upcoming announcement',
    'tell a host and a sleepy roommate that it’s snowing'
  ],
  [
    'give two forecasts with the day, place and weather',
    'ask permission to turn up the radio',
    'describe falling rain and say what I can’t see'
  ]
)
const sequences = new Map([
  ['B01-E01-S009',badge],['B01-E05-S001',routes],['B02-E01-S001',checkIn],
  ['B02-E02-S001',keys],['B02-E03-S001',room],['B02-E04-S001',bath],['B02-E05-S001',hostel],
  ['B03-E01-S001',specials],['B03-E02-S001',coffees],
  ['B03-E03-S001',fillings],['B03-E04-S001',toast],['B03-E05-S001',kiosk],
  ['B04-E01-S001',lake],['B04-E02-S001',weekend],['B04-E03-S001',outing],
  ['B04-E04-S001',bridge],['B04-E05-S001',coast],
  ['B05-E01-S001',morning],['B05-E02-S001',poster],['B05-E03-S001',invitation],
  ['B05-E04-S001',call],['B05-E05-S001',museum],
  ['B06-E01-S001',snowboard],['B06-E02-S001',sizes],['B06-E03-S001',fit],
  ['B06-E04-S001',deadline],['B06-E05-S001',bikes],
  ['B07-E01-S001',forecast]
])

function prompt(event: Extract<LearningEvent, {type:'attempt'}>, vowels: Set<string>): [Skill, string] | undefined {
  const {sessionId, skillId, activityId, turnId} = event
  const tasks = sequences.get(sessionId)
  if (tasks) {
    const task = tasks.get(activityId)
    // The player records one self-rating after the second spoken turn.
    if (task?.[0] === skillId && turnId === (skillId === 'speak' ? 'T002' : undefined)) return task
    return
  }
  const lesson = lessons.get(sessionId)
  if (!lesson || activityId !== skillId || (skillId !== 'read' && skillId !== 'listen' && skillId !== 'speak')) return
  if (sessionId === 'B01-E01-S002' && skillId === 'listen') {
    // Shuffling changes playback order but each sound keeps its own ID.
    if (!turnId || !/^T00[1-5]$/.test(turnId)) return
    vowels.add(turnId)
    if (vowels.size < 5) return
  } else if (turnId !== undefined) return
  return [skillId, lesson[skillId]]
}

/** Both inputs come from the same studyInsights window. Use its first-try
 * and help rules and its recorded completions, never the legacy done flag. */
export function studyMilestones(scope: LearningScope, sessions: readonly Session[],
  independent: readonly LearningEvent[], finished: ReadonlySet<string>): Milestone[] {
  if (scope.courseId !== 'ja-aobane' || scope.language !== 'ja') return []
  const known = new Map(sessions.filter(s => finished.has(s.id)).map(s => [s.id, s]))
  const rows = new Map<string, Milestone>()
  const vowels = new Set<string>()
  for (const event of independent) {
    if (event.type !== 'attempt' || event.outcome !== 'independent') continue
    const session = known.get(event.sessionId)
    if (!session) continue
    const task = prompt(event, vowels)
    if (!task) continue
    const [skillId, action] = task
    const skill = labels[skillId]
    const basis = skillId === 'speak' || skillId === 'recall' ? 'Self-rated without help' : 'First try without help'
    // Show the most recent example of each skill in this lesson once.
    const key = session.id + ':' + skillId
    rows.delete(key)
    rows.set(key, {session, skill, statement:'I can ' + action + '.', basis})
  }
  return [...rows.values()].reverse()
}
