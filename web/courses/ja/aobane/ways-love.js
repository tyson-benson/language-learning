// Each pair keeps the intent of the episode while changing who is listening.
const loveWays = {
  LB01: [
    ['pc','Stranger at the café','Friend saving a seat','やっほー。ここ、いい？','A wave and やっほー work when you already know the person by the window.','やっほー。ここ、いい？','こんにちは。ここ、いい です か。'],
    ['pc','New table companion','Friend with a tray','うん、座って。','はい acknowledges a stranger politely. うん and an invitation to sit sound familiar.','うん、すわって。','はい、どうぞ。'],
    ['ph','Aki at the café','Client at a first meeting','はじめまして。レンと申します。','Use と申します to introduce yourself humbly when meeting a client.','はじめまして。れん と もうします。','はじめまして。れん です。'],
    ['pc','Someone admiring your sketch','Close friend who likes it','はい、これ、あげる。','どうぞ lets the gesture speak. あげる explicitly makes the drawing a gift.','はい、これ、あげる。','これ、どうぞ。'],
    ['pc','Stranger at a concert','Friend explaining the seating','そっか。ありがとう。','そっか acknowledges the explanation before a short thank-you.','そっか。ありがとう。','そう です か。ありがとう ございます。']
  ],
  LB02: [
    ['pc','Ren on meeting again','Friend carrying the picture','あ、それ、私が描いた絵だよ。','だよ sounds like sharing a discovery with someone familiar.','あ、それ、わたし が かいた え だ よ。','あ、それ、わたし の え です。'],
    ['pc','Illustrator you just met','Friend talking about work','絵を描くのが仕事なの？','お仕事 shows consideration. なの？ invites a familiar explanation.','え を かく の が しごと な の？','え の おしごと です か。'],
    ['pc','Artist showing a sketch','Friend who drew the bus','この四角いタイヤ、好きだな。','だな sounds like a thought slipping out while you admire the sketch.','この しかくい たいや、すき だ な。','この しかくい たいや、すき です。'],
    ['pc','Ren as a new acquaintance','Ren after becoming friends','レンはどんな仕事してるの？','Drop さん here only once Ren welcomes that familiarity.','れん は どんな しごと してる の？','れんさん の おしごと は？'],
    ['pc','New acquaintance with a photo','Friend sharing a photo','この色、きれいだね。','Both endings invite shared appreciation. だね suits an easy conversation between friends.','この いろ、きれい だ ね。','この いろ、きれい です ね。']
  ],
  LB03: [
    ['pc','Ren joining the club','Friend meeting Nao','紹介するね。友達のなおだよ。','こちら introduces someone politely. 紹介するね draws a friend into the conversation.','しょうかい する ね。ともだち の なお だ よ。','こちら は ともだち の なおさん です。'],
    ['pc','New club member','Regular teammate','私も青が好き！','も still signals a shared favourite even when you leave off です.','わたし も あお が すき！','わたし も あお が すき です。'],
    ['pc','Aki on game night','Aki as a regular teammate','あき、先にやっていいよ。','どうぞ politely offers a turn. いいよ sounds relaxed between equals.','あき、さき に やって いい よ。','あきさん、さき に どうぞ。'],
    ['pc','New player','Gaming friend','もう一回、一緒にやらない？','The rising negative question やらない？ gives a friend room to decline.','もう いっかい、いっしょ に やらない？','もう いっかい、いっしょ に やりません か。'],
    ['pc','New opponent','Usual gaming partner','じゃあ、私からでいい？','A rising いい？ checks consent even in a fast, casual exchange.','じゃあ、わたし から で いい？','じゃあ、わたし から で いい です か。']
  ],
  LB04: [
    ['pc','Aki after club','Friend planning the weekend','土曜、空いてる？','空いてる shortens 空いている. Try it with someone you already chat with casually.','どよう、あいてる？','どようび は あいて います か。'],
    ['pc','Aki on a first invitation','Friend you hope to date','今度、二人でお茶しない？','Keep 二人で so the invitation stays clear even as the ending gets lighter.','こんど、ふたり で おちゃ しない？','こんど、ふたり で おちゃ しません か。'],
    ['pc','Ren suggesting a date','Close friend making plans','土曜はちょっと……。日曜はどう？','A pause after ちょっと can soften a refusal in either style.','どよう は ちょっと……。にちよう は どう？','どようび は ちょっと……。にちようび は どう です か。'],
    ['pc','New acquaintance declining','Friend declining an invitation','わかった。じゃあ、またね。','またね closes warmly without pressing a friend for another date.','わかった。じゃあ、また ね。','わかりました。じゃあ、また。'],
    ['pc','Someone you recently met','Familiar market companion','一緒に朝市に行かない？','行かない？ sounds inviting with a gentle rise and time for a reply.','いっしょ に あさいち に いかない？','いっしょ に あさいち に いきません か。']
  ],
  LB05: [
    ['pc','Ren on the first outing','Friend running late','私も今来たところだよ。','来たところだよ reassures a friend that you have only just arrived.','わたし も いま きた ところ だ よ。','わたし も いま きました。'],
    ['pc','Date looking at the menu','Friend choosing cake','何にする？','する？ asks about a choice without the more measured しますか.','なに に する？','なに に します か。'],
    ['pc','Date asking your preference','Friend sharing dessert','レモンケーキがいいな。','な makes your preference sound like a wish as you consider the last slice.','れもんけーき が いい な。','れもんけーき が いい です。'],
    ['pc','First café date','Partner who also wants cake','半分ずつにしない？','しませんか and しない？ both leave the decision open to the other person.','はんぶん ずつ に しない？','はんぶん ずつ に しません か。'],
    ['pc','New date at the stalls','Friend at the market','別々にしようか。','しようか suggests a plan between friends while still checking for agreement.','べつべつ に しよう か。','べつべつ に しましょう か。']
  ],
  LB06: [
    ['pc','Ren discussing nicknames','Gaming friend using an alias','何て呼べばいい？','何て is a conversational way to ask for the name someone prefers.','なんて よべば いい？','なん と よべば いい です か。'],
    ['pc','Aki trying a nickname','Friend choosing a nickname','レンって呼んでね。','ね makes the shorter request sound like an invitation.','れん って よんで ね。','れん って よんで ください。'],
    ['pc','Aki before changing names','Aki as Ren tries casual speech','あきって呼んでもいい？','Listen for the shorter question in the story. Ren still asks permission.','あき って よんで も いい？','あき って よんで も いい です か。'],
    ['cp','Ren after agreeing on names','Ren before that conversation','レンさん、あのバスを見てください。','さん and ください suit their earlier, more reserved exchanges.','れんさん、あの ばす を みて ください。','れん、あの ばす、みて。'],
    ['ch','Partner before a gathering','Guest before an introduction','皆さんの前では、何とお呼びすればよろしいですか。','お呼びする humbly describes how you address the guest.','みなさん の まえ で は、なん と および すれば よろしい です か。','みんな の まえ で は、なんて よんだら いい？']
  ],
  LB07: [
    ['cp','Friend walking home','Someone at the bus stop','雨が降ってきましたね。','ね invites the other person to notice the same change in weather.','あめ が ふって きました ね。','あめ が ふって きた ね。'],
    ['cp','Aki in the rain','New drawing class partner','スケッチブック、持ちましょうか。','持ちましょうか gives someone you hardly know a chance to accept or decline.','すけっちぶっく、もちましょう か。','すけっちぶっく、もとう か。'],
    ['cp','Ren offering help','Fellow traveller offering help','大丈夫です。袋だけ貸してもらえますか。','だけ keeps the request small. もらえますか adds courtesy.','だいじょうぶ です。ふくろ だけ かして もらえます か。','だいじょうぶ。ふくろ だけ かして くれる？'],
    ['ch','Ren lending a sleeve','Artist lending supplies','貸していただいて、ありがとうございます。','いただいて presents the loan as a favour you received.','かして いただいて、ありがとう ございます。','かして くれて ありがとう。'],
    ['cp','Date using a locker','New acquaintance at the lockers','ここで待っていますね。','The full 待っています sounds measured. ね keeps the promise reassuring.','ここ で まって います ね。','ここ で まってる ね。']
  ],
  LB08: [
    ['cp','Aki after Ren’s shift','Colleague checking you got home','今、家に着きました。','着いたよ gives a personal update. 着きました works for a brief check-in with colleagues.','いま、いえ に つきました。','いま、いえ に ついた よ。'],
    ['cp','Ren the next morning','New teammate who messaged late','おはようございます。昨日はもう寝ていました。','Extend the greeting and restore the い that disappears in 寝てた.','おはよう ございます。きのう は もう ねて いました。','おはよう。きのう は もう ねてた。'],
    ['cp','Friend worried about replying','Club member with a busy week','すぐにお返事しなくても大丈夫ですよ。','大丈夫ですよ reassures someone without sounding like you are granting permission.','すぐ に おへんじ しなくて も だいじょうぶ です よ。','すぐ に へんじ しなくて いい よ。'],
    ['cp','Ren before his shift','New club member','今、少し電話してもいいですか。','少し sets a small expectation. いいですか checks that the timing suits them.','いま、すこし でんわ して も いい です か。','いま、ちょっと でんわ して も いい？'],
    ['cp','Partner rearranging a call','Classmate arranging a call','では、明日の朝はどうですか。','では opens the next suggestion more politely than じゃあ.','で は、あした の あさ は どう です か。','じゃあ、あした の あさ は どう？']
  ],
  LB09: [
    ['cp','Aki on the bridge','Date who still uses です','もう少し歩きましょうか。','歩きましょうか offers another stretch of the walk without deciding for your date.','もう すこし あるきましょう か。','もう すこし あるこう か。'],
    ['cp','Ren during a walk','Date using polite speech','手をつないでもいいですか。','Both questions need a clear yes before you reach for their hand.','て を つないで も いい です か。','て、つないで も いい？'],
    ['cp','Aki asking to hold hands','Date you recently met','今はちょっと……。すみません。','The pause signals hesitation. Give the other person space in either case.','いま は ちょっと……。すみません。','いま は ちょっと。ごめん ね。'],
    ['cp','Ren as the sun sets','Date using polite speech','ちょっと手を離してください。絵を描きたいんです。','ください keeps the request clear. んです explains why you want your hand free.','ちょっと て を はなして ください。え を かきたい ん です。','ちょっと て を はなして。え を かきたい な。'],
    ['cp','Partner posing for a photo','New date posing for a photo','じゃあ、並んで撮りましょう。','撮りましょう proposes a different pose without reopening the question of touch.','じゃあ、ならんで とりましょう。','じゃあ、ならんで とろう。']
  ],
  LB10: [
    ['cp','Ren showing the receipt','New friend keeping your sketch','まだ持っていてくれたんですね。うれしいです。','んですね lets your surprise come through even with a polite ending.','まだ もって いて くれた ん です ね。うれしい です。','まだ もってて くれた ん だ。うれしい。'],
    ['cp','Aki after dropping さん','Aki if they still used さん','あきさんのことが好きです。','好きです can express affection just as sincerely while keeping their usual polite style.','あきさん の こと が すき です。','あき の こと が すき だ よ。'],
    ['cp','Ren at the window table','Ren if they still used さん','私もレンさんのことが好きです。付き合ってくれますか。','くれますか asks for Ren’s answer directly while retaining the polite style.','わたし も れんさん の こと が すき です。つきあって くれます か。','わたし も れん の こと が すき。つきあって くれる？'],
    ['cp','Aki after the confession','New partner using polite speech','はい。ゆっくりいきましょうね。','はい answers the invitation. ましょうね invites agreement on the pace.','はい。ゆっくり いきましょう ね。','うん。ゆっくり いこう ね。'],
    ['cp','Friend sharing their feelings','Club acquaintance sharing feelings','話してくれてありがとうございます。友達でいましょう。','The warmer thank-you and the clear boundary can coexist in polite speech.','はなして くれて ありがとう ございます。ともだち で いましょう。','はなして くれて ありがとう。ともだち で いよう。']
  ],
  LI01: [
    ['cp','Ren unfolding the receipt','Café regular showing a keepsake','えっ、あのときのレシート、まだ持っていたんですか。','えっ can express genuine surprise even when the question ends politely.'],
    ['cp','Partner comparing memories','Acquaintance recalling a meeting','窓側の席に先に座ったのは、どちらでしたっけ？','でしたっけ keeps the sense of searching your memory while addressing someone politely.'],
    ['cp','Ren studying the drawing','Ren before dropping さん','見てください、このマフラー。レンさんのですよ。','ほら assumes shared attention. 見てください explicitly invites a closer look.'],
    ['cp','Aki hearing Ren’s secret','Someone on an early date','もう少し一緒に歩きたかったんです。','Both んだ and んです reveal the reason behind the walk.'],
    ['cp','Old concert companion','Former classmate at a reunion','曲よりも、帰りに二人で歌ったことのほうが印象に残っています。','印象に残っています gives a fond memory a more reflective tone.']
  ],
  LI02: [
    ['cp','Partner between shifts','New partner using polite speech','寝る前に、10分だけでもお話しできますか。','だけでも keeps the request small in both styles.'],
    ['cp','Partner planning dinner','Host expecting you home','六時には帰れそうですが、まだはっきりしません。','ですが introduces a polite reservation. はっきりしません makes the uncertainty explicit.'],
    ['cp','Aki finishing a drawing','Guest artist at breakfast','描いている間に、僕が卵を焼きますね。','描いてる expands to 描いている. ますね gently announces your offer.'],
    ['cp','Partner planning next week','New colleague choosing a day','来週も水曜日でしたら、一緒に食事ができますよ。','でしたら politely narrows the offer to Wednesday.'],
    ['ch','Date awaiting a finish time','Event organiser awaiting confirmation','終了時刻が分かり次第、ご連絡します。','ご連絡します describes your own promised action towards the organiser.']
  ],
  LI03: [
    ['cp','Aki after the match','Other club members on the call','マイクは切ったつもりだったんですが……。','Both endings trail off. ですが leaves room for a response from less familiar listeners.'],
    ['cp','Ren in a private message','Club organiser checking in','笑ってしまいましたが、少し恥ずかしかったです。','笑っちゃった contracts 笑ってしまった and makes the involuntary laugh sound conversational.'],
    ['cp','Ren discussing a nickname','Partner who uses polite speech','その呼び方は、二人のときだけにしてもらえますか。','A question can set a boundary just as clearly as してほしいな.'],
    ['ch','Sōta editing the clip','Editor you have just met','最後の部分だけ、音を消していただけますか。','いただけますか frames the edit as a favour. だけ preserves the precise limit.'],
    ['cp','Friend picking a photo','Club account manager','景色だけの写真でしたら、掲載しても大丈夫です。','掲載 makes sense for a public account. Keep だけ to protect everyone’s privacy.']
  ],
  LI04: [
    ['cp','Ren hearing the news','Fellow illustrator at a meeting','森さんの宿までの案内図を描くことになりました。','ことになりました reports the commission without claiming you made the decision alone.'],
    ['cp','Aki showing Ren her work','Aki at a public exhibition','あきさんの絵は、雪の日でも暖かそうですね。','は takes the place of conversational って in this public compliment.'],
    ['ch','Ren trying the route','Volunteer testing the map','初めて来たつもりで、どこで迷うか教えていただけますか。','教えていただけますか acknowledges the volunteer’s time while keeping the task specific.'],
    ['ch','Ren discussing the map','Colleague coordinating with Mori','冬の入り口については、私から森さんに確認いたします。','いたします humbly describes Aki’s action. 私から identifies who will contact Mori.'],
    ['cp','Partner moving artwork','Artist preparing a gallery show','額を運ぶのでしたら、お手伝いできますよ。','のでしたら limits your offer to carrying frames. The artist still directs the work.']
  ],
  LI05: [
    ['cp','Aki after a missed call','Colleague who rang earlier','電話に出られず、すみません。今、お話しできますか。','出られず links the missed call to a polite apology before checking availability.'],
    ['cp','Aki explaining the deadline','Fellow illustrator under pressure','今夜中に描き直すことになったんですね。','んですね echoes their news and leaves them the floor.'],
    ['cp','Ren offering advice','Colleague trying to fix things','解決してほしかったわけではなくて、ただ話を聞いてほしかったんです。','わけではなくて gently corrects the assumption while ただ preserves what mattered.','かいけつ して ほしかった わけ で は なくて、ただ はなし を きいて ほしかった ん です。','かいけつ して ほしかった ん じゃ なくて、ただ きいて ほしかった ん だ。'],
    ['cp','Aki interrupted by Ren','Colleague interrupted in a meeting','途中で口を挟んですみません。続きを聞かせてください。','すみません acknowledges the interruption. Stop speaking after ください to return the floor.'],
    ['cp','Partner after an audition','Fellow performer sharing a result','結果を待つ時間が一番つらかったんですね。','Use ね to check your understanding, then pause in case they want to correct you.']
  ],
  LI06: [
    ['cp','Aki waking up late','Colleague after a night shift','起きてから食べてくださいね。お返事は大丈夫です。','Adding ね to ください makes a polite note sound caring.'],
    ['cp','Aki on a day off','New walking companion','今日はのんびり歩くだけにしましょうか。','しましょうか invites a joint decision. だけ takes the pressure off doing more.'],
    ['cr','Ren reviewing the sketch','Mori reviewing the draft','今度は、ここの曲がり角だけご覧いただけますか。','ご覧 honours Mori’s looking. いただけますか presents that attention as a favour.'],
    ['cp','Ren after giving Aki space','Colleague waiting to give feedback','私からお願いするまで待っていてくれて、ありがとうございます。','待ってて expands to 待っていて when you give the thanks more time.'],
    ['cp','Partner checking a rehearsal','Performer asking for feedback','最後の一言は、後ろの席まで聞こえましたよ。','よ offers reassurance. 後ろの席 makes your observation precise for the performer.']
  ],
  LI07: [
    ['cr','Ren choosing a gift','Ren before becoming close','お母さまは甘いものがお好きですか。','お好き shows respect for Ren’s mother even when you’re asking Ren.'],
    ['cp','Aki before lunch','New partner using polite speech','お付き合いしている人と紹介してもいいですか。','と introduces the proposed wording more formally than って. Still wait for permission.'],
    ['pc','Ren’s mother at lunch','Ren’s sibling you know well','レンって、小さい頃からこれが好きだったの？','A familiar sibling may welcome the shorter name and a conversational って.'],
    ['pc','Ren’s mother as host','Friend after a long lunch','そろそろ行くね。話せてうれしかった。','失礼します marks a courteous departure. 行くね gives a friend a gentle heads-up.'],
    ['pc','Cousin you just met','Cousin you grew up with','まだ二人で相談してるところだよ。','ところ keeps the decision open, even with a relative who knows you well.']
  ],
  LI08: [
    ['cp','Aki looking at the price','Hotel clerk checking the quote','こちらは二人分の料金だと思っていました。','こちら and 料金 identify the quote politely without blaming the clerk.'],
    ['ch','Ren after researching a trip','Trip organiser who found a deal','せっかく調べていただいたのに、すみません。今月は予算が厳しくて……。','いただいた acknowledges the organiser’s work. 予算 makes the constraint clear.'],
    ['cp','Aki discussing the trip','Date you address politely','一日、二人でゆっくり過ごしたかったんです。','んです shares the wish behind the plan without asking for more money.'],
    ['cp','Ren planning the picnic','New travel companion','切符は各自で買って、お弁当は私が作りますね。','各自 assigns ticket costs explicitly. 私が makes the offer of lunch personal.'],
    ['cp','Partner comparing ticket prices','Date suggesting a cheaper option','配信なら、家で一緒に見られますね。','ね invites the other person to share your relief at finding a cheaper option.']
  ],
  LI09: [
    ['cp','Aki showing the map','Artist explaining an exhibition','このマフラー、最初の絵と同じですね。','同じですね lets a visitor share a discovery politely with the artist.'],
    ['ch','Ren hearing Aki’s thanks','Client who suggested a landmark','あのときいただいた一言のおかげで、何を描けばいいか分かりました。','いただいた credits a client for the comment you received.'],
    ['cp','Ren choosing a private print','Partner who uses polite speech','マフラーの人は、二人だけの絵に残しましょうか。','残しましょうか checks agreement. 二人だけ still defines exactly who can see the picture.'],
    ['cp','Aki choosing a celebration','New date after a milestone','お祝いは二人でしますか。それとも、皆さんも呼びますか。','それとも separates the two options clearly. 皆さん suits a wider circle.'],
    ['ch','Friend asking for privacy','Contributor requesting anonymity','お名前は出さずに、手紙でお礼をお伝えします。','お名前 respects their identity. お伝えします describes your own action humbly.']
  ],
  LI10: [
    ['cp','Ren after the message','Fellow artist at the studio','絵は後にしましょうか。何かありましたか。','Offer to pause first. The polite question gives a colleague room to explain.'],
    ['cp','Aki hearing about Sendai','Manager planning the roster','家の手伝いで、しばらく仙台に行くかもしれません。','かもしれません keeps a manager informed without presenting the trip as confirmed.'],
    ['cp','Aki worried about a move','Neighbour asking about a move','引っ越すと決めたわけではありません。','Formal と replaces って. わけではありません corrects only the inference about a decision.'],
    ['cp','Ren considering family duties','Partner who uses polite speech','行ってほしい気持ちもありますが、やっぱり寂しいです。','やっぱり keeps the admission personal even alongside polite ありますが.'],
    ['cp','Partner reconsidering a holiday','Partner who prefers polite speech','家族と話してから、日曜日にもう一度二人で考えましょう。','考えましょう invites a shared decision once the family discussion is over.']
  ],
  LI11: [
    ['pc','Emi choosing café music','Partner with the playlist','ピアノの曲の次のやつ、かけてくれる？','やつ can mean “the one” in casual talk about things.'],
    ['pc','Emi hearing a memory','Ren remembering school mornings','昔は台所でよくお母さんと歌ってたなあ。','母 works when speaking to outsiders. お母さん and なあ bring the memory closer.'],
    ['cp','Ren comparing the lyrics','Café owner listening along','私にも今、一瞬、子猫に聞こえました。','にも includes the other listener’s impression. ました keeps the observation polite.'],
    ['cp','Ren enjoying the old song','Ren while still using さん','これを聴くたびに、制服姿のレンさんを想像してしまいそうです。','しちゃいそう shortens してしまいそう and gives the teasing line a playful rhythm.'],
    ['cp','Partner sharing a memory','Interviewer recording memories','あの鐘が鳴ると、夏休みが始まった気がしたんです。','んです lets the interviewer hear the personal significance of the bell.']
  ],
  LI12: [
    ['cp','Ren near the station','Classmate taking the same route','駅に寄るついでに、インクを見てきてもらえませんか。','ついでに ties the favour to an existing errand. もらえませんか softens the request.'],
    ['cp','Aki checking the bottle','Stationery shop assistant','こちらの水性のもので合っていますか。','こちら points politely to the item. もの replaces the conversational の.'],
    ['cp','Aki on the phone','Colleague waiting for supplies','小さいサイズならあるそうです。二本買いましょうか。','そうです marks information from the assistant. ましょうか offers to act.'],
    ['cr','Ren remembering the ink','Teacher remembering your interest','この前、試してみたいと言ったのを覚えていてくださったんですね。','くださった honours the person who remembered and conveys your appreciation.'],
    ['cp','Friend planning flowers','Event organiser choosing flowers','五本そろわないようでしたら、白を混ぜてもいいですか。','でしたら sets a polite condition. Ask before changing the colours.']
  ],
  LI13: [
    ['cp','Ren showing a school photo','Ren’s schoolfriend at the market','お二人はこの頃からずっと仲がいいんですか。','お二人 brings the new acquaintance into the question alongside Ren.'],
    ['cr','Friends mid-story','Former pupil recounting the event','ちょっと待ってください。どうしてそこに校長先生がいらっしゃったんですか。','いらっしゃった shows respect for the principal, even though somebody else is listening.'],
    ['cp','Ren on the way home','Reunion guest you just met','昔の話であんなに笑い合えるのがうらやましかったです。','笑い合える highlights the shared laughter behind your admiration.'],
    ['cp','Aki asking how it began','Another guest at the reunion','一緒に居残りをしているうちに、仲良くなったんです。','してる shortens している. うちに still describes a gradual change.'],
    ['cp','New partner at a reunion','Newcomer to the band','私も最初は話についていけなくて、少し寂しかったんです。','私も builds solidarity. んです shares a personal experience without judging the group.']
  ],
  LI14: [
    ['cp','Aki giving Ren mittens','Maker demonstrating the colours','これなら、ひと目で左右が分かりますね。','ぱっと makes the quick glance vivid. ひと目で puts it more neatly.'],
    ['cp','Aki checking the fit','Shop assistant fitting gloves','右の親指だけ、曲げにくいんです。','だけ isolates the problem. んです explains why you need help.'],
    ['cp','Ren trying the mitten','Customer being fitted','ここを少し長く編みすぎたようです。','ようです offers a measured assessment where みたい sounds more conversational.'],
    ['cp','Ren waiting for the repair','Customer waiting for alterations','親指の部分だけ編み直せば、すぐに終わりますよ。','部分 pinpoints the repair. よ reassures the customer about the wait.'],
    ['cp','Partner fitting a shelf','Carpenter checking the shelf','この板をあと一センチ上げられたら、ぴったりですね。','たら presents the adjustment as a possibility. ですね invites the carpenter’s view.']
  ],
  LI15: [
    ['cp','Ren meeting the teacher','Other exhibition guests','こちらは絵の教室でお世話になった先生です。','こちら respects the teacher even in a clipped introduction to Ren. です addresses guests politely.'],
    ['ph','Aki’s former teacher','Aki’s teacher at a formal reception','初めて拝見したのは、レシートの裏に描かれたバスです。','拝見した humbly describes your own viewing of the artist’s work.'],
    ['pc','Teacher across the gallery','Partner comparing views','離れて見ると、明かりが川みたいに見えるね。','みたいに gives the comparison a more conversational sound than ように.'],
    ['cr','Aki after the show','Teacher after a demonstration','説明しながら、指で空中に絵を描いていらっしゃいましたね。','描いていらっしゃいました respectfully describes the teacher’s action in progress.'],
    ['pc','Potter asking about a glaze','Partner examining the bowl','この青、光が当たるとちょっと緑に見えるんだよ。','んだよ shares a discovery after the more measured explanation in んです.']
  ],
  LI16: [
    ['cp','Aki sketching at the lake','Artist on a group outing','日が当たる前に描いておきたいんですね。','んですね checks what matters to the artist before suggesting a plan.'],
    ['cp','Aki sketching on the shore','Aki on an earlier outing','あきさんが描いている間に、あのトンネルまで行ってきてもいいですか。','さん and いいですか fit an earlier stage of their relationship.'],
    ['cp','Partner planning a rendezvous','New walking companion','では、あと十分ずつ好きなことをして、売店の前で会いましょう。','では gathers the plan together. 会いましょう proposes a clear meeting point.'],
    ['cp','Aki comparing the sketch','Photographer on the same walk','写真を拡大してみたら、同じ鳥が写っていましたよ。','写ってた expands to 写っていました. よ still carries the surprise.'],
    ['cp','Partner at the craft market','Maker asking about your visit','木のおもちゃを探していたら、面白い時計を見つけました。','探していたら gives the full background action before a polite report of your find.']
  ],
  LA01: [
    ['cp','Ren with a blank return date','Colleague arranging cover','お帰りの日は、まだ決められそうにないでしょうか。','かな lets a worry surface indirectly. でしょうか makes the scheduling question explicit.'],
    ['cp','Aki hearing about family','Coworker asking about a move','家族のそばにいたいんです。ずっと仙台に住むと決めたわけではありません。','家族 clarifies who you mean for somebody outside the couple.'],
    ['cp','Ren hearing Aki’s worry','Counsellor hearing the story','空欄を見たとき、置いていかれるような気がしたんです。','The unfinished して lets Ren respond. んです completes the thought for another listener.'],
    ['cp','Partner saying goodbye','Travel companion awaiting a return date','帰る日が未定でも、次に話す日は決めておきませんか。','Keep は on the date you can agree on. ませんか invites discussion.'],
    ['cr','Partner travelling for work','Senior colleague with travel plans','延びる可能性があるのはご出張のほうですか。お休みは取れそうですか。','Two polite questions let a colleague correct either assumption separately.']
  ],
  LA02: [
    ['cr','Ren hearing about opening night','Guest performer after the show','お声が流れた途端、前の列の方が振り向いたんですよ。','お声 acknowledges the performer. 方 refers courteously to the audience member.'],
    ['cp','Ren asking about a missed call','Stage manager reconstructing events','ちょうどそのとき、遅れて到着した方々に席を譲っていたんです。','方々 describes the late arrivals courteously. んです supplies the missing explanation.'],
    ['cp','Ren joking on the phone','Cast member who missed the show','笑っていましたけど、本当はあの場にいたかったんじゃないですか。','Even a polite ending can imply a guess. Allow the performer to disagree.'],
    ['cp','Aki beside the folding seat','Station staff checking the seat','あの椅子、今も座るとキュッと音がしますか。','Keep キュッ to reproduce the sound. と fits the more measured question.'],
    ['cp','Partner who missed the exhibition','Fellow student joining by phone','一緒に見たかったですね。今、どの絵から見たいですか。','ですね acknowledges the missed experience before you offer a choice.']
  ],
  LA03: [
    ['cp','Ren on a quiet evening','Someone you have just started dating','特に用事はないんですが、ちょっと声が聞きたくて電話しました。','電話しました finishes the explanation for a listener still getting to know you.'],
    ['cp','Aki during supper preparations','New friend who called at dinner','夕飯を作りながらでよければ、もう少し話しましょうか。','でよければ already checks their comfort. ましょうか keeps the offer polite.'],
    ['cp','Ren after a long pause','Language exchange partner','今、何か考えていましたか。それとも眠くなってきましたか。','A polite question about sleep can still feel personal. Consider how well you know them.'],
    ['cp','Aki drawing during a call','New partner sharing quiet time','話さなくても、電話の向こうで鉛筆の音がするだけで落ち着きます。','The polished ending can still express closeness through the detail about the pencil.'],
    ['cp','Partner facing a deadline','Date interrupted by work','では、いったん切りましょう。落ち着いたら、また声を聞かせてくださいね。','くださいね expresses warmth. 落ち着いたら leaves the next call on their terms.']
  ],
  LA04: [
    ['cp','Ren comparing screenshots','Club moderator checking a post','「もし」が抜けただけで、もう決まったかのように読めますね。','かのように sounds more analytical when pointing out the possible misreading.'],
    ['cp','Ren deciding what to share','Club member protecting their privacy','しばらく仙台にいるということだけ、皆さんに伝えてもいいですか。','ということ spells out what って summarises. だけ limits the permission you request.'],
    ['cp','Sōta in voice chat','Wider club chat','引っ越しが決まったわけではありません。詳しくは本人に聞いてください。','本人 redirects the group to Ren without disclosing private circumstances.'],
    ['cp','Aki defending Ren','Colleague speaking up for you','かばってくれて助かりました。次は僕から話してもいいですか。','助かりました gives credit before 僕から asks for the next turn.'],
    ['pc','Family group discussing an offer','Sibling asking about pay','まだ返事してないから、今日はここまでにさせてね。','させてね sets a conversational boundary without promising to share details later.']
  ],
  LA05: [
    ['cp','Ren discussing the fare','Fellow freelancer comparing costs','切符代より、仕事を一つ断ったことのほうが少し痛かったです。','ことのほうが completes the comparison that Aki lets trail off with Ren.'],
    ['ch','Aki after another visit','Collaborator who always travels','いつも来ていただいているので、せめて交通費くらいは私が負担しようと思いました。','来ていただいて credits their effort. 負担 spells out the offer to pay.'],
    ['cp','Aki comparing time and money','Colleague discussing shared costs','半分ずつ出せば公平だとは限りませんよね。','とは限りません qualifies the claim. よね still invites the other person’s opinion.'],
    ['ch','Ren arranging the next visit','Collaborator arranging meetings','今回は私が伺いますので、次回はこちらに来ていただけると助かります。','伺います describes your visit humbly. いただける acknowledges their effort in travelling.'],
    ['cp','Partner budgeting for a wedding','Fellow wedding guest sharing costs','休みを取る分も含めて、もう一度二人で考えてみませんか。','みませんか invites a fresh look without assuming the other person agrees.']
  ],
  LA06: [
    ['cr','Ren facing a kitchen full of food','Older relative you brought food to','お忙しいと聞いて、少しでも楽になればと思いまして。','お忙しい respects the listener’s circumstances. まして leaves room to respond.'],
    ['cs','Aki cooking for Ren','Aki in a playful exchange','お料理はありがたいのですが、本日はお隣に座っていただけませんか。','Exaggerated courtesy between partners can be playful. Listen for Aki doing this in the scene.'],
    ['cp','Ren looking at the leftovers','Dinner guest you barely know','少し張り切りすぎたかもしれませんね。残りは一緒に食べましょうか。','かもしれませんね shares the joke more cautiously than ちゃったかな.'],
    ['cp','Partner after a quiet afternoon','Partner who prefers polite speech','何もせずに一緒に過ごせたのは、久しぶりでしたね。','何もせずに has a more measured rhythm than 何もしないで.'],
    ['cp','Partner offering help','New partner offering a lift','手伝おうとしてくれて、うれしかったです。帰りに迎えに来てもらえますか。','もらえますか invites a separate yes to the new request.']
  ],
  LA07: [
    ['cp','Ren on the platform','New partner comparing homes','さっき帰りたいと言ったとき、どちらの家を思い浮かべていましたか。','どちら and the full 思い浮かべていましたか give a sensitive question a measured pace.'],
    ['cp','Aki describing her workspace','Illustrator touring a studio','机が置けるだけでは、仕事場にはなりませんよね。','もんね draws on shared understanding. よね checks whether the illustrator agrees.'],
    ['cp','Ren discussing a shared home','Partner who prefers polite speech','一緒に暮らしたい気持ちはありますが、今すぐとは言い切れません。','The polite 言い切れません still leaves the timing open. Respect both halves of the answer.','いっしょ に くらしたい きもち は あります が、いま すぐ と は いいきれません。','いっしょ に くらしたい きもち は ある けど、いま すぐ と は いいきれない。'],
    ['cp','Aki after a difficult question','Housemate considering a change','次の勤務表が出たら、またこの話をしてもいいですか。','てもいいですか asks to revisit the topic without demanding a decision.'],
    ['cp','Partner viewing a studio','Colleague considering a shared lease','借りたい気持ちは私も同じです。契約の時期だけ、もう少し考えたいです。','私も explicitly marks agreement. だけ limits the question to timing.']
  ],
  LA08: [
    ['cp','Ren clarifying his caption','Colleague correcting an announcement','「いよいよ」という言葉で、もう決まったように聞こえました。','という言葉 isolates the wording for discussion without attributing intent.'],
    ['cp','Ren after the joke','Partner discussing a sensitive issue','笑って済まされると、私だけが真剣だったようで寂しいです。','ようで keeps the focus on how the joke felt to you.'],
    ['cf','Aki feeling rushed','Client who felt pressured','急かすような言い方になってしまいました。申し訳ありません。','しまいました acknowledges the effect before a formal apology.'],
    ['cp','Ren offering a drawer','Host welcoming repeat visits','泊まりに来たときのために、パジャマだけ置いてもいいですか。','のために spells out the purpose more fully than the compact とき用に.'],
    ['cp','Partner listed on a booking','Fellow traveller listed by mistake','二人とも行くことにしてしまって、すみません。私から訂正します。','してしまって expands しちゃって. 私から keeps responsibility for the correction with you.']
  ],
  LA09: [
    ['cp','Aki receiving Ren’s news','New partner arranging a reunion','青羽に戻る日が決まりました。会える日は二人で決めましょう。','決まりました reports a fact. 決めましょう lets both people choose the meeting date.'],
    ['cp','Ren before an early shift','New housemate discussing noise','電気を消せば済む話ではありませんよね。作業の音も気になりますか。','ではありませんよね shows you recognise another concern before asking about noise.'],
    ['cp','Aki sharing the kitchen','Housemate dividing responsibilities','料理は交代でも、買う物を考えるのはいつも同じ人ですね。','ですね invites a housemate to notice the pattern without naming a culprit.'],
    ['cp','Ren discussing game night','New housemate planning evenings','一緒に暮らしても、火曜日の夜は今までどおり遊びたいです。','たいな sounds like thinking aloud. たいです states your preference more explicitly.'],
    ['cp','Partner expecting visitors','Relative coordinating a family visit','迎えには僕が行きます。予定どおり出かけてきてくださいね。','Omitting そっち avoids addressing a relative too familiarly. ね keeps the reassurance warm.']
  ]
}
