// The badge mix-up · B01-09. Each recording has its own cue and slide clock.
// Keep these performance-specific word cuts separate from the station drill audio.
const badgePodcast = (() => {
  const performances = {
    "intro-16":{"timings":{"clear":[[120,820],[1137,1392],[1392,1682]],"practice":[[120,891],[1451,1741],[1741,2061]]},"beatMap":[[40,"こ"],[194,"ん"],[348,"に"],[503,"ち"],[657,"は"],[1371,"は"],[1516,"る"],[1661,"で"],[1821,"す"]]},
    "intro-17":{"timings":{"clear":[[120,407],[407,667],[667,907],[907,1267],[1267,1477],[1477,1617]],"practice":[[120,416],[416,746],[746,856],[1109,1496],[1496,1716],[1716,1888]]},"beatMap":[[40,"レ"],[188,"ン"],[336,"さ"],[501,"ん"],[666,"は"],[1029,"ど"],[1158,"な"],[1287,"た"],[1416,"で"],[1526,"す"],[1636,"か"]]},
    "intro-8":{"timings":{"clear":[[120,830],[830,1095],[1346,1750],[1750,2040],[2040,2485]],"practice":[[120,882],[882,1142],[1635,2232],[2232,2602],[2602,3052]]},"beatMap":[[40,"こ"],[294,"ち"],[548,"ら"],[802,"は"],[1555,"レ"],[1854,"ン"],[2152,"さ"],[2337,"ん"],[2522,"で"],[2747,"す"]]},
    "intro-0":{"timings":{"clear":[[120,916],[1292,1551],[1551,1895]],"practice":[[120,1095],[1590,1980],[1980,2390]]},"beatMap":[[40,"こ"],[235,"ん"],[430,"に"],[625,"ち"],[820,"は"],[1510,"レ"],[1705,"ン"],[1900,"で"],[2105,"す"]]},
    "intro-14":{"timings":{"clear":[[120,510],[510,800],[800,1120],[1120,1365]],"practice":[[120,657],[657,1147],[1479,1907],[1907,2177]]},"beatMap":[[40,"レ"],[308,"ン"],[577,"さ"],[822,"ん"],[1399,"で"],[1613,"す"],[1827,"か"]]}
  }
  const chapters = [
    {
      title:"The guest list",
      summary:"Two names, one microphone",
      file:"01-guest-list.mp3",
      duration:32.733,
      audioRevision:"5b6aeeec90ea",
      cues:[
        {"at":0.1,"who":"Ellie","text":"You’re back at the station. There’s a microphone on the counter, and underneath it, a name badge."},
        {"at":5.62,"who":"Ellie","text":"Pick it up. It says Emi."},
        {"at":8.351,"who":"Tom","text":"I’ve got the guest list for today’s radio interview. There’s only one name on it. Ren."},
        {"at":13.731,"who":"Tom","text":"Have we just given the microphone to the wrong person?"},
        {"at":16.78,"who":"Ellie","text":"Let’s find out. By the end of this lesson, you’ll be able to ask which person you’re looking for, and introduce someone standing next to you."},
        {"at":24.839,"who":"Tom","text":"As you listen, keep track of three people. Who’s asking the question? Who answers it? And who gets the microphone?"}
      ],
      slides:[
        {"file":"clue.webp","alt":"Haru’s notebook reads れん. The badge beside the microphone reads エミ.","at":0},
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":8.351},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":16.78},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":24.839}
      ],
    },
    {
      title:"At the microphone",
      summary:"Who gets the interview?",
      file:"02-station.mp3",
      duration:10.83,
      audioRevision:"7d090dda73cf",
      cues:[
        {"at":1.78,"model":"intro-16"},
        {"at":3.69,"model":"intro-17"},
        {"at":5.76,"model":"intro-8"},
        {"at":7.83,"model":"intro-0"}
      ],
      slides:[
        {"file":"clue.webp","alt":"Haru’s notebook reads れん. The badge beside the microphone reads エミ.","at":0},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":3.69},
        {"file":"../meet-ren/ren.webp","alt":"Ren at the station.","at":7.83}
      ],
      versions:{
        clear:{"file":"02-station-clear.mp3","duration":12.169,"audioRevision":"2da109898305","at":[1.78,3.847,5.849,8.719]},
        practice:{"file":"02-station-practice.mp3","duration":13.866,"audioRevision":"e7f98e5c7f20","at":[1.78,4.226,6.499,9.921]}
      },
    },
    {
      title:"Line by line",
      summary:"Japanese, then English",
      file:"03-pairs.mp3",
      duration:32.593,
      audioRevision:"2a7551150d63",
      cues:[
        {"at":0.1,"who":"Ellie","text":"Did you hear the same name three times? Once in a question, once in the answer, and once from the guest himself. Let’s hear each line again, with the English."},
        {"at":10.275,"model":"intro-16"},
        {"at":12.185,"who":"Tom","text":"Hello. I’m Haru.","translation":"intro-16","timings":{"english":[[128,432],[751,852],[852,1194]]}},
        {"at":13.765,"model":"intro-17"},
        {"at":15.835,"who":"Tom","text":"Which person is Ren?","translation":"intro-17","timings":{"english":[[121,719],[719,844],[844,1293]]}},
        {"at":17.512,"model":"intro-8"},
        {"at":19.582,"who":"Ellie","text":"This is Ren.","translation":"intro-8","timings":{"english":[[120,340],[340,450],[450,853]]}},
        {"at":20.829,"model":"intro-0"},
        {"at":22.659,"who":"Tom","text":"Hello. I’m Ren.","translation":"intro-0","timings":{"english":[[134,425],[766,910],[910,1273]]}},
        {"at":24.317,"who":"Ellie","text":"So why is Emi’s badge on the counter? She took it off to untangle the cord from the microphone. She’s standing right beside Ren."}
      ],
      slides:[
        {"file":"../meet-ren/studio.webp","alt":"Ellie and Tom in the recording studio.","at":0},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":10.275},
        {"file":"../meet-ren/emi.webp","alt":"Emi at the station.","at":17.512},
        {"file":"../meet-ren/ren.webp","alt":"Ren at the station.","at":20.829},
        {"file":"clue.webp","alt":"Haru’s notebook reads れん. The badge beside the microphone reads エミ.","at":24.317}
      ],
      versions:{
        clear:{"file":"03-pairs-clear.mp3","duration":33.932,"audioRevision":"bf20d28e9889","at":[0.1,10.275,12.342,13.922,15.924,17.601,20.471,21.718,23.998,25.656]},
        practice:{"file":"03-pairs-practice.mp3","duration":35.629,"audioRevision":"8fe55472b82e","at":[0.1,10.275,12.721,14.301,16.574,18.251,21.673,22.92,25.695,27.353]}
      },
    },
    {
      title:"My name or yours?",
      summary:"When to add さん",
      file:"04-names.mp3",
      duration:54.956,
      audioRevision:"19da745949df",
      cues:[
        {"at":0.1,"who":"Tom","text":"And that’s a useful clue. When Haru says his own name, listen to what comes immediately after it."},
        {"at":6.585,"model":"intro-16"},
        {"at":8.495,"who":"Ellie","text":"Just the polite ending (です). When you introduce yourself, give your name the same way.","mentions":["desu"]},
        {"at":13.215,"who":"Ellie","text":"I’ll leave a little space. Say hello and tell Haru your name."},
        {"at":17.241,"who":"Your turn","text":"Greet Haru and give your name."},
        {"at":22.741,"who":"Tom","text":"Now listen for a different ending on Ren’s name. This time, Haru’s asking about somebody else."},
        {"at":28.761,"model":"intro-17"},
        {"at":30.831,"model":"intro-17"},
        {"at":32.901,"who":"Ellie","text":"Hear that extra sound after Ren? That’s the polite title (さん) you put after someone else’s name.","mentions":["san"]},
        {"at":38.601,"who":"Ellie","text":"In English we might simply say Ren. In Japanese, leaving the title off can sound quite familiar."},
        {"at":45.221,"who":"Tom","text":"Imagine you’re at the station with a friend. You’re looking at a group photo."},
        {"at":49.081,"who":"Tom","text":"With that friend you could ask a more casual version. Open Ways to say it to compare the two."}
      ],
      slides:[
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":0},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":6.585},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":8.495},
        {"file":"../meet-ren/turn.webp","alt":"Ren waits for your reply.","at":17.241},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":22.741},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":32.901},
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":45.221}
      ],
      versions:{
        clear:{"file":"04-names-clear.mp3","duration":54.977,"audioRevision":"5af8bf7b49e6","at":[0.1,6.585,8.652,13.372,17.398,22.898,28.918,30.92,32.922,38.622,45.242,49.102]},
        practice:{"file":"04-names-practice.mp3","duration":55.898,"audioRevision":"4a61ecb7bab4","at":[0.1,6.585,9.031,13.751,17.777,23.277,29.297,31.57,33.843,39.543,46.163,50.023]},
        guided:{"file":"04-names-guided.mp3","duration":55.045,"audioRevision":"14ed955e6ef4","at":[0.1,6.585,8.652,13.372,17.398,22.898,28.918,30.988,32.99,38.69,45.31,49.17],"takes":["clear","natural","clear"]}
      },
    },
    {
      title:"Which person?",
      summary:"Finding someone or checking a name",
      file:"05-question.mp3",
      duration:34.424,
      audioRevision:"42cc7e3de0dc",
      cues:[
        {"at":0.1,"who":"Ellie","text":"Back at the desk, Haru knows the name. What he doesn’t know is which person it belongs to."},
        {"at":5.97,"who":"Ellie","text":"Listen for the three beats (どなた) that mean who.","mentions":["donata"]},
        {"at":8.921,"model":"intro-17"},
        {"at":10.991,"who":"Tom","text":"Here’s a different question. This time Emi’s looking straight at someone. What sort of answer does she expect?"},
        {"at":17.912,"model":"intro-14"},
        {"at":19.502,"who":"Your turn","text":"What sort of answer fits?"},
        {"at":22.702,"who":"Ellie","text":"That one takes a yes or a no. But if I ask which person is Ren, a simple yes leaves me looking around the room. Listen to how Emi helps."},
        {"at":32.184,"model":"intro-8"}
      ],
      slides:[
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":0},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":8.921},
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":10.991},
        {"file":"../meet-ren/emi.webp","alt":"Emi at the station.","at":17.912},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":22.702},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":32.184}
      ],
      versions:{
        clear:{"file":"05-question-clear.mp3","duration":35.316,"audioRevision":"163e07e48709","at":[0.1,5.97,8.921,10.923,17.844,19.594,22.794,32.276]},
        practice:{"file":"05-question-practice.mp3","duration":36.951,"audioRevision":"f222315685db","at":[0.1,5.97,8.921,11.194,18.115,20.677,23.877,33.359]},
        guided:{"file":"05-question-guided.mp3","duration":34.627,"audioRevision":"ff547ddf7f09","at":[0.1,5.97,8.921,11.194,18.115,19.705,22.905,32.387],"takes":["practice","natural","natural"]}
      },
    },
    {
      title:"An introduction",
      summary:"Point out a guest, then switch roles",
      file:"06-gesture.mp3",
      duration:49.404,
      audioRevision:"b8bf14cd014c",
      cues:[
        {"at":0.1,"who":"Tom","text":"She turns towards Ren. The first part (こちら) directs our attention to the person beside her.","mentions":["kochira"]},
        {"at":5.39,"who":"Tom","text":"Try it in two pieces. First listen. Then say the whole introduction while you gesture with an open hand."},
        {"at":12.596,"model":"intro-8"},
        {"at":14.666,"who":"Your turn","text":"Introduce Ren with an open hand."},
        {"at":19.866,"who":"Ellie","text":"Now listen to Ren introduce himself. What happened to the polite title?"},
        {"at":24.455,"model":"intro-0"},
        {"at":26.285,"who":"Tom","text":"He leaves it off his own name. Try switching roles with me."},
        {"at":29.765,"who":"Tom","text":"First you’re the person introducing Ren. Then you’re Ren himself."},
        {"at":34.534,"who":"Your turn","text":"You’re beside Ren. Introduce him."},
        {"at":39.834,"model":"intro-8"},
        {"at":41.904,"who":"Your turn","text":"You’re Ren. Say hello and give your name."},
        {"at":47.404,"model":"intro-0"}
      ],
      slides:[
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":0},
        {"file":"../meet-ren/turn.webp","alt":"Ren waits for your reply.","at":14.666},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":19.866},
        {"file":"../meet-ren/ren.webp","alt":"Ren at the station.","at":24.455},
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":26.285},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":34.534},
        {"file":"../meet-ren/turn.webp","alt":"Ren waits for your reply.","at":41.904}
      ],
      versions:{
        clear:{"file":"06-gesture-clear.mp3","duration":51.904,"audioRevision":"d30d43b3d2bf","at":[0.1,5.39,12.596,15.466,20.666,25.255,27.535,31.015,35.784,41.084,43.954,49.454]},
        practice:{"file":"06-gesture-practice.mp3","duration":53.998,"audioRevision":"12e20e627650","at":[0.1,5.39,12.596,16.018,21.218,25.807,28.582,32.062,36.831,42.131,45.553,51.053]},
        guided:{"file":"06-gesture-guided.mp3","duration":52.006,"audioRevision":"1a5d91d60da4","at":[0.1,5.39,12.596,16.018,21.218,25.807,28.087,31.567,36.336,41.636,44.506,50.006],"takes":["practice","clear","clear","natural"]}
      },
    },
    {
      title:"Hand over the mic",
      summary:"Take both sides of the exchange",
      file:"07-handover.mp3",
      duration:56.399,
      audioRevision:"9cde0c9c325e",
      cues:[
        {"at":0.1,"who":"Ellie","text":"Picture the microphone in your hand. Haru walks in. Greet him and give your name."},
        {"at":5.22,"who":"Ellie","text":"When he asks about Ren, turn towards your guest and introduce him."},
        {"at":9.365,"model":"intro-16"},
        {"at":11.275,"who":"Your turn","text":"Greet Haru as yourself."},
        {"at":16.375,"model":"intro-17"},
        {"at":18.445,"who":"Your turn","text":"Turn to Ren and introduce him to Haru."},
        {"at":24.445,"who":"Tom","text":"Did you introduce Ren, or did you accidentally tell Haru that you’re Ren? Let’s check your line against Emi’s."},
        {"at":31.57,"model":"intro-8"},
        {"at":33.64,"who":"Ellie","text":"One last change. You’re Ren now. You’ve just heard your name. Step up to the microphone and say hello."},
        {"at":40.119,"who":"Your turn","text":"Step up to the microphone as Ren."},
        {"at":45.319,"model":"intro-0"},
        {"at":47.149,"who":"Tom","text":"The red light comes on. You’ve got the right guest."},
        {"at":50.249,"who":"Tom","text":"Here’s the whole exchange once more, just the voices. Then it’s your turn to run the desk."}
      ],
      slides:[
        {"file":"clue.webp","alt":"Haru’s notebook reads れん. The badge beside the microphone reads エミ.","at":0},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":9.365},
        {"file":"../meet-ren/turn.webp","alt":"Ren waits for your reply.","at":18.445},
        {"file":"../meet-ren/tom.webp","alt":"Tom at the studio microphone.","at":24.445},
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":31.57},
        {"file":"../meet-ren/ellie.webp","alt":"Ellie at the studio microphone.","at":33.64},
        {"file":"../meet-ren/ren.webp","alt":"Ren at the station.","at":40.119},
        {"file":"../meet-ren/studio.webp","alt":"Ellie and Tom in the recording studio.","at":47.149}
      ],
      versions:{
        clear:{"file":"07-handover-clear.mp3","duration":57.738,"audioRevision":"c0583ba977c4","at":[0.1,5.22,9.365,11.432,16.532,18.534,24.534,31.659,34.529,41.008,46.208,48.488,51.588]},
        practice:{"file":"07-handover-practice.mp3","duration":59.435,"audioRevision":"292a5fd11da3","at":[0.1,5.22,9.365,11.811,16.911,19.184,25.184,32.309,35.731,42.21,47.41,50.185,53.285]}
      },
    },
    {
      title:"Voices only",
      summary:"Listen again without station sounds",
      file:"08-voices.mp3",
      duration:8.15,
      audioRevision:"2ebac5f3c84a",
      cues:[
        {"at":0.1,"model":"intro-16"},
        {"at":2.01,"model":"intro-17"},
        {"at":4.08,"model":"intro-8"},
        {"at":6.15,"model":"intro-0"}
      ],
      slides:[
        {"file":"interview.webp","alt":"Haru holds the microphone while Emi introduces Ren at the station.","at":0},
        {"file":"../meet-ren/emi.webp","alt":"Emi at the station.","at":4.08},
        {"file":"../meet-ren/ren.webp","alt":"Ren at the station.","at":6.15}
      ],
      versions:{
        clear:{"file":"08-voices-clear.mp3","duration":9.489,"audioRevision":"2a4cd9d33fa0","at":[0.1,2.167,4.169,7.039]},
        practice:{"file":"08-voices-practice.mp3","duration":11.186,"audioRevision":"32123f492014","at":[0.1,2.546,4.819,8.241]}
      },
    },
  ]
  const lines = arrivals.find(s=>s.id==='B01-09').lines
  for (const chapter of chapters) for (const cue of chapter.cues) {
    if (!cue.model) continue
    const line = lines.find(l=>l.clip===cue.model)
    Object.assign(cue, performances[cue.model], {
      who:cast[line.speaker].name, text:line.ja, reading:line.roman
    })
  }
  return chapters
})()
