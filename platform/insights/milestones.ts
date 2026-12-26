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
const routes = new Map<string, [Skill, string]>([
  ['A001', ['read','match the name on a route card to the bus for Sakuradai']],
  ['A002', ['read','find Hoshikawa on a board of bus destinations']],
  ['A003', ['listen','tell when a dispatcher directs me to a different bus for Hoshikawa']],
  ['A004', ['listen','recognise confirmation that the bus goes to Sakuradai']],
  ['A005', ['speak','ask about Sakuradai and thank the person who confirms the route']],
  ['A006', ['speak','ask to hear a direction again and check the next bus for Hoshikawa']],
  ['A007', ['speak','ask about the same route casually with family and politely with a driver']],
  ['A008', ['recall','recall how to ask if a bus goes to Hoshikawa']],
  ['A009', ['recall','recall how to ask for a repeat and check another bus for Sakuradai']],
  ['A010', ['recall','recall how to get a driver’s attention, check the Aobane bus and say thanks']]
])
const checkIn = new Map<string, [Skill, string]>([
  ['A001', ['read','find Tanaka on a guest register with two similar surnames']],
  ['A002', ['read','match the kana label for Tanabe to the name on a booking']],
  ['A003', ['listen','hear when a host checks the wrong surname']],
  ['A004', ['listen','recognise a request to repeat my name at check-in']],
  ['A005', ['speak','respond to a guesthouse host’s name check as Tanaka']],
  ['A006', ['speak','check in as Tanabe and confirm the booking name']],
  ['A007', ['speak','introduce myself formally at a hotel and confirm my surname']],
  ['A008', ['recall','recall a two-sentence introduction for a guesthouse booking']],
  ['A009', ['recall','recall how to correct Tanabe to Tanaka politely']],
  ['A010', ['recall','repeat my surname slowly and confirm it when the host reads it back']]
])
const keys = new Map<string, [Skill, string]>([
  ['A001', ['read','match a key tag to Tanabe’s written surname']],
  ['A002', ['read','recognise the words for “my key” in a caption']],
  ['A003', ['listen','identify whose key the host means when she says それ']],
  ['A004', ['listen','act on a host’s confirmation as she points to a key']],
  ['A005', ['speak','check which key to take after the host corrects me']],
  ['A006', ['speak','ask about keys near me and across the room']],
  ['A007', ['speak','change how I ask about a key with a roommate and a host']],
  ['A008', ['recall','recall how to ask politely if the key beside me is mine']],
  ['A009', ['recall','ask from memory if a distant key belongs to Tanabe']],
  ['A010', ['recall','check the mountain key and thank the host from memory']]
])
const room = new Map<string, [Skill, string]>([
  ['A001', ['read','find the second floor on a Japanese guesthouse directory']],
  ['A002', ['read','match 二〇三号室 on a room list to door 203']],
  ['A003', ['listen','tell when I have heard only the floor of my room']],
  ['A004', ['listen','pick out room 205 when another guest gets their assignment']],
  ['A005', ['speak','ask separately about my floor and my room number']],
  ['A006', ['speak','confirm the floor and room together before leaving reception']],
  ['A007', ['speak','check my room details with a friend and a receptionist']],
  ['A008', ['recall','ask from memory which floor my room is on']],
  ['A009', ['recall','ask for the room number when I already know the floor']],
  ['A010', ['recall','recall how to check room 203 on the second floor politely']]
])
const bath = new Map<string, [Skill, string]>([
  ['A001', ['read','distinguish the entrance and exit signs on a plan']],
  ['A002', ['read','pick out the bath and dining room signs by the stairs']],
  ['A003', ['listen','use a spoken direction to find the bath on a plan']],
  ['A004', ['listen','direct another guest to the dining room after hearing the host']],
  ['A005', ['speak','check the stairs on a plan by pointing and asking in Japanese']],
  ['A006', ['speak','confirm the floor of the bath and respond to a landmark']],
  ['A007', ['speak','ask a friend and a member of staff where to find the bath']],
  ['A008', ['recall','recall a polite way to get the host’s attention and ask about the bath']],
  ['A009', ['recall','check the stairs and first floor from memory']],
  ['A010', ['recall','recall both a short and a polite question about the bath']]
])
const hostel = new Map<string, [Skill, string]>([
  ['A001', ['read','use a new guest card to choose the matching hostel booking']],
  ['A002', ['read','read the room number on a key marked 三〇一']],
  ['A003', ['listen','catch a key mismatch and find the correct room on the right']],
  ['A004', ['listen','follow the clerk’s directions upstairs and to the left']],
  ['A005', ['speak','check in under a guest card name and flag a misplaced key']],
  ['A006', ['speak','check the replacement key for 205 and thank the clerk after directions']],
  ['A007', ['speak','point out a key mix-up to a friend and a hostel clerk']],
  ['A008', ['recall','recall how to check in as Yamamoto']],
  ['A009', ['recall','explain a wrong key for 301 and confirm 205 from memory']],
  ['A010', ['recall','recall how to confirm the room on the right and thank the clerk']]
])
const specials = new Map<string, [Skill, string]>([
  ['A001', ['read','match a picture of a rice ball to おにぎり']],
  ['A002', ['read','find the price of toast with jam on a handwritten menu']],
  ['A003', ['listen','pick out the second special when Emi lists two breakfast dishes']],
  ['A004', ['listen','hear when the café will start serving rice balls']],
  ['A005', ['speak','take part in a café exchange about the specials and rice balls']],
  ['A006', ['speak','tell a customer when rice balls are available on two different visits']],
  ['A007', ['speak','ask a friend and a café owner about the same food']],
  ['A008', ['recall','recall how to ask about today’s specials without naming a dish']],
  ['A009', ['recall','recall a polite and a casual way to ask about rice balls']],
  ['A010', ['recall','tell a customer from memory that rice balls are available from lunchtime']]
])
const coffees = new Map<string, [Skill, string]>([
  ['A001', ['read','spot both long vowel marks in コーヒー']],
  ['A002', ['read','read a ticket for one cup of tea']],
  ['A003', ['listen','hear that a café serves coffee as well as tea']],
  ['A004', ['listen','pick out the drink, size and number of cups for another table']],
  ['A005', ['speak','order two coffees after hearing the choices']],
  ['A006', ['speak','offer two sizes and check a customer’s coffee order']],
  ['A007', ['speak','ask a friend and a café server for two cups of coffee']],
  ['A008', ['recall','recall how to ask whether the café has tea']],
  ['A009', ['recall','order two small coffees from memory']],
  ['A010', ['recall','recall the counters for one large tea and two small coffees']]
])
const fillings = new Map<string, [Skill, string]>([
  ['A001', ['read','tell the strawberry and egg labels apart']],
  ['A002', ['read','pick out a savoury taste on a kitchen label']],
  ['A003', ['listen','choose a sandwich after hearing which fruit Ren likes']],
  ['A004', ['listen','recognise a change from a sweet to a savoury preference']],
  ['A005', ['speak','discuss a breakfast preference and a choice of filling']],
  ['A006', ['speak','agree about sweet food and respond to a breakfast suggestion']],
  ['A007', ['speak','tell a close friend and a new companion that I like sweet things']],
  ['A008', ['recall','recall how to share a preference and ask about Ren’s in return']],
  ['A009', ['recall','explain from memory why I chose the strawberry filling']],
  ['A010', ['recall','recall how to suggest that we both have fruit sandwiches']]
])
const toast = new Map<string, [Skill, string]>([
  ['A001', ['read','identify which breakfast is still available beside a sold-out sign']],
  ['A002', ['read','work out the cost of two breakfasts from a counter slip']],
  ['A003', ['listen','hear which alternative Emi offers when a sandwich sells out']],
  ['A004', ['listen','recognise that only one sandwich is left']],
  ['A005', ['speak','adjust my sandwich order when Emi cannot supply two']],
  ['A006', ['speak','order one toast and check the total including both coffees']],
  ['A007', ['speak','point to the replacement I want and ask a friend and a café owner for one']],
  ['A008', ['recall','recall how to ask politely for two fruit sandwiches']],
  ['A009', ['recall','recall how to point to a replacement and ask for one']],
  ['A010', ['recall','recall how to check a bill of 900 yen']]
])
const kiosk = new Map<string, [Skill, string]>([
  ['A001', ['read','read a sold-out sign beside the boxed lunches at a station kiosk']],
  ['A002', ['read','use a price list to buy tea and a snack with 550 yen']],
  ['A003', ['listen','match another passenger’s spoken order to the right bag and payment']],
  ['A004', ['listen','choose the coins to pay a kiosk total I hear']],
  ['A005', ['speak','respond to a kiosk cashier and stay within a lunch budget']],
  ['A006', ['speak','add a tea and check the total for three items']],
  ['A007', ['speak','check a shared bill with a friend and a cashier']],
  ['A008', ['recall','recall how to switch from a boxed lunch to two rice balls']],
  ['A009', ['recall','add one tea and confirm a total of 800 yen from memory']],
  ['A010', ['recall','recall how to check the price of a smaller lunch order']]
])
const sequences = new Map([
  ['B01-E01-S009',badge],['B01-E05-S001',routes],['B02-E01-S001',checkIn],
  ['B02-E02-S001',keys],['B02-E03-S001',room],['B02-E04-S001',bath],['B02-E05-S001',hostel],
  ['B03-E01-S001',specials],['B03-E02-S001',coffees],
  ['B03-E03-S001',fillings],['B03-E04-S001',toast],['B03-E05-S001',kiosk]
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
