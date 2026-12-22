// Station practice. Cuts are [onset, release] in ms on the named recording.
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
  const redirect = (place,cuts) => ({
    ja:[
      ['いいえ','phrase','いいえ','iie','No',
        'This bus goes somewhere else. Keep listening to find out where to go.',
        'Hold the first vowel for two beats. Count い・い・え.'],
      place,bound,
      ['は','particle','わ','wa','Topic marker',
        'は marks the whole route as the topic. The next words tell you where that bus is.',
        'Read this particle as wa. In 星川行きは, listen for わ before 行き and wa again after it.'],
      there,direction
    ],
    ruby:sign(place,4),
    en:[['No',0],'. ',['The bus',-1],' ',['for',2],' ',[place[3],1],' ',['is',5],' ',['over there',4],'.'],
    cuts
  })
  return {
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
