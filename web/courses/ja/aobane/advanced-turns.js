// Separate performances of the advanced speaking turns, including the two alternate endings.
const advancedTurns = (() => {
  const that = ['あの','adjective','あの','ano','That','Points back to something both speakers saw in the scene.','Use あの before a noun and あれ on its own.']
  const pause = ['間','noun','ま','ma','Pause · timing','The silence before Mina speaks affects how her words sound.','Read 間 as ま here. 間 can also be あいだ (between).']
  const topic = ['は','particle','わ','wa','Topic marker','Listen for a comment or contrast about what comes before は.','The particle は is pronounced wa.']
  const subject = ['が','particle','が','ga','Subject marker','Identifies who or what the following description applies to.','Look just before が for the subject.']
  const object = ['を','particle','お','o','Object marker','Marks what the following action affects.','Write を and say o.']
  const link = ['の','particle','の','no','Link between nouns','The first noun gives more detail about the second.','In English the order often reverses with “of”.']
  const forWhom = ['のために','grammar','のために','no tame ni','For · for the sake of','The person before this phrase is the intended beneficiary.','Compare 誰のために (for whom) and 君のために (for you).']
  const cleared = ['空けた','verb','あけた','aketa','Made available · cleared','Removing the bag leaves the seat free for someone.','Past of 空ける. Compare 開ける (あける), to open a door.']
  const uncertain = ['分からない','verb','わからない','wakaranai','Don’t know · can’t tell','Ren draws a limit around what the evidence establishes.','The negative of 分かる. In casual speech you may hear わかんない.']
  const next = ['次の','adjective','つぎの','tsugi no','Next · following','Introduces the next item in a sequence.','次 by itself is つぎ. Add の before a noun.']
  const agree = ['ね','particle','ね','ne','Isn’t it? · seeking agreement','Leaves room for the other person to respond.','A soft ね can signal shared understanding.']
  const tell = ['よ','particle','よ','yo','Drawing attention','Signals something the listener may not have realised.','The pitch of よ can make the point sound gentle or emphatic.']
  const together = pilotWords.LA07.ja[0]
  const again = ['もう一度','adverb','もういちど','mō ichido','Again · one more time','A second conversation gives both of them time to think.','Hold the ō in もう for two beats. 一度 is いちど, once.']
  return {
    'FA01-answer':{
      ja:[
        that,pause,topic,
        ['冷たく','adjective','つめたく','tsumetaku','Coldly · distant','Ren describes the emotional impression of the silence.','冷たい becomes 冷たく before 感じる. It can also describe temperature.'],
        ['も','particle','も','mo','Also · too','Makes room for another interpretation of the same pause.','Compare 冷たく感じた (it felt cold) with 冷たくも感じた (it felt cold, too).'],
        ['感じた','verb','かんじた','kanjita','Felt · sensed','Ren reports an impression, which he may revise.','Plain past of 感じる (かんじる).'],
        ['けど','grammar','けど','kedo','But · although','The next observation points the other way.','けれども is a longer form.'],
        ['かばん','noun','かばん','kaban','Bag','Watch what happens to the bag on the chair.','You may also see カバン or 鞄.'],object,
        ['どけた','verb','どけた','doketa','Moved aside','Mina moved her bag, making room on the seat.','どける means to move something aside. どく means to move out of the way yourself.'],
        ['のを','grammar','のを','no o','The act of …','の turns the event into something Ren can observe. を marks it as the object of 見る.','Keep two beats in のを, pronounced no-o.'],
        ['見ると','grammar','みると','miru to','When I see · judging by','Ren uses a visible action to infer what Mina wanted.','見る means to see. と connects that observation with the conclusion.'],
        ['本当は','adverb','ほんとうわ','hontō wa','Really · in fact','Contrasts a possible intention with the apparent coldness.','Hold とう for two beats. The last は is pronounced wa.'],
        ['誘いたかった','verb','さそいたかった','sasoitakatta','Wanted to invite','The person Mina hoped to invite is understood from the scene.','誘う becomes 誘いたい (want to invite), then 誘いたかった in the past.'],
        ['のかも','grammar','のかも','no kamo','Maybe · it could be that','Softens Ren’s explanation of what Mina intended.','Short for のかもしれない.'],
        ['どう','adverb','どう','dō','How · what','Invites Sōta’s view without restricting his answer.','Hold どう for two beats.'],
        ['思う','verb','おもう','omou','Think','A rising tone turns どう思う into a question.','The polite version is どう思いますか.']
      ],
      en:[['That',0],' ',['pause',1],' ',['felt',5],' ',['cold',3],', ',['too',4],', ',['but',6],' ',['seeing',11],' her ',['move',9],' her ',['bag',7],' ',['aside',9],', ',['maybe',14],' she ',['really',12],' ',['wanted to invite',13],' them. ',['What',15],' do you ',['think',16],'?'],
      cuts:[[50,258],[258,421],[421,680],[742,1180],[1180,1342],[1342,1745],[1745,2080],[2545,2850],[2850,2940],[2940,3225],[3225,3480],[3480,3995],[4100,4690],[4690,5515],[5515,5920],[6410,6635],[6635,6965]]
    },
    'FA01-reply':{
      ja:[
        ['でも','phrase','でも','demo','But · still','Sōta suggests another explanation for the same action.','Use でも at the start of a reply to introduce a counterpoint.'],
        that,['席','noun','せき','seki','Seat','The seat is what Mina cleared. The object marker を is left out in speech.','席を空ける means to free up a seat.'],
        ['別の','adjective','べつの','betsu no','Another · different','Introduces a different possible recipient.','別の人 means someone else.'],
        ['人','noun','ひと','hito','Person','The identity of this other person remains open.','人 is read ひと here, にん in 三人 (さんにん, three people).'],
        forWhom,cleared,
        ['のかもしれない','grammar','のかもしれない','no kamoshirenai','Might have · perhaps','Offers a possible explanation without claiming certainty.','The past is carried by 空けた. In conversation the ending can shorten to のかも.'],tell
      ],
      en:[['But',0],' she ',['might have',7],' ',['cleared',6],' ',['that',1],' ',['seat',2],' ',['for',5],' ',['someone',4],' ',['else',3],'.'],
      cuts:[[18,570],[632,856],[856,1310],[1600,1905],[1905,2230],[2230,2690],[2690,3000],[3000,3710],[3710,3945]]
    },
    'FA01-last':{
      ja:[
        ['確かに','adverb','たしかに','tashika ni','True · certainly','Ren acknowledges Sōta’s point before giving his own qualification.','確か (たしか) means certain. 確かに can stand alone as agreement.'],
        ['誰','pronoun','だれ','dare','Who · whom','The question is who the seat was meant for.','どなた is a more respectful way to ask who.'],
        forWhom,cleared,
        ['かは','grammar','かわ','ka wa','As for the question of …','か closes the embedded question beginning with 誰. は makes that question the topic.','Read the final は as wa.'],
        uncertain,agree,
        ['直後','noun','ちょくご','chokugo','Immediately afterwards','Ren wants the very next moment in the scene.','Compare 直前 (ちょくぜん), just before.'],link,
        ['視線','noun','しせん','shisen','Gaze · line of sight','Where Mina looked could identify who she had in mind.','視 relates to sight and 線 means line.'],subject,
        ['見えれば','verb','みえれば','miereba','If we could see','The needed detail is missing from the shot.','The conditional of 見える (to be visible).'],
        ['もう少し','adverb','もうすこし','mō sukoshi','A little more','Ren suggests a modest improvement in certainty.','少し is すこし. Here もう adds “more”.'],
        ['絞れそう','verb','しぼれそう','shiboresō','Might be able to narrow down','The extra clue could reduce the number of plausible interpretations.','絞る becomes 絞れる (can narrow down). Add そう to signal likelihood.']
      ],
      en:[['True',0],'. We ',['don’t know',5],' ',['who',1],' the seat was ',['for',2],'. ',['Seeing',11],' ',['where she looked',9],' ',['next',7],' ',['might help narrow it down',13],'.'],
      cuts:[[20,815],[1380,1630],[1630,2068],[2068,2445],[2445,2668],[2668,3280],[3280,3570],[4335,4675],[4675,4810],[4810,5110],[5110,5234],[5234,5880],[6010,6530],[6530,7170]]
    },
    'FA01-alt-reply':{
      ja:[
        next,['カット','noun','カット','katto','Shot · cut','Sōta cites the next shot as evidence.','Pause for the small ッ before ト.'],
        ['で','particle','で','de','In · at','Places the action within the next shot.','The same particle marks a physical setting in 駅で (at the station).'],
        ['ミナ','name','みな','Mina','Mina · a character’s name','Mina is the person calling out.','Say み and な in two beats.'],subject,
        ['相手','noun','あいて','aite','Other person · partner','The person Mina addresses in the scene.','相手 can also mean an opponent in a game.'],link,
        ['名前','noun','なまえ','namae','Name','Hearing whose name she calls helps identify the intended listener.','名前を呼ぶ means to call someone’s name.'],object,
        ['呼んでた','verb','よんでた','yondeta','Was calling · called out','Sōta describes what Mina was doing in the next shot.','Casual 呼んでた shortens 呼んでいた, from 呼ぶ.'],tell
      ],
      en:[['In',2],' the ',['next',0],' ',['shot',1],', ',['Mina',3],' ',['called out',9],' the ',['other person',5],['’s',6],' ',['name',7],'.'],
      cuts:[[15,390],[390,698],[698,1005],[1140,1410],[1410,1610],[1610,1945],[1945,2050],[2050,2400],[2400,2495],[2495,2890],[2890,3185]]
    },
    'FA01-alt-last':{
      ja:[
        ['それなら','phrase','それなら','sore nara','In that case','Ren updates his interpretation after hearing new evidence.','なら makes the previous statement the basis of the reply.'],
        ['誘ってた','verb','さそってた','sasotteta','Was inviting','Ren now leans towards an invitation.','誘っていた contracts to 誘ってた in conversation.'],
        ['可能性','noun','かのうせい','kanōsei','Possibility · likelihood','The clause before 可能性 spells out the possibility.','可能性が高い means something is likely.'],subject,
        ['高そう','adjective','たかそう','takasō','Seems high · seems likely','Ren estimates likelihood without treating it as fact.','Drop the last い of 高い and add そう for appearance.'],
        ['だね','grammar','だね','da ne','It is, isn’t it?','Invites Sōta to share this tentative conclusion.','だ is plain. The polite version is ですね.'],
        ['ただ','adverb','ただ','tada','Still · however','Introduces the part that remains uncertain.','At the start of a sentence ただ can add a qualification.'],
        that,pause,link,
        ['理由','noun','りゆう','riyū','Reason · cause','The question concerns the reason for the silence.','Count り・ゆ・う as three beats.'],
        ['までは','grammar','までわ','made wa','As far as · even','Marks the point beyond which Ren cannot draw a conclusion.','まで sets a limit and は adds contrast.'],
        uncertain,['な','particle','な','na','Reflective ending','Ren sounds as though he is thinking aloud.','A longer なあ can deepen the reflective tone.']
      ],
      en:[['That makes',0],' an ',['invitation',1],' ',['seem likely',4],'. I ',['still',6],' ',['can’t say',12],' ',['what caused',10],' the ',['pause',8],'.'],
      cuts:[[20,755],[765,1430],[1430,1880],[1880,1990],[1990,2370],[2370,2820],[3400,3900],[4040,4290],[4290,4460],[4460,4555],[4555,4830],[4830,5230],[5230,5810],[5810,6140]]
    },
    'LA07-answer':{
      ja:[
        ...pilotWords.LA07.ja,
        ['家','noun','いえ','ie','Home · house','Aki is thinking about her workspace at home.','家 can also be read うち when referring to home.'],
        ['で','particle','で','de','At · in','Marks the place where Aki would work.','Compare 家で働く (work at home) and 家に帰る (return home).'],
        ['仕事','noun','しごと','shigoto','Work · job','仕事をする means to work.','The polite お仕事 is common when asking about someone else’s work.'],object,
        ['する','verb','する','suru','Do','仕事をする describes the place that comes next.','A plain verb can modify a noun directly.'],
        ['場所','noun','ばしょ','basho','Place · space','Aki wants a specific place to work.','しょ takes one beat.'],
        ['も','particle','も','mo','Also · too','Adds a practical issue to the question of timing.','Listen for も attached to 場所.'],
        ['考えたい','verb','かんがえたい','kangaetai','Want to consider','Aki asks for space to think about daily life.','Replace ます in 考えます with たい to express a wish.'],
        ['んだ','grammar','んだ','n da','Explanatory ending','Aki explains why she needs time.','んだ is the conversational form of のだ.']
      ],
      en:[...pilotWords.LA07.en,' I ',['also',15],' ',['want to think about',16],' ',['where',14],' I’d ',['work',11],' ',['at',10],' ',['home',9],'.'],
      cuts:[[0,456],[456,935],[935,1290],[1290,1410],[1410,1660],[1660,2100],[2300,2815],[2815,3060],[3060,3880],[4480,4710],[4710,4815],[4815,5170],[5170,5300],[5300,5460],[5460,5800],[5800,5930],[5930,6530],[6530,6880]]
    },
    'LA07-reply':{
      ja:[
        ['急がせちゃった','verb','いそがせちゃった','isogasechatta','Ended up rushing you','Ren recognises he put pressure on Aki.','急がせる means to hurry someone along. ちゃった shortens てしまった and suggests regret.'],agree,next,
        ['勤務表','noun','きんむひょう','kinmuhyō','Work roster · rota','The next roster gives them a concrete time to revisit the decision.','表 is ひょう in a schedule and おもて for the front of something.'],subject,
        ['出たら','verb','でたら','detara','When it comes out','The discussion can wait until the roster is available.','Add ら to 出た, the past form of 出る.'],again,
        ['話そう','verb','はなそう','hanasō','Let’s talk','Ren proposes another conversation.','話す becomes 話そう in the volitional form.'],
        ['か','particle','か','ka','Shall we?','Turns a proposal into an invitation to respond.','The polite version is 話しましょうか.']
      ],
      en:['I ',['rushed you',0],', ',['didn’t I',1],'? ',['Shall we',8],' ',['talk',7],' ',['again',6],' ',['once',5],' the ',['next',2],' ',['roster',3],' ',['comes out',5],'?'],
      cuts:[[32,788],[788,1240],[1680,2040],[2040,2440],[2440,2575],[2575,3120],[3180,3550],[3550,3900],[3900,4140]]
    },
    'LA07-last':{
      ja:[
        ['うん','phrase','うん','un','Yes · mm-hm','Aki accepts Ren’s suggestion in a familiar tone.','Use はい in a more formal setting.'],
        ['その時に','adverb','そのときに','sono toki ni','Then · at that time','Refers back to the time when the next roster comes out.','時 means time here and is read とき.'],
        ['お互い','pronoun','おたがい','otagai','Each other · both of us','Aki wants both daily routines considered.','お互いに often means mutually.'],link,
        ['平日','noun','へいじつ','heijitsu','Weekday · working day','They want to picture ordinary workdays together.','Compare 休日 (きゅうじつ), a day off.'],link,
        ['過ごし方','noun','すごしかた','sugoshikata','How time is spent','平日の過ごし方 describes a typical weekday routine.','Add 方 (かた) to the stem of 過ごす to express how something is done.'],object,
        ['比べて','verb','くらべて','kurabete','Compare','Aki suggests comparing routines before deciding.','The て-form of 比べる.'],
        ['みない','grammar','みない','minai','Why don’t we try …?','After a verb in the て-form, みない？ suggests trying it together.','Rising pitch makes the negative form an invitation.'],
        ['決める','verb','きめる','kimeru','Decide','The decision is whether and when to move in together.','Compare 決まる, when something is settled.'],
        ['のは','grammar','のわ','no wa','As for doing …','の makes deciding the topic marked by は.','Say no wa.'],
        ['その後','noun','そのあと','sono ato','Afterwards','The decision can come after comparing their days.','その後 can also be read そのご, often in narration.'],
        ['でもいい','grammar','でもいい','demo ii','Would be fine · can wait','Aki makes waiting an acceptable option.','After a time expression, でもいい allows that timing.'],
        ['と思う','grammar','とおもう','to omou','I think','Presents this as Aki’s own view.','と marks what she thinks.']
      ],
      en:[['Yes',0],'. ',['Why don’t we',9],' ',['compare',8],' ',['our',2],' ',['usual',6],' ',['weekdays',4],' ',['then',1],'? ',['I think',14],' we ',['can',13],' ',['decide',10],' ',['afterwards',12],'.'],
      cuts:[[22,518],[885,1650],[1978,2350],[2350,2480],[2480,3020],[3020,3110],[3110,3690],[3690,3830],[3875,4215],[4215,4660],[5145,5495],[5495,5830],[5830,6270],[6270,6610],[6610,7115]]
    },
    'LA07-alt-reply':{
      ja:[
        ['そっか','phrase','そっか','sokka','I see · oh','Ren takes in what Aki has said before drawing a conclusion.','A casual form of そうか. Pause for the small っ.'],
        ['じゃあ','phrase','じゃあ','jā','Then · in that case','Introduces Ren’s interpretation.','A conversational form of では.'],together,
        ['暮らす','verb','くらす','kurasu','Live · lead a life','一緒に暮らす describes the topic of moving in together.','暮らす focuses on daily life. 住む often focuses on residence.'],
        ['話','noun','はなし','hanashi','Discussion · topic','The verb before 話 tells us what the discussion is about.','Compare 話す (はなす), to talk.'],topic,
        ['もう','adverb','もう','mō','Anymore · any longer','With a negative, もう can suggest stopping for good.','With an affirmative verb, もう can mean already.'],
        ['しない','verb','しない','shinai','Don’t do · refrain from','Ren wonders about no longer bringing up the subject.','The negative of する. 話をする means to talk.'],
        ['ほうがいい','grammar','ほうがいい','hō ga ii','It would be better to','After しない this suggests avoiding the topic.','Compare したほうがいい (better to do it).'],
        ['のかな','grammar','のかな','no kana','I wonder whether','Ren voices a doubt that Aki can correct.','かな sounds like thinking aloud.']
      ],
      en:[['I see',0],'. ',['Then',1],', ',['I wonder if',9],' ',['we should',8],' ',['stop',7],' ',['talking about',4],' ',['living',3],' ',['together',2],'.'],
      cuts:[[5,880],[1210,1870],[2080,2520],[2520,2810],[2810,3120],[3120,3550],[3750,3970],[3970,4315],[4315,4835],[4835,5325]]
    },
    'LA07-alt-last':{
      ja:[
        ['話したくない','verb','はなしたくない','hanashitakunai','Don’t want to talk','Aki repeats the impression she is about to correct. Listen through the next phrase.','話したい changes to 話したくない in the negative.'],
        ['わけじゃない','grammar','わけじゃない','wake ja nai','That’s not what I mean','Aki rejects the idea that she wants to stop talking. English uses an emphatic “do”.','A conversational form of わけではない.'],tell,
        ['今','noun','いま','ima','Now · for now','Aki limits her uncertainty to the present.','今 is いま here. In 今回 (こんかい, this time) it is こん.'],topic,
        ['日','noun','ひ','hi','Day · date','The day they would move in together.','Here 日 is ひ. In 日曜 it starts the word with にち.'],object,
        ['決められない','verb','きめられない','kimerarenai','Can’t decide · can’t set','Aki cannot yet commit to a date.','The negative potential of 決める.'],
        ['だけ','particle','だけ','dake','Just · only','Limits the difficulty to setting a date.','After a verb, だけ limits the whole preceding statement.'],
        ['日曜','noun','にちよう','nichiyō','Sunday','Aki suggests a concrete time to talk again.','The full name of the day is 日曜日 (にちようび).'],
        ['に','particle','に','ni','On · at','Marks Sunday as the proposed time.','Place に after a specific day.'],again,
        ['話せる','verb','はなせる','hanaseru','Can talk','A rising tone asks whether Ren is available to talk.','The potential form of 話す. Compare 話せますか, a polite question.']
      ],
      en:['I ',['do',1],' ',['want to talk',0],' about it. I ',['just',8],' ',['can’t set',7],' a ',['date',5],' ',['yet',3],'. ',['Can',12],' we ',['talk',12],' ',['again',11],' ',['on',10],' ',['Sunday',9],'?'],
      cuts:[[20,792],[792,1420],[1420,1705],[2100,2315],[2315,2480],[2480,2675],[2675,2750],[2750,3530],[3530,3940],[4515,4890],[4890,5050],[5050,5490],[5490,6140]]
    }
  }
})()
