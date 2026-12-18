// Every term doubles as a recall prompt. Keep the listener or the situation in
// the English cue when delivery changes what the same sound might mean.
foundationSheets.push(
  {
    id:'fillers', group:8, title:'Filler words and pauses',
    intro:'Hold the floor while you look for a word. Leave a little silence after the filler, then finish the thought.',
    point:'At the ticket desk, あのう can open a question. Once you have the clerk’s attention, ええと buys thinking time. Try the same exchange with a quiet pause instead.',
    rows:[
      ['あのう、すみません。','あのう、すみません。','Um, excuse me. Get a stranger’s attention.','anō, sumimasen.'],
      ['ええと……','ええと……','Let me think… You are looking for a detail.','ēto…'],
      ['えっと、何時だっけ。','えっと、なんじだっけ。','Um, what time was it again? Ask a friend.','etto, nanji dakke?'],
      ['そうですね……','そうですね……','Well, let me see… Consider a suggestion before answering politely.','sō desu ne…'],
      ['うーん……','うーん……','Hmm… Weigh up a choice with a friend.','ūn…'],
      ['その……','その……','Well… Hesitate before a delicate explanation.','sono…'],
      ['なんというか','なんというか','How shall I put it? Look for the right description.','nan to iu ka'],
      ['なんかね','なんかね','It’s kind of… Introduce a vague impression to a friend.','nanka ne'],
      ['まあ、いいか。','まあ、いいか。','Oh well, that’ll do. Let something small go.','mā, ii ka.'],
      ['ちょっと待ってください。','ちょっとまってください。','Please give me a moment. Ask for a longer pause.','chotto matte kudasai.']
    ],
    example:['ええと、次は何番線ですか。','ええと、つぎはなんばんせんですか。','Um, which platform is the next one on?','ēto, tsugi wa nanbansen desu ka?'],
    tip:'On a business call, say 少々お待ちください if you need to look something up. A string of fillers can leave the caller unsure whether you are still there.'
  },
  {
    id:'aizuchi', group:8, title:'Active listening · あいづち',
    intro:'Show that you are following someone’s story with a short response called an aizuchi (相づち).',
    point:'Let Ren finish one thought. Give a small うん in the gap and let him continue. With a new business contact, try はい or ええ. Listen to the next turn before deciding whether a response meant agreement.',
    rows:[
      ['うん。','うん。','Mm-hm. Listen to a friend.','un.'],
      ['うんうん。','うんうん。','Mm, go on. Encourage a friend to continue.','un un.'],
      ['はい。','はい。','Yes, I’m following. Acknowledge a caller politely.','hai.'],
      ['ええ。','ええ。','Mm, yes. Follow a polite conversation.','ē.'],
      ['そうなんだ。','そうなんだ。','Oh, I see. Take in news from a friend.','sō nan da.'],
      ['そうなんですね。','そうなんですね。','Oh, I see. Acknowledge new information politely.','sō nan desu ne.'],
      ['へえ、そうなんだ。','へえ、そうなんだ。','Oh, really! Show interest in a friend’s discovery.','hē, sō nan da.'],
      ['そっか。','そっか。','Ah, I see. A friend has explained why.','sokka.'],
      ['それで？','それで？','And then? Invite the next part of a friend’s story.','sorede?'],
      ['それは大変でしたね。','それはたいへんでしたね。','That must have been tough. Respond sympathetically and politely.','sore wa taihen deshita ne.'],
      ['よかったね。','よかったね。','I’m glad to hear that. Celebrate a friend’s good news.','yokatta ne.'],
      ['続きを聞かせて。','つづきをきかせて。','Tell me the rest. Give the floor back to a friend.','tsuzuki o kikasete.']
    ],
    example:['うん。……それで、どうなったの？','うん。……それで、どうなったの？','Mm-hm. …So what happened next?','un. …sorede, dō natta no?'],
    tip:'During a negotiation, check the actual decision separately. The owner’s はい while you explain a trial may simply mean “I’m listening”.'
  },
  {
    id:'interjections', group:8, title:'Interjections and reactions',
    intro:'Hear the little sounds that mark surprise, relief, confusion or a sudden discovery.',
    point:'Nao spots the last seat and says あっ. Sōta misses what she said and answers えっ？ Listen for what each person does next. The same short sound can express several reactions.',
    rows:[
      ['あっ！','あっ！','Oh! Suddenly spot something.','a!'],
      ['えっ？','えっ？','Huh? React to something unexpected.','e?'],
      ['あれ？','あれ？','That’s odd. Something is missing.','are?'],
      ['おお！','おお！','Whoa! Admire a play.','ō!'],
      ['わあ！','わあ！','Wow! Enjoy the view.','wā!'],
      ['やった！','やった！','Yes! Celebrate winning with friends.','yatta!'],
      ['しまった！','しまった！','Oh no! Realise you made a mistake.','shimatta!'],
      ['よし！','よし！','Right! Get ready to act.','yoshi!'],
      ['ああ、よかった。','ああ、よかった。','Oh, thank goodness. Feel relieved.','ā, yokatta.'],
      ['まさか！','まさか！','No way! Express disbelief.','masaka!'],
      ['おっと。','おっと。','Oops! Catch yourself just in time.','otto.'],
      ['ええっ、本当に？','ええっ、ほんとうに？','What, really? React to a friend’s surprising news.','ē, hontō ni?']
    ],
    example:['あれ？　切符がない。','あれ？ きっぷがない。','Hang on. My ticket’s gone.','are? kippu ga nai.'],
    tip:'An abrupt えっ？ may sound blunt on a business call. If you missed a word, try すみません、もう一度お願いします。'
  },
  {
    id:'onomatopoeia', group:8, title:'Onomatopoeia · オノマトペ',
    intro:'Picture a rainy day in Aobane. Start with sounds you can hear, then explore words for motion, texture and feelings.',
    point:'擬音語 (ぎおんご) imitate sounds, including the rattle of a window. Animal and human voices are often grouped as 擬声語 (ぎせいご). 擬態語 (ぎたいご) can describe a state even when nothing makes a noise.',
    rows:[
      ['ぽつぽつ','ぽつぽつ','Rain falling a drop at a time','potsupotsu'],
      ['しとしと','しとしと','Rain falling softly and steadily','shitoshito'],
      ['ざあざあ','ざあざあ','Rain pouring down noisily','zāzā'],
      ['ごろごろ','ごろごろ','Thunder rumbling in the distance','gorogoro'],
      ['がたがた','がたがた','A window rattling in the wind','gatagata'],
      ['とんとん','とんとん','A light repeated knock at the door','tonton'],
      ['ぴんぽーん','ぴんぽーん','A doorbell going ding-dong','pinpōn'],
      ['ぱちぱち','ぱちぱち','Hands clapping in the audience','pachipachi'],
      ['わんわん','わんわん','A dog barking','wanwan'],
      ['にゃーにゃー','にゃーにゃー','A cat meowing repeatedly','nyānyā'],
      ['げらげら笑う','げらげらわらう','Laugh out loud and heartily','geragera warau'],
      ['がちゃんと閉まる','がちゃんとしまる','Shut with a clunk','gachan to shimaru'],
      ['雪がしんしんと降る','ゆきがしんしんとふる','Snow falling quietly and steadily','yuki ga shinshin to furu']
    ],
    example:['雨がざあざあ降っています。','あめがざあざあふっています。','It’s pouring with rain.','ame ga zāzā futte imasu.'],
    tip:'Try changing ざあざあ to しとしと. Picture how the scene changes. In manga you may see the very same word written ザーザー.'
  },
  {
    id:'mimetics', group:8, title:'Mimetic words · motion and texture',
    intro:'Describe snow under a board, a crowded bus or the way someone moves. No actual sound is needed.',
    point:'Learn the word with the verb or ending it likes. Compare ふわふわの雪 (fluffy snow), 道がつるつるだ (the road is slick) and すいすい滑る (glide along effortlessly).',
    rows:[
      ['ふわふわの雪','ふわふわのゆき','Light, fluffy snow','fuwafuwa no yuki'],
      ['道がつるつるです。','みちがつるつるです。','The road is slippery.','michi ga tsurutsuru desu.'],
      ['雪がさらさらです。','ゆきがさらさらです。','The snow is dry and powdery.','yuki ga sarasara desu.'],
      ['手袋がびしょびしょだ。','てぶくろがびしょびしょだ。','My gloves are soaking wet.','tebukuro ga bishobisho da.'],
      ['靴がぴったりだ。','くつがぴったりだ。','The shoes fit perfectly.','kutsu ga pittari da.'],
      ['バスがぎゅうぎゅうだ。','ばすがぎゅうぎゅうだ。','The bus is packed tight.','basu ga gyūgyū da.'],
      ['すいすい滑る','すいすいすべる','Glide along effortlessly','suisui suberu'],
      ['のろのろ進む','のろのろすすむ','Crawl along slowly in traffic','noronoro susumu'],
      ['きょろきょろする','きょろきょろする','Look around restlessly','kyorokyoro suru'],
      ['きらきら光る','きらきらひかる','Sparkle in the light','kirakira hikaru'],
      ['かちかちに凍る','かちかちにこおる','Freeze rock solid','kachikachi ni kōru'],
      ['家でごろごろする','いえでごろごろする','Laze around at home','ie de gorogoro suru']
    ],
    example:['ふわふわの雪に飛び込んだ。','ふわふわのゆきにとびこんだ。','I jumped into the fluffy snow.','fuwafuwa no yuki ni tobikonda.'],
    tip:'雷がごろごろ means thunder is rumbling. 家でごろごろ describes lazing around at home. Let the words around it guide your interpretation.'
  },
  {
    id:'feelings-sounds', group:8, title:'Mimetic words · feelings and sensations',
    intro:'Tell Aki what you felt before your first date, or describe the kind of pain you feel at a clinic.',
    point:'Try どきどきする with an exciting story and again with a frightening one. A racing heart fits both. Words for inner states are sometimes called 擬情語 (ぎじょうご).',
    rows:[
      ['どきどきする','どきどきする','Feel your heart pounding','dokidoki suru'],
      ['わくわくする','わくわくする','Feel excited about what is coming','wakuwaku suru'],
      ['そわそわする','そわそわする','Feel restless while waiting','sowasowa suru'],
      ['もやもやする','もやもやする','Feel unsettled without knowing quite why','moyamoya suru'],
      ['いらいらする','いらいらする','Feel increasingly irritated','iraira suru'],
      ['ほっとする','ほっとする','Feel a wave of relief','hotto suru'],
      ['にこにこしている','にこにこしている','Be smiling cheerfully','nikoniko shite iru'],
      ['びくっとする','びくっとする','Flinch suddenly in surprise','bikutto suru'],
      ['頭がずきずきする。','あたまがずきずきする。','My head is throbbing.','atama ga zukizuki suru.'],
      ['喉がひりひりする。','のどがひりひりする。','My throat stings.','nodo ga hirihiri suru.'],
      ['お腹がぺこぺこだ。','おなかがぺこぺこだ。','I’m starving.','onaka ga pekopeko da.'],
      ['もうへとへとです。','もうへとへとです。','I’m completely exhausted.','mō hetoheto desu.']
    ],
    example:['会う前は、ずっとどきどきしてた。','あうまえは、ずっとどきどきしてた。','My heart was racing the whole time before we met.','au mae wa, zutto dokidoki shiteta.'],
    tip:'Keep どきどき and vary the ending. Tell a friend どきどきしてた or say どきどきしていました in polite conversation.'
  },
  {
    id:'speech-endings', group:8, title:'Plain and polite endings',
    intro:'Keep the speaker, time and meaning steady. Change who is listening.',
    point:'Ren asks a new fan 何話まで見ましたか。 With Nao he might ask 何話まで見た？ Watch the ending. Keep the past tense and let the question rise.',
    rows:[
      ['もう見た？','もうみた？','Have you seen it yet? Ask a friend.','mō mita?'],
      ['もう見ましたか。','もうみましたか。','Have you seen it yet? Ask a new fan politely.','mō mimashita ka?'],
      ['まだ見てない。','まだみてない。','I haven’t seen it yet. Answer a friend.','mada mite nai.'],
      ['まだ見ていません。','まだみていません。','I haven’t seen it yet. Answer a new fan politely.','mada mite imasen.'],
      ['明日、行く？','あした、いく？','Going tomorrow? Ask a teammate.','ashita, iku?'],
      ['明日、行きますか。','あした、いきますか。','Are you going tomorrow? Ask a new member.','ashita, ikimasu ka?'],
      ['今日は行けない。','きょうはいけない。','I can’t go today. Tell a friend.','kyō wa ikenai.'],
      ['今日は行けません。','きょうはいけません。','I can’t go today. Tell a colleague politely.','kyō wa ikemasen.']
    ],
    example:['何話まで見た？','なんわまでみた？','Which episode are you up to? Ask a friend.','nanwa made mita?'],
    tip:'Plain forms also appear inside polite sentences. In 昨日見た映画です, 見た describes 映画. The sentence still ends politely with です.'
  },
  {
    id:'familiarity', group:8, title:'Names and growing familiarity',
    intro:'Listen for how Ren and Aki address each other as they get closer.',
    point:'When Aki asks what to call him, Ren starts with レンでいいですよ。 He then asks あきって呼んでもいい？ Listen for how Aki responds before drawing a conclusion about their relationship.',
    rows:[
      ['何とお呼びすればいいですか。','なんとおよびすればいいですか。','What should I call you? Ask respectfully.','nan to o-yobi sureba ii desu ka?'],
      ['レンさん','れんさん','Ren, with the everyday さん suffix','Ren-san'],
      ['森様','もりさま','Mori, as the addressee of a formal letter','Mori-sama'],
      ['鈴木先生','すずきせんせい','Address your teacher Suzuki by title','Suzuki-sensei'],
      ['レンでいいですよ。','れんでいいですよ。','Just Ren is fine. Reassure someone politely.','Ren de ii desu yo.'],
      ['あきって呼んでもいいですか。','あきってよんでもいいですか。','May I call you Aki? Ask politely.','Aki tte yonde mo ii desu ka?'],
      ['あきって呼んでもいい？','あきってよんでもいい？','Can I call you Aki? Ask more familiarly.','Aki tte yonde mo ii?'],
      ['敬語じゃなくてもいいよ。','けいごじゃなくてもいいよ。','You can talk casually with me.','keigo ja nakute mo ii yo.'],
      ['今までどおりでお願いします。','いままでどおりでおねがいします。','Please keep using the name or style you’ve been using.','ima made dōri de onegai shimasu.']
    ],
    example:['うん。……レン。','うん。……れん。','Sure. …Ren. Aki tries his name without さん.','un. …Ren.'],
    tip:'A preferred name and an invitation to speak casually are separate choices. Keep さん when unsure and let the other person set their own pace.'
  },
  {
    id:'respectful', group:8, title:'Respectful language · 尊敬語',
    intro:'Identify who is performing the action before choosing the verb.',
    point:'When you ask whether Mori has seen the map, Mori does the looking. ご覧になる shows respect for the person who looks. Use 拝見する when you look at a map Mori has sent you.',
    rows:[
      ['ご覧になりますか。','ごらんになりますか。','Would you like to take a look? Ask a guest.','goran ni narimasu ka?'],
      ['もうご覧になりましたか。','もうごらんになりましたか。','Have you seen it already? Ask a guest respectfully.','mō goran ni narimashita ka?'],
      ['森さんはいらっしゃいますか。','もりさんはいらっしゃいますか。','Is Mori there? Ask their colleague.','Mori-san wa irasshaimasu ka?'],
      ['何時にお帰りになりますか。','なんじにおかえりになりますか。','What time will you head home? Ask a visitor.','nanji ni o-kaeri ni narimasu ka?'],
      ['何とおっしゃいましたか。','なんとおっしゃいましたか。','What did they say? Refer to the speaker respectfully.','nan to osshaimashita ka?'],
      ['何になさいますか。','なにになさいますか。','What will you have? Take a guest’s order.','nani ni nasaimasu ka?'],
      ['こちらで召し上がりますか。','こちらでめしあがりますか。','Will you be eating here? Ask a customer.','kochira de meshiagarimasu ka?'],
      ['ご存じですか。','ごぞんじですか。','Are you familiar with it? Ask respectfully.','gozonji desu ka?']
    ],
    example:['先ほどの地図はご覧になりましたか。','さきほどのちずはごらんになりましたか。','Have you seen the map from earlier? Ask the lodge owner.','sakihodo no chizu wa goran ni narimashita ka?'],
    tip:'ます marks a polite ending. The vocabulary inside ご覧になります also shows respect for the person looking. A single sentence can do both.'
  },
  {
    id:'humble', group:8, title:'Humble language · 謙譲語',
    intro:'Talk about actions on your side of a business relationship.',
    point:'For a visit to Mori’s lodge, 伺う presents your visit respectfully towards your host. In an introduction, 申す is a formal way to give your own name. Pay attention to whose action you are describing.',
    rows:[
      ['小野と申します。','おのともうします。','Introduce yourself formally as Ono.','Ono to mōshimasu.'],
      ['明日、伺います。','あした、うかがいます。','I’ll visit you tomorrow. Address the host.','ashita, ukagaimasu.'],
      ['一点、伺ってもよろしいですか。','いってん、うかがってもよろしいですか。','May I ask one question? Ask a client.','itten, ukagatte mo yoroshii desu ka?'],
      ['資料を拝見しました。','しりょうをはいけんしました。','I looked through the material you sent.','shiryō o haiken shimashita.'],
      ['お会いできてうれしいです。','おあいできてうれしいです。','I’m glad to meet you. Address a guest respectfully.','o-ai dekite ureshii desu.'],
      ['駅までご案内します。','えきまでごあんないします。','I’ll show you the way to the station.','eki made go-annai shimasu.'],
      ['こちらからご連絡いたします。','こちらからごれんらくいたします。','We’ll get in touch with you. Make a formal commitment.','kochira kara go-renraku itashimasu.'],
      ['お時間をいただけますか。','おじかんをいただけますか。','Could I have a little of your time?','o-jikan o itadakemasu ka?']
    ],
    example:['送ってくださった地図を拝見しました。','おくってくださったちずをはいけんしました。','I looked at the map you kindly sent me.','okutte kudasatta chizu o haiken shimashita.'],
    tip:'In the example, the partner sent the map and you looked at it. Listen for くださった and 拝見しました in the same sentence.'
  },
  {
    id:'workplace', group:8, title:'Business calls and introductions',
    intro:'Distinguish people on your team from the people you are speaking to.',
    point:'Inside the lodge you might address your manager as 森部長. On the phone to a customer, introduce your own manager as 部長の森. A change of audience can change a title.',
    rows:[
      ['お世話になっております。','おせわになっております。','Greet an existing business contact courteously.','o-sewa ni natte orimasu.'],
      ['今、お時間よろしいでしょうか。','いま、おじかんよろしいでしょうか。','Check whether the person you’ve called has time to talk.','ima, o-jikan yoroshii deshō ka?'],
      ['少々お待ちください。','しょうしょうおまちください。','Please hold for a moment.','shōshō o-machi kudasai.'],
      ['部長の森に代わります。','ぶちょうのもりにかわります。','I’ll put you through to our manager Mori.','buchō no Mori ni kawarimasu.'],
      ['森はただいま席を外しております。','もりはただいませきをはずしております。','Tell a customer that your colleague Mori is away from the desk.','Mori wa tadaima seki o hazushite orimasu.'],
      ['折り返しお電話いたします。','おりかえしおでんわいたします。','I’ll call you back. Make a formal promise.','orikaeshi o-denwa itashimasu.'],
      ['承知しました。','しょうちしました。','Understood. Accept a work request.','shōchi shimashita.'],
      ['確認してからお返事します。','かくにんしてからおへんじします。','I’ll check before answering. Keep the decision open.','kakunin shite kara o-henji shimasu.']
    ],
    example:['お忙しいところ、恐れ入ります。','おいそがしいところ、おそれいります。','Thank you for taking time when you’re busy. Open a request.','o-isogashii tokoro, osoreirimasu.'],
    tip:'If you still need to check a condition, say so. A listener may hear 承知しました as acceptance of the request.'
  },
  {
    id:'softening', group:8, title:'Invitations, requests and refusals',
    intro:'Change the pressure of a request without losing the point.',
    point:'Aki can say 土曜はちょっと…… and suggest Sunday to show she still wants to meet. In a negotiation, spell out which part you must decline so the other person can plan.',
    rows:[
      ['お茶しない？','おちゃしない？','Fancy tea? Ask a friend.','ocha shinai?'],
      ['よかったら、お茶しませんか。','よかったら、おちゃしませんか。','Would you like tea if you’re free? Invite someone politely.','yokattara, ocha shimasen ka?'],
      ['ちょっと手伝ってくれる？','ちょっとてつだってくれる？','Could you help me a bit? Ask a friend.','chotto tetsudatte kureru?'],
      ['手伝っていただけますか。','てつだっていただけますか。','Could I ask for your help? Ask formally.','tetsudatte itadakemasu ka?'],
      ['土曜はちょっと……。','どようはちょっと……。','Saturday is a little difficult… Signal a scheduling problem.','doyō wa chotto…'],
      ['日曜の午後はどうですか。','にちようのごごはどうですか。','How about Sunday afternoon? Suggest another time.','nichiyō no gogo wa dō desu ka?'],
      ['今回は見送ります。','こんかいはみおくります。','We’ll pass this time. Decline clearly.','konkai wa miokurimasu.'],
      ['その条件ではお受けできません。','そのじょうけんではおうけできません。','We can’t accept those terms. Set a clear limit.','sono jōken de wa o-uke dekimasen.']
    ],
    example:['申し訳ありませんが、今回は見送ります。','もうしわけありませんが、こんかいはみおくります。','I’m sorry, but we’ll pass this time.','mōshiwake arimasen ga, konkai wa miokurimasu.'],
    tip:'A pause can signal hesitation. Leave room for the speaker to finish before offering another date or changing the terms.'
  },
  {
    id:'character-voice', group:8, title:'Anime dialogue and everyday speech',
    intro:'Recognise a dramatic line and decide whether you would want to use it yourself.',
    point:'Compare a captain shouting 待て！ with a teammate asking ちょっと待って。 The relationship, urgency and delivery matter. Learn to recognise strong commands before trying them yourself.',
    rows:[
      ['待て！','まて！','Stop! Recognise a forceful command.','mate!'],
      ['ちょっと待って。','ちょっとまって。','Hang on a moment. Ask a friend.','chotto matte.'],
      ['少し待ってください。','すこしまってください。','Please wait a little. Ask politely.','sukoshi matte kudasai.'],
      ['行くぞ！','いくぞ！','Let’s go! Recognise a forceful rallying call.','iku zo!'],
      ['行こう！','いこう！','Let’s go! Invite a friend.','ikō!'],
      ['行きましょう。','いきましょう。','Let’s go. Invite the group politely.','ikimashō.'],
      ['任せろ！','まかせろ！','Leave it to me! Recognise a commanding tone.','makasero!'],
      ['任せて。','まかせて。','Leave it to me. Reassure a friend.','makasete.']
    ],
    example:['来れば？','くれば？','Why don’t you come? Listen for warmth or distance.','kureba?'],
    tip:'With 来れば？, a pause and the gesture of making space on a seat can change how you hear the invitation. Check the scene before labelling the speaker rude.'
  }
)

// A listening pause in each guide. The learner can replay the cue before
// revealing the key, independently of scored practice or the review queue.
const conversationCues = {
  fillers:{
    line:'ええと……四時のバスです。',reading:'ええと……よじのばすです。',
    question:'Has the speaker finished at ええと？',
    detail:'Give them time. After the pause they remember which bus it was, the four o’clock one.'
  },
  aizuchi:{
    clip:'LA07-3-ren',
    question:'Aki says she needs more time. Does Ren’s そっか settle the moving date?',
    detail:'Ren takes in what she said. He realises his return date had started to sound like their deadline. They still need to decide together.'
  },
  interjections:{
    clip:'LB01-listen',
    question:'Which little sound marks the moment the speaker spots the bus?',
    detail:'あ signals a discovery. The speaker was offering a seat, then suddenly notices the bus arriving.'
  },
  onomatopoeia:{
    line:'さっきはぽつぽつ。今はざあざあです。',reading:'さっきはぽつぽつ。いまはざあざあです。',
    question:'Are there more raindrops now, or fewer?',
    detail:'A few scattered drops have turned into a downpour. Try swapping the two sound words to tell someone the rain is easing.'
  },
  mimetics:{
    line:'昨日はふわふわだったのに、今日はかちかちだ。',reading:'きのうはふわふわだったのに、きょうはかちかちだ。',
    question:'Which day had the softer snow?',
    detail:'Yesterday it was fluffy. Today it is rock hard. Listen for のに between the two conditions to hear the surprise.'
  },
  'feelings-sounds':{
    line:'名前を呼ばれて、どきどきした。でも、顔を見てほっとした。',reading:'なまえをよばれて、どきどきした。でも、かおをみてほっとした。',
    question:'What changes when the speaker sees the other person’s face?',
    detail:'First comes a racing heart, then relief. Listen for でも before the change.'
  },
  politeness:{
    clip:'FB02-phrase',
    question:'Does Ren know this fan well? What clue do you hear?',
    detail:'Ren uses 見ましたか with a new fan. He might ask a friend 見た？ The ending is a clue to the situation, never proof by itself.'
  },
  softening:{
    clip:'SB02-listen',
    question:'Has the owner turned down the whole meeting?',
    detail:'Mori hesitates about right now, then offers around ten tomorrow morning. Leave room for that second thought.'
  }
}
