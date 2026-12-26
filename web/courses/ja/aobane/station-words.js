// Aobane dialogues. Cuts are [onset, release] in ms on the named recording.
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


  // Ren introduces the guesthouse traveller to Emi at her own café.
  const menuEmi = ['えみ','name','えみ','Emi','Emi · the café owner',
    'Ren greets the woman he met at the station. He adds さん when addressing her.',
    'Listen for two beats, え・み. You may also see her name written エミ.']
  const menuPerson = ['こちら','pronoun','こちら','kochira','This person · a polite introduction',
    'Ren is introducing the person beside him. Put こちらは before their name and さんです after it.',
    'Count こ・ち・ら. At a counter, こちら can also mean “this way” or “this one here”.']
  const menuTanaka = ['田中','name','たなか','Tanaka','Tanaka · the traveller’s surname',
    'This is the name you gave at the guesthouse. At breakfast, Ren and Emi address you as 田中さん.',
    'Listen for た・な・か. The last beat distinguishes this name from 田辺, たなべ.']
  const menuIntroduction = ['です','grammar','です','desu','Is · introducing someone',
    'End a polite introduction with です. Use a name plus さんです for another person.',
    'Listen for the light ending after the nasal ん of さん.']
  const menuMorning = ['おはようございます','phrase','おはようございます','ohayō gozaimasu','Good morning',
    'Use the full greeting with someone you have just met. With a close friend you may hear おはよう on its own.',
    'Hold the long vowel over よ・う. The first は in おはよう sounds like ha.']
  const menuToday = ['今日','noun','きょう','kyō','Today',
    'Put 今日 first when you want to know what is on the board this morning. 今日 followed by は sets the time for the question.',
    'Read the two characters together as きょう. Small ょ joins き in きょ, then う adds a beat.']
  const menuWhat = ['何','pronoun','なに','nani','What?',
    'Ask 何がありますか to find out what is available. Change the ending to 何が好きですか to ask about a preference.',
    'Before が, read this as なに. Compare なん in 何階, “which floor”.']
  const menuOnOffer = ['が','particle','が','ga','Marking what is available',
    'In 何がありますか, が connects the missing item, 何, to あります. The reply supplies the names of dishes.',
    'Listen for が directly after なに. Keep the vowel short.']
  const menuHave = ['あります','verb','あります','arimasu','Is available · have',
    'Ask about a dish with its name plus はありますか. A reply can be as short as はい、あります。',
    'This is the polite form of ある. Listen for the light す and any か or よ that follows.']
  const menuQuestion = ['か','particle','か','ka','Question marker',
    'Finish あります or です with か to ask a polite question. Wait for the reply before ordering.',
    'Give か one short beat. A printed polite question can end in 。']
  const menuFruit = ['フルーツ','noun','ふるーつ','furūtsu','Fruit',
    'In フルーツサンド, the first part tells you what is inside the sandwich. Here Ren is looking for strawberries.',
    'Count フ・ル・ー・ツ. Hold the vowel of ル for another beat and finish with a full-sized ツ.']
  const menuSandwich = ['サンド','noun','さんど','sando','Sandwich',
    'サンド is short for サンドイッチ. Read the word before サンド to find out the filling.',
    'Count サ・ン・ド. The middle ン takes a whole beat.']
  const menuAnd = ['と','particle','と','to','And · linking items',
    'Put と between the two things on a list. Listen for the next item after と when checking the order.',
    'Give と one beat, even when it joins two long menu names.']
  const menuJam = ['ジャム','noun','じゃむ','jamu','Jam',
    'The café writes ジャム before トースト. The first word tells you what goes on the toast.',
    'Count ジャ・ム. Small ャ combines with ジ to make one beat.']
  const menuToast = ['トースト','noun','とーすと','tōsuto','Toast',
    'Look for トースト at the end of the menu name. ジャムトースト is toast served with jam.',
    'Count ト・ー・ス・ト. Hold the first o for two beats. The last ト is short.']
  const menuEnd = ['です','grammar','です','desu','Is · are · polite ending',
    'After a dish, quantity or price, です makes a polite statement. A short answer can leave the rest to the listener.',
    'The final vowel is often faint. Listen for か or ね after です.']
  const menuRice = ['おにぎり','noun','おにぎり','onigiri','Rice ball · rice balls',
    'A photo of おにぎり tells you the item. Ask when it is available, then use ひとつ or ふたつ to say how many you want.',
    'Count お・に・ぎ・り. The two marks on き make the voiced ぎ.']
  const menuLunch = ['お昼','noun','おひる','ohiru','Lunchtime · noon',
    'Listen past the item name. お昼から tells you that service starts at lunchtime.',
    '昼 is ひる. Keep the initial お in the expression お昼.']
  const menuFrom = ['から','particle','から','kara','From · starting at',
    'Place から immediately after the starting time. お昼から rules out ordering the rice balls at breakfast.',
    'Count か・ら. After a time, から tells you when something begins.']
  const menuGot = ['ある','verb','ある','aru','Have · is there?',
    'Use the plain ある with a friend. A brief pause after the item and a rising ending can turn this into a question.',
    'Count あ・る. The longer ありますか is useful when asking staff.']
  const menuNow = ['今','noun','いま','ima','Now · just now',
    '今 places an event close to the moment of speaking. With あります the item is available now. With 売り切れました it just sold out.',
    'Say い・ま. The same character appears in 今日, which is read as a whole, きょう.']
  const menuTell = ['よ','particle','よ','yo','Drawing attention',
    'よ invites the listener to notice a detail, such as what the shop still has. よね asks them to check a shared understanding.',
    'Keep よ short and attached to the phrase before it.']

  // Count servings separately from the size of the cups.
  const menuDrink = ['お飲み物','noun','おのみもの','onomimono','Drink · beverage',
    'Staff may ask お飲み物は？ when they are ready to take a drink order. Reply with the drink and quantity.',
    'The polite お comes before 飲み物, のみもの. Hear お・の・み・も・の.']
  const menuIncomplete = ['は','particle','わ','wa','And what about…?',
    'A rising は can leave the rest of a question understood. After a name, it passes the turn to that person. After a menu heading, it asks for a choice.',
    'Write は and say wa. Listen for the upward turn and the pause.']
  const menuTea = ['お茶','noun','おちゃ','ocha','Tea',
    'At the counter, お茶 is a drink. The kind depends on the menu. At this kiosk you can ask for one cup with お茶を一杯.',
    'Small ゃ joins ち. Count お・ちゃ. 茶 also appears at the end of 紅茶, black tea.']
  const menuCoffee = ['コーヒー','noun','こーひー','kōhī','Coffee',
    'Name the drink first in コーヒーを二杯ください. The quantity tells the server how many cups to prepare.',
    'Count コ・ー・ヒ・ー. Each long mark holds the vowel just before it for a second beat.']
  const menuToo = ['も','particle','も','mo','Also · too',
    'Put も after the extra item or person. コーヒーも adds coffee to the choices. 僕も includes Ren.',
    'Listen for one short も where you might otherwise expect は or が.']
  const menuMe = ['僕','pronoun','ぼく','boku','I · me',
    'Ren uses 僕 to talk about himself. 僕も lets him say “me too” without repeating a whole preference or order.',
    'Count ぼ・く. 僕 is a common self-reference for men and boys. 私 is another option.']
  const menuPreferred = ['が','particle','が','ga','Marking the choice',
    'Put the item you would choose before がいいです. The speaker can use は earlier in the sentence to tell you whose choice it is.',
    'Listen for が after the full name of the item, then for いい.']
  const menuGood = ['いい','adjective','いい','ii','Would like · would prefer',
    'When someone offers a choice, the pattern item plus がいいです names the one you want.',
    'Give い・い two beats. In いいですね, the same word can show that you like an idea.']
  const menuObject = ['を','particle','お','o','Marking the item ordered',
    'Place を after the item. The number of servings can go between を and ください or お願いします.',
    'This particle is written を and pronounced o. It can be left out of a short request to a friend.']
  const menuTwoCups = ['二杯','noun','にはい','nihai','Two cups · two servings',
    'Use 二杯 to count two drinks. Listen for the server repeating the number before agreeing.',
    'Count に・は・い. The h in 杯 changes to p in 一杯, いっぱい, and b in 三杯, さんばい.']
  const menuPlease = ['ください','phrase','ください','kudasai','Please · may I have…?',
    'Put ください after the item and count to ask for them. コーヒーを二杯ください is a complete order.',
    'Count く・だ・さ・い. The final い is a full beat.']
  const menuSize = ['サイズ','noun','さいず','saizu','Size',
    'When Emi asks about サイズ, pick a size for the cups you already ordered. The quantity stays the same.',
    'Count サ・イ・ズ. Give the イ its own beat.']
  const menuLarge = ['大きい','adjective','おおきい','ōkii','Large · big',
    'Put 大きい directly before the drink or add の for “the large one” when both people know what you mean.',
    'Count お・お・き・い. Both vowels are long.']
  const menuOneOf = ['の','grammar','の','no','One · standing for a known item',
    'Use の after an adjective when the noun is obvious. 大きいの is the large one and 小さいの is the small one.',
    'Listen for の directly after い. Contrast 私の鍵, where の links two nouns.']
  const menuOr = ['と','particle','と','to','Joining two choices',
    'Emi lists the two sizes with と, then asks which one. English uses “or” because you are choosing between them.',
    'Hear the short と between 大きいの and 小さいの. The choice question comes at the end.']
  const menuSmall = ['小さい','adjective','ちいさい','chiisai','Small',
    'Put 小さい before the drink name to order a small size. Use 小さい方 when comparing two sizes.',
    'Count ち・い・さ・い. Hold the first i across two beats.']
  const menuWhich = ['どちら','pronoun','どちら','dochira','Which of the two?',
    'Use どちらですか after naming two alternatives. Answer with the one you want.',
    'Count ど・ち・ら. With a friend you might hear どっち.']
  const menuOption = ['方','noun','ほう','hō','One of two · option',
    'Put 方 after an adjective to pick one of two choices. 小さい方 means the smaller one.',
    'Read 方 as ほう for an option and hold the ō for two beats. In あの方, “that person”, it is かた.']
  const menuChosen = ['で','particle','で','de','Settling on a choice',
    'Add で to the choice before お願いします. 小さい方で settles the size before you finish the request.',
    'Listen for a single で after the long ō in ほう.']
  const menuRequest = ['お願いします','phrase','おねがいします','onegai shimasu','Please · I’d like…',
    'Use お願いします once you have said what you want. It works for a size, an item or a number of servings.',
    'Listen for ねが in お願い. With a friend who has offered to help, お願い alone may be enough.']
  const menuFavour = ['お願い','phrase','おねがい','onegai','Please · a short request',
    'If a friend is pouring drinks or ordering for everyone, finish your request with お願い. Use お願いします at the counter.',
    'Count お・ね・が・い. The final い still needs a beat when you leave off します.']
  const menuOneCup = ['一杯','noun','いっぱい','ippai','One cup · one serving',
    'Order a single drink with 一杯. This counts a serving, even when the cup is large.',
    'Count い・っ・ぱ・い. Hold the closure before ぱ for a beat. Compare 二杯, にはい.']

  // Listen for what both people enjoy before making a choice.
  const menuLiked = ['が','particle','が','ga','Marking what someone likes',
    'Put the thing someone likes before が好きです. Listen to the word just before が to hear what Ren enjoys.',
    'Say one short が and keep going into すき.']
  const menuLike = ['好き','adjective','すき','suki','Like · fond of',
    '好き works as a な-adjective in Japanese. いちごが好きです describes how you feel about strawberries. English uses a verb here.',
    'Listen for a light vowel in す. Before a noun, add な as in 好きなもの, “things you like”.']
  const menuSweet = ['甘い','adjective','あまい','amai','Sweet',
    'Put 甘い before a noun. 甘いもの describes sweet things, from cake to fruit sandwiches.',
    'Count あ・ま・い. Give the final い a separate beat.']
  const menuThing = ['もの','noun','もの','mono','Thing · something to eat',
    'An adjective before もの describes a kind of thing. At breakfast, しょっぱいもの means something on the salty side.',
    'Count も・の. Both vowels are short.']
  const menuRen = ['レン','name','れん','Ren','Ren · a given name',
    'You can hand the conversation back to Ren with レンさんは？',
    'Give レ and ン one beat each. The hiragana spelling is れん.']
  const menuEspecially = ['特に','adverb','とくに','toku ni','Especially · in particular',
    'Ren agrees about sweet things, then uses 特に to single out his favourite fruit.',
    'Count と・く・に. Keep に attached to とく even when you pause before the fruit.']
  const menuBerry = ['いちご','noun','いちご','ichigo','Strawberry · strawberries',
    'Look for the sliced strawberries in the fruit sandwich. Ren names the berries that make this his choice.',
    'Count い・ち・ご. A label may also use イチゴ or 苺.']
  const menuThen = ['じゃあ','phrase','じゃあ','jā','Then · in that case',
    'Use じゃあ to make a choice in light of what you just heard. It can introduce a shared plan or a replacement order.',
    'Small ゃ joins じ in じゃ. Hold the final a for another beat, じゃ・あ.']
  const menuChoice = ['に','particle','に','ni','Marking what you choose',
    'Put the choice before にしましょう. The words before に tell you which item the speaker is proposing.',
    'Listen for one short に just before し. It links the menu item to the decision.']
  const menuTogether = ['しましょう','verb','しましょう','shimashō','Let’s go with…',
    'Use にしましょう after an item to suggest choosing it together. Leave room for the other person to answer.',
    'Count し・ま・しょ・う. The last two beats make a long ō.']
  const menuNice = ['いい','adjective','いい','ii','Good · nice',
    'Ren is reacting to a suggestion. いいですね shows that the idea appeals to him.',
    'Give い・い two beats. Compare コーヒーがいいです for choosing coffee.']
  const menuAgree = ['ね','particle','ね','ne','Sharing a reaction',
    'Ren ends いいですね with ね to share his approval of the suggestion.',
    'Keep the final ね light. Listen to the friendly tone after です.']
  const menuSalty = ['しょっぱい','adjective','しょっぱい','shoppai','Salty · savoury here',
    'In this choice, しょっぱいもの means something with a salty flavour. Use it to describe a flavour preference.',
    'Count しょ・っ・ぱ・い. The small っ holds a beat before ぱ, just as in 一杯.']
  const menuBecause = ['だから','grammar','だから','dakara','Because',
    'Give a reason after 好き with だからです. いちごが好きだからです explains the choice of fruit sandwich.',
    'Count だ・か・ら. You can hear the plain ending だ before から.']

  // A sold-out sandwich changes the order. Carry the coffees into the total.
  const menuTwoItems = ['ふたつ','noun','ふたつ','futatsu','Two items',
    'Use ふたつ for two individual items such as rice balls or sandwiches. Drinks use a different count, 二杯.',
    'Count ふ・た・つ. A menu may write 二つ. Compare ひとつ for one.']
  const menuSorry = ['すみません','phrase','すみません','sumimasen','Sorry · excuse me',
    'Emi uses すみません to soften disappointing news. Listen for what comes after the apology before choosing again.',
    'Count す・み・ま・せ・ん. Hold the final ん for a beat.']
  const menuRanOut = ['売り切れました','verb','うりきれました','urikiremashita','Sold out · ran out',
    'Emi reports what happened to the last sandwich. 今、売り切れました means the last one has just gone.',
    'The verb is 売り切れる, うりきれる. Listen for the past ending ました. A sign usually shows just 売り切れ.']
  const menuAlternative = ['なら','grammar','なら','nara','If you mean… · as for…',
    'Emi offers something she still has by putting なら after its name. The choice comes before なら.',
    'Give な and ら one beat each. Listen for ありますよ to confirm availability.']
  const menuThis = ['これ','pronoun','これ','kore','This one · this item',
    'Point to a nearby item and use これ in place of its name. Give the quantity to finish the order.',
    'Count こ・れ. Use この before a noun, as in このトースト.']
  const menuOneItem = ['ひとつ','noun','ひとつ','hitotsu','One item',
    'Use ひとつ to ask for one serving of food. If a friend says 僕もひとつ, add one more to the order.',
    'Count ひ・と・つ. You may also see 一つ. For a cup of tea, use 一杯.']
  const menuInclude = ['入れて','verb','いれて','irete','Including · adding in',
    'コーヒーも入れて tells you that the total already includes the coffees. Listen for the price after this phrase.',
    'The verb 入れる is いれる. In 入れて, the ending て links this action to the total.']
  const menuAll = ['全部','noun','ぜんぶ','zenbu','Everything · the whole order',
    '全部で brings all the items together before the price. Use it to check the entire bill.',
    'Count ぜ・ん・ぶ. Close your lips as the nasal ん leads into ぶ.']
  const menuTotal = ['で','particle','で','de','Taken together · for the lot',
    'Use で after 全部 or a list of items to give one total. Listen for the price that follows.',
    'Say a single で before the amount. The polite です at the end has a different job.']
  const menuYen900 = ['九百円','noun','きゅうひゃくえん','kyūhyaku en','900 yen',
    'This is the bill for the coffees and toast together. Repeat the amount with ですね to check it.',
    'Count きゅ・う・ひゃ・く・え・ん. The small ゅ and ゃ each join the kana before them.']
  const menuLeft = ['あと','adverb','あと','ato','Left · remaining',
    'あと before the count tells you how many are left. あとひとつ means that just one item remains.',
    'Hear two short beats, あ・と, then listen for the number.']

  // At the kiosk, contrast what has sold out with what is still available.
  const menuWelcome = ['いらっしゃいませ','phrase','いらっしゃいませ','irasshaimase','Welcome',
    'Staff greet a customer entering the shop or approaching the counter. A nod is fine before placing your order.',
    'Hold the small っ for a beat. Count い・ら・っ・しゃ・い・ま・せ.']
  const menuBox = ['お弁当','noun','おべんとう','obentō','Boxed lunch · bento',
    'The customer asks about a boxed meal. Look for 弁当 or お弁当 on signs and check the availability reply.',
    'Count お・べ・ん・と・う. Both ん and the う that lengthens と take a beat.']
  const menuContrast = ['は','particle','わ','wa','Contrasting the options',
    'The first は introduces the unavailable item. Listen for the second は to hear what you can still buy.',
    'Write は and pronounce it wa both times. Listen for the different item names just before it.']
  const menuSold = ['売り切れ','noun','うりきれ','urikire','Sold out',
    'A tag marked 売り切れ means the item is unavailable. At the till you may hear 売り切れです.',
    'Count う・り・き・れ. Compare 売り切れました when someone tells you the last one has gone.']
  const menuOffer = ['いかが','adverb','いかが','ikaga','How about…? · would you like…?',
    'Add いかがですか to an item to offer it politely. The clerk is asking whether to add a drink.',
    'Count い・か・が. Hear the change from unvoiced か to voiced が. A friend might use どう？']
  const menuYen800 = ['八百円','noun','はっぴゃくえん','happyaku en','800 yen',
    'At the kiosk, check the whole order against the total. A price tag can show 800円 or ¥800.',
    'Count は・っ・ぴゃ・く・え・ん. Hold the closure before ぴゃ. The small ゃ joins ぴ in one beat.']
  const menuYen550 = ['五百五十円','noun','ごひゃくごじゅうえん','gohyaku gojū en','550 yen',
    'This is the changed total after counting just one rice ball with the tea. Check the final amount before paying.',
    'Hear 五百 for 500, then 五十 for 50 and 円 for yen. Count ご・ひゃ・く・ご・じゅ・う・え・ん.']

  // Find the stop on the map.
  const routeThis = ['これ','pronoun','これ','kore','This · here you are',
    'Ren shows Haru what he has in his hand. これ can introduce an object before you say what it is.',
    'Count こ・れ. Listen for the pause before Ren names the map.']
  const routeLake = ['湖','noun','みずうみ','mizūmi','Lake',
    'The lake gives the map its name. Put 湖 before の地図 to say what area the map shows.',
    'Count み・ず・う・み. Hold the vowel in ず for the extra beat written う.']
  const routeLink = ['の','particle','の','no','Of · linking two nouns',
    'Start with the landmark. In 駅の右 the station comes first, then its right side. In 帰りのバス, 帰り tells you which bus.',
    'Listen for a short の between the two nouns. English often puts them in the opposite order.']
  const routeMap = ['地図','noun','ちず','chizu','Map',
    'A 地図 shows places and the way between them. Use 湖の地図 to ask for a map of the lake.',
    'Count ち・ず. Keep the second beat voiced, as in みず.']
  const routeMarket = ['市場','noun','いちば','ichiba','Market · place to shop',
    'A place with stalls where you can buy food. 市場はどこですか asks where to find it.',
    'Here 市場 is い・ち・ば. The reading しじょう is common for a market in the economic sense.']
  const routeWhere = ['どこ','pronoun','どこ','doko','Where?',
    'Use どこですか when you are looking for a place. To ask where to meet, add で after どこ.',
    'Count ど・こ. Listen for そこ in a reply that points the place out to you.']
  const routeKa = ['か','particle','か','ka','Question marker',
    'Add か after a polite ending to ask for information or check a detail. 右ですか checks the direction.',
    'Listen past です or ます for the last short か. It can carry the question even when the voice stays level.']
  const routeStation = ['駅','noun','えき','eki','Station',
    '駅 can stand alone as a landmark. After a place name, as in ナカ駅, it tells you which station.',
    'Count え・き. You can hear the え immediately after the last vowel in the place name.']
  const routePlace = ['に','particle','に','ni','At · marking a location',
    'Say where something is before にあります. In 橋の近くにバス停があります, に fixes the spot on the map.',
    'Catch the short に after the whole location, including 近く or 右.']
  const routeThere = ['あります','verb','あります','arimasu','Is there · there is',
    'Use あります to locate a thing or a place. When you already know you are looking for the market, 駅の右にあります is enough.',
    'Count あ・り・ま・す. With a friend the ending can shorten to ある.']
  const routeReturn = ['帰り','noun','かえり','kaeri','The way back · return trip',
    '帰りのバス停 is the stop for the trip back. 帰りも asks whether the same detail applies on the way back too.',
    'Give each of the first two vowels its own beat. Count か・え・り.']
  const routeStop = ['バス停','noun','ばすてい','basutei','Bus stop',
    'Look for the sign where people wait to board. バス停 combines the vehicle バス with 停 for the stop.',
    'Count ば・す・て・い. The last two beats usually sound like a long tē.']
  const routeRiver = ['川','noun','かわ','kawa','River',
    'Find 川 on the map first. 川の向こう puts the stop on the bank across from you.',
    'Count か・わ. The last sound is written わ in this word.']
  const routeBeyond = ['向こう','noun','むこう','mukō','The other side · beyond',
    '川の向こう uses the river as a dividing line. Look beyond it for the stop.',
    'Count む・こ・う. Let the final う lengthen the o sound.']
  const routeBridge = ['橋','noun','はし','hashi','Bridge',
    'The bridge serves as a landmark in 橋の近く. In 橋を渡って it becomes part of the route.',
    'Count は・し. The next word helps you identify 橋 when はし could also mean chopsticks.']
  const routeNear = ['近く','noun','ちかく','chikaku','Nearby · the area close by',
    'Put の近く after a landmark to narrow down the search. 橋の近く means near the bridge.',
    'Count ち・か・く. Listen through the quiet final く for the location marker に.']
  const routeSubject = ['が','particle','が','ga','Marking the subject',
    'The thing you find or see comes before が. Listen for バス停が with both あります and 見えます.',
    'Keep が short. It comes after the long vowel at the end of バス停.']
  const routeRightly = ['そう','adverb','そう','sō','Right · that’s so',
    'そうです confirms that the other person has understood. Ren follows up by pointing out the exact spot.',
    'Count そ・う. Hold the vowel for two beats before です.']
  const routeThat = ['そこ','pronoun','そこ','soko','There · that spot',
    'Use そこ to confirm a spot the other person is indicating. そこです means “That’s the place.”',
    'Listen for そ・こ. The second beat changes そうです into a reply about a place.']
  const routeExists = ['ある','verb','ある','aru','There is · plain form',
    'ある tells a friend that something is there. Add よ when you are pointing out a useful landmark.',
    'Compare あ・る with the longer polite form あ・り・ま・す.']
  const routeInfo = ['よ','particle','よ','yo','Pointing something out',
    'Use よ to give someone a detail they might need. 左ですよ gently sets the direction straight.',
    'Listen for one extra beat after ある, です or ます. Compare ね when the speaker wants confirmation.']

  // Read the timetable.
  const routeNaka = ['ナカ','name','なか','Naka','Naka · a station name',
    'ナカ is the name on the timetable. Listen for 駅 and then 行き to hear the whole destination.',
    'Two short beats, な・か. The next え belongs to 駅.']
  const routeWhen = ['何時','noun','なんじ','nanji','What time?',
    '何時ですか asks for the time. 何時に出ますか asks when something leaves.',
    'Count な・ん・じ. Give ん a beat before じ.']
  const routeWeekday = ['何曜日','noun','なんようび','nan’yōbi','Which day of the week?',
    'The dispatcher needs a day to pick the right timetable. Answer with a day such as 土曜日.',
    'Count な・ん・よ・う・び. Keep the nasal ん separate from よ.']
  const routeSaturday = ['土曜日','noun','どようび','doyōbi','Saturday',
    '土曜日は sets up the Saturday schedule. Check the day before you repeat the departure time.',
    'Count ど・よ・う・び. Hold よ for two beats and finish with び.']
  const routeAt = ['に','particle','に','ni','At · marking a time',
    'Put に after the whole time. 三時半に means at half past three and 何時に asks at what time.',
    'Listen for に just after 時 or 半. The verb that follows tells you what happens then.']
  const routeDepart = ['出ます','verb','でます','demasu','Leaves · departs',
    'A bus or train 出ます when it leaves. Listen for から to find its starting point or に to find the departure time.',
    'Count で・ま・す. With a friend you may hear the shorter 出る.']
  const routeNine = ['九時','noun','くじ','kuji','Nine o’clock',
    '九時 sets the hour. Listen for 半 or a number of minutes after it to get the exact departure.',
    'Say く・じ for nine o’clock. The number 九 takes its short reading く here.']
  const routeHalf = ['半','noun','はん','han','Half past · thirty minutes',
    'Put 半 right after the hour. 九時半 and 九時三十分 give the same time.',
    'Count は・ん. Keep the nasal beat before a following に.']
  const routeThirty = ['三十分','noun','さんじゅっぷん','sanjuppun','Thirty minutes',
    'After 九時 this gives the minutes past nine. On its own it can answer how long a walk takes.',
    'Count さ・ん・じゅ・っ・ぷ・ん. Hold the small っ before the p in ぷん.']
  const routeBusinessDay = ['平日','noun','へいじつ','heijitsu','Weekdays',
    '平日は introduces the regular weekday timetable. The dispatcher gives a different time for Saturday.',
    'Count へ・い・じ・つ. The first two beats usually sound like a long hē.']
  const routeQuarter = ['十五分','noun','じゅうごふん','jūgofun','Fifteen minutes',
    '九時十五分 is a quarter past nine. Japanese gives the hour first, then the number of minutes.',
    'Count じゅ・う・ご・ふ・ん. After 五 the minute counter is ふん.']
  const routeSat = ['土曜','noun','どよう','doyō','Saturday · short form',
    'You can drop 日 from 土曜日 when the day is clear. 土曜って brings up Saturday with a friend.',
    'Count ど・よ・う. Keep the long vowel before って.']
  const routeInformal = ['って','particle','って','tte','Speaking of · casual topic',
    '土曜って brings the conversation back to Saturday. With the dispatcher Haru uses 土曜日は.',
    'Hold the small っ for one beat before て. It belongs to the topic marker.']
  const routeLeaves = ['出る','verb','でる','deru','Leaves · plain form',
    '出る is the plain form of 出ます. Ask a friend 何時に出るの to check a departure.',
    'Hear で・る before the final の. The first beat matches 出ます.']
  const routeAsk = ['の','grammar','の','no','Asking for an explanation',
    'After a plain verb, a rising の invites an answer from someone you know. 出るの asks about the departure.',
    'Listen for の at the very end. The voice lifts as the speaker hands the turn over.']
  const routeFriday = ['金曜日','noun','きんようび','kin’yōbi','Friday',
    '金曜日は picks out the Friday row. On this timetable Friday follows the weekday schedule.',
    'Count き・ん・よ・う・び. Give ん a beat before the long よう.']

  // Describe one leg of the trip at a time.
  const routeToward = ['へ','particle','え','e','To · towards',
    'Put へ after the destination. 市場へは sets up the trip to the market as the topic.',
    'The particle へ sounds like え. Listen for え・わ when は comes after it.']
  const routeHow = ['どうやって','adverb','どうやって','dō yatte','How · by what means?',
    'Ask どうやって行きますか when you know where someone is going and want to hear their route or transport.',
    'Count ど・う・や・っ・て. Hold the first vowel, then leave a beat before て.']
  const routeGo = ['行きます','verb','いきます','ikimasu','Go · get there',
    'Use 行きます for going somewhere. Add バスで to explain how you will get there.',
    'Count い・き・ま・す. 行 starts with い here, while the destination ending 行き on this route is ゆき.']
  const routeUntil = ['まで','particle','まで','made','To · as far as',
    'まで marks the end of one part of a journey. 駅まで leaves room for another part after the station.',
    'Count ま・で. The last で belongs to まで.']
  const routeBus = ['バス','noun','ばす','basu','Bus',
    'バスで names the way you travel. バスは makes the bus itself the topic of a question.',
    'Count ば・す. Listen for the extra two beats て・い in バス停.']
  const routeBy = ['で','particle','で','de','By · on a vehicle',
    'Put で after the transport. バスで行きます means you will go by bus.',
    'Listen for one short で after バス. Compare で after a place when two people meet.']
  const routeFrom = ['から','particle','から','kara','From · starting point',
    'から marks the start of a journey. Pair 駅から with 市場まで to give both ends of the walk.',
    'Count か・ら. In 駅からは, a final わ brings up the next part of the trip.']
  const routeWalk = ['歩きます','verb','あるきます','arukimasu','Walk · go on foot',
    'Say where you start with から and where you finish with まで. Then add 歩きます to say how you travel.',
    'Count あ・る・き・ま・す. The plain form 歩く changes to 歩き before ます.']
  const routeOnFoot = ['歩いて','verb','あるいて','aruite','On foot · by walking',
    '歩いて before a length of time gives the walking time. 歩いて十分です means it takes ten minutes on foot.',
    'Listen for あ・る・い・て. The く in 歩く changes to いて in this form.']
  const routeTen = ['十分','noun','じゅっぷん','juppun','Ten minutes',
    'After 歩いて, 十分 tells you the length of the walk. You can also add it after an hour to say ten past.',
    'Count じゅ・っ・ぷ・ん. Hold the small っ before ぷん. In this time expression 十分 is read じゅっぷん.']
  const routeInn = ['宿','noun','やど','yado','Inn · where you’re staying',
    'Use 宿 when the people talking know the accommodation. 宿から starts the route at the inn.',
    'Count や・ど. Keep the second beat voiced.']
  const routeWalking = ['歩く','verb','あるく','aruku','Walk · plain form',
    'Use the plain form before と. 歩くと asks what happens if you take the route on foot.',
    'Count あ・る・く. The く may sound very light before と.']
  const routeIf = ['と','particle','と','to','If · when',
    'Put と after a plain verb to ask about the result. Haru leaves the question open so Ren can supply the walking time.',
    'Listen for a single と just after 歩く. The pause gives the other person a turn.']
  const routeGoing = ['行く','verb','いく','iku','Go · plain form',
    '行くよ tells a friend your plan. The destination and the transport stay in the same order as in the polite version.',
    'Count い・く. Compare い・き・ま・す for the same verb in polite speech.']
  const routeToday = ['今日','noun','きょう','kyō','Today',
    '今日は sets apart today’s plan. Haru decides to start walking at the inn this time.',
    'Count きょ・う. The small ょ joins き in one beat and う lengthens the vowel.']

  // Follow the return route.
  const routeToo = ['も','particle','も','mo','Also · too',
    '帰りも checks whether the same place works for the trip back. Use も in place of the topic marker は.',
    'Listen for one beat も at the end of かえり.']
  const routeOutside = ['駅前','noun','えきまえ','ekimae','In front of the station · station forecourt',
    '駅前 names the area outside the station. Haru wants to know if this is also where the return bus stops.',
    'Count え・き・ま・え. You can also hear the two parts separated by の in 駅の前.']
  const routeNo = ['いいえ','phrase','いいえ','iie','No · correcting a guess',
    'When someone checks the wrong stop or exit, start with いいえ. Follow with the right direction.',
    'The first vowel lasts two beats. Count い・い・え.']
  const routeFront = ['前','noun','まえ','mae','Front · the area in front',
    '駅の前 is the space in front of the station. Here 前 tells you where to walk.',
    'Give both vowels a beat. Listen for ま・え between の and を.']
  const routePath = ['を','particle','お','o','Through · along a route',
    'Use を after the space you move through. 橋を渡って takes you across the bridge.',
    'The particle を sounds like お. It can follow a vowel directly, as in まえを.']
  const routePass = ['通って','verb','とおって','tōtte','Go past · pass through',
    '駅の前を通って takes you past the front of the station. Add ください to make it a polite direction.',
    'Count と・お・っ・て. Sustain the first vowel, then hold a beat before て.']
  const routePlease = ['ください','phrase','ください','kudasai','Please do this',
    'After a verb ending in て, ください makes a polite request. It can cover a sequence of steps joined with て.',
    'Count く・だ・さ・い. Listen for it after the last action in a set of directions.']
  const routeCross = ['渡って','verb','わたって','watatte','Cross · go across',
    'Say 橋を渡って before giving the next direction. The て form connects crossing the bridge to the next action.',
    'Count わ・た・っ・て. Hold the small っ for one beat before て.']
  const routeDirection = ['に','particle','に','ni','Towards · direction of a turn',
    'Put に after the side you want someone to turn towards. 左に曲がって means turn left.',
    'Catch the single に after ひだり and before まがって.']
  const routeTurn = ['曲がって','verb','まがって','magatte','Turn · change direction',
    'Use 曲がって after 左に or 右に. Add ください to ask someone politely to make the turn.',
    'Count ま・が・っ・て. Hold the consonant before the last て.']
  const routeWait = ['えっ','phrase','えっ','e','Wait · a surprised reaction',
    'Haru thinks he has heard a different direction. えっ gives him a moment to check it.',
    'The small っ marks an abrupt stop after the vowel え. Listen for a pause before 右.']
  const routeContrast = ['は','particle','わ','wa','Setting one side against the other',
    '右は singles out the right side so Ren can say what is there before giving the correct turn.',
    'The particle は sounds like わ. Listen for it after みぎ.']
  const routeCafe = ['カフェ','noun','かふぇ','kafe','Café',
    'The café helps distinguish the two turns. カフェなら shifts the directions to someone heading there.',
    'Count か・ふぇ. The small ェ joins フ to make one beat, fe.']
  const routeSee = ['見えます','verb','みえます','miemasu','Comes into view · can see',
    'バス停が見えます tells someone what will come into view. Put the landmark before が.',
    'Count み・え・ま・す. Give み and え a beat each.']
  const routeRecall = ['だっけ','grammar','だっけ','dakke','Was it…? · checking a memory',
    'Add だっけ to a noun when you want a friend to remind you of a detail. 左だっけ checks a turn.',
    'Count だ・っ・け. Leave a beat before け and listen for the questioning tone.']
  const routeAsFor = ['なら','grammar','なら','nara','If you mean · for',
    'カフェなら allows the guide to give directions for the café when you have been discussing a different destination.',
    'Count な・ら. Listen for the short pause before the answer.']

  // Agree on a meeting place and check the last departure.
  const routeSoon = ['まもなく','adverb','まもなく','mamonaku','Soon · shortly',
    'A station announcement may start with まもなく. Listen for the name of the next stop.',
    'Count ま・も・な・く. Keep the first two vowels distinct.']
  const routeSakai = ['サカイ','name','さかい','Sakai','Sakai · a station name',
    'Listen for サカイ before 駅. The next part of the announcement tells you about arrival.',
    'Count さ・か・い. The い belongs to the name and the next え starts 駅.']
  const routeDestination = ['に','particle','に','ni','At · point of arrival',
    'Say the place before に着きます. サカイ駅に identifies the station the train will reach.',
    'Listen for one に between the end of えき and the beginning of つきます.']
  const routeArrive = ['着きます','verb','つきます','tsukimasu','Arrive · reach',
    '着きます tells you that the train is arriving. Listen for the place before に to hear where.',
    'Count つ・き・ま・す. The vowel in the first つ can be very light.']
  const routeCoast = ['海岸','noun','かいがん','kaigan','Coast · seashore',
    '海岸行き is the service towards the coast. In 海岸を出ます the same place is the departure point.',
    'Count か・い・が・ん. Keep the final ん before the next word.']
  const routeEast = ['東口','noun','ひがしぐち','higashiguchi','East exit',
    'Look for 東 on the sign. The bus leaves from 東口 and the travellers agree to meet there.',
    'Count ひ・が・し・ぐ・ち. 口 sounds like ぐち at the end of this word.']
  const routeWest = ['西口','noun','にしぐち','nishiguchi','West exit',
    '西口 and 東口 both end with the exit sign 口. Listen for the direction at the beginning before choosing your exit.',
    'Count に・し・ぐ・ち. Compare にし for west with ひがし for east.']
  const routeThree = ['三時','noun','さんじ','sanji','Three o’clock',
    '三時 starts both the meeting time and the departure time. Listen to the minutes to tell them apart.',
    'Count さ・ん・じ. Keep the nasal beat before じ.']
  const routeForty = ['四十分','noun','よんじゅっぷん','yonjuppun','Forty minutes',
    'After 三時 this gives the departure time, 3.40. The travellers meet ten minutes earlier.',
    'Count よ・ん・じゅ・っ・ぷ・ん. 四 is よん here, followed by the familiar じゅっぷん.']
  const routeThen = ['じゃあ','phrase','じゃあ','jā','Then · in that case',
    'じゃあ takes the conversation from the bus time to making a plan together.',
    'Count じゃ・あ. The small ゃ joins じ, then あ extends the vowel.']
  const routeActivity = ['で','particle','で','de','At · place of an action',
    'Use で after the place where you do something. Ask どこで and answer 東口で to agree on a meeting point.',
    'Listen for a single で between ひがしぐち and the verb 会う in its different forms.']
  const routeMeet = ['会います','verb','あいます','aimasu','Meet · get together',
    'Use 何時に for the time and どこで for the place. 会いますか invites the other person to supply both.',
    'Give あ and い separate beats. Count あ・い・ま・す.']
  const routeSuggest = ['会いましょう','verb','あいましょう','aimashō','Let’s meet · polite suggestion',
    'Offer a meeting time and place, then end with 会いましょう. The ending ましょう makes it a shared plan.',
    'Count あ・い・ま・しょ・う. Hold the last vowel for two beats.']
  const routeInvite = ['会おう','verb','あおう','aō','Let’s meet · with a friend',
    'Use 会おう for a relaxed suggestion to someone you know. The time and meeting place stay the same.',
    'Count あ・お・う. Open with あ and hold the following o sound for two beats.']
  const routeFour = ['四時','noun','よじ','yoji','Four o’clock',
    '四時半 sets the return departure at half past four. Check the place after the time too.',
    'Say よ・じ for four o’clock. Compare the longer よん at the start of 四十分.']
  const routeDeparture = ['を','particle','お','o','From · place being left',
    'Use を with 出ます to mark the place you leave. 海岸を出ます tells you the return trip starts at the coast.',
    'Read を as お. Listen for it between the nasal ん in 海岸 and 出ます.']

  // Compare Haru’s weekday routine with Tanaka’s Sunday.
  const planWeekday = ['平日','noun','へいじつ','heijitsu','Weekdays',
    'Haru is describing Monday through Friday. The days on the radio schedule tell you when this routine applies.',
    'Count へ・い・じ・つ. The first two beats often sound like a long ē.']
  const planFive = ['五時','noun','ごじ','goji','Five o’clock',
    '五時 is when Haru gets up. Look for 午前 on an early shift and 午後 on an evening one.',
    'Two beats, ご・じ. The second beat turns the number into an hour.']
  const planAt = ['に','particle','に','ni','At · marking a time',
    'Place に after the full time. 七時に起きます means “I get up at seven.”',
    'Listen for a short に just before the verb. In 七時半に it follows 半.']
  const planRise = ['起きます','verb','おきます','okimasu','Get up · polite',
    'Say a time followed by に起きます to describe a routine. Ask 何時に起きますか to hear someone else’s.',
    'Count お・き・ま・す. The final vowel can be faint. Listen for ません if the routine changes.']
  const planOh = ['あ','phrase','あ','a','Oh!',
    'A brief あ can show that you recognise a voice or have just realised why a plan needs to change.',
    'One open beat. Leave a little space before the name or reply.']
  const planHaru = ['はる','name','はる','Haru','Haru · a given name',
    'Haru interviewed Ren at the station. You recognise his voice from the café radio.',
    'Count は・る. At the start of はる, は is ha. As a topic marker the same kana sounds like wa.']
  const planTanaka = ['田中','name','たなか','Tanaka','Tanaka · the traveller’s surname',
    'Haru uses the name from your guesthouse booking and adds さん when he asks about your routine.',
    'Three beats, た・な・か. Keep the last か with the name before さん.']
  const planMorning = ['朝','noun','あさ','asa','Morning · in the morning',
    '朝は brings up the morning as a topic. It sets the part of the day before you give the exact hour.',
    'Count あ・さ. In 朝は you hear あ・さ・わ.']
  const planWhen = ['何時','noun','なんじ','nanji','What time?',
    '何時に asks when something happens. 何時から asks for a starting time.',
    'Count な・ん・じ. Give the nasal ん its own beat.']
  const planQuestion = ['か','particle','か','ka','Question marker',
    'Listen to the end for か when someone asks for a time, a date or confirmation.',
    'A short か can follow ます or です. A written question may end with a Japanese full stop (。).']
  const planSeven = ['七時','noun','しちじ','shichiji','Seven o’clock',
    'Check whose routine you heard. The show starts at seven and Tanaka usually gets up at seven.',
    'Three beats, し・ち・じ. Learn 七時 as しちじ even if you count seven as なな.']
  const planSunday = ['日曜日','noun','にちようび','nichiyōbi','Sunday',
    '日曜日も asks whether a detail also applies on Sunday. A change to 日曜日は can introduce an exception.',
    'Count に・ち・よ・う・び. The first 日 reads にち and the last one reads び.']
  const planToo = ['も','particle','も','mo','Also · too',
    'Use も to carry a detail over to another day or person. 日曜日もですか asks if the same thing happens on Sunday.',
    'Listen for one short も where you might expect は. The next ですか can stand in for the rest of the question.']
  const planContrast = ['は','particle','わ','wa','As for · contrasting a detail',
    'Bring a different day or time into focus. 日曜日は marks a change from Tanaka’s usual routine.',
    'The particle は sounds like わ. Wait for the ending to hear what changes.']
  const planNotRise = ['起きません','verb','おきません','okimasen','Don’t get up · polite',
    '七時に起きません rules out getting up at seven. The next line tells you when the speaker does get up.',
    'Count お・き・ま・せ・ん. Stay with the ending through the nasal beat ん.']
  const planEight = ['八時','noun','はちじ','hachiji','Eight o’clock',
    '八時に gives the actual time after you rule out seven. Repeat the whole hour to check it.',
    'Count は・ち・じ. Compare はちじ with しちじ. Catch the first beat.']
  const planRisePlain = ['起きる','verb','おきる','okiru','Get up · plain form',
    'With a housemate, 起きるよ tells them your routine. The polite version in the interview is 起きます.',
    'Count お・き・る. Keep the る before よ.']
  const planInfo = ['よ','particle','よ','yo','Giving someone information',
    'Add よ when you offer a detail a friend needs, such as the time you get up or the date of a gig.',
    'One beat after a verb or だ. Compare ね when you seek agreement.']

  // Read the date on Cherry Bell’s poster.
  const planThis = ['この','adjective','この','kono','This · before a noun',
    'Use この directly before the thing you mean. このバンド picks out the group on the poster.',
    'Two beats, こ・の. Compare これ when you can point without naming the thing.']
  const planBand = ['バンド','noun','ばんど','bando','Band · musical group',
    'The musicians are the バンド. Their live performance is the ライブ.',
    'Count バ・ン・ド. The middle ン takes a beat of its own.']
  const planLike = ['好き','adjective','すき','suki','Like · be fond of',
    'このバンド、好きなんです tells you how Haru feels about the band. A pause can take the place of が in conversation.',
    'Two beats, す・き. The vowel in す can sound very light.']
  const planExplain = ['なんです','grammar','なんです','nan desu','Giving a reason · you see',
    'After 好き, なんです explains why Haru has stopped at the poster. It gives some background to what comes next.',
    'Count な・ん・で・す. Hold the nasal beat between な and で.']
  const planCherry = ['チェリーベル','name','ちぇりーべる','Cherī Beru','Cherry Bell · the band',
    'Find チェリーベル on the poster. ライブ tells you what kind of event is listed.',
    'Count チェ・リ・ー・ベ・ル. Small ェ joins チ in one beat. The bar holds the vowel of リ for another beat.']
  const planGig = ['ライブ','noun','らいぶ','raibu','Gig · live show',
    'ライブ is the show itself. Ask ライブはいつですか to find out when the band is playing.',
    'Three beats, ラ・イ・ブ. Give イ its own beat and finish with ブ.']
  const planWhenDate = ['いつ','pronoun','いつ','itsu','When?',
    'Use いつ to ask when something happens. Listen for a date in the answer, then use 何時 for the clock time.',
    'Two beats, い・つ. Keep つ short before ですか.']
  const planFourteenth = ['十四日','noun','じゅうよっか','jūyokka','Fourteenth day of the month',
    'Look for 14日. You can hear 四日 inside 十四日. The extra 十 at the start changes the date by ten days.',
    'Count じゅ・う・よ・っ・か. Hold the first vowel, then leave a beat before the k in か.']
  const planFourth = ['四日','noun','よっか','yokka','Fourth day of the month',
    '四日ですか checks whether the poster says the fourth. Listen for a number before よっか in the correction.',
    'Count よ・っ・か. Keep the small っ for a beat before か.']
  const planNo = ['いえ','phrase','いえ','ie','No · a gentle correction',
    'Use いえ before supplying the correct date. Listen for the new information after the pause.',
    'Count い・え. The longer form いいえ adds a beat at the beginning.']
  const planLink = ['の','particle','の','no','Joining two details',
    '十四日の金曜日 puts the date before the weekday. English usually says Friday first. In 次のライブ, 次 tells you which show.',
    'One short の joins the two parts. Listen for the noun after it.']
  const planFriday = ['金曜日','noun','きんようび','kin’yōbi','Friday',
    '金曜日 tells you the weekday. Compare the date on the poster with Haru’s Friday shift.',
    'Count き・ん・よ・う・び. Keep ん separate from よ.']
  const planStart = ['から','particle','から','kara','From · starting at',
    'Put から after the starting time. 何時からですか asks when the event starts. The verb for starting can stay unspoken.',
    'Count か・ら. Listen for から after the whole time, including 半.']
  const planPm = ['午後','noun','ごご','gogo','Afternoon · p.m.',
    'Before a clock time, 午後 means p.m. 午後七時半 is seven thirty in the evening. On its own 午後 means the afternoon.',
    'Two short voiced beats, ご・ご. Compare ご・ぜ・ん for a.m.']
  const planHalf = ['半','noun','はん','han','Half past',
    '半 after the hour adds thirty minutes. Read 七時半 as one time before adding に or から.',
    'Count は・ん. The ん gets a beat before から.']
  const planNext = ['次','noun','つぎ','tsugi','Next',
    '次のライブ points to a different show. Keep the second date separate from the plan for Friday.',
    'Count つ・ぎ. Keep the voiced g sound in ぎ.']
  const planTwentyFourth = ['二十四日','noun','にじゅうよっか','nijūyokka','Twenty-fourth day of the month',
    'The first に takes you from 十四日 to 二十四日. Check the first digit before choosing a show.',
    'Count に・じゅ・う・よ・っ・か. Hold the long vowel, then the small っ before か.']
  const planPlain = ['だ','grammar','だ','da','Is · plain ending',
    'Use だよ to give a friend the date on the poster. When speaking more politely the same date can end in です.',
    'Listen for the short だ before よ. The word for the date ends just before だ.']

  // Send Emi a voice message and listen to the whole reply.
  const planEmi = ['えみ','name','えみ','Emi','Emi · the café owner',
    'Start the message with えみさん, then say who is calling. Keep さん on the other person’s name.',
    'Two beats, え・み. Listen for the extra さ・ん in the greeting.']
  const planSubject = ['が','particle','が','ga','Marking the event',
    'Name the event before があります. ライブがあります tells Emi what is happening on Friday.',
    'One short が follows the final ブ of ライブ.']
  const planHappens = ['あります','verb','あります','arimasu','There’s an event · takes place',
    'With a day and an event, あります tells you something is on. Compare the same verb when you locate a bus stop.',
    'Count あ・り・ま・す. The opening vowel follows が directly.']
  const planTogether = ['一緒に','adverb','いっしょに','issho ni','Together · with someone',
    'Add 一緒に before the action to make it clear that you would like company.',
    'Count い・っ・しょ・に. Hold the small っ before the sh sound. Small ょ belongs with し.']
  const planInviteGo = ['行きません','verb','いきません','ikimasen','Go · negative form in an invitation',
    '行きません on its own means “I won’t go”. With か it can invite someone to go along. Wait for the ending.',
    'Count い・き・ま・せ・ん. Listen for か after the last nasal beat.']
  const planInviteKa = ['か','particle','か','ka','Would you like to…? · invitation',
    'Adding か after ません can turn a negative into an invitation. Listen for 一緒に or a suggested time.',
    'One short beat. Catch ん・か after ませ before deciding whether this is an invitation.']
  const planGood = ['いい','adjective','いい','ii','Good · nice',
    'いいですね shows interest. Listen for the next sentence before deciding whether the other person has accepted.',
    'Give い two beats. The following ですね comes after the long vowel.']
  const planAgree = ['ね','particle','ね','ne','Sharing a feeling',
    'いいですね can express enthusiasm about an idea. Emi follows it with a clear “Let’s go!”',
    'Hear one short ね after です. The final vowel of です can be faint.']
  const planLetsGo = ['行きましょう','verb','いきましょう','ikimashō','Let’s go',
    'A direct response to the suggestion. Emi moves from liking the idea to agreeing to go.',
    'Count い・き・ま・しょ・う. Small ょ forms one beat with し. Hold that vowel for another beat.']
  const planWhere = ['どこ','pronoun','どこ','doko','Where?',
    'Ask どこで to find out where an action takes place. Here Emi is asking for the meeting point.',
    'Count ど・こ. The next short で goes with the place.']
  const planPlace = ['で','particle','で','de','At · place of an action',
    'Give the place before で会いましょう. Use the whole landmark phrase, such as 駅の前, before で.',
    'One beat. In どこで the で comes immediately after こ.']
  const planMeet = ['会います','verb','あいます','aimasu','Meet · get together',
    'With the person already clear, ask どこで会いますか to settle the place.',
    'Count あ・い・ま・す. Give あ and い one beat each.']
  const planStation = ['駅','noun','えき','eki','Station',
    '駅 is the landmark from the trip to the market. Add の前 to tell someone which part of the station you mean.',
    'Two beats, え・き. In 駅の前 the next sound is の.']
  const planFront = ['前','noun','まえ','mae','In front · the space outside',
    'Use 駅の前 for the area in front of the station. With a time instead of a place, 前 can mean before.',
    'Give both vowels a beat, ま・え.']
  const planHow = ['どう','adverb','どう','dō','How about…? · making a suggestion',
    'Offer a place, day or time with はどうですか. Ask a friend はどう？ with a gentle rise.',
    'Count ど・う. Keep the long vowel even in a short question.']
  const planThen = ['じゃあ','phrase','じゃあ','jā','Then · in that case',
    'Use じゃあ to move from a reply to a new suggestion. では is a more formal way to make the same transition.',
    'Count じゃ・あ. Small ゃ joins じ, then あ lengthens the vowel.']
  const planSix = ['六時','noun','ろくじ','rokuji','Six o’clock',
    'Emi suggests six as the meeting time. Listen for 半 after 六時 when Haru explains his shift.',
    'Count ろ・く・じ. Compare 六時 and 九時. Only 六時 starts with ろ.']
  const planLetsMeet = ['会いましょう','verb','あいましょう','aimashō','Let’s meet',
    'Use 会いましょう after you have a time or place to suggest. Compare the invitation 会いませんか.',
    'Count あ・い・ま・しょ・う. Hold the last vowel for two beats.']
  const planFriendGo = ['行かない','verb','いかない','ikanai','Want to go? · asking a friend',
    'With a rise and 一緒に, this plain negative form invites a friend along. A falling 行かない can mean “I’m not going”.',
    'Count い・か・な・い. Hear か before ない and listen for the final rise.']
  const planHmm = ['うーん','phrase','うーん','ūn','Hmm · thinking it over',
    'A stretched うーん can buy time to think. Wait for what comes next before treating it as a yes.',
    'Hold う across the bar, then close on ん. Compare the short うん for “yeah”.']
  const planHesitate = ['ちょっと','adverb','ちょっと','chotto','A bit tricky · hesitation',
    'After a day or time and は, a trailing ちょっと can gently signal a problem. Give the speaker space, then try an alternative.',
    'Count ちょ・っ・と. Hold the small っ before と. The pause after the word carries meaning too.']

  // Hear the conflict, then find a time that works.
  const planInviteMeet = ['会いません','verb','あいません','aimasen','Meet · negative form in an invitation',
    'Follow 会いません with か to suggest meeting politely. Put the proposed time before the verb.',
    'Count あ・い・ま・せ・ん. Listen through the ん for the invitation ending か.']
  const planUm = ['ええと','phrase','ええと','ēto','Um · thinking time',
    'Haru pauses to consider the suggestion. ええと alone leaves his answer open. Listen for the time that follows.',
    'Count え・え・と. Hold the first vowel for two beats.']
  const planUntil = ['まで','particle','まで','made','Until · end of a time span',
    '六時半まで tells you when the shift ends. Leave enough time to get from work to the meeting point.',
    'Count ま・で. Both beats follow the nasal ん of 半.']
  const planWork = ['仕事','noun','しごと','shigoto','Work · a shift',
    'A clock time with まで仕事です tells you how late someone is working. The speaker can leave out “I”.',
    'Count し・ご・と. The second beat has the voiced g sound.']
  const planSee = ['そう','adverb','そう','sō','So · that’s how it is',
    'A gentle そうですか acknowledges what someone said. It can also ask for confirmation with a questioning rise.',
    'Give そ・う two beats before です. Listen for how the final か lands.']
  const planAck = ['か','particle','か','ka','I see · acknowledging a reply',
    'In あ、そうですか the listener takes in the news before suggesting another time. There is no need to answer the same question again.',
    'A short か with a settling tone can signal understanding. A rise can sound more like a question.']
  const planIf = ['なら','grammar','なら','nara','If it’s… · given that option',
    'Put なら after an option that could work. Listen to what follows to find out whether the speaker is available.',
    'Two beats, な・ら. Listen for them just after the day or hour.']
  const planFine = ['大丈夫','adjective','だいじょうぶ','daijōbu','That works · fine',
    'With a time and なら or で, 大丈夫です confirms that the time works. Check which option the speaker is accepting.',
    'Count だ・い・じょ・う・ぶ. Keep the long vowel in じょう.']
  const planSo = ['では','phrase','でわ','dewa','Then · in that case',
    'Use では to move from a reply to an agreement. じゃあ is a more conversational alternative.',
    'Two beats, で・わ. The second beat is written は.']
  const planWorks = ['で','particle','で','de','With · accepting an option',
    '六時で大丈夫です means the proposed time is acceptable. The time before で tells you which option works.',
    'One beat after 時. Compare で after a location when you give a meeting place.']

  // Compare the museum hours with both calendars.
  const planMuseum = ['博物館','noun','はくぶつかん','hakubutsukan','Museum',
    'Look for 博物館 on the sign. Use 博物館に with 行きます to say where you are going.',
    'Count は・く・ぶ・つ・か・ん. Keep a beat for the final ん before に.']
  const planDestination = ['に','particle','に','ni','To · destination',
    'Before 行きます, に marks the destination. In 博物館に行きます the museum is where you are going.',
    'Listen for one に after the nasal ん. The next い starts 行きます.']
  const planGo = ['行きます','verb','いきます','ikimasu','Go · polite',
    'Use いつ with a destination and 行きますか to ask when to go. The shared plan tells you who is going.',
    'Count い・き・ま・す. The opening い follows the destination particle に.']
  const planSaturday = ['土曜日','noun','どようび','doyōbi','Saturday',
    'Read 土 on a calendar as the Saturday column. 土曜日の午後 narrows the choice to one part of that day.',
    'Count ど・よ・う・び. Give よう two beats.']
  const planSorry = ['すみません','phrase','すみません','sumimasen','Sorry · a gentle opening',
    'Before a scheduling conflict, すみません softens the reply. Listen for the day and what the speaker says about it.',
    'Count す・み・ま・せ・ん. The final ん gets its own beat before the pause.']
  const planFree = ['空いています','verb','あいています','aite imasu','I’m free · available',
    '日曜日なら空いています means the speaker has time on Sunday. The museum’s opening hours are a separate question.',
    'Count あ・い・て・い・ま・す. In this expression 空 reads あ.']
  const planChoice = ['に','particle','に','ni','Choosing an option',
    'Name the option before にしましょう. 日曜日の午後にしましょう settles on a part of the day. You still need a clock time.',
    'Listen for に immediately before しましょう or しよう.']
  const planChoose = ['しましょう','verb','しましょう','shimashō','Let’s make it… · agreeing on a choice',
    'Use にしましょう to settle on the day you can both manage. With a friend, にしよう makes the same proposal.',
    'Count し・ま・しょ・う. Give しょう two beats.']
  const planTwo = ['二時','noun','にじ','niji','Two o’clock',
    'Confirm 午後二時 before agreeing on a place. 午後 puts the meeting in the afternoon.',
    'Count に・じ. When に follows the hour, you hear に・じ・に.']
  const planEntry = ['入り口','noun','いりぐち','iriguchi','Entrance',
    'Add 入り口 to a building name with の. Follow the whole place with で to say where to meet.',
    'Count い・り・ぐ・ち. 口 on its own reads くち. It becomes ぐち in 入り口.']
  const planSun = ['日曜','noun','にちよう','nichiyō','Sunday · shorter form',
    'Drop the final 日 of 日曜日 when the day is clear. 日曜の午後 is a natural way to say Sunday afternoon.',
    'Count に・ち・よ・う. Hold the last vowel where the longer form adds び.']
  const planPick = ['しよう','verb','しよう','shiyō','Let’s make it… · among friends',
    'Use にしよう with a friend when you settle on a plan. Keep the day and part of the day unchanged.',
    'Count し・よ・う. The よ is full size. Compare the smaller ょ in しましょう.']
  const planFour = ['四時','noun','よじ','yoji','Four o’clock',
    'Check whether the hour belongs to a proposed meeting or the end of opening hours. Read 午後四時 as four in the afternoon.',
    'Two beats, よ・じ. 四 has the short reading よ before 時.']
  const planClose = ['閉まります','verb','しまります','shimarimasu','Closes · shuts',
    'Name the closing time before に閉まります. Use that constraint to explain why you need an earlier time.',
    'Count し・ま・り・ま・す. Listen for り between the two ま beats.']

  // Ask what the rental package includes.
  const gearTogether = ['一緒に','adverb','いっしょに','issho ni','Together · with someone',
    'Emi puts 一緒に before the activity to invite you along. You used the same opening when you invited her to the gig.',
    'Count い・っ・しょ・に. Pause for the small っ, then say しょ in one beat.']
  const gearSport = ['スノーボード','noun','すのーぼーど','sunōbōdo','Snowboarding · the sport',
    'With をします, スノーボード names the activity. Emi is inviting you to go snowboarding.',
    'Count ス・ノ・ー・ボ・ー・ド. Each bar holds the previous vowel for one more beat.']
  const gearObject = ['を','particle','お','o','Marking the object of an action',
    'Look for を after the thing you want to rent, try or change. The following verb tells you what to do with it.',
    'Write を and say お. Listen for one short vowel between the noun and the verb.']
  const gearInviteDo = ['しません','verb','しません','shimasen','Do · negative form in an invitation',
    'Use a sport followed by をしませんか to invite someone to join you. The polite negative しません becomes an invitation with か here.',
    'Count し・ま・せ・ん. Leave a beat for ん before the final か.']
  const gearInvite = ['か','particle','か','ka','Would you like to…? · inviting someone',
    'After ません, the final か can turn a negative into an invitation. 一緒に tells you Emi hopes you’ll join her.',
    'A short か closes the question. Listen for the last two beats, ん・か.']
  const gearSnowboard = ['スノーボード','noun','すのーぼーど','sunōbōdo','Snowboard · the equipment',
    'With 借りたいです, スノーボード means the board you want to rent. The owner shortens the name to ボード.',
    'Hear two long vowels in スノーボード. Listen for ノー in the first half and ボー in the second.']
  const gearRent = ['借り','verb','かり','kari','Rent · borrow, verb stem',
    '借ります means to borrow or rent. Replace ます with たいです to say what you’d like to rent at the shop.',
    'Say か・り. Keep り before the next sound in 借りたい.']
  const gearWant = ['たい','grammar','たい','tai','Want to · would like to',
    'Add たい to the part of the verb before ます. 借ります becomes 借りたいです when you tell the owner what you want.',
    'Two beats, た・い. Listen for the vowel い before the polite ending です.']
  const gearThis = ['こちら','pronoun','こちら','kochira','This one · polite',
    'The owner points to a package with こちらのセット. You can also use こちら on its own when both people can see the choice.',
    'Count こ・ち・ら. The short の that follows connects こちら to the item.']
  const gearLink = ['の','particle','の','no','Connecting a description to an item',
    'In こちらのセット, の joins the pointing word to the package. Listen for the item named after の.',
    'One short の. In comparisons you’ll hear it again before ほうが.']
  const gearSet = ['セット','noun','せっと','setto','Package · a set of items',
    'Ask what the package includes before you rent it. The picture shows only two pieces of equipment.',
    'Count セ・ッ・ト. Leave a beat for the small ッ before the t sound.']
  const gearOffer = ['いかが','adverb','いかが','ikaga','How about…? · a polite offer',
    'The owner suggests a package with いかがですか. Compare どうですか when you suggest a meeting time to a friend.',
    'Count い・か・が. The last beat starts with the voiced g sound.']
  const gearQuestion = ['か','particle','か','ka','Question marker',
    'Listen for か after a polite ending when you check what’s included or ask about a price.',
    'A short か can follow ます or です. The question can end with a Japanese full stop (。).']
  const gearWhat = ['何','pronoun','なに','nani','What?',
    '何が asks which things are included. Use the answer to decide whether you need to ask about another item.',
    'Say な・に before が. Compare the shorter なん in 何時.']
  const gearSubject = ['が','particle','が','ga','Marking what you’re describing',
    'Before 付いています, が points to what’s included. Before 高いです, it tells you which part is too high.',
    'One short が follows the thing being described. After a list, wait until the last item.']
  const gearIncluded = ['付いています','verb','ついています','tsuite imasu','Comes with it · is included',
    'Use 付いていますか to check what comes with a rental. Listen for も when someone adds another item.',
    'Count つ・い・て・い・ま・す. Hold on to the い after て when speaking politely.']
  const gearBoard = ['ボード','noun','ぼーど','bōdo','Board · short for snowboard',
    'At the rental counter, ボード means the snowboard. The owner names this item first in the list.',
    'Count ボ・ー・ド. Hold the first vowel for two beats.']
  const gearAnd = ['と','particle','と','to','And · joining items',
    'Use と to join two nouns. In ボードとヘルメット, the owner includes both pieces of equipment.',
    'Listen for one short と between the two items.']
  const gearHelmet = ['ヘルメット','noun','へるめっと','herumetto','Helmet',
    'The helmet is the second item the owner names. Listen for が after it to catch the end of the list.',
    'Count ヘ・ル・メ・ッ・ト. Pause for a beat before the last ト, just as you do in セット.']
  const gearBoots = ['ブーツ','noun','ぶーつ','būtsu','Boots',
    'The boots are missing from the picture. Use ブーツも to check whether the package covers them too.',
    'Count ブ・ー・ツ. Hold the first vowel, then finish with a full-size ツ.']
  const gearToo = ['も','particle','も','mo','Also · too',
    'After checking the board and helmet, put も after ブーツ to ask whether the deal includes boots as well.',
    'One beat, も. Listen for it where you heard が in the first question.']
  const gearGloves = ['手袋','noun','てぶくろ','tebukuro','Gloves',
    '手 means hand and 袋 means bag. The owner gives a separate answer about gloves.',
    'Count て・ぶ・く・ろ. 袋 usually reads ふくろ. In 手袋, the first sound changes to ぶ.']
  const gearContrast = ['は','particle','わ','wa','As for · contrasting an item',
    'After a list of included items, 手袋は brings the gloves into focus. Listen to the next word for the difference.',
    'Say わ for the particle は. Keep it short after the last beat of 手袋.']
  const gearExtra = ['別','noun','べつ','betsu','Separate · outside the package',
    '手袋は別です means that gloves are separate. You’ll need to arrange them yourself if you want a pair.',
    'Two beats, べ・つ. Finish with つ just before です.']
  const gearIncludedPlain = ['付いてる','verb','ついてる','tsuiteru','Comes with it · casual',
    'Ask a friend ブーツも付いてる？ The polite 付いています becomes 付いている, then 付いてる in conversation.',
    'Count つ・い・て・る. The first い stays. The い between て and る drops out.']

  // Confirm the size and ask before trying something on.
  const gearTwentySix = ['二十六','noun','にじゅうろく','nijūroku','Twenty-six',
    'The owner offers 二十六センチ first. Keep the shared 二十 in mind and check which number follows it.',
    'Count に・じゅ・う・ろ・く. Hold the vowel in じゅう, then listen for ろく.']
  const gearCentimetre = ['センチ','noun','せんち','senchi','Centimetres',
    'センチ is short for センチメートル. A label showing 26 cm matches 二十六センチ. The owner can say センチ after each size.',
    'Count セ・ン・チ. The middle ン takes its own beat before チ.']
  const gearTwentySeven = ['二十七','noun','にじゅうなな','nijūnana','Twenty-seven',
    'You hear 二十七センチ as well as 二十六センチ. Listen for the digit just before the unit to check which pair the owner offers.',
    'Count に・じゅ・う・な・な. Listen for two な beats after the long vowel.']
  const gearAvailable = ['あります','verb','あります','arimasu','Have in stock · available',
    'For equipment in a shop, あります says something is available. Add か to ask whether the owner has another option.',
    'Count あ・り・ま・す. The first あ comes straight after the particle が or は.']
  const gearFirst = ['まず','adverb','まず','mazu','First · to start with',
    'まず introduces the first thing to try. The owner may offer other sizes after you check the fit.',
    'Say ま・ず. Listen for the voiced sound at the start of ず.']
  const gearHow = ['どう','adverb','どう','dō','How about…? · suggesting a choice',
    'The owner suggests a size with はどうですか. Listen for the size just before は.',
    'Two beats, ど・う. Keep the long vowel in どう before ですか.']
  const gearSorry = ['すみません','phrase','すみません','sumimasen','Sorry · checking what you heard',
    'Start with すみません when you want to check a number politely. Repeat the size as a question.',
    'Count す・み・ま・せ・ん. Finish the nasal beat before saying the size.']
  const gearNo = ['いえ','phrase','いえ','ie','No · introducing a correction',
    'The owner uses いえ to correct a size. Listen for the new number after the pause, just as you did with the date on the gig poster.',
    'Count い・え. The longer form いいえ adds another い at the start.']
  const gearThen = ['じゃあ','phrase','じゃあ','jā','Then · in that case',
    'Use じゃあ when you’ve heard the choices and want to pick one. Follow it with the size or rental period.',
    'Count じゃ・あ. Small ゃ joins じ, then あ holds the vowel for a second beat.']
  const gearRequest = ['お願いします','phrase','おねがいします','onegai shimasu','Please · making a request',
    'Name what you want, then add をお願いします. When confirming a choice, you can also use でお願いします.',
    'Count お・ね・が・い・し・ま・す. Keep the い after が before you start します.']
  const gearTryOn = ['試着して','verb','しちゃくして','shichaku shite','Try on · shop expression',
    '試着する means to try something on. Use the て form 試着して before もいいですか to ask the owner’s permission.',
    'Count し・ちゃ・く・し・て. Small ゃ makes ちゃ a single beat. Listen for し again before て.']
  const gearPermission = ['もいい','grammar','もいい','mo ii','May I…? · asking permission',
    'Put もいいですか after the て form of a verb. At a shop, keep ですか. With a friend, try もいい？ with a slight rise.',
    'Count も・い・い. Include the て at the end of the verb when you practise the pattern てもいい.']
  const gearHere = ['こちら','pronoun','こちら','kochira','Here · a polite way to point',
    'こちらで tells you where to try on the boots. Earlier, the owner used こちらのセット to point to a package.',
    'Three beats, こ・ち・ら. Listen for the next beat to distinguish こちらで from こちらの.']
  const gearPlace = ['で','particle','で','de','At · location of an action',
    'こちらで places the action here. The owner can leave out the action because you’ve just asked to try something on.',
    'One short で comes after the place.']
  const gearPlease = ['どうぞ','phrase','どうぞ','dōzo','Go ahead · here you go',
    'The owner gives you permission with どうぞ. When someone holds out a pair of boots, the same word offers them to you.',
    'Count ど・う・ぞ. Hold the first vowel, then use the voiced z sound.']
  const gearThisThing = ['これ','pronoun','これ','kore','This · something nearby',
    'Point to a friend’s jacket and say これ to identify it. You can use これ on its own, while この goes before a noun.',
    'Two beats, こ・れ. Leave a short pause before the question.']
  const gearWear = ['着て','verb','きて','kite','Put on · clothing on the upper body',
    'Use 着て for the friend’s jacket. When trying boots, the corresponding verb form is 履いて.',
    'Count き・て. 着 reads き in 着て. A short て leads into みて.']
  const gearTry = ['みて','verb','みて','mite','Try doing something',
    'After a verb in its て form, みて suggests trying the action. 着てみて is about trying on clothing. 乗ってみて suggests a test ride.',
    'Count み・て. In 着てみて, listen for て both before and after み.']
  const gearFootwear = ['履いて','verb','はいて','haite','Put on · footwear',
    'Use 履いて for boots, shoes or trousers. Add みてもいいですか to ask if you may try them on.',
    'Count は・い・て. Give the first two vowels their own beats.']

  // Compare the fit before taking a different pair.
  const gearSize = ['サイズ','noun','さいず','saizu','Size · how something fits',
    'サイズはどうですか asks how the size feels. Describe the fit before you ask for another pair.',
    'Count サ・イ・ズ. Keep イ as a beat between サ and ズ.']
  const gearFit = ['どう','adverb','どう','dō','How is it? · asking for a reaction',
    'The owner checks how the boots fit with どうですか. A bicycle clerk can ask the same question about a bike.',
    'Count ど・う. Listen for the item being discussed before the long vowel in どう.']
  const gearLittle = ['少し','adverb','すこし','sukoshi','A little · slightly',
    'Place 少し before an adjective to describe a small difference. もう少し asks for a little more of something.',
    'Count す・こ・し. The vowel in the first す can be faint.']
  const gearTight = ['きつい','adjective','きつい','kitsui','Tight · a close fit',
    '少しきついです tells the owner how the boots feel. The ending い belongs to the adjective and stays when you drop です with a friend.',
    'Count き・つ・い. Give つ and い separate beats.']
  const gearMore = ['もう','adverb','もう','mō','A little more · another step',
    'もう少し before 大きい asks for something a little larger. Before 小さい, it shifts the request towards a smaller size.',
    'Hold も・う for two beats. Listen for 少し immediately afterwards.']
  const gearLarge = ['大きい','adjective','おおきい','ōkii','Big · larger',
    '大きいの means a big one. In a fitting, もう少し大きいの asks for a slightly larger pair than the one you tried.',
    'Count お・お・き・い. Both お and the vowel of き last two beats.']
  const gearOne = ['の','grammar','の','no','One · standing for an item',
    'When both people know you’re talking about boots, 大きいの means a larger pair. 黒いの picks out the black ones.',
    'A single の after the description. Wait for を, は or より to hear how the item fits into the sentence.']
  const gearBlack = ['黒','noun','くろ','kuro','Black · the colour',
    'The owner names a colour with 黒. Adding だけ tells you that this is the only colour available in the size you want.',
    'Count く・ろ. Compare 黒い, with an extra い before a noun.']
  const gearOnly = ['だけ','particle','だけ','dake','Only · the sole choice',
    'Listen for だけ after a colour or size. 黒だけ means that black is the only option left.',
    'Two beats, だ・け. The following です is a polite ending.']
  const gearBlackAdj = ['黒い','adjective','くろい','kuroi','Black · describing something',
    '黒い can describe an item directly. Use 黒いの to refer to the black pair without repeating ブーツ.',
    'Count く・ろ・い. Keep the い when の follows.']
  const gearShow = ['見せて','verb','みせて','misete','Show me · let me see',
    'Use 見せてください to ask to see an item. Name the item before を when you want a particular pair.',
    'Count み・せ・て. Listen for せ between the first み and the request ending.']
  const gearKindly = ['ください','phrase','ください','kudasai','Please · requesting an action',
    'After the て form, ください asks someone to do something. You ask the owner to show you a pair, then the owner asks you to return it.',
    'Count く・だ・さ・い. Keep a beat for the final い.']
  const gearLast = ['さっき','adverb','さっき','sakki','A moment ago · just now',
    'さっきの means the ones you tried a moment ago. Listen for より after it to hear which pair is the starting point of a comparison.',
    'Count さ・っ・き. Leave one beat for the small っ before き.']
  const gearThan = ['より','particle','より','yori','Than · compared with',
    'Place より after the option you’re comparing against. In さっきのより, the earlier pair is the point of comparison.',
    'Two short beats, よ・り. A pause can follow before you name the other choice.']
  const gearThese = ['こっち','pronoun','こっち','kotchi','This one · these here',
    'Point to the pair you have on or the bike beside you. こっちのほうが introduces the option you want to describe.',
    'Count こ・っ・ち. Hold the small っ for a beat before ち.']
  const gearPrefer = ['ほうが','grammar','ほうが','hō ga','The option being compared',
    'Name an option before のほうが, then give the difference. こっちのほうがいいです means the option here is better.',
    'Count ほ・う・が. Listen for a long vowel between の and が.']
  const gearBetter = ['いい','adjective','いい','ii','Good · better in a comparison',
    'With のほうが, いい gives your preference. The same word can simply mean good when you’re discussing one option.',
    'Two beats, い・い. Both belong to the adjective before です.']
  const gearPerfect = ['ぴったり','adverb','ぴったり','pittari','Fits perfectly',
    'Say ぴったりです when the size is just right. This sound word describes an exact fit.',
    'Count ぴ・っ・た・り. Leave one beat for the small っ before た.']
  const gearSoft = ['ちょっと','adverb','ちょっと','chotto','A bit · softening a description',
    'When a friend lends you boots, ちょっときつい makes the complaint gentler. Here you finish the thought by saying what feels wrong.',
    'Count ちょ・っ・と. Compare the pause after ちょっと when Haru hesitated over a meeting time.']
  const gearAvailablePlain = ['ある','verb','ある','aru','Have any? · asking a friend',
    'End with ある？ when a friend might have another pair. The polite shop version is ありますか.',
    'Two beats, あ・る. Listen for a rise on the last beat.']
  const gearSmall = ['小さい','adjective','ちいさい','chiisai','Small · smaller',
    'もう少し小さいの asks for a slightly smaller option. Listen for the size word to tell which way the customer wants to go.',
    'Count ち・い・さ・い. Hold the first vowel, then give the final い its own beat.']

  // Choose a price and check the deadline.
  const gearThisItem = ['この','adjective','この','kono','This · before the item',
    'Use この before the package you want to ask about. When pointing without naming it, use これ.',
    'Count こ・の. Listen for the next noun after の.']
  const gearPrice = ['いくら','pronoun','いくら','ikura','How much?',
    'Ask いくらですか for the price. Check whether the amount covers the morning or the whole day.',
    'Count い・く・ら. The last beat comes before ですか.']
  const gearMorning = ['午前中','noun','ごぜんちゅう','gozenchū','The morning · before noon',
    '午前中 names the morning rental period. The owner gives the exact return time separately.',
    'Count ご・ぜ・ん・ちゅ・う. Give ん its own beat and hold the vowel of ちゅ.']
  const gearYen3500 = ['三千五百円','noun','さんぜんごひゃくえん','sanzen gohyaku en','3,500 yen',
    'Read 三千 and 五百 together before 円. This price covers the morning, so check the return time before choosing it.',
    'Hear さんぜん for three thousand and ごひゃく for five hundred. The first sound in 千 changes from s to z after 三.']
  const gearNoon = ['十二時','noun','じゅうにじ','jūniji','Twelve o’clock · noon here',
    '十二時 can mean twelve at noon or at night. The morning rental ends at noon.',
    'Count じゅ・う・に・じ. Listen for に between the long vowel and じ.']
  const gearBy = ['までに','particle','までに','made ni','By · no later than',
    '五時までに返す means you may return it earlier and must do so by five. Compare 五時まで when an activity continues until five.',
    'Count ま・で・に. Keep に when you repeat the deadline. Without it, まで marks the end of a period.']
  const gearReturn = ['返して','verb','かえして','kaeshite','Return an item · て form',
    'The owner uses 返してください to ask for the gear back. Check the deadline that comes before the request.',
    'Count か・え・し・て. Keep か and え separate. The plain form 返す changes to 返して before ください.']
  const gearAfternoon = ['午後','noun','ごご','gogo','The afternoon · p.m.',
    '午後も adds the afternoon to the time you need. Before an hour, 午後 marks a p.m. time.',
    'Two short beats, ご・ご. Hear how they differ from ご・ぜ・ん in 午前中.']
  const gearUse = ['使い','verb','つかい','tsukai','Use · verb stem',
    '使います means to use something. Replace ます with たいです to say you want to use the gear longer.',
    'Count つ・か・い. Keep the い before たい in 使いたい.']
  const gearDay = ['一日','noun','いちにち','ichinichi','One day · the full day',
    'In a rental offer, 一日 means a day. Check the shop’s return time. On a calendar the same spelling can mean the first of the month.',
    'Count い・ち・に・ち. Compare ついたち for the first day of a month.']
  const gearIf = ['なら','grammar','なら','nara','If it’s… · for that option',
    '一日なら introduces the price for the full day. Listen to what follows to get the amount.',
    'Two beats, な・ら. Both come after the word that names the option.']
  const gearYen5000 = ['五千円','noun','ごせんえん','gosen en','5,000 yen',
    '五千円 pays for the full day. Compare the return time with the lower price for the morning.',
    'Count ご・せ・ん・え・ん. Give both nasal beats their own time, with え between them.']
  const gearFive = ['五時','noun','ごじ','goji','Five o’clock',
    'The full-day rental ends at five in the afternoon. Listen for 五時 again when you repeat the agreement.',
    'Two beats, ご・じ. Compare 五千円, which begins with the same ご.']
  const gearChoice = ['で','particle','で','de','Taking an option',
    '一日でお願いします tells the owner you’ve chosen the full day. Put で after the option and before お願いします.',
    'One short で comes after the last ち in 一日.']
  const gearReturnPlain = ['返す','verb','かえす','kaesu','Return an item · plain form',
    'Use 返す before んですね to check that you understood the rule. The owner used 返して in the request.',
    'Count か・え・す. Keep the last す before ん.']
  const gearExplain = ['んです','grammar','んです','n desu','So that’s the rule · polite',
    'With ね, んです lets you check what you’ve understood. Repeat the time and action, then wait for the owner to confirm.',
    'Count ん・で・す. Listen for a nasal beat between the verb and です.']
  const gearExplainPlain = ['んだ','grammar','んだ','n da','So that’s the rule · casual',
    'With a friend, 返すんだよね？ checks the rule you remember. Keep the same deadline you used with the owner.',
    'Count ん・だ. With よね added, listen for four beats, ん・だ・よ・ね.']
  const gearInfo = ['よ','particle','よ','yo','Sharing a detail',
    'Use よ to tell a friend something you’ve found out. Follow it with ね to check a detail you think you both know.',
    'One short よ follows the statement. Listen for whether ね comes next.']
  const gearCheap = ['安い','adjective','やすい','yasui','Inexpensive · cheaper',
    '午前中のほうが安いです compares the prices. Check that the cheaper option still gives you enough time.',
    'Three beats, や・す・い. Compare the ending of 乗りやすい, where やすい describes ease.']

  // Change bikes and pass on the price and return time.
  const gearBlue = ['青い','adjective','あおい','aoi','Blue · describing an item',
    'The clerk offers the blue bicycle first. Listen for the colour before 自転車.',
    'Count あ・お・い. All three vowels have their own beats.']
  const gearBike = ['自転車','noun','じてんしゃ','jitensha','Bicycle',
    'Listen for the noun after 青い or 赤い. To switch bikes, name the bicycle you want before に.',
    'Count じ・て・ん・しゃ. The ん takes a beat before しゃ, where small ゃ joins し.']
  const gearSaddle = ['サドル','noun','さどる','sadoru','Saddle · bicycle seat',
    'Name the part that feels wrong. サドルが少し高いです gives the clerk a reason to suggest a different bicycle.',
    'Count サ・ド・ル. Give the final ル a beat before が.']
  const gearHigh = ['高い','adjective','たかい','takai','High · too tall here',
    'The saddle sits a little high for the rider. 高い can also mean expensive when you’re talking about a price.',
    'Count た・か・い. Keep the final い when you add です.']
  const gearRedAdj = ['赤い','adjective','あかい','akai','Red · describing an item',
    'Ask for 赤い自転車 when you want to switch to the red bike. The clerk can refer back to it with the colour alone.',
    'Count あ・か・い. Compare あ・お・い for blue. The middle beat changes.']
  const gearTarget = ['に','particle','に','ni','To · the result of a change',
    'Name the replacement before に替えて. The red bike is the one you want to use next.',
    'One short に after 自転車. Listen for か right afterwards.']
  const gearSwitch = ['替えて','verb','かえて','kaete','Switch · change to something else',
    'Use 替えてもいいですか to ask permission to switch. Give the reason first so the clerk knows what’s wrong.',
    'Count か・え・て. Compare か・え・し・て for returning an item.']
  const gearRide = ['乗って','verb','のって','notte','Get on · take a ride',
    'With みてください, 乗って invites you to try riding the bike. The plain verb is 乗る.',
    'Count の・っ・て. Hold the small っ for one beat before て.']
  const gearRideStem = ['乗り','verb','のり','nori','Ride · verb stem',
    'Take ます off 乗ります and add やすい to describe a bicycle that’s easy to ride.',
    'Count の・り. The next sound in 乗りやすい is や.']
  const gearEasy = ['やすい','grammar','やすい','yasui','Easy to do',
    'After a verb stem, やすい describes how easy the action is. 乗りやすい says the bike is easy to ride.',
    'Count や・す・い. Listen for the verb before it. 安い on its own is about the price.']
  const gearRed = ['赤','noun','あか','aka','Red · the red one',
    '赤は introduces the terms for the red bike. The clerk can leave out 自転車 once the choice is clear.',
    'Two beats, あ・か. The colour on its own has no final い.']
  const gearHour = ['一時間','noun','いちじかん','ichijikan','One hour · a length of time',
    '一時間 is the length of the rental. The clerk also gives the clock time when the bike is due back.',
    'Count い・ち・じ・か・ん. The last two beats, かん, turn a clock hour into a duration.']
  const gearRate = ['で','particle','で','de','For · a price per period',
    '一時間で八百円 gives the price for one hour. Listen for the period before で and the amount after it.',
    'One short で follows the nasal beat of 時間.']
  const gearYen800 = ['八百円','noun','はっぴゃくえん','happyaku en','800 yen',
    'The same amount came up at the station food stall. Here 八百円 is the cost of an hour on the red bike.',
    'Count は・っ・ぴゃ・く・え・ん. Leave a beat for っ. The start of 百 changes to ぴゃ after 八.']
  const gearFour = ['四時','noun','よじ','yoji','Four o’clock',
    'The clerk says when to bring the bike back. 四時 is a clock time. 一時間 is how long the booking lasts.',
    'Count よ・じ. Use よ before 時 even if you count four as よん.']
  const gearJoin = ['で','grammar','で','de','And · linking two details',
    'After the price, で connects it to the return condition. You can check both terms in one question.',
    'Listen for a short で after 円, with a pause before the clock time.']
  const gearPlain = ['だ','grammar','だ','da','Is · plain ending',
    'Tell a friend the price with 八百円だよ. At the counter, the same amount can end in です.',
    'One short だ follows the nasal beat at the end of 円.']
  const gearLetsReturn = ['返そう','verb','かえそう','kaesō','Let’s return it',
    'Use 返そう to suggest returning the bike together. Keep までに after the time to pass on the deadline.',
    'Count か・え・そ・う. Hold the final vowel for two beats. Compare 返す when you check the rule.']
  const gearToday = ['今日','noun','きょう','kyō','Today',
    '今日は can signal a change to the usual hours. Listen to the time that follows before you repeat the plan.',
    'Count きょ・う. Small ょ joins き. Hold the vowel for a second beat.']
  const gearThree = ['三時','noun','さんじ','sanji','Three o’clock',
    'Listen through to 半 in the changed return time. The half hour matters when a shop closes early.',
    'Count さ・ん・じ. Give the nasal ん its own beat.']
  const gearHalf = ['半','noun','はん','han','Half past',
    '半 after 三時 gives you three thirty. Keep the whole time together before adding までに.',
    'Count は・ん. The nasal beat comes just before ま in 三時半までに.']
  const gearUntil = ['まで','particle','まで','made','Until · end of a period',
    '三時半までです tells you today’s hours run until three thirty. Use までに before 返す to give the deadline for returning the bicycle.',
    'Count ま・で. Listen for です straight after まで here, then compare までに in the reply.']

  // Match the two forecasts before describing the view.
  const weatherToday = ['今日','noun','きょう','kyō','Today',
    'Haru names the day twice. 今日 and 日曜日 point to the same day in this bulletin.',
    'Count きょ・う. Small ょ joins き, then う extends the vowel for a second beat.']
  const weatherSunday = ['日曜日','noun','にちようび','nichiyōbi','Sunday',
    'Listen for the place after 日曜日の. The forecast for Sunday covers the town where you woke up.',
    'Count に・ち・よ・う・び. The first 日 reads にち and the final 日 reads び.']
  const weatherLink = ['の','particle','の','no','Linking a day to a place',
    '日曜日の青羽 means Aobane on Sunday. In 月曜日の海沿い, listen for Monday first and the coast second.',
    'One short の connects the last beat of the weekday to the start of the place name.']
  const weatherTown = ['青羽','name','あおばね','Aobane','Aobane · the town',
    'The name you first saw on the bus sign now comes over the radio. Listen for the weather after 青羽は.',
    'Count あ・お・ば・ね. Give あ and お a beat each at the start.']
  const weatherSnow = ['雪','noun','ゆき','yuki','Snow',
    'Haru gives the forecast with 雪です. At the window, add が降っています to report the snow falling.',
    'Count ゆ・き. The bus sign’s 行き can sound the same. Listen for what comes next.']
  const weatherTomorrow = ['明日','noun','あした','ashita','Tomorrow',
    'Tomorrow is Monday in this bulletin. Haru gives the day of the week immediately after 明日.',
    'Count あ・し・た. You may also hear あす in a weather report.']
  const weatherMonday = ['月曜日','noun','げつようび','getsuyōbi','Monday',
    'Pick out 月曜日 before you listen for the second place. This is the forecast for the following day.',
    'Count げ・つ・よ・う・び. The first two beats distinguish Monday from に・ち in Sunday.']
  const weatherCoast = ['海沿い','noun','うみぞい','umizoi','Along the coast',
    '海 means sea. 海沿い refers to the strip of land beside it, so this part of the forecast covers the coast.',
    'Count う・み・ぞ・い. 沿い starts with a voiced ぞ after 海.']
  const weatherRain = ['雨','noun','あめ','ame','Rain',
    '雨です gives the forecast for the coast. To describe drops falling outside, use 雨が降っています.',
    'Count あ・め. In writing, look for four drops inside 雨. 雪 has the rain shape at the top.']
  const weatherTanaka = ['田中','name','たなか','Tanaka','Tanaka · the guest’s surname',
    'Your host recognises you from check-in and addresses you as 田中さん. Leave off さん when giving your own name.',
    'Count た・な・か. The last beat belongs to the name, before さん.']
  const weatherOutside = ['外','noun','そと','soto','Outside',
    'The host makes 外 the topic with は. Look through the guesthouse window to answer.',
    'Count そ・と. Keep both vowels short before は.']
  const weatherHow = ['どう','adverb','どう','dō','What’s it like?',
    'The host asks about the conditions outside with 外はどうですか. A short description answers the question.',
    'Count ど・う. Hold the first vowel across both beats before です.']
  const weatherNow = ['今','noun','いま','ima','Now',
    '今 shifts your answer from the forecast to what you can see at this moment. Try a short pause after it.',
    'Count い・ま. Both vowels are short.']
  const weatherSubject = ['が','particle','が','ga','Marking what’s falling',
    'Put が after 雪 or 雨 to say what is falling. Change just that noun to report different weather.',
    'Listen for one short が between the weather word and 降っています.']
  const weatherFalling = ['降っています','verb','ふっています','futte imasu','Is falling · polite',
    '降る becomes 降って in the て form. Add います to report what’s happening now. 雪が降っています means it’s snowing.',
    'Count ふ・っ・て・い・ま・す. Pause for one beat at the small っ before て. Give the い after て its own beat.']
  const weatherMountain = ['山','noun','やま','yama','Mountain',
    '山 was the picture on the key to room 203. Now the host is asking about the mountain itself.',
    'Count や・ま. Listen for は, pronounced わ, after the name of the landmark.']
  const weatherSee = ['見えます','verb','みえます','miemasu','Can see · is visible',
    'Use 見えますか to ask whether something is in view. 山は見えますか asks about the mountain through the snow.',
    'Count み・え・ま・す. Give み and え separate beats and listen for か at the end.']
  const weatherNo = ['いいえ','phrase','いいえ','iie','No',
    'Tanaka starts with いいえ to answer the host’s question, then explains just how little is visible.',
    'Count い・い・え. Hold the first vowel for two beats and open to え for the third.']
  const weatherRoofs = ['屋根','noun','やね','yane','Roof · roofs',
    'The roofs across the street are much closer than the mountain. 屋根も tells the host how thick the snow has become.',
    'Count や・ね. Compare や・ま for mountain. Listen closely to the second beat.']
  const weatherEven = ['も','particle','も','mo','Even · an unexpected example',
    'With 見えません, 屋根も means even the nearby roofs are out of sight. Compare ブーツも when you simply add boots to a list.',
    'One short も follows ね. Listen for the negative ending ません.']
  const weatherUnseen = ['見えません','verb','みえません','miemasen','Can’t see · out of sight',
    'Change the polite ending ます to ません. 屋根も見えません means you can’t even see the roofs.',
    'Count み・え・ま・せ・ん. The final nasal ん takes a full beat.']

  // Hear the announcement coming and ask before changing the volume.
  const weatherOh = ['あ','phrase','あ','a','Oh!',
    'The host has caught something on the radio. あ draws your attention back from the window.',
    'One quick あ, then a pause before 次.']
  const weatherNext = ['次','noun','つぎ','tsugi','Next · coming up',
    '次は introduces the next item on the radio. You know an announcement is coming, but its contents are still unknown.',
    'Count つ・ぎ. The two marks on き give the second beat a g sound.']
  const weatherNotice = ['お知らせ','noun','おしらせ','oshirase','Announcement · notice',
    'Here お知らせ names the item coming up on the radio. Listen for です after it.',
    'Count お・し・ら・せ. The first お is followed by し, the reading of 知 here.']
  const weatherTell = ['よ','particle','よ','yo','Drawing someone’s attention',
    'The host ends politely with ですよ. A friend can use よ after 降ってる to draw someone’s attention to the snow.',
    'Give よ one beat at the end. In 降ってるよ, listen for る・よ after て.']
  const weatherLittle = ['少し','adverb','すこし','sukoshi','A little · slightly',
    'Start the request with 少し to ask for a small change in volume. You used the same word to describe a tight fit.',
    'Count す・こ・し. The first vowel can sound faint before こ.']
  const weatherSound = ['音','noun','おと','oto','Sound · volume here',
    '音を大きくする means to turn up the sound. Both people know which radio Tanaka means.',
    'Count お・と. The particle を sounds like another お after と.']
  const weatherObject = ['を','particle','お','o','Marking what changes',
    'Put を after 音 to identify what you want to make louder. Follow it with the change and the verb.',
    'Write を and say お. Listen for three beats in お・と・を.']
  const weatherLouder = ['大きく','adjective','おおきく','ōkiku','Louder · to a greater volume',
    'Change 大きい to 大きく before する. With 音 this describes a change in volume.',
    'Count お・お・き・く. Hold お for two beats and listen for く at the end.']
  const weatherMake = ['して','verb','して','shite','Make · change something',
    'する becomes して before a permission question. In 音を大きくして, the change is to make the radio louder.',
    'Count し・て. The て joins directly to もいい in the question.']
  const weatherPermission = ['もいい','grammar','もいい','mo ii','May I…? · asking permission',
    'Add もいいですか to a verb in the て form. Compare 試着してもいいですか at the rental shop and 大きくしてもいいですか here.',
    'Count も・い・い. Hold the vowel after も for two beats before ですか.']
  const weatherShort = ['降ってる','verb','ふってる','futteru','Is falling · casual contraction',
    'When telling a close friend, drop the い from 降っている. Keep the small っ and add よ to get your friend’s attention.',
    'Count ふ・っ・て・る. The last two beats are て・る. Compare て・い・る in the full form.']
  const weatherPlain = ['降っている','verb','ふっている','futte iru','Is falling · full plain form',
    'Change the polite います to plain いる. Practise 降っている slowly before shortening it to 降ってる.',
    'Count ふ・っ・て・い・る. Listen for the い between て and る. It takes one beat.']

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
    'snow-town':stay(
      [weatherToday,weatherSunday,weatherLink,weatherTown,topic,weatherSnow,politeEnd],
      [['Today',0],', ',['Sunday',1],', ',['it',-1],['’s',6],' ',['snow',5],' ',['for',4],' ',['Aobane.',3]],
      [[80,440],[650,1220],[1220,1320],[1320,1740],[1740,1980],[2070,2360],[2360,2710]],
      [[0,'今日','きょう'],[3,'日','にち'],[4,'曜','よう'],[5,'日','び'],[7,'青羽','あおばね'],[10,'雪','ゆき']]),
    'snow-coast':stay(
      [weatherTomorrow,weatherMonday,weatherLink,weatherCoast,topic,weatherRain,politeEnd],
      [['Tomorrow',0],', ',['Monday',1],', ',['expect',-1],' ',['rain',5],' ',['along the coast.',3]],
      [[80,540],[730,1350],[1350,1460],[1460,1890],[1890,2120],[2280,2510],[2510,2850]],
      [[0,'明日','あした'],[3,'月','げつ'],[4,'曜','よう'],[5,'日','び'],[7,'海','うみ'],[8,'沿','ぞ'],[11,'雨','あめ']]),
    'snow-ask':stay(
      [weatherTanaka,'san',weatherOutside,topic,weatherHow,politeEnd,ask],
      [['Tanaka',0],', ',['what',4],['’s',5],' ',['it',-1],' ',['like',4],' ',['outside?',2]],
      [[80,430],[430,810],[1260,1610],[1610,1810],[1810,1990],[1990,2210],[2210,2500]],
      [[0,'田中','たなか'],[5,'外','そと']]),
    'snow-now':stay(
      [weatherNow,weatherSnow,weatherSubject,weatherFalling],
      [['It',-1],['’s',3],' ',['snowing',1],' ',['now.',0]],
      [[80,580],[630,910],[910,1010],[1010,1750]],
      [[0,'今','いま'],[2,'雪','ゆき'],[4,'降','ふ']]),
    'snow-see':stay(
      [weatherMountain,topic,weatherSee,ask],
      [['Can',2],' ',['you',-1],' ',['see',2],' ',['the mountain?',0]],
      [[80,480],[480,700],[700,1220],[1220,1490]],
      [[0,'山','やま'],[2,'見','み']]),
    'snow-roofs':stay(
      [weatherNo,weatherRoofs,weatherEven,weatherUnseen],
      [['No',0],', ',['I',-1],' ',['can’t',3],' ',['even',2],' ',['see',3],' ',['the roofs.',1]],
      [[80,700],[800,1080],[1080,1220],[1220,1880]],
      [[4,'屋根','やね'],[7,'見','み']]),
    'snow-turn':stay(
      [weatherOh,weatherNext,topic,weatherNotice,politeEnd,weatherTell],
      [['Oh',0],', ',['there’s',4],' ',['an announcement',3],' ',['coming up.',1]],
      [[80,250],[740,1020],[1020,1190],[1190,1730],[1730,1920],[1920,2240]],
      [[2,'次','つぎ'],[5,'知','し']]),
    'snow-volume':stay(
      [weatherLittle,weatherSound,weatherObject,weatherLouder,weatherMake,weatherPermission,politeEnd,ask],
      [['May',5],' ',['I',-1],' ',['turn',4],' ',['it',1],' ',['up',3],' ',['a little?',0]],
      [[80,670],[750,990],[990,1070],[1070,1525],[1525,1745],[1745,1940],[1940,2110],[2110,2340]],
      [[0,'少','すこ'],[2,'音','おと'],[4,'大','おお']]),
    'snow-friend':stay(
      [weatherNow,weatherSnow,weatherSubject,weatherShort,weatherTell],
      [['Hey',4],', ',['it',-1],['’s',3],' ',['snowing',1],' ',['now!',0]],
      [[80,510],[680,890],[890,1000],[1000,1360],[1360,1600]],
      [[0,'今','いま'],[2,'雪','ゆき'],[4,'降','ふ']]),
    'snow-rain':stay(
      [weatherNow,weatherRain,weatherSubject,weatherFalling],
      [['It',-1],['’s',3],' ',['raining',1],' ',['now.',0]],
      [[80,520],[730,970],[970,1070],[1070,1740]],
      [[0,'今','いま'],[2,'雨','あめ'],[4,'降','ふ']]),
    'snow-plain':stay(
      [weatherNow,weatherSnow,weatherSubject,weatherPlain],
      [['It',-1],['’s',3],' ',['snowing',1],' ',['now.',0]],
      [[80,510],[730,990],[990,1100],[1100,1630]],
      [[0,'今','いま'],[2,'雪','ゆき'],[4,'降','ふ']]),
    'kit-invite':stay(
      [gearTogether,gearSport,gearObject,gearInviteDo,gearInvite],
      [['Would you like to',4],' ',['go',3],' ',['snowboarding',1],' ',['together',0],'?'],
      [[80,570],[570,1210],[1210,1300],[1300,1740],[1740,2040]],
      [[0,'一緒','いっしょ']]),
    'kit-rent':stay(
      [gearSnowboard,gearObject,gearRent,gearWant,politeEnd],
      [['I',-1],['’d like to',3],' ',['rent',2],' ',['a snowboard',0],'.'],
      [[80,720],[720,840],[840,1090],[1090,1260],[1260,1620]],
      [[7,'借','か']]),
    'kit-set':stay(
      [gearThis,gearLink,gearSet,topic,gearOffer,politeEnd,gearQuestion],
      [['How about',4],' ',['this',0],' ',['package',2],'?'],
      [[80,410],[410,530],[530,940],[940,1200],[1260,1560],[1560,1770],[1770,2020]]),
    'kit-ask':stay(
      [gearWhat,gearSubject,gearIncluded,gearQuestion],
      [['What',0],['’s included',2],'?'],
      [[80,320],[320,500],[500,1010],[1010,1240]],
      [[0,'何','なに'],[2,'付','つ']]),
    'kit-pair':stay(
      [gearBoard,gearAnd,gearHelmet,gearSubject,gearIncluded],
      [['It',-1],' ',['includes',4],' ',['a board',0],' ',['and',1],' ',['a helmet',2],'.'],
      [[80,400],[400,500],[500,1080],[1080,1280],[1280,2010]],
      [[10,'付','つ']]),
    'kit-boots':stay(
      [gearBoots,gearToo,gearIncluded,gearQuestion],
      [['Are',-1],' ',['boots',0],' ',['included',2],' ',['too',1],'?'],
      [[80,430],[430,700],[700,1180],[1180,1380]],
      [[4,'付','つ']]),
    'kit-yes':stay(
      ['yes',gearBoots,gearToo,gearIncluded],
      [['Yes',0],', ',['boots',1],' ',['are included',3],' ',['too',2],'.'],
      [[80,350],[750,1110],[1110,1260],[1260,1990]],
      [[7,'付','つ']]),
    'kit-apart':stay(
      [gearGloves,gearContrast,gearExtra,politeEnd],
      [['Gloves',0],' ',['are',3],' ',['separate',2],'.'],
      [[80,610],[610,770],[770,1060],[1060,1400]],
      [[0,'手袋','てぶくろ'],[3,'別','べつ']]),
    'kit-friend':stay(
      [gearBoots,gearToo,gearIncludedPlain],
      [['Boots',0],' ',['come with it',2],' ',['too',1],'?'],
      [[80,370],[370,520],[520,990]],
      [[4,'付','つ']]),
    'kit-gloves':stay(
      [gearGloves,gearToo,gearIncluded,gearQuestion],
      [['Are',-1],' ',['gloves',0],' ',['included',2],' ',['too',1],'?'],
      [[80,540],[540,760],[760,1280],[1280,1500]],
      [[0,'手袋','てぶくろ'],[3,'付','つ']]),
    'size-both':stay(
      [gearTwentySix,gearCentimetre,gearAnd,gearTwentySeven,gearCentimetre,gearSubject,gearAvailable],
      [['We',-1],' ',['have',6],' ',['twenty-six',0],' ',['and',2],' ',['twenty-seven',3],' ',['centimetres',4],'.'],
      [[80,690],[690,1140],[1140,1440],[1440,2190],[2190,2530],[2530,2670],[2670,3100]],
      [[0,'二十六','にじゅうろく'],[7,'二十七','にじゅうなな']]),
    'size-first':stay(
      [gearFirst,gearTwentySix,gearCentimetre,topic,gearHow,politeEnd,gearQuestion],
      [['How about',4],' ',['trying',-1],' ',['twenty-six',1],' ',['first',0],'?'],
      [[80,530],[770,1330],[1330,1700],[1700,1870],[1870,2060],[2060,2270],[2270,2460]],
      [[3,'二十六','にじゅうろく']]),
    'size-check':stay(
      [gearSorry,gearTwentySeven,gearCentimetre,politeEnd,gearQuestion],
      [['Sorry',0],', ',['did you say',-1],' ',['twenty-seven',1],'?'],
      [[80,970],[1190,1890],[1890,2120],[2120,2350],[2350,2590]],
      [[6,'二十七','にじゅうなな']]),
    'size-fix':stay(
      [gearNo,gearTwentySix,gearCentimetre,politeEnd],
      [['No',0],', ',['twenty-six',1],'.'],
      [[80,420],[640,1220],[1220,1510],[1510,1850]],
      [[3,'二十六','にじゅうろく']]),
    'size-take':stay(
      [gearThen,gearTwentySix,gearCentimetre,gearObject,gearRequest],
      [['I’ll try',-1],' ',['the twenty-six',1],', ',['please',4],'.'],
      [[80,600],[650,1210],[1210,1510],[1510,1580],[1580,2380]],
      [[4,'二十六','にじゅうろく'],[12,'願','ねが']]),
    'size-try':stay(
      [gearTryOn,gearPermission,politeEnd,gearQuestion],
      [['May',1],' ',['I',-1],' ',['try',0],' ',['this',-2],' ',['on',0],'?'],
      [[80,580],[580,830],[830,990],[990,1230]],
      [[0,'試着','しちゃく']]),
    'size-bench':stay(
      ['yes',gearHere,gearPlace,gearPlease],
      [['Of course',0],'. ',['Right here',1],'.'],
      [[80,330],[600,890],[890,1010],[1010,1380]]),
    'size-jacket':stay(
      [gearThisThing,gearWear,gearTry,gearPermission],
      [['Can',3],' ',['I',-1],' ',['try',2],' ',['this',0],' ',['on',1],'?'],
      [[80,470],[510,700],[700,890],[890,1310]],
      [[3,'着','き']]),
    'size-other':stay(
      [gearTwentySeven,gearCentimetre,gearObject,gearFootwear,gearTry,gearPermission,politeEnd,gearQuestion],
      [['May',5],' ',['I',-1],' ',['try',4],' ',['on',3],' ',['the twenty-seven',0],'?'],
      [[80,660],[660,850],[850,900],[900,1170],[1170,1350],[1350,1670],[1670,2170],[2170,2370]],
      [[0,'二十七','にじゅうなな'],[7,'履','は']]),
    'fit-ask':stay(
      [gearSize,topic,gearFit,politeEnd,gearQuestion],
      [['How',2],['’s',3],' ',['the fit',0],'?'],
      [[80,550],[550,790],[790,1010],[1010,1140],[1140,1440]]),
    'fit-tight':stay(
      [gearLittle,gearTight,politeEnd],
      [['They',-1],['’re',2],' ',['a bit',0],' ',['tight',1],'.'],
      [[80,710],[710,1070],[1070,1550]],
      [[0,'少','すこ']]),
    'fit-larger':stay(
      [gearMore,gearLittle,gearLarge,gearOne,topic,gearAvailable,gearQuestion],
      [['Do you',-1],' ',['have',5],' ',['a slightly',1],' ',['larger',2],' ',['pair',3],'?'],
      [[80,260],[260,580],[580,1010],[1010,1100],[1100,1190],[1190,1570],[1570,1810]],
      [[2,'少','すこ'],[4,'大','おお']]),
    'fit-black':stay(
      [gearTwentySeven,gearCentimetre,topic,gearBlack,gearOnly,politeEnd],
      [['We',-1],' ',['only',4],' ',['have',5],' ',['black',3],' ',['in twenty-seven',0],'.'],
      [[80,710],[710,1050],[1050,1340],[1420,1690],[1690,1900],[1900,2240]],
      [[0,'二十七','にじゅうなな'],[7,'黒','くろ']]),
    'fit-please':stay(
      [gearBlackAdj,gearOne,gearObject,gearShow,gearKindly],
      [['Please',4],' ',['show',3],' ',['me',-1],' ',['the black',0],' ',['ones',1],'.'],
      [[80,390],[390,490],[490,560],[560,890],[890,1300]],
      [[0,'黒','くろ'],[4,'見','み']]),
    'fit-here':stay(
      ['yes',gearPlease],
      [['Here you go',1],'.'],
      [[80,270],[430,850]]),
    'fit-better':stay(
      [gearLast,gearOne,gearThan,gearThese,gearLink,gearPrefer,gearBetter,politeEnd],
      [['These',3],' ',['are',7],' ',['better',6],' ',['than',2],' ',['the last',0],' ',['pair',1],'.'],
      [[80,450],[450,530],[530,850],[1030,1340],[1340,1460],[1460,1650],[1650,1790],[1790,2070]]),
    'fit-perfect':stay(
      [gearPerfect,politeEnd],
      [['They fit',-1],' ',['perfectly',0],'.'],
      [[80,600],[600,920]]),
    'fit-friend':stay(
      [gearSoft,gearTight,gearMore,gearLittle,gearLarge,gearOne,gearAvailablePlain],
      [['A bit',0],' ',['tight',1],'. ',['Got',6],' ',['anything',5],' ',['a little',3],' ',['bigger',4],'?'],
      [[80,550],[550,1180],[1580,1710],[1710,2040],[2040,2400],[2400,2700],[2770,3080]],
      [[10,'少','すこ'],[12,'大','おお']]),
    'fit-small':stay(
      [gearMore,gearLittle,gearSmall,gearOne,topic,gearAvailable,gearQuestion],
      [['Do you',-1],' ',['have',5],' ',['a slightly',1],' ',['smaller',2],' ',['pair',3],'?'],
      [[80,250],[250,600],[600,1000],[1000,1090],[1090,1180],[1180,1670],[1670,1880]],
      [[2,'少','すこ'],[4,'小','ちい']]),
    'rate-ask':stay(
      [gearThisItem,gearSet,topic,gearPrice,politeEnd,gearQuestion],
      [['How much',3],' ',['is',4],' ',['this',0],' ',['package',1],'?'],
      [[80,280],[280,870],[870,1010],[1010,1330],[1330,1480],[1480,1740]]),
    'rate-am':stay(
      [gearMorning,topic,gearYen3500,politeEnd],
      [['It',-1],['’s',3],' ',['three thousand five hundred yen',2],' ',['for the morning',0],'.'],
      [[80,730],[730,1060],[1060,2130],[2130,2430]],
      [[0,'午前中','ごぜんちゅう'],[4,'三千','さんぜん'],[6,'五百','ごひゃく'],[8,'円','えん']]),
    'rate-noon':stay(
      [gearNoon,gearBy,gearReturn,gearKindly],
      [['Please',3],' ',['return',2],' ',['it',-1],' ',['by',1],' ',['noon',0],'.'],
      [[80,530],[530,950],[950,1280],[1280,1720]],
      [[0,'十二時','じゅうにじ'],[6,'返','かえ']]),
    'rate-long':stay(
      [gearAfternoon,gearToo,gearUse,gearWant,politeEnd],
      [['I',-1],['’d like to',3],' ',['use',2],' ',['it',-2],' ',['in the afternoon',0],' ',['too',1],'.'],
      [[80,290],[290,510],[510,820],[820,990],[990,1310]],
      [[0,'午後','ごご'],[3,'使','つか']]),
    'rate-full':stay(
      [gearDay,gearIf,gearYen5000,politeEnd],
      [['It',-1],['’s',3],' ',['five thousand yen',2],' ',['for',1],' ',['the day',0],'.'],
      [[80,570],[570,920],[970,1570],[1570,1890]],
      [[0,'一日','いちにち'],[4,'五千','ごせん'],[6,'円','えん']]),
    'rate-five':stay(
      [gearFive,gearBy,gearReturn,gearKindly],
      [['Please',3],' ',['return',2],' ',['it',-1],' ',['by',1],' ',['five',0],'.'],
      [[80,390],[390,770],[770,1150],[1150,1590]],
      [[0,'五時','ごじ'],[5,'返','かえ']]),
    'rate-pick':stay(
      [gearThen,gearDay,gearChoice,gearRequest],
      [['The full day',1],', ',['please',3],'.'],
      [[80,590],[740,1150],[1150,1250],[1250,1980]],
      [[4,'一日','いちにち'],[8,'願','ねが']]),
    'rate-check':stay(
      [gearFive,gearBy,gearReturnPlain,gearExplain,check],
      [['So',3],' ',['I need to',-1],' ',['return',2],' ',['it',-2],' ',['by',1],' ',['five',0],', ',['right',4],'?'],
      [[80,360],[360,740],[740,1010],[1010,1240],[1240,1450]],
      [[0,'五時','ごじ'],[5,'返','かえ']]),
    'rate-yes':stay(
      ['yes',gearRequest],
      [['Yes',0],', ',['please',1],'.'],
      [[80,400],[570,1340]],
      [[4,'願','ねが']]),
    'rate-friend':stay(
      [gearFive,gearBy,gearReturnPlain,gearExplainPlain,gearInfo,check],
      [['We have to',-1],' ',['take it back',2],' ',['by',1],' ',['five',0],', ',['right',5],'?'],
      [[80,340],[340,790],[790,1040],[1040,1180],[1180,1280],[1280,1490]],
      [[0,'五時','ごじ'],[5,'返','かえ']]),
    'rate-cheap':stay(
      [gearMorning,gearLink,gearPrefer,gearCheap,politeEnd],
      [['The morning',0],' ',['option',2],' ',['is',4],' ',['cheaper',3],'.'],
      [[80,630],[630,720],[720,840],[840,1440],[1440,1730]],
      [[0,'午前中','ごぜんちゅう'],[7,'安','やす']]),
    'ride-blue':stay(
      [gearBlue,gearBike,topic,gearFit,politeEnd,gearQuestion],
      [['How',3],['’s',4],' ',['the blue',0],' ',['bike',1],'?'],
      [[80,480],[480,960],[960,1100],[1100,1200],[1200,1590],[1590,1920]],
      [[0,'青','あお'],[2,'自転車','じてんしゃ']]),
    'ride-high':stay(
      [gearSaddle,gearSubject,gearLittle,gearHigh,politeEnd],
      [['The saddle',0],' ',['is',4],' ',['a little',2],' ',['high',3],'.'],
      [[80,530],[530,640],[640,1220],[1220,1490],[1490,1890]],
      [[4,'少','すこ'],[6,'高','たか']]),
    'ride-switch':stay(
      [gearRedAdj,gearBike,gearTarget,gearSwitch,gearPermission,politeEnd,gearQuestion],
      [['May',4],' ',['I',-1],' ',['switch',3],' ',['to',2],' ',['the red',0],' ',['bike',1],'?'],
      [[80,400],[400,850],[850,1000],[1000,1230],[1230,1480],[1480,1740],[1740,1960]],
      [[0,'赤','あか'],[2,'自転車','じてんしゃ'],[6,'替','か']]),
    'ride-try':stay(
      ['yes',gearRide,gearTry,gearKindly],
      [['Sure',0],'. ',['Give',3],' ',['it',-1],' ',['a try',2],'.'],
      [[80,350],[560,890],[890,1070],[1070,1570]],
      [[3,'乗','の']]),
    'ride-easy':stay(
      [gearThese,gearLink,gearPrefer,gearRideStem,gearEasy,politeEnd],
      [['This one',0],' ',['is',5],' ',['easier',4],' ',['to ride',3],'.'],
      [[80,410],[410,520],[520,850],[850,1050],[1050,1340],[1340,1650]],
      [[7,'乗','の']]),
    'ride-time':stay(
      [gearRed,topic,gearHour,gearRate,gearYen800,politeEnd],
      [['The red one',0],' ',['is',5],' ',['eight hundred yen',4],' ',['for',3],' ',['an hour',2],'.'],
      [[80,380],[380,710],[760,1330],[1330,1440],[1440,2150],[2150,2490]],
      [[0,'赤','あか'],[2,'一時間','いちじかん'],[6,'八百円','はっぴゃくえん']]),
    'ride-end':stay(
      [gearFour,gearBy,gearReturn,gearKindly],
      [['Please',3],' ',['return',2],' ',['it',-1],' ',['by',1],' ',['four',0],'.'],
      [[80,390],[390,800],[800,1180],[1180,1640]],
      [[0,'四時','よじ'],[5,'返','かえ']]),
    'ride-check':stay(
      [gearYen800,gearJoin,gearFour,gearBy,gearReturnPlain,gearExplain,check],
      [['Eight hundred yen',0],', ',['and',1],' ',['I',-1],' ',['return',4],' ',['it',-2],' ',['by',3],' ',['four',2],', ',['right',6],'?'],
      [[80,640],[640,940],[1100,1300],[1300,1650],[1650,1900],[1900,2160],[2160,2380]],
      [[0,'八百円','はっぴゃくえん'],[5,'四時','よじ'],[10,'返','かえ']]),
    'ride-relay':stay(
      [gearYen800,gearPlain,gearInfo,gearFour,gearBy,gearLetsReturn],
      [['It',-1],['’s',1],' ',['eight hundred yen',0],'. ',['Let’s take it back',5],' ',['by',4],' ',['four',3],'.'],
      [[80,520],[520,610],[610,780],[1110,1310],[1310,1560],[1560,1940]],
      [[0,'八百円','はっぴゃくえん'],[6,'四時','よじ'],[11,'返','かえ']]),
    'ride-friend':stay(
      [gearThese,gearLink,gearPrefer,gearRideStem,gearEasy,gearInfo],
      [['This one',0],['’s',-1],' ',['easier',4],' ',['to ride',3],'.'],
      [[80,410],[410,520],[520,830],[830,1050],[1050,1370],[1370,1600]],
      [[7,'乗','の']]),
    'ride-change':stay(
      [gearToday,topic,gearThree,gearHalf,gearUntil,politeEnd],
      [['Today',0],' ',['it',-1],['’s',5],' ',['only',-2],' ',['until',4],' ',['three',2],' ',['thirty',3],'.'],
      [[80,330],[330,540],[570,960],[960,1190],[1190,1410],[1410,1820]],
      [[0,'今日','きょう'],[3,'三時','さんじ'],[5,'半','はん']]),
    'ride-early':stay(
      [gearThree,gearHalf,gearBy,gearReturnPlain,gearExplain,check],
      [['I need to',-1],' ',['return',3],' ',['it',-2],' ',['by',2],' ',['three',0],' ',['thirty',1],', ',['right',5],'?'],
      [[80,430],[430,570],[570,940],[940,1170],[1170,1430],[1430,1680]],
      [[0,'三時','さんじ'],[2,'半','はん'],[6,'返','かえ']]),
    'air-week':stay(
      [planWeekday,topic,planFive,planAt,planRise],
      [['On weekdays',0],' ',['I',-1],' ',['get up',4],' ',['at',3],' ',['five',2],'.'],
      [[80,560],[560,770],[850,1110],[1110,1210],[1210,1760]],
      [[0,'平日','へいじつ'],[3,'五時','ごじ'],[6,'起','お']]),
    'air-name':stay(
      [planOh,planHaru,'san'],
      [['Oh',0],', ',['Haru',1],'!'],
      [[80,310],[470,810],[810,1160]]),
    'air-ask':stay(
      [planTanaka,'san',planMorning,topic,planWhen,planAt,planRise,planQuestion],
      [['Tanaka',0],', ',['what time',4],' ',['do you',-1],' ',['get up',6],' ',['in the morning',2],'?'],
      [[80,340],[340,600],[1040,1250],[1250,1510],[1510,1880],[1880,1960],[1960,2290],[2290,2470]],
      [[0,'田中','たなか'],[5,'朝','あさ'],[7,'何時','なんじ'],[10,'起','お']]),
    'air-seven':stay(
      [planMorning,topic,planSeven,planAt,planRise],
      [['I',-1],' ',['get up',4],' ',['at',3],' ',['seven',2],' ',['in the morning',0],'.'],
      [[80,320],[320,590],[590,970],[970,1130],[1130,1620]],
      [[0,'朝','あさ'],[2,'七時','しちじ'],[5,'起','お']]),
    'air-sunday':stay(
      [planSunday,planToo,politeEnd,planQuestion],
      [['On Sundays',0],' ',['too',1],'?'],
      [[80,740],[740,850],[850,1040],[1040,1250]],
      [[0,'日曜日','にちようび']]),
    'air-no':stay(
      [planSunday,planContrast,planSeven,planAt,planNotRise],
      [['On Sundays',0],' ',['I',-1],' ',['don’t get up',4],' ',['at',3],' ',['seven',2],'.'],
      [[80,630],[630,810],[890,1290],[1290,1420],[1420,2030]],
      [[0,'日曜日','にちようび'],[4,'七時','しちじ'],[7,'起','お']]),
    'air-eight':stay(
      [planEight,planAt,planRise],
      [['I',-1],' ',['get up',2],' ',['at',1],' ',['eight',0],'.'],
      [[80,450],[450,580],[580,1290]],
      [[0,'八時','はちじ'],[3,'起','お']]),
    'air-friend':stay(
      [planMorning,topic,planSeven,planAt,planRisePlain,planInfo],
      [['I',-1],' ',['get up',4],' ',['at',3],' ',['seven',2],' ',['in the morning',0],', ',['you know',5],'.'],
      [[80,300],[300,550],[550,920],[920,1060],[1060,1320],[1320,1530]],
      [[0,'朝','あさ'],[2,'七時','しちじ'],[5,'起','お']]),
    'air-same':stay(
      ['yes',planSunday,planToo,planSeven,politeEnd],
      [['Yes',0],', ',['seven',3],' ',['on Sundays',1],' ',['too',2],'.'],
      [[80,390],[550,1090],[1090,1270],[1270,1650],[1650,1980]],
      [[3,'日曜日','にちようび'],[7,'七時','しちじ']]),
    'bell-like':stay(
      [planThis,planBand,planLike,planExplain],
      [['I',-1],' ',['really like',2],' ',['this',0],' ',['band',1],'.'],
      [[80,350],[350,780],[1060,1320],[1320,1810]],
      [[6,'好','す']]),
    'bell-name':stay(
      [planCherry,politeEnd,planQuestion],
      [['Cherry Bell',0],'?'],
      [[80,680],[680,860],[860,1100]]),
    'bell-day':stay(
      ['yes',planGig,topic,planWhenDate,politeEnd,planQuestion],
      [['Yes',0],'. ',['When',3],['’s',4],' ',['the gig',1],'?'],
      [[80,310],[940,1260],[1260,1520],[1520,1730],[1730,1920],[1920,2080]]),
    'bell-date':stay(
      [planGig,topic,planFourteenth,politeEnd],
      [['The gig',0],' ',['is',3],' ',['on the fourteenth',2],'.'],
      [[80,410],[410,710],[770,1250],[1250,1540]],
      [[4,'十四日','じゅうよっか']]),
    'bell-four':stay(
      [planFourth,politeEnd,planQuestion],
      [['The fourth',0],'?'],
      [[80,420],[420,610],[610,810]],
      [[0,'四日','よっか']]),
    'bell-fri':stay(
      [planNo,planFourteenth,planLink,planFriday,politeEnd],
      [['No',0],', ',['Friday',3],' ',['the fourteenth',1],'.'],
      [[80,370],[580,1170],[1170,1290],[1290,1700],[1700,2060]],
      [[3,'十四日','じゅうよっか'],[7,'金曜日','きんようび']]),
    'bell-time':stay(
      [planWhen,planStart,politeEnd,planQuestion],
      [['What time',0],' ',['does it',-1],' ',['start',1],'?'],
      [[80,420],[420,610],[610,790],[790,950]],
      [[0,'何時','なんじ']]),
    'bell-half':stay(
      [planPm,planSeven,planHalf,planStart,politeEnd],
      [['It',-1],' ',['starts at',3],' ',['seven',1],' ',['thirty',2],' ',['in the evening',0],'.'],
      [[80,420],[420,730],[730,960],[960,1130],[1130,1420]],
      [[0,'午後','ごご'],[2,'七時','しちじ'],[4,'半','はん']]),
    'bell-friend':stay(
      [planGig,topic,planFourteenth,planPlain,planInfo],
      [['The gig',0],['’s',3],' ',['on the fourteenth',2],'.'],
      [[80,420],[420,610],[610,1130],[1130,1220],[1220,1330]],
      [[4,'十四日','じゅうよっか']]),
    'bell-other':stay(
      [planNext,planLink,planGig,topic,planTwentyFourth,politeEnd],
      [['The',2],' ',['next',0],' ',['gig',2],' ',['is',5],' ',['on the twenty-fourth',4],'.'],
      [[80,300],[300,420],[420,690],[690,940],[1070,1700],[1700,2120]],
      [[0,'次','つぎ'],[6,'二十四日','にじゅうよっか']]),
    'ping-who':stay(
      [planEmi,'san',planTanaka,politeEnd],
      [['Hi',-1],' ',['Emi',0],', ',['it',-2],['’s',3],' ',['Tanaka',2],'.'],
      [[80,250],[250,600],[780,1090],[1090,1420]],
      [[5,'田中','たなか']]),
    'ping-show':stay(
      [planFriday,planAt,planGig,planSubject,planHappens],
      [['There’s',4],' ',['a gig',2],' ',['on',1],' ',['Friday',0],'.'],
      [[80,510],[510,600],[600,850],[850,940],[940,1700]],
      [[0,'金曜日','きんようび']]),
    'ping-invite':stay(
      [planTogether,planInviteGo,planInviteKa],
      [['Would you like to',2],' ',['go',1],' ',['together',0],'?'],
      [[80,480],[480,900],[900,1130]],
      [[0,'一緒','いっしょ'],[3,'行','い']]),
    'ping-yes':stay(
      [planGood,politeEnd,planAgree,planLetsGo],
      [['That',-1],' ',['sounds',1],' ',['good',0],'. ',['Let’s go',3],'!'],
      [[80,340],[340,540],[540,1040],[1280,1930]],
      [[6,'行','い']]),
    'ping-where':stay(
      [planWhere,planPlace,planMeet,planQuestion],
      [['Where',0],' ',['shall we',-1],' ',['meet',2],'?'],
      [[80,430],[430,540],[540,960],[960,1220]],
      [[3,'会','あ']]),
    'ping-gate':stay(
      [planStation,planLink,planFront,topic,planHow,politeEnd,planQuestion],
      [['How about',4],' ',['in front',2],' ',['of',1],' ',['the station',0],'?'],
      [[80,350],[350,410],[410,650],[650,780],[780,990],[990,1260],[1260,1510]],
      [[0,'駅','えき'],[2,'前','まえ']]),
    'ping-six':stay(
      [planThen,planSix,planAt,planLetsMeet],
      [['Let’s meet',3],' ',['at',2],' ',['six',1],', ',['then',0],'.'],
      [[80,580],[710,1100],[1100,1190],[1190,1850]],
      [[4,'六時','ろくじ'],[7,'会','あ']]),
    'ping-friend':stay(
      [planTogether,planFriendGo],
      [['Want to go',1],' ',['together',0],'?'],
      [[80,350],[350,760]],
      [[0,'一緒','いっしょ'],[3,'行','い']]),
    'ping-pause':stay(
      [planHmm,planFriday,planContrast,planHesitate],
      [['Hmm',0],', ',['Friday',1],['’s',-1],' ',['a bit tricky',3],'…'],
      [[80,810],[910,1740],[1740,1900],[2010,2950]],
      [[4,'金曜日','きんようび']]),
    'slot-six':stay(
      [planHaru,'san',planSix,planAt,planInviteMeet,planInviteKa],
      [['Haru',0],', ',['would you like to',5],' ',['meet',4],' ',['at',3],' ',['six',2],'?'],
      [[80,300],[300,620],[960,1380],[1380,1500],[1500,2110],[2110,2360]],
      [[5,'六時','ろくじ'],[8,'会','あ']]),
    'slot-hmm':stay(
      [planUm,planSix,planContrast,planHesitate],
      [['Um',0],', ',['six',1],' ',['is',-1],' ',['a bit tricky',3],'…'],
      [[80,1260],[1310,1920],[1920,2150],[2150,3090]],
      [[4,'六時','ろくじ']]),
    'slot-work':stay(
      [planSix,planHalf,planUntil,planWork,politeEnd],
      [['I',-1],['’m',4],' ',['working',3],' ',['until',2],' ',['six',0],' ',['thirty',1],'.'],
      [[80,430],[430,620],[620,830],[830,1100],[1100,1490]],
      [[0,'六時','ろくじ'],[2,'半','はん'],[5,'仕事','しごと']]),
    'slot-oh':stay(
      [planOh,planSee,politeEnd,planAck],
      [['Oh',0],', ',['I see',1],'.'],
      [[80,370],[370,690],[690,1050],[1050,1360]]),
    'slot-seven':stay(
      [planThen,planSeven,topic,planHow,politeEnd,planQuestion],
      [['How about',3],' ',['seven',1],', ',['then',0],'?'],
      [[80,600],[740,1110],[1110,1370],[1370,1540],[1540,1700],[1700,1920]],
      [[4,'七時','しちじ']]),
    'slot-fine':stay(
      [planSeven,planIf,planFine,politeEnd],
      [['Seven',0],' ',['works',2],' ',['for me',-1],'.'],
      [[80,400],[400,630],[630,1020],[1020,1340]],
      [[0,'七時','しちじ'],[4,'大丈夫','だいじょうぶ']]),
    'slot-meet':stay(
      [planSo,planSeven,planAt,planStation,planLink,planFront,planPlace,planLetsMeet],
      [['Let’s meet',7],' ',['in front',5],' ',['of',4],' ',['the station',3],' ',['at',2],' ',['seven',1],', ',['then',0],'.'],
      [[80,400],[640,980],[980,1140],[1140,1380],[1380,1440],[1440,1600],[1600,1690],[1690,2250]],
      [[3,'七時','しちじ'],[6,'駅','えき'],[8,'前','まえ'],[10,'会','あ']]),
    'slot-model':stay(
      [planSix,planContrast,planHesitate,planSeven,planContrast,planHow,politeEnd,planQuestion],
      [['Six',0],' ',['is',-1],' ',['a bit tricky',2],'. ',['How about',5],' ',['seven',3],'?'],
      [[80,520],[520,750],[750,1550],[2130,2500],[2500,2780],[2780,2940],[2940,3070],[3070,3280]],
      [[0,'六時','ろくじ'],[9,'七時','しちじ']]),
    'slot-friend':stay(
      [planSix,planContrast,planHesitate,planSeven,planContrast,planHow],
      [['Six',0],' ',['is',-1],' ',['a bit tricky',2],'. ',['How about',5],' ',['seven',3],'?'],
      [[80,530],[530,760],[760,1540],[2160,2500],[2500,2780],[2780,3060]],
      [[0,'六時','ろくじ'],[9,'七時','しちじ']]),
    'slot-early':stay(
      [planSix,planWorks,planFine,politeEnd],
      [['Six',0],' ',['works',2],' ',['for me',-1],'.'],
      [[80,430],[430,620],[620,1000],[1000,1330]],
      [[0,'六時','ろくじ'],[3,'大丈夫','だいじょうぶ']]),
    'visit-ask':stay(
      [planWhenDate,planMuseum,planDestination,planGo,planQuestion],
      [['When',0],' ',['shall we',-1],' ',['go',3],' ',['to',2],' ',['the museum',1],'?'],
      [[80,600],[600,1370],[1370,1490],[1490,1890],[1890,2170]],
      [[2,'博物館','はくぶつかん'],[6,'行','い']]),
    'visit-sat':stay(
      [planSaturday,planLink,planPm,topic,planHow,politeEnd,planQuestion],
      [['How about',4],' ',['Saturday',0],' ',['afternoon',2],'?'],
      [[80,550],[550,640],[640,840],[840,1080],[1080,1290],[1290,1440],[1440,1740]],
      [[0,'土曜日','どようび'],[4,'午後','ごご']]),
    'visit-no':stay(
      [planSorry,planSaturday,planContrast,planHesitate],
      [['Sorry',0],', ',['Saturday',1],['’s',-1],' ',['a bit difficult',3],'…'],
      [[80,1120],[1250,1850],[1850,1970],[1970,2780]],
      [[6,'土曜日','どようび']]),
    'visit-sun':stay(
      [planSunday,planIf,planFree],
      [['I',-1],['’m free',2],' ',['on',1],' ',['Sunday',0],'.'],
      [[80,630],[630,880],[1000,1660]],
      [[0,'日曜日','にちようび'],[5,'空','あ']]),
    'visit-agree':stay(
      [planSo,planSunday,planLink,planPm,planChoice,planChoose],
      [['Let’s make it',5],' ',['Sunday',1],' ',['afternoon',3],', ',['then',0],'.'],
      [[80,530],[660,1200],[1200,1310],[1310,1480],[1480,1580],[1580,2040]],
      [[3,'日曜日','にちようび'],[7,'午後','ごご']]),
    'visit-two':stay(
      [planTwo,topic,planHow,politeEnd,planQuestion],
      [['How about',2],' ',['two',0],'?'],
      [[80,360],[360,700],[700,850],[850,1060],[1060,1300]],
      [[0,'二時','にじ']]),
    'visit-ok':stay(
      ['yes',planSunday,planLink,planPm,planTwo,politeEnd,check],
      [['Yes',0],', ',['Sunday',1],' ',['at two',4],' ',['in the afternoon',3],', ',['right',6],'?'],
      [[80,360],[650,1200],[1200,1310],[1310,1660],[1660,1930],[1930,2120],[2120,2340]],
      [[3,'日曜日','にちようび'],[7,'午後','ごご'],[9,'二時','にじ']]),
    'visit-door':stay(
      [planMuseum,planLink,planEntry,planPlace,planLetsMeet],
      [['Let’s meet',4],' ',['at',3],' ',['the museum',0],' ',['entrance',2],'.'],
      [[80,620],[620,690],[690,1060],[1060,1140],[1140,1690]],
      [[0,'博物館','はくぶつかん'],[4,'入','い'],[6,'口','ぐち'],[8,'会','あ']]),
    'visit-friend':stay(
      [planThen,planSun,planLink,planPm,planChoice,planPick],
      [['Let’s make it',5],' ',['Sunday',1],' ',['afternoon',3],', ',['then',0],'.'],
      [[80,550],[630,1030],[1030,1140],[1140,1420],[1420,1480],[1480,1740]],
      [[4,'日曜','にちよう'],[7,'午後','ごご']]),
    'visit-late':stay(
      [planFour,topic,planHow,politeEnd,planQuestion],
      [['How about',2],' ',['four',0],'?'],
      [[80,400],[400,730],[730,930],[930,1150],[1150,1360]],
      [[0,'四時','よじ']]),
    'visit-close':stay(
      [planFour,planAt,planClose,planTwo,topic,planHow,politeEnd,planQuestion],
      [['It',-1],' ',['closes',2],' ',['at',1],' ',['four',0],'. ',['How about',5],' ',['two',3],'?'],
      [[80,320],[320,400],[400,1030],[1470,1710],[1710,1910],[1910,2090],[2090,2270],[2270,2450]],
      [[0,'四時','よじ'],[3,'閉','し'],[9,'二時','にじ']]),
    'bank-sketch':stay(
      [routeThis,routeLake,routeLink,routeMap,politeEnd],
      [['Here',0],['’s',4],' ',['a map',3],' ',['of',2],' ',['the lake',1],'.'],
      [[80,510],[690,1100],[1100,1320],[1320,1600],[1600,1950]],
      [[3,'湖','みずうみ'],[5,'地図','ちず']]),
    'bank-market':stay(
      [routeMarket,topic,routeWhere,politeEnd,routeKa],
      [['Where',2],['’s',3],' ',['the market',0],'?'],
      [[80,520],[520,780],[780,1070],[1070,1320],[1320,1500]],
      [[0,'市場','いちば']]),
    'bank-station':stay(
      [routeStation,routeLink,rightSide,routePlace,routeThere],
      [['It',-1],['’s',4],' ',['to the right',2],' ',['of',1],' ',['the station',0],'.'],
      [[80,340],[340,440],[440,630],[630,760],[760,1380]],
      [[0,'駅','えき'],[2,'右','みぎ']]),
    'bank-home':stay(
      [routeReturn,routeLink,routeStop,topic],
      [['What about',3],' ',['the bus stop',2],' ',['for',1],' ',['the trip back',0],'?'],
      [[80,410],[410,560],[560,960],[960,1140]],
      [[0,'帰','かえ'],[5,'停','てい']]),
    'bank-across':stay(
      [routeRiver,routeLink,routeBeyond,politeEnd],
      [['It',-1],['’s',3],' ',['across',2],' ',['the river',0],'.'],
      [[80,300],[300,400],[400,790],[790,1120]],
      [[0,'川','かわ'],[2,'向','む']]),
    'bank-near':stay(
      [routeBridge,routeLink,routeNear,routePlace,routeStop,routeSubject,routeThere],
      [['There’s',6],' ',['a bus stop',4],' ',['near',2],' ',['the bridge',0],'.'],
      [[80,330],[330,490],[490,840],[840,1030],[1030,1460],[1460,1570],[1570,2090]],
      [[0,'橋','はし'],[2,'近','ちか'],[7,'停','てい']]),
    'bank-yes':stay(
      [routeRightly,politeEnd,routeThat,politeEnd],
      [['That',-1],['’s',1],' ',['right',0],'. ',['That',2],['’s',3],' ',['the one',-1],'.'],
      [[80,300],[300,580],[820,1090],[1090,1400]]),
    'bank-friend':stay(
      [routeBridge,routeLink,routeNear,routePlace,routeStop,routeSubject,routeExists,routeInfo],
      [['There’s',6],' ',['a bus stop',4],' ',['near',2],' ',['the bridge',0],', ',['you know',7],'.'],
      [[80,330],[330,460],[460,780],[780,990],[990,1400],[1400,1510],[1510,1700],[1700,1890]],
      [[0,'橋','はし'],[2,'近','ちか'],[7,'停','てい']]),
    'bank-left':stay(
      [routeStation,routeLink,leftSide,routePlace,routeThere],
      [['It',-1],['’s',4],' ',['to the left',2],' ',['of',1],' ',['the station',0],'.'],
      [[80,340],[340,430],[430,760],[760,860],[860,1430]],
      [[0,'駅','えき'],[2,'左','ひだり']]),
    'grid-next':stay(
      [attention,routeNaka,routeStation,bound,topic,routeWhen,politeEnd,routeKa],
      [['Excuse me',0],'. ',['What time',5],' ',['is',6],' ',['the bus',-1],' ',['to',3],' ',['Naka',1],' ',['Station',2],'?'],
      [[80,840],[1410,1810],[1810,2180],[2180,2450],[2450,2580],[2580,2800],[2800,3030],[3030,3120]],
      [[8,'駅','えき'],[9,'行','ゆ'],[12,'何時','なんじ']]),
    'grid-day':stay(
      [routeWeekday,politeEnd,routeKa],
      [['Which day of the week',0],'?'],
      [[80,590],[590,760],[760,1050]],
      [[0,'何曜日','なんようび']]),
    'grid-ask':stay(
      [routeSaturday,topic,routeWhen,routeAt,routeDepart,routeKa],
      [['What time',2],' ',['does it',-1],' ',['leave',4],' ',['on Saturdays',0],'?'],
      [[80,590],[590,770],[770,1100],[1100,1220],[1220,1590],[1590,1770]],
      [[0,'土曜日','どようび'],[4,'何時','なんじ'],[7,'出','で']]),
    'grid-half':stay(
      [routeSaturday,topic,routeNine,routeHalf,politeEnd],
      [['On Saturdays',0],' ',['it',-1],['’s',4],' ',['half past',3],' ',['nine',2],'.'],
      [[80,600],[600,860],[920,1240],[1240,1420],[1420,1670]],
      [[0,'土曜日','どようび'],[4,'九時','くじ'],[6,'半','はん']]),
    'grid-confirm':stay(
      [routeNine,routeThirty,politeEnd,check],
      [['Nine',0],' ',['thirty',1],', ',['right',3],'?'],
      [[80,530],[640,1240],[1240,1420],[1420,1600]],
      [[0,'九時','くじ'],[2,'三十分','さんじゅっぷん']]),
    'grid-yes':stay(
      ['yes',routeBusinessDay,topic,routeNine,routeQuarter,politeEnd],
      [['Yes',0],'. ',['On weekdays',1],' ',['it',-1],['’s',5],' ',['nine',3],' ',['fifteen',4],'.'],
      [[80,260],[850,1230],[1230,1500],[1620,1810],[1810,2440],[2440,2800]],
      [[3,'平日','へいじつ'],[6,'九時','くじ'],[8,'十五分','じゅうごふん']]),
    'grid-friend':stay(
      [routeSat,routeInformal,routeWhen,routeAt,routeLeaves,routeAsk],
      [['What time',2],' ',['does it',-1],' ',['leave',4],' ',['on Saturday',0],'?'],
      [[80,500],[500,720],[720,1120],[1120,1220],[1220,1450],[1450,1760]],
      [[0,'土曜','どよう'],[4,'何時','なんじ'],[7,'出','で']]),
    'grid-friday':stay(
      [routeFriday,topic,routeNine,routeQuarter,politeEnd],
      [['On Fridays',0],' ',['it',-1],['’s',4],' ',['nine',2],' ',['fifteen',3],'.'],
      [[80,610],[610,860],[930,1190],[1190,1760],[1760,2070]],
      [[0,'金曜日','きんようび'],[4,'九時','くじ'],[6,'十五分','じゅうごふん']]),
    'grid-quarter':stay(
      [routeNine,routeQuarter,politeEnd,check],
      [['Nine',0],' ',['fifteen',1],', ',['right',3],'?'],
      [[80,440],[440,960],[960,1160],[1160,1340]],
      [[0,'九時','くじ'],[2,'十五分','じゅうごふん']]),
    'leg-plan':stay(
      [routeMarket,routeToward,topic,routeHow,routeGo,routeKa],
      [['How',3],' ',['will you',-1],' ',['get',4],' ',['to',1],' ',['the market',0],'?'],
      [[80,590],[590,720],[720,1080],[1270,1720],[1720,2180],[2180,2330]],
      [[0,'市場','いちば'],[9,'行','い']]),
    'leg-ride':stay(
      [routeStation,routeUntil,routeBus,routeBy,routeGo],
      [['I’ll',-1],' ',['take',4],' ',['the bus',2],' ',['to',1],' ',['the station',0],'.'],
      [[80,350],[350,730],[730,990],[990,1060],[1060,1620]],
      [[0,'駅','えき'],[6,'行','い']]),
    'leg-then':stay(
      [routeStation,routeFrom,topic],
      [['And',-1],' ',['from',1],' ',['the station',0],'?'],
      [[80,320],[320,570],[570,780]],
      [[0,'駅','えき']]),
    'leg-walk':stay(
      [routeStation,routeFrom,routeMarket,routeUntil,routeWalk],
      [['I’ll',-1],' ',['walk',4],' ',['from',1],' ',['the station',0],' ',['to',3],' ',['the market',2],'.'],
      [[80,340],[340,690],[770,1110],[1110,1300],[1300,1920]],
      [[0,'駅','えき'],[3,'市場','いちば'],[7,'歩','ある']]),
    'leg-ten':stay(
      [routeOnFoot,routeTen,politeEnd,routeInfo],
      [['It',-1],['’s',2],' ',['a ten-minute',1],' ',['walk',0],'.'],
      [[80,630],[630,1000],[1000,1170],[1170,1340]],
      [[0,'歩','ある'],[3,'十分','じゅっぷん']]),
    'leg-direct':stay(
      [routeInn,routeFrom,routeWalking,routeIf],
      [['What if',3],' ',['I',-1],' ',['walk',2],' ',['from',1],' ',['the inn',0],'?'],
      [[80,360],[360,560],[560,860],[860,1070]],
      [[0,'宿','やど'],[3,'歩','ある']]),
    'leg-thirty':stay(
      [routeThirty,politeEnd],
      [['It takes',-1],' ',['thirty minutes',0],'.'],
      [[80,690],[690,960]],
      [[0,'三十分','さんじゅっぷん']]),
    'leg-friend':stay(
      [routeStation,routeUntil,routeBus,routeBy,routeGoing,routeInfo],
      [['I’ll',-1],' ',['take',4],' ',['the bus',2],' ',['to',1],' ',['the station',0],'.'],
      [[80,300],[300,620],[620,880],[880,950],[950,1140],[1140,1280]],
      [[0,'駅','えき'],[6,'行','い']]),
    'leg-change':stay(
      [routeToday,topic,routeInn,routeFrom,routeWalk],
      [['Today',0],' ',['I’ll',-1],' ',['walk',4],' ',['from',3],' ',['the inn',2],'.'],
      [[80,330],[330,490],[680,920],[920,1150],[1150,1750]],
      [[0,'今日','きょう'],[3,'宿','やど'],[6,'歩','ある']]),
    'bend-stop':stay(
      ['ren','san',routeReturn,routeToo,routeOutside,politeEnd,routeKa],
      [['Ren',0],', ',['is',5],' ',['it',-1],' ',['in front of the station',4],' ',['on the way back',2],' ',['too',3],'?'],
      [[80,270],[270,640],[910,1240],[1240,1320],[1320,1720],[1720,1960],[1960,2160]],
      [[5,'帰','かえ'],[8,'駅前','えきまえ']]),
    'bend-no':stay(
      [routeNo,routeStation,routeLink,routeFront,routePath,routePass,routePlease],
      [['No',0],'. ',['Please',6],' ',['go past',5],' ',['the front',3],' ',['of',2],' ',['the station',1],'.'],
      [[80,590],[990,1220],[1220,1310],[1310,1500],[1500,1650],[1720,2010],[2010,2400]],
      [[4,'駅','えき'],[6,'前','まえ'],[8,'通','とお']]),
    'bend-left':stay(
      [routeBridge,routePath,routeCross,leftSide,routeDirection,routeTurn,routePlease],
      [['Cross',2],' ',['the bridge',0],' ',['and',-1],' ',['turn',5],' ',['left',3],'.'],
      [[80,300],[300,440],[440,1030],[1200,1500],[1500,1600],[1600,2050],[2050,2420]],
      [[0,'橋','はし'],[2,'渡','わた'],[6,'左','ひだり'],[8,'曲','ま']]),
    'bend-right':stay(
      [routeWait,rightSide,politeEnd,routeKa],
      [['Wait',0],', ',['right',1],'?'],
      [[80,250],[550,770],[770,1050],[1050,1200]],
      [[3,'右','みぎ']]),
    'bend-red':stay(
      [rightSide,routeContrast,routeCafe,politeEnd,leftSide,politeEnd,routeInfo],
      [['The café',2],' ',['is',3],' ',['on the right',0],'. ',['It',-1],['’s',5],' ',['left',4],'.'],
      [[80,370],[370,530],[530,740],[740,1130],[1650,1910],[1910,2110],[2110,2300]],
      [[0,'右','みぎ'],[8,'左','ひだり']]),
    'bend-check':stay(
      [routeBridge,routePath,routeCross,leftSide,politeEnd,check],
      [['Across',2],' ',['the bridge',0],', ',['then',-1],' ',['left',3],', ',['right',5],'?'],
      [[80,440],[440,540],[540,930],[1150,1660],[1660,1980],[1980,2220]],
      [[0,'橋','はし'],[2,'渡','わた'],[6,'左','ひだり']]),
    'bend-see':stay(
      ['yes',routeStop,routeSubject,routeSee,routeInfo],
      [['Yes',0],'. ',['You’ll',-1],' ',['see',3],' ',['the bus stop',1],'.'],
      [[80,400],[750,1100],[1100,1210],[1210,1530],[1530,1740]],
      [[5,'停','てい'],[7,'見','み']]),
    'bend-friend':stay(
      [routeBridge,routePath,routeCross,leftSide,routeRecall],
      [['Was it',4],' ',['left',3],' ',['after',2],' ',['the bridge',0],'?'],
      [[80,410],[410,490],[490,840],[950,1600],[1600,2140]],
      [[0,'橋','はし'],[2,'渡','わた'],[6,'左','ひだり']]),
    'bend-cafe':stay(
      [routeCafe,routeAsFor,rightSide,politeEnd],
      [['For',1],' ',['the café',0],', ',['it',-1],['’s',3],' ',['right',2],'.'],
      [[80,380],[380,720],[860,1120],[1120,1430]],
      [[6,'右','みぎ']]),
    'shore-train':stay(
      [routeSoon,routeSakai,routeStation,routeDestination,routeArrive],
      [['We’ll',-1],' ',['soon',0],' ',['arrive',4],' ',['at',3],' ',['Sakai',1],' ',['Station',2],'.'],
      [[80,510],[870,1290],[1290,1570],[1570,1660],[1660,2290]],
      [[8,'駅','えき'],[10,'着','つ']]),
    'shore-bus':stay(
      [routeCoast,bound,routeLink,routeBus,topic,routeEast,routeFrom,routeDepart],
      [['Buses',3],' ',['for',1],' ',['the coast',0],' ',['leave',7],' ',['from',6],' ',['the east exit',5],'.'],
      [[80,600],[600,760],[760,880],[880,1070],[1070,1270],[1510,2110],[2110,2330],[2330,2790]],
      [[0,'海岸','かいがん'],[2,'行','ゆ'],[9,'東口','ひがしぐち'],[13,'出','で']]),
    'shore-west':stay(
      [routeWest,politeEnd,routeKa],
      [['The west exit',0],'?'],
      [[80,710],[710,950],[950,1240]],
      [[0,'西口','にしぐち']]),
    'shore-east':stay(
      [routeNo,routeEast,politeEnd],
      [['No',0],', ',['the east exit',1],'.'],
      [[80,560],[780,1400],[1400,1680]],
      [[4,'東口','ひがしぐち']]),
    'shore-time':stay(
      [routeBus,topic,routeWhen,routeAt,routeDepart,routeKa],
      [['What time',2],' ',['does',-1],' ',['the bus',0],' ',['leave',4],'?'],
      [[80,350],[350,570],[570,900],[900,940],[940,1500],[1500,1750]],
      [[3,'何時','なんじ'],[6,'出','で']]),
    'shore-forty':stay(
      [routeThree,routeForty,politeEnd],
      [['At',-1],' ',['three',0],' ',['forty',1],'.'],
      [[80,510],[510,1180],[1180,1470]],
      [[0,'三時','さんじ'],[2,'四十分','よんじゅっぷん']]),
    'shore-meet':stay(
      [routeThen,routeWhen,routeAt,routeWhere,routeActivity,routeMeet,routeKa],
      [['Then',0],' ',['when',1],' ',['and',-1],' ',['where',3],' ',['shall we',-1],' ',['meet',5],'?'],
      [[80,610],[760,1120],[1120,1380],[1380,1660],[1660,1760],[1760,2130],[2130,2370]],
      [[4,'何時','なんじ'],[10,'会','あ']]),
    'shore-half':stay(
      [routeThree,routeHalf,routeAt,routeEast,routeActivity,routeSuggest],
      [['Let’s meet',5],' ',['at',4],' ',['the east exit',3],' ',['at',2],' ',['half past',1],' ',['three',0],'.'],
      [[80,420],[420,580],[580,680],[680,1260],[1260,1340],[1340,2000]],
      [[0,'三時','さんじ'],[2,'半','はん'],[4,'東口','ひがしぐち'],[7,'会','あ']]),
    'shore-friend':stay(
      [routeThree,routeHalf,routeAt,routeEast,routeActivity,routeInvite],
      [['Let’s meet',5],' ',['at',4],' ',['the east exit',3],' ',['at',2],' ',['three',0],' ',['thirty',1],'.'],
      [[80,410],[410,580],[580,670],[670,1200],[1200,1270],[1270,1770]],
      [[0,'三時','さんじ'],[2,'半','はん'],[4,'東口','ひがしぐち'],[7,'会','あ']]),
    'shore-back':stay(
      [routeReturn,routeLink,routeBus,topic,routeFour,routeHalf,routeAt,routeCoast,routeDeparture,routeDepart],
      [['The',2],' ',['return',0],' ',['bus',2],' ',['leaves',9],' ',['the coast',7],' ',['at',6],' ',['half past',5],' ',['four',4],'.'],
      [[80,460],[460,570],[570,770],[770,980],[1300,1500],[1500,1680],[1680,1830],[1920,2340],[2340,2440],[2440,3020]],
      [[0,'帰','かえ'],[7,'四時','よじ'],[9,'半','はん'],[11,'海岸','かいがん'],[14,'出','で']]),
    'shore-four':stay(
      [routeFour,routeHalf,routeAt,routeCoast,routeDeparture,routeDepart,check],
      [['We',-1],' ',['leave',5],' ',['the coast',3],' ',['at',2],' ',['half past',1],' ',['four',0],', ',['right',6],'?'],
      [[80,330],[330,580],[580,800],[850,1160],[1160,1270],[1270,1560],[1560,1750]],
      [[0,'四時','よじ'],[2,'半','はん'],[4,'海岸','かいがん'],[7,'出','で']]),
    'cafe-intro':stay(
      [menuEmi,'san',menuPerson,topic,menuTanaka,'san',menuIntroduction],
      [['Emi',0],', ',['this',2],' ',['is',6],' ',['Tanaka',4],'.'],
      [[80,220],[220,525],[1025,1350],[1350,1595],[1665,1940],[1940,2190],[2190,2500]],
      [[9,'田中','たなか']]),
    'cafe-welcome':stay(
      [menuTanaka,'san',menuMorning],
      [['Good morning',2],', ',['Tanaka',0],'.'],
      [[80,396],[396,760],[1015,2055]],
      [[0,'田中','たなか']]),
    'cafe-today':stay(
      [menuToday,topic,menuWhat,menuOnOffer,menuHave,menuQuestion],
      [['What',2],' ',['do you',-1],' ',['have',4],' ',['today',0],'?'],
      [[80,323],[323,645],[755,979],[979,1090],[1090,1430],[1430,1635]],
      [[0,'今日','きょう'],[3,'何','なに']]),
    'cafe-board':stay(
      [menuFruit,menuSandwich,menuAnd,menuJam,menuToast,menuEnd],
      [['Fruit',0],' ',['sandwiches',1],' ',['and',2],' ',['toast',4],' ',['with',-1],' ',['jam',3],'.'],
      [[80,515],[515,930],[930,1220],[1300,1600],[1600,2025],[2025,2425]]),
    'cafe-rice':stay(
      [menuRice,topic,menuHave,menuQuestion],
      [['Do you',-1],' ',['have',2],' ',['rice balls',0],'?'],
      [[80,562],[562,783],[783,1178],[1178,1400]]),
    'cafe-lunch':stay(
      [menuRice,topic,menuLunch,menuFrom,menuEnd],
      [['Rice balls',0],' ',['are',4],' ',['available',-1],' ',['from',3],' ',['lunchtime',2],'.'],
      [[80,606],[606,870],[870,1275],[1275,1510],[1510,1900]],
      [[6,'昼','ひる']]),
    'cafe-casual':stay(
      [menuRice,menuGot],
      [['Got',1],' ',['any',-1],' ',['rice balls',0],'?'],
      [[80,710],[945,1275]]),
    'cafe-yes':stay(
      ['yes',menuNow,menuHave,menuTell],
      [['Yes',0],', ',['we',-1],' ',['have',2],' ',['some',-2],' ',['now',1],'.'],
      [[80,365],[655,889],[889,1300],[1300,1610]],
      [[3,'今','いま']]),
    'cups-offer':stay(
      [menuDrink,menuIncomplete],
      [['What would you like',-1],' ',['to drink',0],'?'],
      [[80,750],[750,1040]],
      [[1,'飲','の'],[3,'物','もの']]),
    'cups-tea':stay(
      [menuTea,topic,menuHave,menuQuestion],
      [['Do you',-1],' ',['have',2],' ',['tea',0],'?'],
      [[80,390],[390,552],[552,996],[996,1215]],
      [[1,'茶','ちゃ']]),
    'cups-choice':stay(
      ['yes',menuCoffee,menuToo,menuHave],
      [['Yes',0],'. ',['We',-1],' ',['have',3],' ',['coffee',1],' ',['too',2],'.'],
      [[80,360],[705,1100],[1100,1195],[1195,1845]]),
    'cups-ren':stay(
      [menuMe,topic,menuCoffee,menuPreferred,menuGood,menuEnd],
      [['I',0],['’d like',4],' ',['coffee',2],'.'],
      [[80,300],[300,605],[670,1048],[1048,1150],[1150,1325],[1325,1700]],
      [[0,'僕','ぼく']]),
    'cups-two':stay(
      [menuCoffee,menuObject,menuTwoCups,menuPlease],
      [['Two',2],' ',['coffees',0],', ',['please',3],'.'],
      [[80,461],[461,616],[616,989],[989,1525]],
      [[5,'二杯','にはい']]),
    'cups-size':stay(
      [menuSize,topic,menuLarge,menuOneOf,menuOr,menuSmall,menuOneOf,menuWhich,menuEnd,menuQuestion],
      [['Which',7],' ',['size',0],', ',['large',2],' ',['or',4],' ',['small',5],'?'],
      [[80,557],[557,715],[715,1270],[1270,1460],[1510,1625],[1625,2200],[2200,2470],[2550,2900],[2900,3080],[3080,3400]],
      [[4,'大','おお'],[9,'小','ちい']]),
    'cups-small':stay(
      [menuSmall,menuOption,menuChosen,menuRequest],
      [['Small',0],', ',['please',3],'.'],
      [[80,498],[498,688],[688,810],[810,1645]],
      [[0,'小','ちい'],[3,'方','ほう'],[6,'願','ねが']]),
    'cups-confirm':stay(
      [menuSmall,menuCoffee,menuObject,menuTwoCups,menuEnd,check],
      [['Two',3],' ',['small',0],' ',['coffees',1],', ',['right',5],'?'],
      [[80,555],[610,1040],[1040,1240],[1240,1628],[1628,1812],[1812,2140]],
      [[0,'小','ちい'],[8,'二杯','にはい']]),
    'cups-friend':stay(
      [menuCoffee,menuTwoCups,menuFavour],
      [['Two',1],' ',['coffees',0],', ',['please',2],'.'],
      [[80,545],[855,1195],[1195,1570]],
      [[5,'二杯','にはい'],[8,'願','ねが']]),
    'cups-one':stay(
      [menuLarge,menuTea,menuObject,menuOneCup,menuEnd,check],
      [['One',3],' ',['large',0],' ',['tea',1],', ',['right',5],'?'],
      [[80,564],[564,910],[910,1080],[1080,1520],[1520,1690],[1690,2050]],
      [[0,'大','おお'],[4,'茶','ちゃ'],[6,'一杯','いっぱい']]),
    'pick-ask':stay(
      [menuTanaka,'san',menuWhat,menuLiked,menuLike,menuEnd,menuQuestion],
      [['Tanaka',0],', ',['what',2],' ',['do you',-1],' ',['like',4],'?'],
      [[80,369],[369,715],[1090,1295],[1295,1413],[1413,1615],[1615,1800],[1800,2005]],
      [[0,'田中','たなか'],[5,'何','なに'],[7,'好','す']]),
    'pick-sweet':stay(
      [menuSweet,menuThing,menuLiked,menuLike,menuEnd],
      [['I',-1],' ',['like',3],' ',['sweet',0],' ',['things',1],'.'],
      [[80,404],[404,621],[621,726],[726,951],[951,1350]],
      [[0,'甘','あま'],[5,'好','す']]),
    'pick-back':stay(
      [menuRen,'san',menuIncomplete],
      [['How about',2],' ',['you',-1],', ',['Ren',0],'?'],
      [[80,250],[250,469],[469,640]]),
    'pick-same':stay(
      [menuMe,menuToo,menuEspecially,menuBerry,menuLiked,menuLike,menuEnd],
      [['Me',0],' ',['too',1],'. ',['I',-1],' ',['especially',2],' ',['like',5],' ',['strawberries',3],'.'],
      [[80,312],[312,770],[1330,1850],[2015,2361],[2361,2450],[2450,2658],[2658,3015]],
      [[0,'僕','ぼく'],[3,'特','とく'],[10,'好','す']]),
    'pick-sandwich':stay(
      [menuThen,menuFruit,menuSandwich,menuChoice,menuTogether],
      [['Then',0],' ',['let’s have',4],' ',['the fruit',1],' ',['sandwiches',2],'.'],
      [[80,625],[745,1080],[1080,1424],[1424,1510],[1510,1975]]),
    'pick-agree':stay(
      [menuNice,menuEnd,menuAgree],
      [['Sounds',-1],' ',['good',0],'.'],
      [[80,285],[285,480],[480,940]]),
    'pick-friend':stay(
      [menuSweet,menuThing,menuLike,plainEnd,menuTell],
      [['I',-1],' ',['like',2],' ',['sweet',0],' ',['things',1],'.'],
      [[80,372],[372,780],[975,1170],[1170,1270],[1270,1480]],
      [[0,'甘','あま'],[5,'好','す']]),
    'pick-salty':stay(
      [menuToday,topic,menuSalty,menuThing,menuPreferred,menuGood,menuEnd],
      [['Today',0],' ',['I',-1],['’d prefer',5],' ',['something',3],' ',['savoury',2],'.'],
      [[80,305],[305,640],[640,1152],[1152,1364],[1364,1498],[1498,1649],[1649,1970]],
      [[0,'今日','きょう']]),
    'pick-why':stay(
      [menuBerry,menuLiked,menuLike,menuBecause,menuEnd],
      [['Because',3],' ',['I',-1],' ',['like',2],' ',['strawberries',0],'.'],
      [[80,494],[494,606],[606,844],[844,1140],[1140,1460]],
      [[4,'好','す']]),
    'last-order':stay(
      [menuFruit,menuSandwich,menuObject,menuTwoItems,menuPlease],
      [['Two',3],' ',['fruit',0],' ',['sandwiches',1],', ',['please',4],'.'],
      [[80,454],[454,823],[823,1006],[1006,1346],[1346,1878]]),
    'last-gone':stay(
      [menuSorry,menuNow,menuRanOut],
      [['Sorry',0],'. ',['We',-1],' ',['just',1],' ',['sold out',2],'.'],
      [[80,1290],[1420,1890],[1890,2995]],
      [[6,'今','いま'],[8,'売','う'],[10,'切','き']]),
    'last-toast':stay(
      [menuJam,menuToast,menuAlternative,menuHave,menuTell],
      [['We',-1],' ',['do',2],' ',['have',3],' ',['toast',1],' ',['with',-2],' ',['jam',0],'.'],
      [[80,395],[395,788],[788,1270],[1345,1753],[1753,2025]]),
    'last-swap':stay(
      [menuThen,menuThis,menuObject,menuOneItem,menuRequest],
      [['In that case',0],', ',['I’ll have',-1],' ',['one',3],' ',['of these',1],', ',['please',4],'.'],
      [[80,650],[760,951],[951,1077],[1077,1393],[1393,2130]],
      [[11,'願','ねが']]),
    'last-ren':stay(
      [menuMe,menuToo,menuOneItem,menuRequest],
      [['One',2],' ',['for me',0],' ',['too',1],', ',['please',3],'.'],
      [[80,346],[346,675],[675,1117],[1117,1985]],
      [[0,'僕','ぼく'],[6,'願','ねが']]),
    'last-bill':stay(
      [menuCoffee,menuToo,menuInclude,menuAll,menuTotal,menuYen900,menuEnd],
      [['Including',2],' ',['the coffees',0],', ',['that’s',6],' ',['900 yen',5],' ',['altogether',3],'.'],
      [[80,490],[490,633],[633,1170],[1325,1690],[1690,1845],[1905,2544],[2544,2895]],
      [[5,'入','い'],[9,'全部','ぜんぶ'],[12,'九百円','きゅうひゃくえん']]),
    'last-check':stay(
      [menuYen900,menuEnd,check],
      [['That’s',1],' ',['900 yen',0],', ',['right',2],'?'],
      [[80,610],[610,759],[759,970]],
      [[0,'九百円','きゅうひゃくえん']]),
    'last-friend':stay(
      [menuThen,menuThis,menuOneItem,menuFavour],
      [['Then',0],' ',['one',2],' ',['of these',1],', ',['please',3],'.'],
      [[80,595],[745,920],[920,1191],[1191,1565]],
      [[10,'願','ねが']]),
    'last-available':stay(
      [menuLeft,menuOneItem,menuHave],
      [['There’s',2],' ',['one',1],' ',['left',0],'.'],
      [[80,391],[391,760],[760,1390]]),
    'stall-welcome':stay(
      [menuWelcome],
      [['Welcome',0],'.'],
      [[80,850]]),
    'stall-box':stay(
      [menuBox,topic,menuHave,menuQuestion],
      [['Do you',-1],' ',['have',2],' ',['boxed lunches',0],'?'],
      [[80,645],[645,913],[913,1270],[1270,1510]],
      [[1,'弁当','べんとう']]),
    'stall-gone':stay(
      [menuBox,menuContrast,menuSold,menuEnd,menuRice,menuContrast,menuHave,menuTell],
      [['The boxed lunches',0],' ',['are',3],' ',['sold out',2],'. ',['We',-1],' ',['do',5],' ',['have',6],' ',['rice balls',4],'.'],
      [[80,635],[635,824],[824,1280],[1280,1670],[2165,2567],[2567,2681],[2681,3035],[3035,3235]],
      [[1,'弁当','べんとう'],[4,'売','う'],[6,'切','き']]),
    'stall-rice':stay(
      [menuThen,menuRice,menuObject,menuTwoItems,menuPlease],
      [['Then',0],' ',['two',3],' ',['rice balls',1],', ',['please',4],'.'],
      [[80,720],[800,1246],[1246,1360],[1360,1690],[1690,2185]]),
    'stall-drink':stay(
      [menuDrink,topic,menuOffer,menuEnd,menuQuestion],
      [['Would you like',2],' ',['a drink',0],'?'],
      [[80,597],[597,819],[819,1135],[1135,1329],[1329,1548]],
      [[1,'飲','の'],[3,'物','もの']]),
    'stall-tea':stay(
      [menuTea,menuObject,menuOneCup,menuRequest],
      [['One cup',2],' ',['of tea',0],', ',['please',3],'.'],
      [[80,336],[336,492],[492,893],[893,1640]],
      [[1,'茶','ちゃ'],[3,'一杯','いっぱい'],[6,'願','ねが']]),
    'stall-total':stay(
      [menuRice,menuTwoItems,menuAnd,menuTea,menuOneCup,menuTotal,menuYen800,menuEnd],
      [['Two',1],' ',['rice balls',0],' ',['and',2],' ',['one',4],' ',['tea',3],' ',['come to',5],' ',['800 yen',6],'.'],
      [[80,498],[498,867],[867,1125],[1230,1461],[1461,1876],[1876,2100],[2220,2799],[2799,3170]],
      [[9,'茶','ちゃ'],[10,'一杯','いっぱい'],[14,'八百円','はっぴゃくえん']]),
    'stall-check':stay(
      [menuAll,menuTotal,menuYen800,menuEnd,check],
      [['That’s',3],' ',['800 yen',2],' ',['altogether',0],', ',['right',4],'?'],
      [[80,445],[445,666],[666,1268],[1268,1450],[1450,1730]],
      [[0,'全部','ぜんぶ'],[3,'八百円','はっぴゃくえん']]),
    'stall-friend':stay(
      [menuAll,menuTotal,menuYen800,plainEnd,menuTell,check],
      [['It’s',3],' ',['800 yen',2],' ',['in all',0],', ',['right',5],'?'],
      [[80,503],[503,856],[856,1555],[1555,1644],[1644,1765],[1765,1980]],
      [[0,'全部','ぜんぶ'],[3,'八百円','はっぴゃくえん']]),
    'stall-change':stay(
      [menuRice,menuOneItem,menuAnd,menuTea,menuOneCup,menuTotal,menuYen550,menuEnd],
      [['One',1],' ',['rice ball',0],' ',['and',2],' ',['one',4],' ',['tea',3],' ',['come to',5],' ',['550 yen',6],'.'],
      [[80,525],[525,868],[868,1125],[1200,1469],[1469,1850],[1850,2085],[2275,3097],[3097,3490]],
      [[9,'茶','ちゃ'],[10,'一杯','いっぱい'],[14,'五百五十円','ごひゃくごじゅうえん']]),
    'stall-less':stay(
      [menuYen550,menuEnd,check],
      [['That’s',1],' ',['550 yen',0],', ',['right',2],'?'],
      [[80,1008],[1008,1218],[1218,1445]],
      [[0,'五百五十円','ごひゃくごじゅうえん']]),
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
