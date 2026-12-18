// Word times are local to each cast recording, in milliseconds.
const coreTurns = (() => {
  const platform = ['３番線','noun','さんばんせん','sanbansen','Platform 3 · track 3',
    'This is the new platform for the Kanazawa train.','Give each ん a beat in さ・ん・ば・ん・せ・ん.']
  const five = ['５分','noun','ごふん','gofun','Five minutes',
    'The remaining time is short. English puts the number before “left”.','分 is ふん after five but ぷん after ten, as in じゅっぷん.']
  const remaining = ['あと','adverb','あと','ato','Left · remaining',
    'Count from now until departure.','Compare あと５分 (five minutes left) with ５分後 (ごふんご, five minutes later).']
  const confirm = ['ですね','grammar','ですね','desu ne','Right · is that so?',
    'Haru repeats the detail to check it with the attendant.','ね invites confirmation. Keep it light after です.']
  const polite = ['です','grammar','です','desu','Is · are · polite ending',
    'A number followed by です gives a short, courteous answer.','The final u often sounds faint.']
  const friday = ['金曜','noun','きんよう','kin’yō','Friday',
    'Emi repeats the day the dispatcher needs the passenger count.','Short for 金曜日 (きんようび). Give ん its own beat.']
  const by = ['までに','particle','までに','made ni','By · no later than',
    'The count can arrive earlier than the deadline.','Compare まで (until) with までに (by).']
  const count = ['人数','noun','にんずう','ninzū','Headcount · number of people',
    'Here Emi means the number of passengers needing a ride.','数 (すう, number) becomes ずう in 人数.']
  const object = ['を','particle','お','o','Object marker',
    'The noun before を is what the action affects.','Write を and say o. It can run into the following お.']
  const sunday = ['日曜','noun','にちよう','nichiyō','Sunday',
    'Sunday is still a possible day for the late bus.','Short for 日曜日 (にちようび). Hold the long ō at the end.']
  const only = ['だけ','particle','だけ','dake','Only · just',
    'Restricts the proposed service to Sunday.','日曜だけ is a conversational alternative to 日曜のみ.']
  const could = ['いただけますか','grammar','いただけますか','itadakemasu ka','Could you …?',
    'Emi asks the dispatcher for a favour in a courteous way.','Use ご plus a word like 検討 or 連絡 before this request.']
  return {
    'second-driver':{
      ja:['yes',
        ['そう','adverb','そう','sō','So · that way','The driver agrees with Ren’s understanding.','Hold the long ō in そう.'],
        ['です','grammar','です','desu','Polite ending','そうです confirms that Ren is right.','そうですか can ask “Is that so?”'],
        ['あおばね','name','あおばね','Aobane','Aobane · the town','The driver names the destination.','Look for 青羽 on the sign.'],
        ['まで','particle','まで','made','To · as far as','Marks how far the bus goes.','Compare から (from) and まで (to).'],
        ['行きます','verb','いきます','ikimasu','Go · travel','The driver is talking about the route of this bus.','行く (いく) means to go. On a sign 行き can be ゆき.'],
        ['よ','particle','よ','yo','Giving information','Reassures Ren that he has found the right bus.','A gentle よ draws attention to the answer.']
      ],
      en:[['Yes',0],', that',['’s',2],' ',['right',1],'. This bus ',['goes',5],' ',['to',4],' ',['Aobane',3],'.'],
      cuts:[[30,430],[470,685],[685,990],[1600,2050],[2050,2230],[2230,2610],[2610,2850]]
    },
    'I05-answer':{
      ja:[
        ['金沢','name','かなざわ','Kanazawa','Kanazawa · a city','Haru repeats the destination to identify the train.','Listen for ざ in かなざわ.'],
        ['行き','noun','ゆき','yuki','Bound for','The destination comes first on a train sign.','You may also hear いき.'],
        ['は','particle','わ','wa','Topic marker','Haru wants to check the service to Kanazawa.','Say wa after 行き.'],
        platform,
        ['に','particle','に','ni','To · new location','Marks the new platform.','The old platform would take から.'],
        ['変わった','verb','かわった','kawatta','Has changed','Haru checks whether the change has taken effect.','The plain past of 変わる. Hold a beat for っ.'],
        ['ということ','grammar','ということ','to iu koto','That means …','Haru restates what the announcement seemed to mean.','Friends may shorten this to ってこと.'],
        ['ですか','grammar','ですか','desu ka','Is that right?','Turns Haru’s interpretation into a polite question.','Listen for the final か after です.']
      ],
      en:[['Do you mean',6],' the train ',['for',1],' ',['Kanazawa',0],' ',['has moved',5],' ',['to',4],' ',['platform 3',3],'?'],
      cuts:[[50,520],[520,800],[800,1110],[1210,1910],[1910,2050],[2050,2540],[2540,2880],[2880,3320]]
    },
    attendant:{
      ja:['yes',platform,polite,
        ['発車','noun','はっしゃ','hassha','Departure','The train will leave soon.','Count は・っ・しゃ. 発車する means to depart.'],
        ['まで','particle','まで','made','Until','Marks departure as the endpoint.','The time remaining comes after まで.'],
        remaining,five,polite
      ],
      en:[['Yes',0],'. It',['’s',2],' ',['platform 3',1],'. There ',['are',7],' ',['five minutes',6],' ',['left',5],' ',['until',4],' ',['departure',3],'.'],
      cuts:[[20,360],[590,1220],[1220,1490],[2010,2300],[2300,2610],[2730,2980],[2980,3350],[3350,3600]]
    },
    'I05-last':{
      ja:[platform,confirm,remaining,five,confirm,'thanks','polite'],
      en:[['Platform 3',0],', ',['right',1],'. ',['Five minutes',3],' ',['left',2],'. ',['Thank you',5],'.'],
      cuts:[[20,650],[650,1030],[1570,1920],[1920,2300],[2300,2660],[3310,3700],[3700,4220]]
    },
    'A07-answer':{
      ja:[
        ['片付け','noun','かたづけ','katazuke','Tidying up · clean-up','Emi means the work after the café closes.','The verb is 片付ける (かたづける).'],
        ['が','particle','が','ga','Subject marker','Marks what comes to an end.','Keep 片付けが together.'],
        ['終わる','verb','おわる','owaru','Finish · end','The clean-up ends before staff can leave.','終わる describes something ending. 終える means to finish something.'],
        ['頃','noun','ころ','koro','Around the time','After a verb, 頃 gives an approximate time.','After a clock time it often sounds like ごろ.'],
        ['には','particle','にわ','ni wa','By · at that point','Emi highlights the time by which the bus has left.','Pronounce は as wa here.'],
        ['通常','noun','つうじょう','tsūjō','Usual · regular','Emi contrasts the regular timetable with the trial.','Hold both long vowels, つう・じょう.'],
        ['の','particle','の','no','Links two nouns','Connects 通常 to the scheduled service.','通常の便 means the regular service.'],
        ['便','noun','びん','bin','Service · departure','Here the service is a bus.','便 can also refer to a flight.'],
        ['は','particle','わ','wa','Topic marker','Sets up the regular bus for comparison.','Read the particle as wa.'],
        ['出ています','verb','でています','dete imasu','Has already left','The result of the departure still matters when the staff finish.','出る (でる) means to leave. Listen for ています after the stem.'],
        ['前','noun','まえ','mae','Previous · before','The reference point is the week of the performance.','前の週 is the week before.'],
        ['の','particle','の','no','Links two nouns','Tells us which week to use.','Compare 次の週 (つぎのしゅう, the following week).'],
        ['週','noun','しゅう','shū','Week','The passenger count is due the week before the show.','The う extends the vowel in しゅ.'],
        ['の','particle','の','no','Of · belonging to','Specifies which Friday Emi means.','The week comes before the day in 前の週の金曜.'],
        friday,by,count,object,
        ['お伝えします','verb','おつたえします','otsutae shimasu','I’ll let you know','Emi politely offers to report the headcount.','The humble pattern お…します uses the stem of 伝える (つたえる).'],
        ['ので','grammar','ので','node','Since · so','Emi gives her reason for asking the dispatcher to reconsider.','ので connects this offer to the following request.'],
        ['上演日','noun','じょうえんび','jōenbi','Performance days','The staff need a bus on show nights.','日 is read び here.'],
        ['だけでも','grammar','だけでも','dake demo','At least · even just','Emi asks for a smaller commitment.','だけ limits the dates. でも suggests that even this much would help.'],
        ['21時40分','noun','にじゅういちじよんじゅっぷん','nijūichiji yonjuppun','21:40 · 9:40 pm','Emi specifies the later trial departure.','Listen for the held beat before ぷん in 40分.'],
        ['の','particle','の','no','Links a time to a service','The departure time identifies which bus to keep.','The clock time goes before の便.'],
        ['便','noun','びん','bin','Bus service','Here this is the later departure.','Compare 通常の便, the regular service.'],
        object,
        ['残せませんか','verb','のこせませんか','nokosemasen ka','Could we keep …?','Emi asks whether retaining the late service is possible.','残す means to keep. The negative question makes the request less direct.']
      ],
      en:[['By',4],' the ',['time',3],' we ',['finish',2],' ',['cleaning up',0],', the ',['regular',5],' ',['bus',7],
        ' ',['has already left',9],'. ',['I’ll let you know',18],' the ',['passenger count',16],' ',['by',15],
        ' ',['Friday',14],' of the ',['previous',10],' ',['week',12],', ',['so',19],' ',['could we keep',26],
        ' the ',['21:40',22],' ',['service',24],', ',['at least',21],' on ',['performance days',20],'?'],
      cuts:[[20,545],[545,610],[610,950],[950,1190],[1190,1530],[1620,1980],[1980,2080],[2080,2280],
        [2280,2410],[2410,2990],[3730,3970],[3970,4070],[4070,4280],[4280,4420],[4480,4840],[4840,5320],
        [5320,5730],[5730,5820],[5820,6470],[6470,6880],[7220,7750],[7750,8360],[8500,9930],[9930,10020],
        [10020,10240],[10240,10310],[10310,11330]]
    },
    dispatcher:{
      ja:[
        ['実は','adverb','じつわ','jitsu wa','Actually · the thing is','Introduces a complication the caller hasn’t heard about.','Read 実 as じつ and は as wa.'],
        ['土曜','noun','どよう','doyō','Saturday','The dispatcher singles out Saturday as the problem.','Short for 土曜日 (どようび).'],
        ['は','particle','わ','wa','Contrast marker','Saturday is contrasted with Sunday.','Say wa here.'],
        ['運転手','noun','うんてんしゅ','untenshu','Driver','The company has a staffing problem.','手 is しゅ here, but て on its own means hand.'],
        ['が','particle','が','ga','Subject marker','Identifies the person the company can no longer secure.','Listen for できる or its negative after が.'],
        ['確保','noun','かくほ','kakuho','Securing · arranging','確保する means to make sure someone or something is available.','Compare 席を確保する (secure a seat).'],
        ['できなくなりまして','grammar','できなくなりまして','dekinaku narimashite','We can no longer …','The situation has changed. The dispatcher trails off before suggesting another day.','できない becomes できなくなる when something stops being possible.'],
        sunday,only,
        ['なら','grammar','なら','nara','If it’s …','Narrows the possibility to Sundays.','Listen for the pause after the condition.'],
        ['何とかなる','phrase','なんとかなる','nantoka naru','Work out somehow','The dispatcher sees a way to manage a Sunday service.','何とか (somehow) combines with なる (become).'],
        ['かもしれません','grammar','かもしれません','kamoshiremasen','Might · may','The dispatcher leaves the Sunday service unconfirmed.','The plain form is かもしれない.']
      ],
      en:[['Actually',0],', we ',['can no longer',6],' ',['get',5],' a ',['driver',3],' for ',['Saturday',1],
        '. ',['If it’s',9],' ',['Sundays',7],' ',['only',8],', we ',['might',11],' ',['manage it',10],'.'],
      cuts:[[0,635],[775,1280],[1280,1450],[1450,2000],[2000,2140],[2140,2520],[2520,3500],[4200,4700],
        [4700,4950],[4950,5300],[5370,5960],[5960,6710]]
    },
    'A07-last':{
      ja:[
        ['では','phrase','でわ','de wa','In that case · then','Emi adjusts her request to the new information.','The casual form is じゃあ.'],
        sunday,only,
        ['で','particle','で','de','On that basis','Emi proposes Sundays only as the basis for discussion.','Keep 日曜だけで together.'],
        ['ご検討','noun','ごけんとう','gokentō','Consideration','Emi asks the dispatcher to consider the proposal.','ご shows respect for the other person’s action.'],
        could,friday,by,
        ['私','pronoun','わたし','watashi','I · me','Emi takes responsibility for sending the count.','A formal alternative reading is わたくし.'],
        ['から','particle','から','kara','From','Identifies who will send the information.','Compare 私から with どなたから later in the reply.'],
        count,object,
        ['お知らせします','verb','おしらせします','oshirase shimasu','I’ll let you know','Emi offers to send the numbers.','The pattern お…します makes her own action polite.'],
        ['運行','noun','うんこう','unkō','Running a service','Emi wants confirmation that the bus will run.','運行する means to operate a service.'],
        ['の','particle','の','no','Links two nouns','Links the service to the decision.','Listen for the noun 可否 after の.'],
        ['可否','noun','かひ','kahi','Whether something is possible','Emi asks for a decision either way.','可 indicates yes and 否 indicates no.'],
        ['は','particle','わ','wa','Topic marker','Shifts attention to the operator’s decision.','Pronounce this particle wa.'],
        ['どなた','pronoun','どなた','donata','Who','Emi asks which person will confirm the decision.','A respectful alternative to 誰 (だれ).'],
        ['から','particle','から','kara','From','Points to the source of the confirmation.','どなたから literally means “from whom”.'],
        ['いつ頃','adverb','いつごろ','itsu goro','About when','Allows the dispatcher to give an approximate time.','頃 is ごろ after いつ.'],
        ['ご連絡','noun','ごれんらく','gorenraku','Contact · a message','Emi asks for news once the operator has decided.','連絡する means to get in touch.'],
        could
      ],
      en:[['Could you',5],' ',['consider',4],' ',['Sundays',1],' ',['only',2],'? ',['I',8],['’ll send',12],
        ' the ',['numbers',10],' ',['by',7],' ',['Friday',6],'. ',['Who',17],' will ',['let us know',20],
        ' ',['whether',15],' the ',['service can run',13],', and ',['when',19],'?'],
      cuts:[[20,445],[510,1020],[1020,1290],[1290,1400],[1400,1910],[1910,2690],[3370,3730],[3730,4150],
        [4150,4540],[4540,4710],[4710,5080],[5080,5150],[5150,6000],[6600,6980],[6980,7100],[7100,7390],
        [7390,7600],[7850,8250],[8250,8560],[8560,9080],[9080,9550],[9550,10440]]
    }
  }
})()
