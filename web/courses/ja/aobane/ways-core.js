// In episode order. Each pair keeps the original speaker’s purpose.
const coreWays = {
  B01: [
    ['ph','New passenger','Visiting delegation','こんにちは。れんと申します。','Use と申します to introduce yourself modestly when representing your organisation.','こんにちは。れん と もうします。','こんにちは。れん です。'],
    ['pc','Station attendant','Travel companion','ねえ、バス乗り場ってどこ？','ねえ gets a friend’s attention. すみません is a safer opener with strangers.','ねえ、ばす のりば って どこ？','すみません。ばす のりば は どこ です か。'],
    ['pc','Passenger and driver','Two friends','ねえ、これ青羽行き？ うん、そうだよ。ありがとう。','Both speakers shift here. Listen for うん instead of はい in the reply.','ねえ、これ あおばね ゆき？ うん、そう だ よ。ありがとう。','すみません。あおばね ゆき です か。はい、そう です。ありがとう ございます。'],
    ['pc','Driver at the stop','Friend on the bus','もう一回言ってくれる？','言ってくれる？ asks a friend to repeat the words as a favour.','もう いっかい いって くれる？','もう いちど おねがいします。'],
    ['pc','Unfamiliar driver','Sibling beside you','これ、桜台行き？','Pointing at the bus and raising your pitch on 行き can carry the question.','これ、さくらだい ゆき？','さくらだい ゆき です か。']
  ],
  B02: [
    ['ph','Guesthouse receptionist','Formal hotel reception','予約しております田中と申します。','おります and と申します make a more formal introduction at check-in.','よやく して おります たなか と もうします。','たなか です。よやく して います。'],
    ['pc','Receptionist','Roommate holding both keys','これ、私の鍵？','A pause after これ can take the place of は in conversation.','これ、わたし の かぎ？','これ は わたし の かぎ です か。'],
    ['pc','Receptionist with the register','Friend with the room list','二階の二〇三号室だよね？','だよね invites a friend to confirm something you think you both know.','にかい の にいまるさんごうしつ だ よ ね？','にかい の にいまるさんごうしつ です ね。'],
    ['pc','Guesthouse host','Friend who went ahead','お風呂、どこ？','Keep お風呂 even with friends. The question ending is what changes here.','おふろ、どこ？','おふろ は どこ です か。'],
    ['pc','Hostel staff','Friend sorting the keys','あれ、これ三〇一号室の鍵だよ。','あれ signals surprise at a mix-up. すみません gets the clerk’s attention gently.','あれ、これ さんまるいちごうしつ の かぎ だ よ。','すみません。これ は さんまるいちごうしつ の かぎ です。']
  ],
  B03: [
    ['pc','Emi at the counter','Friend making lunch','おにぎり、ある？','A friend can hear the question in the rise on ある.','おにぎり、ある？','おにぎり は あります か。'],
    ['pc','Café server','Friend pouring coffee','コーヒー、二杯お願い。','お願い works as a short request when someone has already offered to help.','こーひー、にはい おねがい。','こーひー を にはい ください。'],
    ['pc','New breakfast companion','Close friend choosing cake','甘いもの、好きだよ。','好きだよ shares a personal preference with someone you know well.','あまい もの、すき だ よ。','あまい もの が すき です。'],
    ['pc','Emi taking an order','Friend ordering for everyone','じゃあ、これひとつお願い。','Keep ひとつ clear even when you shorten お願いします to お願い.','じゃあ、これ ひとつ おねがい。','じゃあ、これ を ひとつ おねがいします。'],
    ['pc','Kiosk cashier','Friend splitting the bill','全部で八百円だよね？','Check a shared total with だよね. At the till, ですね keeps it polite.','ぜんぶ で はっぴゃくえん だ よ ね？','ぜんぶ で はっぴゃくえん です ね。']
  ],
  B04: [
    ['pc','Ren giving directions','Friend reading the map','橋の近くにバス停があるよ。','よ draws a friend’s attention to a useful landmark they might have missed.','はし の ちかく に ばすてい が ある よ。','はし の ちかく に ばすてい が あります。'],
    ['pc','Timetable clerk','Regular travel buddy','土曜って何時に出るの？','土曜って sets the topic. 出るの？ asks for the detail you need.','どよう って なんじ に でる の？','どようび は なんじ に でます か。'],
    ['pc','Tour organiser','Friend sharing the route','駅までバスで行くよ。','行くよ tells your companion what you plan to do.','えき まで ばす で いく よ。','えき まで ばす で いきます。'],
    ['pc','Market guide','Friend on the phone','橋を渡って、左だっけ？','だっけ asks a friend to jog your memory when a turn slips your mind.','はし を わたって、ひだり だっけ？','はし を わたって、ひだり です ね。'],
    ['pc','New travel companion','Close friend changing trains','三時半に東口で会おう。','会おう makes the same joint plan as 会いましょう among friends.','さんじはん に ひがしぐち で あおう。','さんじはん に ひがしぐち で あいましょう。']
  ],
  B05: [
    ['pc','Haru interviewing you','Housemate planning breakfast','朝は七時に起きるよ。','A plain verb with よ lets a housemate in on your routine.','あさ は しちじ に おきる よ。','あさ は しちじ に おきます。'],
    ['pc','New band fan','Friend checking a calendar','ライブは十四日だよ。','だよ supplies the date to a friend. Keep the special reading じゅうよっか.','らいぶ は じゅうよっか だ よ。','らいぶ は じゅうよっか です。'],
    ['pc','Emi after a first meeting','Close concert buddy','一緒に行かない？','行かない？ with a gentle rise invites someone along despite the negative form.','いっしょ に いかない？','いっしょ に いきません か。'],
    ['pc','New acquaintance','Friend arranging a lift','六時はちょっと…。七時はどう？','ちょっと still signals a problem. Shorten the counteroffer to どう？ with a friend.','ろくじ は ちょっと…。しちじ は どう？','ろくじ は ちょっと…。しちじ は どう です か。'],
    ['pc','New museum companion','Friend making weekend plans','じゃあ、日曜の午後にしよう。','じゃあ and しよう frame a relaxed agreement once both people are happy.','じゃあ、にちよう の ごご に しよう。','で は、にちようび の ごご に しましょう。']
  ],
  B06: [
    ['pc','Rental clerk','Friend checking the deal','ブーツも付いてる？','付いている often contracts to 付いてる. Keep も to ask about boots too.','ぶーつ も ついてる？','ぶーつ も ついて います か。'],
    ['pc','Shop assistant','Friend lending a jacket','これ、着てみてもいい？','着てみる describes trying something on. てもいい？ still asks permission.','これ、きて みて も いい？','しちゃく して も いい です か。'],
    ['pc','Clerk fitting boots','Friend lending spare boots','ちょっときつい。もう少し大きいの、ある？','ちょっと softens the complaint when a friend has kindly lent you gear.','ちょっと きつい。もう すこし おおきい の、ある？','すこし きつい です。もう すこし おおきい の は あります か。'],
    ['pc','Clerk explaining the terms','Friend who booked the gear','五時までに返すんだよね？','んだよね checks a rule you remember. Keep に to mark the deadline.','ごじ まで に かえす ん だ よ ね？','ごじ まで に かえす ん です ね。'],
    ['pc','Bicycle rental staff','Friend comparing bikes','こっちのほうが乗りやすいよ。','こっち works in both versions. The ending よ shares your finding with a friend.','こっち の ほう が のりやすい よ。','こっち の ほう が のりやすい です。']
  ],
  B07: [
    ['pc','Guesthouse host','Sleepy roommate','今、雪が降ってるよ。','Listen for the missing い in 降ってる as you point outside.','いま、ゆき が ふってる よ。','いま、ゆき が ふって います。'],
    ['pf','Another guest','Class announcement','午前のレッスンは中止となりました。','中止となりました announces a decision to a group of affected participants.','ごぜん の れっすん は ちゅうし と なりました。','ごぜん の れっすん は ちゅうし です。'],
    ['pc','Emi suggesting an activity','Friend choosing a game','寒いから、中で何かしよう。','寒いから explains the reason directly. しよう includes your friend in the plan.','さむい から、なか で なにか しよう。','さむい です から、なか で なにか しましょう。'],
    ['pc','Ren coordinating errands','Cooking buddy','野菜を買ってから、教室に行くね。','行くね lets a friend know the plan so they can coordinate with you.','やさい を かって から、きょうしつ に いく ね。','やさい を かって から、きょうしつ に いきます。'],
    ['pc','New picnic companion','Friends caught in rain','雨だから、駅で会おう。','雨 is a noun. Use だから after it when explaining the change to friends.','あめ だ から、えき で あおう。','あめ です から、えき で あいましょう。']
  ],
  B08: [
    ['pr','Emi sharing an album','Older host showing a portrait','お隣の方はどなたですか。','方 and どなた show consideration for the person in the photo.','おとなり の かた は どなた です か。','となり の ひと は だれ です か。'],
    ['pc','New dinner guest','Childhood friend','雪、見たことある？','見た stays the same. Shorten ことがありますか to ことある？ in easy conversation.','ゆき、みた こと ある？','ゆき を みた こと が あります か。'],
    ['pc','Dinner guests','Sibling looking at photos','まず、市場で野菜を買ったよ。','買った carries the past tense even without the polite ました.','まず、いちば で やさい を かった よ。','まず、いちば で やさい を かいました。'],
    ['cp','Two friends','Two new acquaintances','楽しかったですか。はい、楽しかったです。','Both speakers add です after the past adjective. うん becomes はい.','たのしかった です か。はい、たのしかった です。','たのしかった？ うん、たのしかった よ。'],
    ['pc','Another guest at dinner','Friend swapping holiday stories','海はきれいだったけど、泳がなかったよ。','だったけど sets up a conversational contrast before you reveal what happened.','うみ は きれい だった けど、およがなかった よ。','うみ は きれい でした が、およぎません でした。']
  ],
  B09: [
    ['pc','Lost property clerk','Friend helping you search','バスに忘れたかも。','A trailing かも keeps the guess tentative even in a hurried message.','ばす に わすれた かも。','ばす に わすれた かも しれません。'],
    ['pc','Driver checking the bus','Friend scanning a photo','赤いひもが付いてる黒いかばんだよ。','付いてる compresses the description. だよ points your friend towards the right bag.','あかい ひも が ついてる くろい かばん だ よ。','あかい ひも が ついて いる くろい かばん です。'],
    ['pc','Clerk reading a reference','Friend dictating the number','もう少しゆっくり言ってくれる？','言ってくれる？ turns a request to slow down into a favour between friends.','もう すこし ゆっくり いって くれる？','もう すこし ゆっくり おねがいします。'],
    ['pc','Clerk describing a bag','Friend holding up a bag','色は同じだけど、形が違うよ。','Acknowledge the match with 同じだけど before correcting your friend.','いろ は おなじ だ けど、かたち が ちがう よ。','いろ は おなじ です が、かたち が ちがいます。'],
    ['pf','Lost property desk','Formal enquiry by phone','どちらで受け取ればよろしいでしょうか。','どちら and よろしいでしょうか soften a request for collection instructions.','どちら で うけとれば よろしい でしょう か。','どこ で うけとれます か。']
  ],
  B10: [
    ['cp','Visiting friend','Guest you just met','東口です。場所は分かりますか。','です and 分かりますか make the direction check comfortable with an unfamiliar guest.','ひがしぐち です。ばしょ は わかります か。','ひがしぐち だ よ。ばしょ、わかる？'],
    ['pc','Guests you are hosting','Friends browsing stalls','先に何か食べない？','食べない？ offers a choice. Pause so both friends can respond.','さき に なにか たべない？','さき に なにか たべません か。'],
    ['pf','Guest checking the route','Festival announcement','お帰りのバスは駅前から出発いたします。','お帰り addresses guests courteously. 出発いたします suits an announcement by the host.','おかえり の ばす は えきまえ から しゅっぱつ いたします。','かえり の ばす は えき の まえ から でます。'],
    ['pc','Haru’s radio audience','Friend sharing festival photos','また青羽に来たいな。','A soft な lets your friend hear you thinking aloud about coming back.','また あおばね に きたい な。','また あおばね に きたい です。'],
    ['pc','New guests at the harbour','Friends travelling together','船の時間が変わったから、先に市場に行こう。','行こう rallies friends around the new plan after you give the reason.','ふね の じかん が かわった から、さき に いちば に いこう。','ふね の じかん が かわった ので、さき に いちば に いきましょう。']
  ],
  I01: [
    ['pc','Emi helping find a room','Friend from home','今度は一年住むつもりだよ。','つもりだよ shares a personal intention. 予定です presents it as your plan.'],
    ['pc','Letting agent','Friend already renting there','家賃って水道代も込み？','込み packs the idea of inclusion into one word when comparing rent with friends.'],
    ['pf','Agent giving a tour','Property office by email','川の見えるお部屋もございますか。','ございますか adds formality to a written enquiry. ありますか works well on the tour.'],
    ['pc','Ren advising a visitor','Friend who knows the hill','駅から歩いて帰れるかな？','かな invites your friend to weigh in on something you are wondering about.'],
    ['pc','Booking agent','Friend comparing the listings','こっちのほうが安いけど、駅から遠いね。','こっち points informally. ね still invites agreement about the distance.']
  ],
  I02: [
    ['pc','New neighbour','Flatmate on bin duty','祝日だったら、いつ出せばいいの？','いいの？ asks someone familiar to explain the local rule.'],
    ['pc','Neighbour borrowing a key','Family member returning late','予備の鍵、玄関に置いてあるよ。','置いてあるよ reassures family that the key is already there for them.'],
    ['pc','Building caretaker','Friend outside the shed','鍵は回るんだけど、ドアが開かないんだ。','んだけど introduces the puzzle. んだ explains why you need help.'],
    ['pc','Neighbour reading the sign','Cycling buddy','金曜まではここに停めていいんだって。','んだって passes on news informally while keeping the source distinct from you.'],
    ['pc','Caretaker on duty','Housemate waiting for laundry','洗濯機、途中で止まっちゃった。','ちゃった contracts てしまった and conveys frustration about the unexpected stop.']
  ],
  I03: [
    ['cp','Ren after work','Neighbour visiting the café','よかったら、閉店後に一緒に食べませんか。','食べませんか welcomes a less familiar neighbour. よかったら still leaves room to decline.'],
    ['cf','Friend expecting a reply','Host finalising numbers','あいにく木曜日は都合がつきません。','ちょっと trails off. あいにく softens a definite refusal when the host needs a count.'],
    ['cp','Neighbour you know well','New volunteer at supper','にんじんを二本買ってきてもらえますか。','もらえますか keeps the errand a request when you have only just met.'],
    ['ch','Friend helping in the kitchen','Guest offering to help','私が切っている間に、こちらを混ぜていただけますか。','いただけますか presents the guest’s help as a favour you would receive.'],
    ['cp','Friends in the picnic chat','New picnic organiser','では、パンの代わりにおにぎりを持っていきますね。','では opens a polite recap. ね keeps the offer friendly.']
  ],
  I04: [
    ['ph','New colleague','Outside production team','来週から金曜の収録を担当させていただくことになりました。','させていただく acknowledges an opportunity the production team has granted you.'],
    ['pc','Producer checking the gear','Crewmate packing beside you','出る前に録音機を充電しとくね。','しとく shortens しておく. ね reassures your crewmate that the job is covered.'],
    ['ph','Musician at the café','Invited soloist','こちらの音を放送で使わせていただいてもよろしいでしょうか。','使わせていただく acknowledges the artist’s permission. Still wait for an explicit answer.'],
    ['hc','Colleague lending expertise','Regular editing partner','六時までに確認してくれる？','くれる？ asks a teammate directly. Keep the deadline audible whichever wording you use.'],
    ['pc','Worker on the next shift','Friend taking over','受付は終わったけど、片付けはまだだよ。','まだだよ flags unfinished work for a friend without assigning blame.']
  ],
  I05: [
    ['pc','Ren advising on trains','Friend running for the train','この電車なら間に合いそうだよ。','そうだよ shares your hopeful assessment. You still have not promised an arrival time.'],
    ['pc','Station worker','Friend who caught the announcement','乗り場が変わったってこと？','ってこと？ checks your understanding of what a friend heard.','のりば が かわった って こと？','のりば が かわった という こと です か。'],
    ['pc','Host expecting your arrival','Friend meeting your train','乗り継ぎに間に合わなかったから、着くのが遅くなるよ。','着くのが遅くなる sounds conversational when updating a friend waiting for you.'],
    ['pc','Radio listeners','Friend hearing the recording','会場を出たところで、太鼓の音が聞こえたんだ。','聞こえたんだ lets you bring a friend into the moment you heard the drums.'],
    ['pc','Ferry desk','Travel buddy checking times','次の便に乗ったら、何時に着く？','乗ったら keeps the condition short while you both consult the timetable.']
  ],
  I06: [
    ['pc','Emi with the old photo','Friend tracing the route','この橋、いつごろまであったの？','The final の invites a friend to tell you the story behind the map.'],
    ['pc','Interviewer recording memories','Grandchild looking at photos','子どものころはよく太鼓の後をついて歩いたもんだよ。','もんだよ gives the repeated memory the sound of a family story.'],
    ['pc','Haru checking a source','Friend from the neighbourhood','おじいちゃんが、昔は駅前を通ったって言ってたよ。','おじいちゃん brings the family voice closer. って言ってた still identifies the source.'],
    ['pc','Two interviewees','Friend studying the timeline','途中で道順が変わったのかもね。','かもね invites a friend to consider one explanation without settling the question.'],
    ['pf','Local history group','Written exhibition commentary','記事によれば、最後の上映は秋だったとみられます。','とみられます gives a public account some distance from an uncertain conclusion.']
  ],
  I07: [
    ['cp','Ren discussing the lift','New organiser of the outing','あ、私だけということでしたか。','ということでしたか checks an earlier understanding politely before you invite anyone else.'],
    ['cp','Friends expecting a lift','Less familiar members','皆さんと行くのが嫌なわけではないんです。','皆さん includes the group courteously. んです introduces your explanation for the mix-up.'],
    ['cf','Ren in a private chat','Outing coordinator','勝手に皆さんを誘ってしまい、申し訳ありません。','しまい spells out the mistake before the more serious apology 申し訳ありません.'],
    ['pc','Tour operator','Friend arranging seats','四人分の席、取ってもらえる？','取ってもらえる？ asks a friend to handle the booking as a favour.'],
    ['cp','Friend in the photo','Interview guest','お顔が写っていない写真に替えてもいいですか。','お顔 acknowledges the guest. Wait for their permission even after offering a solution.']
  ],
  I08: [
    ['rp','Shuttle passengers','Visitor asking at the desk','往復券がある人だけ無料です。','お持ちの方 honours ticket holders. 人だけ states the same limit in simple language.'],
    ['pf','Rental counter','Written policy enquiry','送迎バスの遅延時にも延長料金は発生しますか。','遅延時 compresses the condition into a phrase suited to a written policy question.'],
    ['hp','Visitor making a complaint','Neighbour affected by a change','ご迷惑をかけて、すみません。','すみません makes the apology more conversational. A serious service failure calls for greater care.'],
    ['pc','Listeners awaiting the shuttle','Friend waiting at the stop','次のバス、三時ごろに出そうだよ。','出そうだよ shares an estimate informally. Keep ごろ so three still sounds approximate.'],
    ['hp','Customer requesting a refund','Visitor needing simpler wording','払い戻しはできませんが、日にちは変えられます。','できません makes the limit explicit. Follow immediately with the option still available.']
  ],
  I09: [
    ['pc','Haru checking a chart','Colleague chatting after work','週末は、バスに乗る人が平日の倍ぐらいだよ。','倍ぐらい puts the estimate in everyday terms for someone without the chart.'],
    ['pc','Community meeting','Friend reading the survey','乗る人が少なくても、需要がないとは限らないよ。','少なくても gets straight to the contrast. 限らないよ still cautions against jumping to conclusions.'],
    ['hp','Quiet participant at a meeting','Neighbour at the café','さっきのお話、もう少し聞かせてもらえますか。','さっき and 聞かせてもらえますか invite more detail in a less formal setting.'],
    ['pc','Transport planning group','Friends sketching a trial','試すなら、まず金曜だけにしない？','なら shortens the condition. しない？ leaves the decision open to friends.'],
    ['pf','Library discussion group','Report to the library board','貸出数のみから利用の実態を把握することは困難です。','のみ and 把握する suit a report explaining a limit of the survey.']
  ],
  I10: [
    ['fc','Listeners at the start of a show','Friend after the recording','来年の冬、夜の移動手段ってどう変わるんだろうね。','んだろうね turns a broadcast question into speculation shared with a friend.'],
    ['fc','Radio audience','Fellow producer off air','ある飲食店で働いてる人が、こう言ってたよ。','こう言ってたよ introduces a quote conversationally. Keep the worker anonymous off air too.'],
    ['pc','Caller expecting a decision','Friend sharing the rumour','運行が決まったわけじゃないよ。今はまだ検討中なんだ。','わけじゃないよ corrects a friend’s inference. まだ leaves the proposal open.'],
    ['pc','Listeners comparing proposals','Co-host rehearsing with you','取材で分かったことをもとに、二つの案を比べてみよう。','比べてみよう invites a teammate to work through the comparison alongside you.'],
    ['pc','Visiting radio team','Friend who takes the ferry','便の数より、最終便が何時かってことが問題みたいだね。','みたいだね floats your reading of the problem and gives the traveller room to disagree.']
  ],
  I11: [
    ['pc','Seki downstairs','Friend on the lower balcony','もしかして、下に水が落ちてる？','Keep もしかして with a friend too. It checks a suspicion before jumping to blame.'],
    ['pc','Neighbour with a sketch','Housemate inspecting the pots','この鉢の真下だね。','だね seeks agreement while you and your housemate look at the same spot.'],
    ['pc','Neighbour with wet sheets','Family member helping clean up','水をやりすぎたかもしれない。','かもしれない admits a possibility. Give the affected neighbour a separate apology.'],
    ['pc','Neighbour affected by the leak','Housemate sharing the balcony','これからは受け皿にたまった水を捨てるようにするね。','ようにするね reassures someone at home that you will change the routine.'],
    ['pc','Library user','Bandmate arranging rehearsal','練習の時間、少しずらそうか？','ずらそうか？ puts a possible adjustment to a teammate and waits for their view.']
  ],
  I12: [
    ['pc','Shop assistant','Friend at the same shop','昨日ここで買ったばかりなんだけど。','こちら becomes ここ with a friend. The trailing けど still invites a response.'],
    ['pc','Assistant testing the kettle','Housemate trying to help','スイッチを押しても、ランプがつかないんだ。','つかないんだ explains the fault to someone looking over your shoulder.'],
    ['ph','Shop assistant','Customer service supervisor','白でも構いませんので、新品と交換していただけますか。','構いません signals flexibility. いただけますか asks for the exchange as a favour.'],
    ['pc','Store arranging delivery','Friend waiting for tea','日曜までに届かないなら、別の店に取りに行くよ。','行くよ shares a decision. なら keeps it conditional on the delivery date.'],
    ['pf','Support agent on the phone','Written support ticket','再度ダウンロードしましたが、音声が再生されません。','再度 and 音声が再生されません give the support team a concise written account.']
  ],
  I13: [
    ['pc','Club organiser','Friend inviting you along','最初は見るだけでもいい？','見るだけ sounds conversational. でもいい？ still checks the host is comfortable with your choice.'],
    ['pc','Club equipment coordinator','Friend lending gear','ラケット、持っていかなくていいんだよね？','んだよね？ checks a shared understanding before you leave the racquet behind.'],
    ['pc','New doubles partner','Friend asking about badminton','学校でちょっとやったことあるよ。','ちょっと keeps the claim modest. あるよ makes it sound like a friendly recollection.'],
    ['pc','Players you just met','Regular teammates','次は私も入ってみるね。','みるね volunteers for a try without claiming you are already confident.'],
    ['ph','Workshop assistant','Visiting craft teacher','手で作るところを見せていただけますか。','いただけますか acknowledges the teacher’s time and effort in giving a demonstration.']
  ],
  I14: [
    ['ph','Clinic receptionist','Written appointment enquiry','初診の場合、何時までに伺えばよろしいでしょうか。','初診 identifies the visit precisely. 伺う describes your own visit modestly.'],
    ['pc','Receptionist checking the form','Friend pointing to your wrist','左じゃなくて、右の手首だよ。','じゃなくて corrects the side conversationally. Say 右 clearly in either version.'],
    ['pc','Clinician asking about timing','Teammate asking when it started','痛くなったのは、練習の次の日の朝だよ。','次の日の朝 spells out 翌朝 in the rhythm of a conversation.'],
    ['pc','Clinician asking what hurts','Housemate making tea','片手でやかんを持つと痛いんだ。','痛いんだ explains to your housemate why that particular movement is difficult.'],
    ['pc','Bicycle mechanic','Friend riding beside you','坂を上ると、後ろの車輪から音がするんだ。','音がするんだ tells a friend what to listen for on the next climb.']
  ],
  I15: [
    ['rp','Pharmacist who called you','Staff member checking the screen','今の番号は十八番ですか。','お呼びになった honours the caller. Asking about the number alone avoids naming anyone.'],
    ['pc','Pharmacist confirming details','Family member checking your notes','前に使ったことはあるけど、今は使ってないよ。','使ってない shortens 使っていない. Give 今は enough emphasis to separate past and present.'],
    ['pc','Pharmacist explaining a label','Friend reading with you','この「使用上の注意」って、どういう意味？','って marks the quoted phrase in a quick question between friends.'],
    ['pc','Desk confirming contact details','Sibling with the leaflet','質問があったら、ここに電話すればいいんだよね？','ここ points to the number on a shared leaflet. んだよね？ checks your interpretation.'],
    ['pc','Dry cleaner explaining a charge','Friend who uses the shop','この料金って、染み抜きも込みなんだよね？','込み is handy shorthand when talking through a price with a friend.']
  ],
  I16: [
    ['hc','Producer at an interview','Teammate covering the phones','電話の受付なら手伝えるよ。','手伝えるよ offers help directly. なら still limits the offer to calls.'],
    ['fc','Interviewer checking permission','Friend asking about your recording','商店街で録音したときに、お店の人に確認したよ。','ときに and 人 sound conversational where the interview used 際に and 方.'],
    ['pf','Caller checking consent','Caller requesting formal confirmation','お便りの朗読は可能で、お名前の公表はご希望でないということですね。','ご希望でない acknowledges the caller’s wishes. Restate each permission separately and wait for confirmation.'],
    ['pc','Presenter taking the handover','Familiar co-host backstage','名前は読まないでって言われたよ。','って carries the caller’s words into an informal handover. Keep their identity private.'],
    ['pf','Camp leader on duty','Supervisor receiving a written update','お迎えはお父様に変更になったとのことです。','お父様 refers to the parent respectfully. とのことです preserves the message as reported information.']
  ],
  I17: [
    ['pc','Seki sharing a recipe','Sibling remembering home','栗ご飯の匂いがすると、秋祭りを思い出すなあ。','A lingering なあ lets your sibling hear the nostalgia in your voice.'],
    ['pc','Emi counting servings','Friend beside the stove','あと三人分、用意できそう？','A rise on できそう asks for a quick estimate from someone working alongside you.'],
    ['ph','Cook checking portions','Guest chef helping out','一人分だけ、きのこを入れずに作っていただけますか。','いただけますか recognises the extra work of preparing one separate portion.'],
    ['pc','Dinner guests','Friend tasting the rice','栗の代わりに、さつまいもを使ってみたよ。','みたよ shares the experiment casually and invites a reaction.'],
    ['pc','Workshop participant','Child choosing a project','はさみを使わないで作れるものもあるよ。','使わないで is conversational and あるよ reassures someone struggling with the scissors.']
  ],
  I18: [
    ['pc','Inn receptionist','Travel partner with the booking','予約したのって、港の近くの別館で合ってる？','のって points back to the booking you both know about.'],
    ['pf','Reception desk','Written request to the inn','今からでも素泊まりへの変更は可能でしょうか。','今からでも acknowledges the late request. 可能でしょうか politely checks whether a change is feasible.'],
    ['pc','Seki checking the deadline','Friend waiting for a lift','八時までに連絡すれば、迎えに来てもらえるんだって。','んだって relays the offer informally. Keep 八時までに next to the action it limits.'],
    ['cp','Travel companion','New festival guest','赤いポストの前で待っていてください。迎えは無料だそうです。','Expand 待ってて into 待っていてください and relay the fare with そうです.'],
    ['pc','Orchard ticket desk','Friend adding up admission','三人分の入園料、全部でいくら？','全部で asks a friend for the combined cost. Keep 三人分 audible.']
  ],
  I19: [
    ['pc','Emi checking the parcel','Friend refreshing the tracking page','画面では配達完了になってるけど、まだ届いてないよ。','ってる and てない compress the contrast between the tracking status and what you see.'],
    ['pc','Courier reviewing the photo','Friend comparing the doors','届け先のドアは緑のはずなんだけど。','はず expresses an expectation. The trailing けど lets your friend notice the mismatch.'],
    ['hp','Courier confirming the handover','Dispatcher checking instructions','お店の人に直接渡してもらうことになっていました。','もらう replaces いただく while the polite ending keeps your account courteous.'],
    ['hp','Courier investigating the parcel','Staff member helping locally','荷物が見つかったらすぐ、関さんに連絡してもらえますか。','見つかったらすぐ spells out the urgency of 次第 in conversational language.'],
    ['pc','Equipment desk','Friend who lent the gear','昨日返したはずだけど、まだ貸出中になってるよ。','はずだけど leaves room for a mistake before you mention the loan record.']
  ],
  I20: [
    ['pc','Seki accepting the racquet','Longtime doubles partner','今まで本当にありがとう。','今まで can still suggest a farewell even when you say ありがとう to a friend.'],
    ['pr','Fellow club member','Senior club adviser','私がクラブを辞めるとお考えでしたか。','お考え refers respectfully to the adviser’s thinking. Keep your voice gentle when checking a misunderstanding.'],
    ['pc','Seki reading the note','Friend asking about your absence','今週だけ休むつもりで、そう書いたんだ。','んだ offers a personal explanation. Stress だけ to repair the misunderstanding.'],
    ['pc','Neighbour arranging the game','Friend on the team','もう誘った人に、今さら来ないでなんて言えないよね。','なんて shows discomfort with the idea. よね invites your friend to share that feeling.'],
    ['cp','Friend arranging tickets','New theatre organiser','行けないかもしれないと言っただけで、行くのを諦めたわけではないんです。','わけではないんです corrects the inference politely while preserving the original uncertainty.']
  ],
  A01: [
    ['cp','Haru at the editing desk','Guest producer','ここで間を詰めると、即答したように聞こえますね。','ように聞こえますね offers a polite impression that another editor can check against the recording.'],
    ['cp','Emi in private','Less familiar interviewee','あれは冗談だと思っていたんですが、嫌な思いをしましたか。','嫌な思いをしましたか asks about their experience. Leave space for an uncomfortable answer.'],
    ['ch','Emi after the broadcast','Guest who offered one evening','一晩だけならと言っていただいたのに、勝手に話を広げてしまい、申し訳ありません。','いただいた acknowledges the guest’s generosity before the apology takes responsibility for the edit.'],
    ['fc','Audience hearing a correction','Friend who heard the show','毎晩店を開けるって決まったわけじゃないよ。','って marks the claim and わけじゃないよ corrects it without ruling out future changes.'],
    ['pr','Volunteer on the phone','Invited volunteer at a meeting','お引き受けになったのは準備まで、という理解でよろしいでしょうか。','お引き受けになった honours the volunteer. よろしいでしょうか gives them a chance to correct your summary.']
  ],
  A02: [
    ['pc','Bookshop owner','Friend sorting cards','消印を見る限り、この二枚は同じ日に出されたみたいだね。','みたいだね invites a second look while 見る限り limits the evidence to the postmarks.'],
    ['pf','Relative over lunch','Interviewee on the record','先ほどの「ようけ」は「たくさん」という意味でしょうか。','先ほど and という意味でしょうか frame a careful question without copying the speaker’s accent.'],
    ['pc','Older relative sharing a memory','Cousin checking the map','それって、橋ができる前の話かな？','かな offers your guess lightly so your cousin can correct the sequence.'],
    ['pc','Ren recording local accounts','Friend studying the photo','上映会もあったんだって。でも写真だけじゃ何とも言えないね。','んだって passes on the report. でも signals where your own judgement begins.'],
    ['pf','Visitors on a walking tour','Written archive entry','この点で、当時の記録と住民の皆さんの記憶には相違が見られます。','相違が見られます records the discrepancy without declaring either account mistaken.']
  ],
  A03: [
    ['cp','Friends reading together','Invited reader','ここからは、駅員の心の声ではないでしょうか。','ではないでしょうか puts forward a reading politely while allowing other interpretations.'],
    ['cp','Fellow actor at rehearsal','Director giving feedback','「またね」の前に間を置くと、かえって寂しく響きますね。','Keep the quoted またね unchanged. 響きますね addresses the person discussing its effect.'],
    ['cp','Close reading partner','Book club audience','語り手の言うことを、そのまま信じていいのでしょうか。','いいのでしょうか turns private doubt into a question the whole group can consider.'],
    ['ch','Regular cast in rehearsal','Two guest actors','列車の音が消えるまで、お二人とも黙っていていただけますか。','いただけますか turns a direct statement of artistic intent into a request for cooperation.'],
    ['pc','Director weighing two readings','Scene partner trying another take','笑ってごまかした、とも受け取れるんじゃないかな。','んじゃないかな floats a possibility. とも keeps the other reading alive.']
  ],
  A04: [
    ['pc','Interviewer at the studio','Former teammate','使う人の声を聞いて、案内の順番を見直したよ。','使う人の声を聞いて gives a teammate the everyday version of 利用者の声を踏まえて.'],
    ['pc','Interviewer asking about the edit','Friend from the station','それからは、公開する前に本人に意図を確かめるようにしてるよ。','それからは links back to a shared memory. してるよ describes the habit you changed.'],
    ['pr','Colleague after a call','Client liaison at a meeting','先方が気にしていらしたのは、納期のほうでしょうか。','いらした shows respect for the client being discussed, even in their absence.'],
    ['pc','Studio manager','Trusted teammate','現地での確認まで、こっちでやるってこと？','こっち marks your team informally. Stress まで to check the extra responsibility.'],
    ['pf','Museum interviewer','Museum project lead by email','展示の解説まで含める場合は、日程を調整する必要がございます。','必要がございます states a firm scheduling condition courteously in a written reply.']
  ],
  A05: [
    ['pc','Visitor reading the map','Friend with luggage','近道だけど、ここで階段を使うことになるよ。','近道だけど is compact. よ draws attention to the stairs before your friend commits.'],
    ['pr','Visitor testing the route','Invited guest at a debrief','ここでは、次に何があるとお考えになりましたか。','お考えになりましたか honours the guest while leaving the question open.'],
    ['pc','Studio review group','Fellow tester off duty','呼び方が違うから、別のエレベーターだと思ったんだって。','んだって tells a teammate you’re passing on someone else’s interpretation.'],
    ['ph','Team discussing print costs','Client approving another test','印刷に回す前に、もう一度現地で試させていただけませんか。','試させていただけませんか explicitly requests the client’s permission for your team to run the test.'],
    ['rp','Visitors hearing a public notice','Visitor asking for directions','正面玄関は工事中なので、東口から入ってください。','お入りください honours visitors in a public notice. 入ってください keeps directions simple and polite.']
  ]
}
