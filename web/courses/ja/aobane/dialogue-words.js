// Short exchanges use the actual role-play recordings. Each cut is in milliseconds.
const dialogueWords = (() => {
  const firstMeeting = ['はじめまして','phrase','はじめまして','hajimemashite','Nice to meet you',
    'Use this greeting the first time you meet someone, before you give your name.',
    'You may see 初めまして. Listen for the short し just before the final て.']
  const ono = ['小野','name','おの','Ono','Ono · a family name',
    'Ono leaves off さん in the introduction. Mori adds it when addressing Ono.',
    'Give お and の one beat each. The surname 大野 (おおの, Ōno) has an extra beat at the start.']
  const regards = ['よろしく','adverb','よろしく','yoroshiku','Favourably · kindly',
    'In a first meeting, よろしくお願いします expresses goodwill for the relationship ahead.',
    'With friends, よろしく can stand alone. In this business setting both speakers use the full expression.']
  const request = ['お願いします','phrase','おねがいします','onegai shimasu','Please · a polite request',
    'This completes the greeting. English translates よろしくお願いします as a whole.',
    '願い (ねがい) means a wish or request. A more formal ending is お願いいたします.']
  return {
    'FB01-answer':{
      ja:[firstMeeting,'ren','desu'],
      en:[['Nice to meet you',0],'. I',['’m',2],' ',['Ren',1],'.'],
      cuts:[[50,805],[1080,1285],[1285,1655]]
    },
    'FB01-reply':{
      ja:['ren','san','games',
        ['は','particle','わ','wa','Topic marker · as for',
          'Nao makes games the topic of her question. In the reply, Ren uses が to identify what he likes.',
          'Say wa here. Compare ゲームは好きですか (Do you like games?) with ゲームが好きです (I like games).'],
        'like',
        ['です','grammar','です','desu','Polite ending',
          'Nao adds です after 好き to keep her question polite with a new club member.',
          'The final u is often very light before か.'],
        ['か','particle','か','ka','Question marker',
          'Ending with か asks Ren to confirm whether he likes games.',
          'A close friend might simply ask ゲーム、好き？ with rising pitch.']
      ],
      en:[['Ren',0],', do you ',['like',4],' ',['games',2],'?'],
      cuts:[[28,248],[248,601],[842,1278],[1278,1450],[1450,1685],[1685,1885],[1885,2200]]
    },
    'SB01-answer':{
      ja:[firstMeeting,ono,
        ['と','particle','と','to','Quotation marker',
          'と marks the name in Ono’s introduction. Put your own name just before と申します.',
          'Listen for the short と between the name and the verb.'],
        ['申します','verb','もうします','mōshimasu','I’m called · my name is',
          'This humble form of 言います (to say) suits a formal introduction to a business contact.',
          'The dictionary form is 申す (もうす). Hold もう for two beats.']
      ],
      en:[['Nice to meet you',0],'. ',['My name is',3],' ',['Ono',1],'.'],
      cuts:[[52,904],[1265,1525],[1550,1682],[1682,2200]]
    },
    'SB01-reply':{
      ja:[ono,'san',regards,request],
      en:[['Ono',0],', ',['it’s a pleasure to meet you',2],'.'],
      cuts:[[23,195],[195,540],[711,1070],[1070,1950]]
    },
    'SB01-last':{
      ja:[['こちらこそ','phrase','こちらこそ','kochira koso','Likewise · the pleasure is mine',
        'Ono returns Mori’s good wishes. Put こちらこそ before the greeting you are returning.',
        'こちら refers to your own side. こそ emphasises that you feel the same way.'],regards,request],
      en:[['Likewise',0],', ',['it’s a pleasure to meet you',1],'.'],
      cuts:[[34,890],[1040,1410],[1410,2285]]
    },
    'LB01-answer':{
      ja:[
        ['あ','phrase','あ','a','Oh · ah',
          'Ren has just noticed what Aki drew. A short あ marks that moment of recognition.',
          'Listen for the pause before the next あ in あの.'],
        ['あの','adjective','あの','ano','That … over there',
          'Ren points out the bus outside the café. あの comes directly before a noun.',
          'Compare このバス (this bus) and そのバス (that bus near you).'],
        ['バス','noun','バス','basu','Bus',
          'The bus outside is the subject of Aki’s drawing.',
          'The loanword is written in katakana. The final u can be very light.'],
        ['の','particle','の','no','Of · connects two nouns',
          'バスの絵 is a drawing of a bus. The picture comes last in Japanese.',
          'Try 猫の絵 (ねこのえ), a picture of a cat.'],
        ['絵','noun','え','e','Picture · drawing',
          'Ren means the sketch Aki has made on the back of a receipt.',
          '絵 is just one beat. You also hear it in 絵本 (えほん, picture book).'],
        'desu',
        ['ね','particle','ね','ne','Isn’t it? · seeking agreement',
          'Ren invites Aki to share his recognition of the bus in the drawing.',
          'Listen to how ね softens the statement after です.']
      ],
      en:[['Oh',0],', that',['’s',5],' a ',['drawing',4],' ',['of',3],' ',['that',1],' ',['bus',2],'!'],
      cuts:[[25,245],[510,882],[945,1187],[1187,1300],[1300,1452],[1452,1675],[1675,1920]]
    },
    'LB01-reply':{
      ja:[
        ['はい','phrase','はい','hai','Yes · that’s right',
          'Aki confirms that she drew the bus. English repeats the verb from Ren’s comment.',
          'Say ha for the first kana, then i. The two sounds can run together in speech.'],
        ['これ','pronoun','これ','kore','This · this one',
          'Aki refers to the drawing she is holding. She can use これ by itself.',
          'Before a noun, use この instead, as in この絵 (this drawing).'],
        ['どうぞ','phrase','どうぞ','dōzo','Please · here you are',
          'Aki offers Ren her sketch. Earlier she used the same expression to offer him a seat.',
          'Keep the ō in どう long. The situation tells you what the speaker is offering.']
      ],
      en:[['It is',0],'. ',['Here',1],', ',['it’s yours',2],'.'],
      cuts:[[35,320],[720,1095],[1300,1785]]
    },
    'B01-last':{
      ja:['thanks','polite'], en:[['Thank you',0],'.'],
      cuts:[[12,475],[475,1125]]
    }
  }
})()
