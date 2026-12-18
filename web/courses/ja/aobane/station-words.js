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
  return {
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
