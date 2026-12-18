// The model starts with the same scope check as the teaching line.
// Its timings are specific to this longer recording.
const snowAdvancedTurns = (() => {
  const scope = pilotWords.SA04
  const both = ['双方','noun','そうほう','sōhō','Both parties',
    'Here the two parties are the resort and the platform team.','Hold both long vowels. 両者 (りょうしゃ) is another way to say both parties.']
  const together = ['で','particle','で','de','Together · as a group',
    '双方で gives both teams a part in the action.','Compare 二人で (ふたりで, the two of us together).']
  const format = ['形で','grammar','かたちで','katachi de','Under an arrangement where …',
    'The preceding clause describes a proposed way of working.','形 means shape or form. Here it refers to a process.']
  const proposal = ['いかがでしょうか','phrase','いかがでしょうか','ikaga deshō ka','How would that be? · could we …?',
    'Ono invites Kato to accept or change the proposal.','A less formal alternative is どうですか.']
  const approval = ['承認','noun','しょうにん','shōnin','Approval · authorisation',
    'An official decision is needed before testing can begin.','Compare 承認する (to approve) with 承認が下りる (approval comes through).']
  const subject = ['が','particle','が','ga','Subject marker',
    'Approval is what comes through in 承認が下りる.','The decision maker can remain implicit.']
  return {
    'SA04-answer':{
      ja:[
        ...scope.ja,
        ['一般公開','noun','いっぱんこうかい','ippan kōkai','Public release',
          'Ono distinguishes a public launch from the private trial.','一般 means the general public. Give the small っ one beat.'],
        ['と','particle','と','to','And',
          'Joins public release and booking intake in the list.','The pause before ロゴ introduces a third item.'],
        ['予約受付','noun','よやくうけつけ','yoyaku uketsuke','Taking bookings',
          'The plan leaves booking intake on hold.','受付 can also mean the reception desk.'],
        ['ロゴ','noun','ろご','rogo','Logo',
          'The resort’s logo is a separate item for approval.','The two kana each take one beat.'],
        ['の','particle','の','no','Of · noun link',
          'ロゴの使用 means use of the logo.','In English the order of these nouns can reverse.'],
        ['使用','noun','しよう','shiyō','Use',
          'This means using the resort’s logo.','Keep し and よ separate. Small ょ would change しよ to しょ.'],
        ['は','particle','わ','wa','Topic marker',
          'The whole list of open items is the topic.','Say wa. Listen for the shift to the decision that follows.'],
        ['保留とし','grammar','ほりゅうとし','horyū to shi','Leave on hold',
          'The three items still await a decision.','This is the linking form of 保留とする. The sentence continues with another proposal.'],
        ['毎週','adverb','まいしゅう','maishū','Every week',
          'Ono proposes a regular check on staff time.','Compare 毎月 (まいつき, every month).'],
        both,together,
        ['作業時間','noun','さぎょうじかん','sagyō jikan','Time spent on the work',
          'The teams would track how much time the trial takes.','時間 here is a duration. 作業 means a task or work.'],
        ['を','particle','お','o','Object marker',
          'Marks the time spent as the item to check.','Pronounce を as o.'],
        ['確認する','verb','かくにんする','kakunin suru','Check · verify',
          'The teams check the hours together.','Use the plain form before 形, even in a polite proposal.'],
        format,proposal
      ],
      en:[...scope.en,' ',['Could we',27],' keep ',['public release',12],', ',['taking bookings',14],' and ',['use',17],' ',['of',16],' the ',['logo',15],' ',['on hold',19],' and ',['jointly',21],' ',['check',25],' the ',['time spent on the work',23],' ',['every week',20],'?'],
      cuts:[[25,442],[442,594],[594,1210],[1210,1400],[1550,2350],[2350,2480],[2480,2950],[3120,3400],[3400,3695],[3695,3770],[3770,4210],[4210,4730],[5420,6345],[6345,6580],[6580,7540],[7960,8195],[8195,8325],[8325,8720],[8720,8830],[8830,9550],[10000,10490],[10610,11105],[11105,11270],[11270,11950],[11950,12090],[12090,12735],[12735,13140],[13140,14000]]
    },
    kato:{
      ja:[
        ['その','adjective','その','sono','That',
          'Points back to Ono’s interpretation of the approval.','その goes before a noun. それ can stand alone.'],
        ['認識','noun','にんしき','ninshiki','Understanding · view',
          'Kato confirms the scope as Ono understands it.','Compare 理解 (りかい), the word Ono used in the question.'],
        ['で','particle','で','de','With · on that basis',
          'Marks the interpretation Kato accepts.','Compare それで結構です (that will be fine).'],
        ['結構です','phrase','けっこうです','kekkō desu','That’s fine · acceptable',
          'Kato accepts this interpretation. A further condition follows.','In response to an offer, 結構です can instead mean “no, thank you”.'],
        ['ただ','adverb','ただ','tada','However · just one thing',
          'The pause introduces an unresolved question.','Before a number, ただ can also mean “only”.'],
        ['負担','noun','ふたん','futan','Workload · burden',
          'Kato is concerned about the workload on resort staff.','負担が大きい describes a heavy burden.'],
        ['が','particle','が','ga','Subject marker',
          'The workload is what could become excessive.','Listen for the second が after 誰, where the subject changes.'],
        ['大きい','adjective','おおきい','ōkii','Heavy · large',
          'A high workload would trigger a pause.','Hold both the initial ō and the final ī.'],
        ['ときに','grammar','ときに','toki ni','When',
          'Sets the situation in which someone needs to act.','とき can also be written 時.'],
        ['誰','pronoun','だれ','dare','Who',
          'Kato asks which person has responsibility for pausing the trial.','どなた is a more respectful way to ask who.'],
        ['が','particle','が','ga','Subject marker',
          '誰が asks for the person who takes action.','In 誰を, the question would instead ask about the person affected.'],
        ['止める','verb','とめる','tomeru','Stop · pause',
          'The person named will stop the trial.','止まる (とまる) describes something coming to a stop.'],
        ['のか','grammar','のか','no ka','Embedded question',
          '誰が止めるのか is the question Kato wants settled.','Compare the direct question 誰が止めますか.'],
        ['先に','adverb','さきに','saki ni','Beforehand · first',
          'Kato wants a decision before the problem arises.','先 is さき here. In 先週 (せんしゅう, last week) it reads せん.'],
        ['決めたい','verb','きめたい','kimetai','Want to decide',
          'Kato expresses a preference for agreeing on responsibility now.','Replace ます in 決めます with たい to express a wish.'],
        ['ですね','grammar','ですね','desu ne','Polite appeal for agreement',
          'The ending draws Ono into the decision.','ね invites a response without making this a direct question.']
      ],
      en:[['That',0],' ',['understanding',1],' ',['is fine',3],'. ',['However',4],', I’d ',['like to decide',14],' ',['beforehand',13],' ',['who',9],' will ',['pause',11],' the trial ',['when',8],' the ',['workload',5],' is ',['heavy',7],'.'],
      cuts:[[25,303],[303,705],[705,830],[830,1490],[2170,2490],[2670,3050],[3050,3160],[3160,3540],[3540,4000],[4080,4350],[4350,4500],[4500,4870],[4870,5150],[5650,6050],[6050,6430],[6430,6900]]
    },
    'SA04-last':{
      ja:[
        ['石井','name','いしい','Ishii','Ishii · family name',
          'Ono suggests that Ishii send the request to pause.','Give い, し and い a beat each.'],
        ['さん','grammar','さん','san','Respectful name suffix',
          'Ono adds さん to the contact’s surname.','The English version simply uses the name.'],
        ['から','particle','から','kara','From',
          'Ishii is the source of the message.','English makes Ishii the subject of “contacts”.'],
        ['ご連絡','noun','ごれんらく','gorenraku','Contact · message',
          'Ono refers politely to the other party getting in touch.','連絡する means to contact someone.'],
        ['を','particle','お','o','Object marker',
          'The message is what Ono’s team receives.','Read を as o.'],
        ['いただき','verb','いただき','itadaki','Receive · humble form',
          'Ono uses the humble verb for receiving a message from Ishii.','The stem of いただく leads straight into 次第.'],
        ['次第','grammar','しだい','shidai','As soon as',
          'Ono proposes taking action immediately upon receiving word.','After a noun, 次第 can mean “depending on”, as in 天気次第.'],
        ['当方','pronoun','とうほう','tōhō','Our side · we',
          'Ono’s team takes responsibility for pausing the trial.','A formal business expression. 私たち is more conversational.'],
        ['で','particle','で','de','On · by',
          '当方で assigns the action to Ono’s side.','Compare 双方で when both teams act together.'],
        ['一時停止し','verb','いちじていしし','ichiji teishi shi','Pause temporarily',
          'Ono suggests a pause while keeping resumption open.','The final し connects 一時停止する to the next clause.'],
        ['再開','noun','さいかい','saikai','Resumption · restarting',
          'Resuming the trial needs a separate discussion.','再開する is the verb. 再会 sounds the same and means meeting again.'],
        ['は','particle','わ','wa','Topic marker',
          'Switches the focus from the pause to a possible restart.','Read this は as wa.'],
        both,together,
        ['協議する','verb','きょうぎする','kyōgi suru','Discuss · confer',
          'The partners would make the next decision together.','協議 suggests a formal discussion between parties.'],
        format,proposal
      ],
      en:[['Could we',16],' ',['pause',9],' ',['on',8],' ',['our side',7],' ',['as soon as',6],' ',['Ishii',0],' ',['contacts',3],' us, then ',['jointly',12],' ',['discuss',14],' whether to ',['resume',10],'?'],
      cuts:[[35,358],[358,608],[620,870],[870,1360],[1360,1450],[1450,1840],[1840,2300],[2540,2950],[2950,3090],[3090,4230],[4540,5020],[5020,5170],[5290,5600],[5600,5720],[5720,6410],[6410,6830],[6830,7760]]
    },
    'SA04-alt-reply':{
      ja:[
        ['実は','phrase','じつは','jitsu wa','Actually · the thing is',
          'Kato prepares Ono for a correction.','The は sounds like wa. Expect a short pause afterwards.'],
        ['まだ','adverb','まだ','mada','Yet · still',
          'The negative ending tells us that approval is still pending.','Compare もう下りました (it has already come through).'],
        ['本部','noun','ほんぶ','honbu','Head office · headquarters',
          'Approval must come from the organisation’s head office.','The final ぶ is voiced. Compare 支部 (しぶ, branch).'],
        ['の','particle','の','no','Of · from',
          'Links head office to the approval it must give.','本部の承認 means head office approval.'],
        approval,subject,
        ['下りていません','verb','おりていません','orite imasen','Hasn’t come through',
          'Head office has yet to grant approval. The decision is still open.','The dictionary form 下りる reads おりる here.'],
        ['準備','noun','じゅんび','junbi','Preparation',
          'Preparatory work is the only activity Kato requests.','準備する means to prepare.'],
        ['だけ','particle','だけ','dake','Only · just',
          'Narrows the scope to preparation. Testing must wait.','準備だけで can mean “with preparation alone”.'],
        ['にしていただけますか','grammar','にしていただけますか','ni shite itadakemasu ka','Could you keep it to …?',
          'Kato politely asks Ono to restrict work to the stated scope.','The shorter にしてください is a more direct request.']
      ],
      en:[['Actually',0],', ',['approval',4],' ',['from',3],' ',['head office',2],' ',['hasn’t come through',6],' ',['yet',1],'. ',['Could you keep it to',9],' ',['preparation',7],' ',['only',8],'?'],
      cuts:[[20,630],[930,1260],[1260,1630],[1630,1765],[1765,2150],[2150,2230],[2230,2970],[3750,4120],[4120,4340],[4340,5410]]
    },
    'SA04-alt-last':{
      ja:[
        ['承知しました','phrase','しょうちしました','shōchi shimashita','Understood',
          'Ono acknowledges the revised instruction.','A formal business alternative to 分かりました.'],
        approval,subject,
        ['下りる','verb','おりる','oriru','Come through · be granted',
          'The decision must come from head office.','承認が下りる describes the outcome. 承認を得る means to obtain approval.'],
        ['までは','grammar','までは','made wa','Until',
          'Ono sets the limit on what the team can do while it waits.','まで marks the endpoint. は adds contrast and sounds like wa.'],
        ['準備','noun','じゅんび','junbi','Preparation',
          'Ono repeats the scope Kato requested.','Compare 準備中 (じゅんびちゅう, preparing).'],
        ['に','particle','に','ni','To · limit marker',
          'Marks the boundary in 準備にとどめます.','Listen for the noun just before に to identify the limit.'],
        ['とどめます','verb','とどめます','todomemasu','Limit · restrict',
          'Ono commits to keeping the work within that boundary.','The plain form is とどめる. The speaker’s team is understood.'],
        ['いつ頃','adverb','いつごろ','itsu goro','When · roughly when',
          'Ono asks for an approximate time to follow up.','頃 is ごろ here. In その頃 (at that time) it reads ころ.'],
        ['改めて','adverb','あらためて','aratamete','Again · on another occasion',
          'The next check will take place later.','English “back” carries this idea in “check back”.'],
        ['確認','noun','かくにん','kakunin','Check · confirmation',
          'Ono wants to check the status of the approval.','確認する is the verb “to check”.'],
        ['させていただけますか','grammar','させていただけますか','sasete itadakemasu ka','May I …?',
          'Ono asks for permission to follow up.','Compare していただけますか, which asks the other person to act.']
      ],
      en:[['Understood',0],'. We’ll ',['limit ourselves',7],' ',['to',6],' ',['preparation',5],' ',['until',4],' ',['approval',1],' ',['comes through',3],'. ',['When',8],' ',['may I',11],' ',['check',10],' ',['back',9],'?'],
      cuts:[[30,920],[1570,2020],[2020,2150],[2150,2390],[2390,2770],[2950,3330],[3330,3460],[3460,3920],[4710,5400],[5490,6080],[6080,6550],[6550,7690]]
    }
  }
})()
