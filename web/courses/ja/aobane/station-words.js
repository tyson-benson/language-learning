// Station and guesthouse practice. Cuts are [onset, release] in ms on the named recording.
// Repeated introductions share vocabulary but each take has its own timing.
const stationWords = (() => {
  const question = ['か','particle','か','ka','Question marker',
    'Add か to a polite statement to ask a question. レンさんですか checks whether you have the right person.',
    'Listen for the short か after です. A question in Japanese can end with 。']
  const haru = ['はる','name','はる','Haru','Haru · a given name',
    'Haru gives his name at the arrivals desk. Listen for です after it.',
    'ハル is the same name in katakana. The word for spring, 春, is also read はる.']
  const introduction = (word,name,cuts) => ({
    ja:['hello',word,'desu'], en:[['Hello',0],'. I',['’m',2],' ',[name,1],'.'], cuts
  })
  const vowel = (kana,letter,usage,note,start,end) => ({
    ja:[[kana,'sound',kana,letter,'Vowel · '+letter,usage,note]],
    en:['The vowel ',[letter,0],'.'], cuts:[[start,end]]
  })
  // Bus practice uses separate performances from the original pilot scene.
  const aobane = ['青羽','name','あおばね','Aobane','Aobane · the town',
    'Look for 青羽 on the bus sign. Say the town name first when you ask where the bus goes.',
    'Give each vowel at the start a beat of its own. Count あ・お・ば・ね.']
  const sakuradai = ['桜台','name','さくらだい','Sakuradai','Sakuradai · a destination',
    'Look for 桜台 on the sign and listen for the name before 行き.',
    'Give the final い a beat of its own. Count さ・く・ら・だ・い.']
  const hoshikawa = ['星川','name','ほしかわ','Hoshikawa','Hoshikawa · a destination',
    'When you hear 星川 at the start of the route name, listen for 行き next.',
    'Count ほ・し・か・わ. The last わ belongs to the name.']
  const bound = ['行き','noun','ゆき','yuki','Bound for · going to',
    'Put 行き after the destination. 青羽行き means “bound for Aobane”. The bus is understood.',
    'The speakers here say ゆき. You may also hear いき for the same spelling on a sign.']
  const busDesu = ['です','grammar','です','desu','Is · polite ending',
    'After the destination, です gives a polite answer. Add か to turn it into a question.',
    'The final vowel in です is often very light, especially before か.']
  const busKa = ['か','particle','か','ka','Question marker',
    'Ren adds か to ask whether the bus goes to the place he names.',
    'Listen to the very end. 行きです confirms the route and 行きですか asks about it.']
  const there = ['あちら','pronoun','あちら','achira','Over there · that way',
    'Follow the direction the speaker indicates. あちらです can answer a question about where to go.',
    'Compare こちら (this way) with あちら (over there, away from both speakers).']
  const direction = ['です','grammar','です','desu','Is · polite ending',
    'The speaker ends the directions politely. あちらです is enough when the destination is clear.',
    'Listen for です immediately after ら. Add か to check the direction with あちらですか。']
  const sign = (place,at,route=true) => {
    const [base,,reading] = place
    const ruby = new Map([[at,{base,reading}]])
    if (route) ruby.set(at+base.length,{base:'行',reading:'ゆ'})
    return ruby
  }
  // A place and 行き run together. For isolated taps, use Ren’s complete
  // 青羽 and the ending of his short 青羽行き recording.
  const townClip = ['audio/bus-town.mp3',.110,.739]
  const boundClip = ['audio/bus-bound.mp3',.610,.882]
  const routeQuestion = (place,cuts) => ({
    ja:[place,bound,busDesu,busKa], ruby:sign(place,0),
    en:[['Is',2],' ',['this bus',-1],' ',['for',1],' ',[place[3],0],'?'],
    pronunciations:place===aobane ? {0:townClip,1:boundClip} : {1:boundClip}, cuts
  })
  const no = ['いいえ','phrase','いいえ','iie','No',
    'This bus goes somewhere else. Keep listening to find out where to go.',
    'Hold the first vowel for two beats. Count い・い・え.']
  const redirect = (place,cuts) => ({
    ja:[no,place,bound,
      ['は','particle','わ','wa','Topic marker',
        'は marks the whole route as the topic. The next words tell you where that bus is.',
        'Read this particle as wa. In 星川行きは, listen for わ before 行き and wa again after it.'],
      there,direction
    ],
    ruby:sign(place,4),
    en:[['No',0],'. ',['The bus',-1],' ',['for',2],' ',[place[3],1],' ',['is',5],' ',['over there',4],'.'],
    cuts
  })
  // At check-in the host adds 様, but the guest gives just the family name.
  const tanaka = ['田中','name','たなか','Tanaka','Tanaka · a family name',
    'Look for 中 at the end of the name on the booking. Give your own name followed by です.',
    'Tap three beats, た・な・か. Keep the last か short. It belongs to the name, even when you hear です after it.']
  const tanabe = ['田辺','name','たなべ','Tanabe','Tanabe · a family name',
    'Both names start with 田 and the sound たな. Look for 辺 and listen for the last beat, べ.',
    'The two small strokes on へ change it to べ. Close your lips for the voiced b in た・な・べ.']
  const sama = ['様','grammar','さま','sama','Respectful title for a guest',
    'The host puts 様 after a guest’s name. It shows more respect than さん. Leave it off your own name.',
    'The two beats さ・ま come after the whole family name. The sound just before さ tells you which booking the host found.']
  const booking = ['予約','noun','よやく','yoyaku','Reservation · booking',
    'Use 予約しています at reception when you already have a booking.',
    'Count よ・や・く. Both よ and や are full-sized kana. Give each its own beat.']
  const booked = ['しています','verb','しています','shite imasu','Have made · have in place',
    'Here 予約しています means you made the reservation earlier and it still stands.',
    'Listen for し・て・い・ま・す. You may hear してます in quicker speech, with the い left out.']
  const nameRuby = (word,at=0) => new Map([[at,{base:word[0],reading:word[2]}]])
  const guestRuby = word => nameRuby(word).set(2,{base:'様',reading:'さま'})
  const reservation = (word,cuts) => ({
    ja:[word,'desu',booking,booked], ruby:nameRuby(word).set(5,{base:'予約',reading:'よやく'}),
    en:[['I’m',1],' ',[word[3],0],'. ',['I have',3],' a ',['reservation',2],'.'], cuts
  })
  // Follow the speaker’s gesture. The same key can be これ for one person
  // and それ for the person across the counter.
  const key = ['鍵','noun','かぎ','kagi','Key',
    'Point to a key and check who it belongs to. Add the owner before の鍵, as in 私の鍵.',
    'Count か・ぎ. The two marks on き give you a voiced g in ぎ.']
  const guestRoom = ['お部屋','noun','おへや','oheya','Your room · polite',
    'The host puts お before 部屋 when talking to a guest about their room. お部屋の鍵 is the room key.',
    'The first beat is お. The や at the end of へ・や is a full beat.']
  const thisKey = ['これ','pronoun','これ','kore','This one',
    'Use これ for a key close to you. It stands for the whole object, so you can point and say これ.',
    'Listen for こ・れ. Before the noun 鍵, use この鍵 for “this key”.']
  const thatKey = ['それ','pronoun','それ','sore','That one · near you',
    'The guest points to a key. From across the counter, the host calls the same key それ.',
    'Hear how the first beat changes from こ in これ to そ in それ. Both end in れ.']
  const farKey = ['あれ','pronoun','あれ','are','That one over there',
    'Use あれ for something away from both of you. A gesture helps the listener find it.',
    'Count あ・れ. Listen for は after it when the speaker makes the distant key the topic.']
  const nearHost = ['こちら','pronoun','こちら','kochira','This one here · polite',
    'A member of staff can use こちら to indicate the item they are offering. Follow their hand.',
    'Count こ・ち・ら. Compare これ for an object and あちら for a direction further away.']
  const owner = ['私','pronoun','わたし','watashi','I · me',
    'Put の after 私 to show which key is yours. 私の鍵 means “my key”.',
    'Give わ・た・し three beats. You may also hear the more formal reading わたくし.']
  const belonging = ['の','particle','の','no','Belonging to · for',
    'Say the person or room first and the object last. In 田辺様の鍵 the key belongs to Tanabe.',
    'Listen for the short の between the two parts. 私の鍵 runs together as わたしのかぎ.']
  const mountain = ['山','noun','やま','yama','Mountain',
    'Here the picture on the tag tells the keys apart. 山の鍵 is the key with the mountain.',
    'Count や・ま. You can also hear やま at the start of names such as 山本.']
  const motif = ['の','particle','の','no','With · marked by',
    'The word before の can identify a design. 山の鍵 picks out the key by the picture on the tag.',
    'Say やまのかぎ as one group. Keep の short between ま and か.']
  const topic = ['は','particle','わ','wa','Topic marker',
    'は sets up what you are asking or talking about. これは means “as for this one”.',
    'This particle is written は and pronounced wa. Listen for it after the whole topic.']
  const politeEnd = ['です','grammar','です','desu','Is · are · polite ending',
    'です makes a polite statement. A room number or a place followed by です can be a complete answer.',
    'The final vowel is often light. Keep listening for an extra か or ね.']
  const ask = ['か','particle','か','ka','Question marker',
    'After です, か asks for an answer. You can check a guess or ask for missing information.',
    'Listen for a short か at the very end. A polite question can be written with 。']
  const check = ['ね','particle','ね','ne','Right? · checking agreement',
    'Say back the detail you heard and end in ね to invite confirmation or a correction.',
    'Give ね a beat of its own. With staff you hear ですね. With a friend you may hear だよね.']
  const plainEnd = ['だ','grammar','だ','da','Is · plain ending',
    'Use だ in a statement with a friend. At the desk, です keeps the same message polite.',
    'This is one beat. Listen for よ or よね just after it.']
  const tell = ['よ','particle','よ','yo','Drawing attention',
    'よ brings a detail to the other person’s attention. Add ね to ask whether they agree.',
    'Keep the single beat よ attached to だ. Listen through the end for an extra ね.']
  const attention = ['すみません','phrase','すみません','sumimasen','Excuse me',
    'Use this to get someone’s attention before asking a question or pointing out a mix-up.',
    'Count す・み・ま・せ・ん. Give ん its own beat before the next phrase.']
  const wrongKey = ['いいえ','phrase','いいえ','iie','No',
    'A gentle いいえ tells you to pause. Listen for the name that follows before taking the key.',
    'Count い・い・え. The first vowel lasts for two beats.']

  // A floor is counted in 階. A room is identified by digits and 号室.
  const room = ['部屋','noun','へや','heya','Room',
    '部屋は何階ですか asks about the floor your room is on. The host may say お部屋.',
    'Give へ and や separate beats. The や is full size.']
  const whichFloor = ['何階','noun','なんがい','nangai','Which floor?',
    'Ask 何階ですか when you need a floor. Listen for a number followed by 階 in the reply.',
    'Here 階 sounds like がい after なん. Count な・ん・が・い. Compare にかい for the second floor.']
  const whichRoom = ['何号室','noun','なんごうしつ','nangōshitsu','Which room number?',
    'Use 何号室ですか to ask for the number on the door. The listener already knows which building you mean.',
    'Hold ごう across two beats and keep the ending し・つ. Count な・ん・ご・う・し・つ.']
  const secondFloor = ['二階','noun','にかい','nikai','Second floor · 2F',
    'Look for 2F on the plan. In Japan the floor at ground level is normally 一階, so 二階 is one level up.',
    'Count に・か・い. Compare the short に here with the longer にい when reading out room digits.']
  const firstFloor = ['一階','noun','いっかい','ikkai','First floor · 1F',
    'Look for 1F on the plan. This usually means the ground floor in Japan.',
    'Pause for the small っ before the k in か. Count い・っ・か・い.']
  const onFloor = ['の','particle','の','no','On · linking floor and room',
    'Japanese gives the floor before の and the room after it. In English the room number often comes first.',
    'Listen for the short の after かい. The digits that follow start a new number.']
  const room203 = ['二〇三号室','noun','にいまるさんごうしつ','niimaru-san-gōshitsu','Room 203',
    'Read the digits one at a time, then add 号室 to identify a room. Look for 203 on the door.',
    'The speaker says にい・まる・さん. Listen for まる for zero, then ん before ごうしつ.']
  const room205 = ['二〇五号室','noun','にいまるごごうしつ','niimaru-go-gōshitsu','Room 205',
    'Match the digits to 205. The final digit 五 comes just before 号室, the ending for a numbered room.',
    'Listen for にい・まる・ご, then ごうしつ. The short ご for five meets the longer ごう in 号室.']
  const room301 = ['三〇一号室','noun','さんまるいちごうしつ','sanmaru-ichi-gōshitsu','Room 301',
    'Match the digits on the key to the room number. The middle character 〇 is zero.',
    'Listen for さん・まる・いち, then ごうしつ. Give the ん in さん a full beat.']
  const stairs = ['階段','noun','かいだん','kaidan','Stairs · staircase',
    'Find the steps on the plan. The host can use the stairs as a landmark or tell you to go up them.',
    'Count か・い・だ・ん. The first character is also the counter for floors in 二階.']

  // The host and guest point to the plan, then look up at the actual curtain.
  const bath = ['お風呂','noun','おふろ','ofuro','Bath · bathing area',
    'At the guesthouse お風呂 means the place to bathe. Keep the お even with a friend. For the toilet, ask for お手洗い.',
    'Count お・ふ・ろ. The two characters 風呂 together are read ふろ.']
  const where = ['どこ','pronoun','どこ','doko','Where?',
    'Ask お風呂はどこですか at reception. With a friend, a pause after お風呂 and a rising どこ can be enough.',
    'Count ど・こ. Listen for ここ, そこ or あそこ in the reply.']
  const here = ['ここ','pronoun','ここ','koko','Here · near me',
    'Use ここ when your finger is on a spot on the plan. It can also mean the place where you are standing.',
    'Repeat the same beat twice, こ・こ. Compare これ for a nearby object.']
  const identify = ['が','particle','が','ga','Marking the subject',
    'In ここが玄関です, が picks out the spot the host is identifying as the entrance.',
    'Listen for a single が between ここ and げんかん.']
  const entrance = ['玄関','noun','げんかん','genkan','Entrance hall',
    'Find the place where guests enter and leave their outdoor shoes. A sign marked 入口 points to a way in.',
    'Count げ・ん・か・ん. There are two nasal beats, one in each half.']
  const thatSpot = ['そこ','pronoun','そこ','soko','There · near you',
    'When a guest points and asks ここですか, the host can answer そこです for the very same spot.',
    'Count そ・こ. Compare それ for something next to the listener.']
  const distantSpot = ['あそこ','pronoun','あそこ','asoko','Over there · away from us',
    'Look up from the plan. The speaker is directing you to a place away from both of you.',
    'There is an extra beat at the start compared with そこ. Count あ・そ・こ.']
  const landmark = ['の','particle','の','no','Of · relative to',
    'Say the landmark before の and the side after it. 階段の右 means “to the right of the stairs”.',
    'Listen for の after the final ん in かいだん. The next word gives the side.']
  const rightSide = ['右','noun','みぎ','migi','Right · right-hand side',
    'Use 右 for the side or direction. 階段の右 is the area on the right of the stairs.',
    'Count み・ぎ. Listen for the voiced g in the second beat, just as in かぎ.']
  const leftSide = ['左','noun','ひだり','hidari','Left · left-hand side',
    '左です can tell you which way to turn. In 階段の左, the stairs are the landmark.',
    'Count ひ・だ・り. 左 has three beats and 右 has two.']
  const located = ['の','particle','の','no','At · located over there',
    'あそこの before a noun picks out something in that location. Here it tells you which curtain to look for.',
    'Keep の close to あそこ. The group sounds like あ・そ・こ・の.']
  const blue = ['青い','adjective','あおい','aoi','Blue',
    'Put 青い straight before のれん to describe the colour of the curtain.',
    'Count あ・お・い. Keep い at the end when the adjective comes before a noun.']
  const curtain = ['のれん','noun','のれん','noren','Hanging doorway curtain',
    'A のれん often hangs in sections across a doorway. Check the sign as well as the colour before going in.',
    'Count の・れ・ん. The first の belongs to the noun here.']
  const dining = ['食堂','noun','しょくどう','shokudō','Dining room',
    'At the guesthouse, look for 食堂 on the plan to find the room where guests eat.',
    'Count しょ・く・ど・う. Small ょ shares a beat with し, and the final ō takes two beats.']

  // A fresh booking at the hostel. Keep あれ as a reaction distinct from
  // あれ used to point to a distant key.
  const reception = ['いらっしゃいませ','phrase','いらっしゃいませ','irasshaimase','Welcome',
    'Staff say this when you arrive. Listen for the clerk’s next question before giving the name on the booking.',
    'Hold the small っ for one beat and say しゃ as a single beat.']
  const yourName = ['お名前','noun','おなまえ','onamae','Name · polite',
    'The clerk uses お when asking for your name. Reply with your surname and です.',
    'Count お・な・ま・え. Give ま and え separate beats.']
  const requestName = ['は','particle','わ','wa','Topic marker · asking for a detail',
    'お名前は？ leaves the rest of the question to you. A rise at the end invites you to supply the name.',
    'Write は and say wa. Listen for the pitch to rise after おなまえ.']
  const yamamoto = ['山本','name','やまもと','Yamamoto','Yamamoto · a family name',
    'Match 山 and 本 on the booking card. Give this surname first when checking in as the guest.',
    'Count や・ま・も・と. 山 is the same やま you saw on the mountain key.']
  const reserve = ['して','verb','して','shite','Make · do',
    '予約する means “to make a reservation”. The form して joins 予約 to the following います.',
    'Count し・て. Keep going through the い of います when you say the whole phrase slowly.']
  const inPlace = ['います','verb','います','imasu','Have in place',
    'Here しています means that the booking has already been made and still stands.',
    'In a careful reading, listen for て・い・ま・す. In quick speech, ています sometimes sounds like てます.']
  const offered = ['を','particle','お','o','Marking the item offered',
    '鍵をどうぞ is an invitation to take the key. The listener can supply the action from the clerk’s gesture.',
    'Write を and say o. Listen for a short vowel after かぎ.']
  const pleaseTake = ['どうぞ','phrase','どうぞ','dōzo','Here you are · please take it',
    'Use どうぞ when offering something. Staff can name the item first, as in 鍵をどうぞ.',
    'Count ど・う・ぞ. Keep the first ō long.']
  const apology = ['失礼','noun','しつれい','shitsurei','Discourtesy · a lapse',
    'The clerk says 失礼しました to apologise for a mistake. Learn the pair as a polite expression.',
    'Count し・つ・れ・い. The vowel in れい often sounds like a long e.']
  const did = ['しました','verb','しました','shimashita','Did · polite past',
    'しました is the polite past of する. With 失礼, it acknowledges that the speaker caused inconvenience.',
    'Count し・ま・し・た. Listen for the past ending した.']
  const along = ['を','particle','お','o','Marking a route',
    'In 階段を上がって, を marks the route you travel. The stairs are the path up to the next floor.',
    'This is written を and pronounced o. Listen after the ん of かいだん.']
  const goUp = ['上がって','verb','あがって','agatte','Go up · climb',
    '上がって links the first action to the next direction. 上がって、左です means to go up and then turn left.',
    'The verb is 上がる. In あ・が・っ・て, hold a beat of silence before て.']
  const emphasis = ['どうも','adverb','どうも','dōmo','Very much',
    'Put どうも before ありがとうございます to make your thanks warmer.',
    'Hold the ō for two beats, ど・う, then finish on も.']
  const surprise = ['あれ','phrase','あれ','are','Oh? · hang on',
    'Use あれ when something catches you by surprise. With a friend, you can pause and then explain what you noticed.',
    'A small rise and a pause mark the reaction. Compare あれは when pointing to something in the distance.']

  const stay = (ja,en,cuts,readings=[]) => ({
    ja,en,cuts,ruby:new Map(readings.map(([at,base,reading])=>[at,{base,reading}]))
  })
  return {
    'inn-welcome':{
      ja:[['いらっしゃいませ','phrase','いらっしゃいませ','irasshaimase','Welcome',
        'Staff greet you with this as you enter. A nod is enough before you give your name.',
        'The small っ holds one beat before しゃ. The small ゃ joins し to make one beat, しゃ.']],
      en:[['Welcome',0],'!'], cuts:[[80,1070]]
    },
    'inn-book':reservation(tanaka,[[80,343],[343,670],[1160,1455],[1455,1980]]),
    'inn-misheard':{
      ja:[tanabe,sama,'desu',
        ['か','particle','か','ka','Question marker',
          'The host adds か after です to check a name. Listen for which name comes before 様.',
          'In 田中ですか, the first か ends the name. Only the last か asks the question.']],
      ruby:guestRuby(tanabe), en:[['Are',2],' ',['you',-1],' ',['Tanabe',0],'?'],
      cuts:[[80,465],[465,780],[780,950],[1010,1240]]
    },
    'inn-correct':{
      ja:[['いいえ','phrase','いいえ','iie','No',
        'Use a gentle いいえ and follow it with the name the host needs to find.',
        'Hold the first vowel across two beats, then open to え. Count い・い・え.'],tanaka,'desu'],
      ruby:nameRuby(tanaka,4), en:[['No',0],', ',['I’m',2],' ',['Tanaka',1],'.'],
      cuts:[[80,440],[730,1030],[1030,1310]]
    },
    'inn-again':{
      ja:[
        ['すみません','phrase','すみません','sumimasen','Sorry · excuse me',
          'The host apologises for missing the name before asking to hear it again.',
          'At the bus door you used the same phrase to get someone’s attention. Listen for the final ん before the pause.'],
        ['もう一度','adverb','もういちど','mō ichido','Once more · again',
          '一度 means once. Add もう to ask for one more time. The guest knows to repeat the name.',
          'Hold the long ō across も・う, then give い its own beat. Count も・う・い・ち・ど.'],
        ['お願いします','phrase','おねがいします','onegai shimasu','Please · I’d like to ask',
          'Put this after what you want. Together, もう一度お願いします politely asks for a repeat.',
          'Give が and い separate beats in お・ね・が・い. The final す in します is often light.']
      ],
      ruby:new Map([[8,{base:'一度',reading:'いちど'}],[11,{base:'願',reading:'ねが'}]]),
      en:[['Sorry',0],'. ',['Could you say that',-1],' ',['again',1],', ',['please',2],'?'],
      cuts:[[80,950],[1470,2055],[2055,2910]]
    },
    'inn-name':{
      ja:[tanaka,'desu'], ruby:nameRuby(tanaka), en:[['I’m',1],' ',['Tanaka',0],'.'],
      cuts:[[80,383],[383,680]]
    },
    'inn-confirm':{
      ja:[tanaka,sama,'desu',
        ['ね','particle','ね','ne','Right? · seeking agreement',
          'The host repeats the name she now thinks is correct. The final ね invites you to confirm it.',
          'Compare ですか, a direct question, with ですね, a check that you both agree.']],
      ruby:guestRuby(tanaka), en:[['Tanaka',0],', ',['is that',2],' ',['right',3],'?'],
      cuts:[[80,498],[498,820],[820,1000],[1000,1330]]
    },
    'inn-yes':{
      ja:['yes',['そう','adverb','そう','sō','Right · so',
        'そう points back to the name the host just repeated. はい、そうです confirms she heard it correctly.',
        'Keep the ō going for two beats, そ・う. The same reply confirmed the bus route.'],'desu'],
      en:[['Yes',0],', ',['that’s',2],' ',['right',1],'.'], cuts:[[80,310],[485,687],[687,950]]
    },
    'inn-formal':{
      ja:[booking,
        ['しております','verb','しております','shite orimasu','Have made · formal',
          'Use しております in place of しています for a more formal introduction. Here the booking belongs to the speaker.',
          'おる is a humble counterpart of いる. Listen for お・り・ま・す after して.'],
        tanaka,
        ['と申します','phrase','ともうします','to mōshimasu','My name is · formal',
          'Give your name before と申します. At a formal reception you can put 予約しております before your name to identify yourself as the guest who booked.',
          'と marks the name you give. Hold the ō in 申します for two beats, も・う.']
      ],
      ruby:nameRuby(tanaka,8).set(0,{base:'予約',reading:'よやく'}).set(11,{base:'申',reading:'もう'}),
      en:[['My name is',3],' ',['Tanaka',2],' and ',['I have',1],' a ',['reservation',0],'.'],
      cuts:[[80,350],[350,1000],[1330,1655],[1655,2300]]
    },
    'inn-other':reservation(tanabe,[[80,405],[405,680],[1080,1370],[1370,1910]]),
    'keys-offer':stay(
      [tanaka,sama,guestRoom,belonging,key,politeEnd],
      [['Tanaka',0],', ',['here’s',5],' ',['your',-1],' ',['room',2],' ',['key',4],'.'],
      [[80,429],[429,850],[1320,1680],[1680,1825],[1825,2100],[2100,2420]],
      [[0,'田中','たなか'],[2,'様','さま'],[5,'部屋','へや'],[8,'鍵','かぎ']]),
    'keys-mine':stay(
      [thisKey,topic,owner,belonging,key,politeEnd,ask],
      [['Is',5],' ',['this',0],' ',['my',2],' ',['key',4],'?'],
      [[80,265],[265,610],[760,1093],[1093,1220],[1220,1436],[1436,1600],[1635,1840]],
      [[3,'私','わたし'],[5,'鍵','かぎ']]),
    'keys-flower':stay(
      [wrongKey,thatKey,topic,tanabe,sama,belonging,key,politeEnd],
      [['No',0],', ',['that',1],['’s',7],' ',['Tanabe',3],['’s',5],' ',['key',6],'.'],
      [[80,600],[1025,1335],[1335,1610],[1700,2100],[2100,2395],[2395,2525],[2550,2828],[2828,3160]],
      [[7,'田辺','たなべ'],[9,'様','さま'],[11,'鍵','かぎ']]),
    'keys-mountain':stay(
      [mountain,motif,key,politeEnd,ask],
      [['The key',2],' ',['with',1],' ',['the mountain',0],'?'],
      [[80,345],[345,490],[490,713],[713,850],[920,1110]],
      [[0,'山','やま'],[2,'鍵','かぎ']]),
    'keys-right':stay(
      ['yes',nearHost,politeEnd],
      [['Yes',0],', ',['this one here',1],'.'],
      [[80,320],[660,1085],[1085,1400]]),
    'keys-thanks':stay(
      ['thanks','polite'],
      [['Thank you',0],' ',['very much',-1],'.'],
      [[80,505],[505,1020]]),
    'keys-casual':stay(
      [thisKey,owner,belonging,key],
      [['Is',-1],' ',['this',0],' ',['my',1],' ',['key',3],'?'],
      [[80,410],[700,1020],[1020,1155],[1155,1410]],
      [[3,'私','わたし'],[5,'鍵','かぎ']]),
    'keys-distant':stay(
      [farKey,topic,tanabe,'san',belonging,key,politeEnd,ask],
      [['Is',6],' ',['that',0],' ',['key',5],' ',['over there',0],' ',['Tanabe',2],['’s',4],'?'],
      [[80,245],[245,510],[625,895],[895,1105],[1105,1220],[1220,1415],[1415,1577],[1610,1800]],
      [[3,'田辺','たなべ'],[8,'鍵','かぎ']]),
    'room-floor':stay(
      [room,topic,whichFloor,politeEnd,ask],
      [['What floor',2],' ',['is',3],' ',['the room',0],' ',['on',-1],'?'],
      [[80,289],[289,586],[586,1100],[1100,1295],[1332,1540]],
      [[0,'部屋','へや'],[3,'何階','なんがい']]),
    'room-second':stay(
      [secondFloor,politeEnd],
      [['It’s',1],' ',['on the second floor',0],'.'],
      [[80,600],[600,940]],
      [[0,'二階','にかい']]),
    'room-number':stay(
      [whichRoom,politeEnd,ask],
      [['Which room',0],' ',['is',1],' ',['it',-1],'?'],
      [[80,700],[700,835],[876,1080]],
      [[0,'何号室','なんごうしつ']]),
    'room-three':stay(
      [room203,politeEnd],
      [['It’s',1],' ',['room two oh three',0],'.'],
      [[80,1435],[1435,1760]],
      [[0,'二〇三','にいまるさん'],[3,'号室','ごうしつ']]),
    'room-check':stay(
      [secondFloor,onFloor,room203,politeEnd,check],
      [['Room two oh three',2],' ',['on',1],' ',['the second floor',0],', ',['right',4],'?'],
      [[80,470],[470,798],[825,1847],[1847,1978],[1978,2200]],
      [[0,'二階','にかい'],[3,'二〇三','にいまるさん'],[6,'号室','ごうしつ']]),
    'room-stairs':stay(
      ['yes',stairs,topic,there,politeEnd],
      [['Yes',0],'. ',['The stairs',1],' ',['are',4],' ',['over there',3],'.'],
      [[80,330],[955,1450],[1450,1675],[1715,2168],[2168,2490]],
      [[3,'階段','かいだん']]),
    'room-casual':stay(
      [secondFloor,onFloor,room203,plainEnd,tell,check],
      [['It’s',3],' ',['room two oh three',2],' ',['on',1],' ',['the second floor',0],', ',['right',5],'?'],
      [[80,541],[541,892],[1025,2042],[2042,2112],[2112,2204],[2204,2430]],
      [[0,'二階','にかい'],[3,'二〇三','にいまるさん'],[6,'号室','ごうしつ']]),
    'room-five':stay(
      [room205,politeEnd],
      [['It’s',1],' ',['room two oh five',0],'.'],
      [[80,1510],[1510,1850]],
      [[0,'二〇五','にいまるご'],[3,'号室','ごうしつ']]),
    'bath-ask':stay(
      [attention,bath,topic,where,politeEnd,ask],
      [['Excuse me',0],'. ',['Where',3],' ',['is',4],' ',['the bath',1],'?'],
      [[80,875],[1450,1788],[1788,2035],[2035,2267],[2267,2448],[2475,2690]],
      [[7,'風呂','ふろ']]),
    'bath-map':stay(
      [here,identify,entrance,politeEnd],
      [['This',0],' ',['is',3],' ',['the entrance',2],'.'],
      [[80,383],[383,616],[616,1118],[1118,1410]],
      [[3,'玄関','げんかん']]),
    'bath-here':stay(
      [stairs,topic,here,politeEnd,ask],
      [['Are',3],' ',['the stairs',0],' ',['here',2],'?'],
      [[80,557],[557,845],[868,1100],[1100,1260],[1310,1510]],
      [[0,'階段','かいだん']]),
    'bath-beside':stay(
      ['yes',thatSpot,politeEnd,bath,topic,stairs,landmark,rightSide,politeEnd],
      [['Yes',0],', ',['right there',1],'. ',['The bath',3],' ',['is',8],' ',['to the right',7],' ',['of',6],' ',['the stairs',5],'.'],
      [[80,300],[670,1035],[1035,1340],[2270,2675],[2675,2920],[3210,3697],[3697,3863],[3863,4240],[4240,4580]],
      [[9,'風呂','ふろ'],[12,'階段','かいだん'],[15,'右','みぎ']]),
    'bath-ground':stay(
      [firstFloor,politeEnd,check],
      [['On the first floor',0],', ',['right',2],'?'],
      [[80,458],[458,630],[630,840]],
      [[0,'一階','いっかい']]),
    'bath-curtain':stay(
      ['yes',distantSpot,located,blue,curtain,politeEnd],
      [['Yes',0],'. ',['It’s',5],' ',['the blue',3],' ',['curtain',4],' ',['over there',1],'.'],
      [[80,310],[780,1225],[1225,1500],[1500,1905],[1905,2305],[2305,2620]],
      [[7,'青','あお']]),
    'bath-casual':stay(
      [bath,where],
      [['Where',1],['’s',-1],' ',['the bath',0],'?'],
      [[80,650],[880,1330]],
      [[1,'風呂','ふろ']]),
    'bath-left':stay(
      [dining,topic,stairs,landmark,leftSide,politeEnd],
      [['The dining room',0],' ',['is',5],' ',['to the left',4],' ',['of',3],' ',['the stairs',2],'.'],
      [[80,721],[721,960],[1280,1767],[1767,1910],[1910,2420],[2420,2770]],
      [[0,'食堂','しょくどう'],[3,'階段','かいだん'],[6,'左','ひだり']]),
    'hostel-welcome':stay(
      [reception,yourName,requestName],
      [['Welcome',0],'. ',['Your',-1],' ',['name',1],', ',['please',-2],'?'],
      [[80,910],[1250,1595],[1595,1870]],
      [[10,'名前','なまえ']]),
    'hostel-name':stay(
      [yamamoto,'desu',booking,reserve,inPlace],
      [['I’m',1],' ',['Yamamoto',0],'. ',['I have',4],' ',['a reservation',2],'.'],
      [[80,518],[518,880],[1410,1685],[1685,1915],[1915,2270]],
      [[0,'山本','やまもと'],[5,'予約','よやく']]),
    'hostel-offer':stay(
      [secondFloor,onFloor,room205,politeEnd,key,offered,pleaseTake],
      [['Room two oh five',2],' ',['on',1],' ',['the second floor',0],'. ',['Here’s',6],' ',['your',-1],' ',['key',4],'.'],
      [[80,490],[490,730],[730,1850],[1850,2210],[2760,2990],[2990,3115],[3115,3520]],
      [[0,'二階','にかい'],[3,'二〇五','にいまるご'],[6,'号室','ごうしつ'],[11,'鍵','かぎ']]),
    'hostel-wrong':stay(
      [attention,thisKey,topic,room301,belonging,key,politeEnd],
      [['Excuse me',0],'. ',['This',1],' ',['is',6],' ',['the key',5],' ',['for',4],' ',['room three oh one',3],'.'],
      [[80,700],[1200,1390],[1390,1600],[1600,2740],[2740,2875],[2875,3090],[3090,3390]],
      [[9,'三〇一','さんまるいち'],[12,'号室','ごうしつ'],[15,'鍵','かぎ']]),
    'hostel-sorry':stay(
      [apology,did,nearHost,politeEnd],
      [['My apologies',0],'. ',['Here you are',2],'.'],
      [[80,384],[384,910],[1150,1460],[1460,1810]],
      [[0,'失礼','しつれい']]),
    'hostel-check':stay(
      [room205,politeEnd,check],
      [['Room two oh five',0],', ',['right',2],'?'],
      [[80,1250],[1250,1410],[1410,1610]],
      [[0,'二〇五','にいまるご'],[3,'号室','ごうしつ']]),
    'hostel-turn':stay(
      ['yes',stairs,along,goUp,leftSide,politeEnd],
      [['Yes',0],'. ',['Go up',3],' ',['the stairs',1],' ',['and turn',-1],' ',['left',4],'.'],
      [[80,450],[710,1120],[1120,1220],[1220,1820],[1820,2210],[2210,2600]],
      [[3,'階段','かいだん'],[6,'上','あ'],[11,'左','ひだり']]),
    'hostel-thanks':stay(
      [emphasis,'thanks','polite'],
      [['Thank you',1],' ',['very much',0],'.'],
      [[80,510],[510,871],[871,1380]]),
    'hostel-casual':stay(
      [surprise,thisKey,room301,belonging,key,plainEnd,tell],
      [['Hang on',0],', ',['this',1],' ',['is',5],' ',['the key',4],' ',['for',3],' ',['room three oh one',2],'.'],
      [[80,360],[870,1108],[1108,2190],[2190,2320],[2320,2550],[2550,2650],[2650,2820]],
      [[5,'三〇一','さんまるいち'],[8,'号室','ごうしつ'],[11,'鍵','かぎ']]),
    'hostel-other':stay(
      [secondFloor,onFloor,room203,politeEnd,rightSide,politeEnd],
      [['Room two oh three',2],' ',['on',1],' ',['the second floor',0],'. ',['It’s',5],' ',['on the right',4],'.'],
      [[80,460],[460,690],[690,1810],[1810,2160],[2540,2800],[2800,3170]],
      [[0,'二階','にかい'],[3,'二〇三','にいまるさん'],[6,'号室','ごうしつ'],[11,'右','みぎ']]),
    'hostel-verify':stay(
      [room203,politeEnd,check],
      [['Room two oh three',0],', ',['right',2],'?'],
      [[80,1250],[1250,1460],[1460,1670]],
      [[0,'二〇三','にいまるさん'],[3,'号室','ごうしつ']]),
    'bus-town':{
      ja:[aobane], ruby:sign(aobane,0,false), en:[['Aobane',0],'.'],
      cuts:[[110,739]]
    },
    'bus-bound':{
      ja:[aobane,bound], ruby:sign(aobane,0),
      en:[['Bound for',1],' ',['Aobane',0],'.'],
      pronunciations:{0:townClip,1:boundClip}, cuts:[[110,534],[534,882]]
    },
    'bus-check':{
      ja:[['すみません','phrase','すみません','sumimasen','Excuse me · sorry',
        'Ren gets the driver’s attention before he checks the destination.',
        'A short pause gives the driver a moment to listen. The same phrase can also be an apology.'],
        aobane,bound,busDesu,busKa],
      ruby:sign(aobane,6),
      en:[['Excuse me',0],'. ',['Is',3],' ',['this bus',-1],' ',['for',2],' ',['Aobane',1],'?'],
      pronunciations:{1:townClip,2:boundClip}, cuts:[[110,699],[1225,1633],[1633,1829],[1829,1996],[2013,2217]]
    },
    'bus-short':routeQuestion(aobane,[[110,517],[517,723],[723,882],[907,1126]]),
    'bus-sakura':routeQuestion(sakuradai,[[110,696],[696,938],[938,1090],[1106,1320]]),
    'bus-hoshi':routeQuestion(hoshikawa,[[110,658],[658,841],[841,999],[1019,1230]]),
    'bus-casual':{
      ja:[['これ','pronoun','これ','kore','This one',
        'Ren points out a nearby bus. これ stands for the bus itself.',
        'With a friend, a rising tone can carry the question. With a driver, add ですか after 行き.'],
        sakuradai,bound],
      ruby:sign(sakuradai,3),
      en:[['This one',0],' ',['for',2],' ',['Sakuradai',1],'?'],
      pronunciations:{2:boundClip}, cuts:[[110,514],[716,1358],[1358,1733]]
    },
    'bus-no':redirect(aobane,[[110,638],[1267,1754],[1754,2009],[2009,2242],[2319,2644],[2644,2945]]),
    'bus-there':{
      ja:[there,direction], en:[['Over there',0],'.'], cuts:[[110,510],[510,850]]
    },
    // Keep the first 880 ms of bus-no (including its pause), then bus-there.
    'bus-redirect':{
      ja:[no,there,direction], en:[['No',0],'. ',['Over there',1],'.'],
      cuts:[[110,638],[990,1390],[1390,1730]]
    },
    'bus-yes':{
      ja:['yes',
        ['そう','adverb','そう','sō','Right · so',
          'The second driver confirms the destination Ren just named. そうです means “that’s right”.',
          'Hold the ō across two beats, そ・う.'],
        ['です','grammar','です','desu','Is · polite ending',
          'The driver adds です to make the confirmation polite.',
          'The final vowel can sound very light. Listen for そうです after はい.']],
      en:[['Yes',0],', ',['that',-1],['’s',2],' ',['right',1],'.'],
      cuts:[[110,478],[628,910],[910,1249]]
    },
    'bus-other':redirect(hoshikawa,[[110,572],[1140,1573],[1573,1912],[1912,2088],[2088,2456],[2456,2795]]),
    'bus-confirm':{
      ja:['yes',sakuradai,bound,busDesu], ruby:sign(sakuradai,3),
      en:[['Yes',0],', ',['this bus',-1],' ',['is',3],' ',['for',2],' ',['Sakuradai',1],'.'],
      cuts:[[110,402],[734,1318],[1318,1609],[1609,1923]]
    },
    'intro-0':introduction('ren','Ren',[[22,555],[835,1040],[1040,1380]]),
    'intro-vowel-0':vowel('あ','a','Open your mouth for a short, steady ah. Give it one beat.',
      'Listen for あ at the start of あお (blue). Its katakana form is ア.',15,425),
    'intro-vowel-1':vowel('い','i','Say a short ee with your tongue high and toward the front of your mouth.',
      'Listen for い at the start of いぬ (dog). Its katakana form is イ.',104,323),
    'intro-vowel-2':vowel('う','u','Keep your lips relaxed, with very little rounding. Hold the sound for one beat.',
      'Listen for う at the start of うみ (sea). Its katakana form is ウ.',108,317),
    'intro-vowel-3':vowel('え','e','Keep the vowel steady for a single beat. Try it at the start of Emi’s name.',
      'In えみ, give one beat to え and one to み. The katakana form of え is エ.',92,302),
    'intro-vowel-4':vowel('お','o','Round your lips slightly. Stop after one beat before the sound glides into a second vowel.',
      'Listen for お in おなまえ (your name). Its katakana form is オ.',100,297),
    'intro-6':{
      ja:['ren','desu'], en:['I',['’m',1],' ',['Ren',0],'.'],
      cuts:[[50,285],[285,590]]
    },
    'intro-7':{
      ja:['emi','desu'], en:['I',['’m',1],' ',['Emi',0],'.'],
      cuts:[[22,290],[290,655]]
    },
    'intro-8':{
      ja:[['こちら','pronoun','こちら','kochira','This person · this way',
        'Use こちらは to introduce someone beside you politely. Emi is introducing Ren to a visitor.',
        'The same word can point out a direction, as in こちらへ (this way).'],
        'topic','ren','san','desu'],
      en:[['This',0],' ',['is',4],' ',['Ren',2],'.'],
      cuts:[[35,451],[451,700],[745,985],[985,1280],[1280,1605]]
    },
    'intro-9':introduction('emi','Emi',[[55,708],[912,1150],[1150,1530]]),
    'intro-10':{ja:['hello'],en:[['Hello',0],'.'],cuts:[[23,680]]},
    'intro-11':{
      ja:['prefix','name','topic'],en:['And your ',['name',1],'?'],
      cuts:[[60,130],[130,476],[476,720]]
    },
    'intro-12':{
      ja:[
        ['すみません','phrase','すみません','sumimasen','Sorry · excuse me',
          'Emi apologises briefly before asking Ren to repeat himself.',
          'You can also use すみません to get someone’s attention before asking for help.'],
        ['もう','adverb','もう','mō','One more · another',
          'Put もう before a quantity to ask for more. With 一度 it means “one more time”.',
          'Hold the long ō for two beats. In もう着きました (I’ve already arrived), もう means “already”.'],
        ['一度','adverb','いちど','ichido','Once · one time',
          '一度 counts one occurrence. もう一度 asks to repeat the action, here something Ren said.',
          '度 is ど when counting times. In 今度 (こんど) it can refer to the next occasion.'],
        ['お願いします','phrase','おねがいします','onegai shimasu','Please · I’d like to ask',
          'Add this to what you are requesting. Here the request is もう一度, one more time.',
          'Listen for ねが in お願い. 願う (ねがう) means to wish or ask for something.']
      ],
      en:[['Sorry',0],'. Could you say that ',['again',1],', ',['please',3],'?'],
      cuts:[[48,1140],[1220,1425],[1425,1755],[1755,2685]]
    },
    'intro-13':{
      ja:['yes','ren','desu'],en:[['Yes',0],', I',['’m',2],' ',['Ren',1],'.'],
      cuts:[[31,252],[572,794],[794,1166]]
    },
    'intro-14':{
      ja:['ren','san','desu',question],en:[['Are',2],' you ',['Ren',0],'?'],
      cuts:[[39,268],[268,538],[538,745],[761,1085]]
    },
    'intro-15':{
      ja:['yes',['そう','adverb','そう','sō','So · that way',
        'そう points back to what the other person just said. Ren confirms it with そうです.',
        'The う holds the ō for a second beat. Try そうですか (Is that so?) with a questioning tone.'],'desu'],
      en:[['Yes',0],', that',['’s',2],' ',['right',1],'.'],
      cuts:[[45,380],[490,727],[727,1100]]
    },
    'intro-16':introduction(haru,'Haru',[[36,590],[853,1048],[1048,1405]]),
    'intro-17':{
      ja:['ren','san','topic',['どなた','pronoun','どなた','donata','Who · which person',
        'Haru knows Ren’s name and asks politely which person is Ren.',
        'どなた is a more respectful way to ask 誰 (だれ, who). Give ど, な and た one beat each.'],
        'desu',question],
      en:[['Which person',3],' ',['is',4],' ',['Ren',0],'?'],
      cuts:[[45,255],[255,513],[513,744],[760,1140],[1140,1316],[1324,1540]]
    }
  }
})()
