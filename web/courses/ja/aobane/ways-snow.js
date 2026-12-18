// Snow partnerships. Each pair keeps the episode's intent and changes the audience.
const snowWays = {
  SB01: [
    ['ph','Someone at the meetup','A visiting delegation','はじめまして。森と申します。','Use 申します for your own name when introducing yourself formally.','はじめまして。もり と もうします。','はじめまして。もり です。'],
    ['hp','A potential business partner','A fellow attendee','小野です。','A name and です are enough at a relaxed introduction. Give each vowel one beat.','おの です。','おの と もうします。'],
    ['ph','Another guest','The event organisers','オーストラリアから参りました。','参りました humbly describes your own journey when addressing your hosts.','おーすとらりあ から まいりました。','おーすとらりあ から きました。'],
    ['pc','A new contact','A friend introducing someone','ごめん、もう一回言ってくれる？','ごめん acknowledges the interruption. くれる？ asks a friend for a favour.','ごめん、もう いっかい いって くれる？','すみません。もう いちど おねがいします。'],
    ['ph','A rental shop owner','A formal first meeting','小野と申します。どうぞよろしくお願いいたします。','Pair 申します with お願いいたします for a more formal opening.','おの と もうします。どうぞ よろしく おねがいいたします。','おの です。よろしく おねがいします。']
  ],
  SB02: [
    ['pc','Mori at the front desk','A friend between shifts','今、いい？','よろしいですか gives Mori room to decline. With a friend, lift your pitch on いい.','いま、いい？','いま、よろしい です か。'],
    ['pc','The lodge owner','A close co-worker','午後だよね？','だよね checks a shared understanding. Leave a pause for a correction.','ごご だ よ ね？','ごご です ね。'],
    ['pc','A busy host','Your travel companion','何時ごろがいい？','Keep ごろ for an approximate time. いい？ sounds familiar here.','なんじ ごろ が いい？','なんじ ごろ が よろしい です か。'],
    ['ph','The lodge owner','A resort director','では、３時にまた伺います。','伺います treats your return as a visit to the person you are addressing.','で は、さんじ に また うかがいます。','で は、さんじ に また きます。'],
    ['pc','An instructor you just met','A regular riding buddy','じゃあ、また今度ね。','ね makes postponing sound like a mutual plan. Neither version sets a date.','じゃあ、また こんど ね。','また こんど、おねがいします。']
  ],
  SB03: [
    ['pc','A lodge owner','A friend on the lift','スノボ、好きだよ。','スノボ shortens the sport’s name. だよ makes this a friendly disclosure.','すのぼ、すき だ よ。','すのーぼーど が すき です。'],
    ['pc','A local instructor','A riding buddy','今朝、雪よかったね。','With shared experience, the particles は and が can drop. ね still invites agreement.','けさ、ゆき よかった ね。','けさ は ゆき が よかった です ね。'],
    ['pr','An instructor','A guest of honour','何月がお好きですか。','お好き shows consideration for the other person’s preferences. Avoid it for your own.','なんがつ が おすき です か。','なんがつ が すき です か。'],
    ['pc','A new acquaintance','A friend who rides','春も滑るの？','の？ invites the friend to tell you more about their spring routine.','はる も すべる の？','はる も すべります か。'],
    ['pc','A new guide','A fellow club regular','私も３月に来たよ。','Keep も to connect your stories. 来たよ shares the coincidence informally.','わたし も さんがつ に きた よ。','わたし も さんがつ に きました。']
  ],
  SB04: [
    ['pc','A lodge employee','A friend sharing your room','朝ごはん、何時から？','朝ごはん suits a chat over the room key. から still asks for the start.','あさごはん、なんじ から？','ちょうしょく は なんじ から です か。'],
    ['pc','The shuttle driver','A friend with the timetable','バスって、どこから出るの？','って brings up the bus as a topic in conversation.','ばす って、どこ から でる の？','ばす は どこ から でます か。'],
    ['pc','Mori on a walk-through','Your riding partner','リフト券、どこで買う？','With your companion, context supplies who needs the ticket. Keep で for the purchase location.','りふとけん、どこ で かう？','りふとけん は どこ で かいます か。'],
    ['pr','Mori checking your summary','A host discussing guests','お客様は板を借りてから、バスにお乗りになります。','お乗りになります honours the guests taking the bus. 借りてから keeps the order clear.','おきゃくさま は いた を かりて から、ばす に おのり に なります。','いた を かりて から、ばす に のります。'],
    ['pr','The school desk','A coordinator arranging a visit','どなたが迎えにいらっしゃいますか。','どなた and いらっしゃいます show respect for the person coming to meet the family.','どなた が むかえ に いらっしゃいます か。','だれ が むかえ に きます か。']
  ],
  SB05: [
    ['pr','A new contact','A guest at reception','小野様でいらっしゃいますね。','Reception staff can use 様 with でいらっしゃいます to confirm a guest’s identity.','おのさま で いらっしゃいます ね。','おのさん です ね。'],
    ['rp','A resort receptionist','A colleague in the next office','小野さん、いますか。','いますか asks about presence politely. いらっしゃいますか adds respect for Ono.','おのさん、います か。','おのさん は いらっしゃいます か。'],
    ['pc','The resort office','A friend who works there','海外の旅行会社の窓口って、どこ？','って marks the desk as your topic. どこ replaces the more courteous どちら.','かいがい の りょこうがいしゃ の まどぐち って、どこ？','かいがい の りょこうがいしゃ の まどぐち は どちら です か。'],
    ['pc','A lodge owner making a referral','A friend making a referral','名前、出してもいい？','Even with a friend, ask permission before mentioning the connection.','なまえ、だして も いい？','おなまえ を だして も いい です か。'],
    ['hp','A visitor centre representative','A colleague helping you','団体予約は、どなたが担当ですか。','Ask directly with どなた when you need a name. いただけますか frames help as a favour.','だんたいよやく は、どなた が たんとう です か。','だんたいよやく の たんとう の かた を おしえて いただけます か。']
  ],
  SB06: [
    ['pc','A new coordinator','A friend asking the name','スノーディールっていうんだ。','って introduces the name conversationally. Keep both long vowels in スノーディール.','すのーでぃーる って いう ん だ。','すのーでぃーる と いいます。'],
    ['ph','Ono on the walk over','An invited business audience','スキー旅行のサイトを作っております。','おります gives your own work a modest tone in a presentation.','すきーりょこう の さいと を つくって おります。','すきーりょこう の さいと を つくって います。'],
    ['hp','A local partner','A fellow developer','海外から来る人にも使ってほしいです。','いただきたい treats use as a favour. ほしい states your aim directly.','かいがい から くる ひと に も つかって ほしい です。','かいがい の おきゃくさま に も つかって いただきたい です。'],
    ['pc','A potential partner','A friend keen to sign up','まだ作ってるところなんだ。','作ってるところ explains the work in progress without a technical label.','まだ つくってる ところ なん だ。','いま は まだ かいはつちゅう です。'],
    ['pr','A shop owner','A host speaking about guests','いつごろ海外のお客様が多くいらっしゃいますか。','いらっしゃいます honours the visitors while you ask the host about the busy months.','いつごろ かいがい の おきゃくさま が おおく いらっしゃいます か。','いつごろ かいがい の おきゃくさま が おおい です か。']
  ],
  SB07: [
    ['ph','Ishii at the desk','A resort director','二つ伺ってもよろしいですか。','伺う makes your own question modest. State 二つ before asking for time.','ふたつ うかがって も よろしい です か。','ふたつ、しつもん して も いい です か。'],
    ['pc','An information officer','A friend on reception','どんなことをよく聞かれるの？','聞かれる focuses on what people ask your friend. の invites a fuller answer.','どんな こと を よく きかれる の？','どんな しつもん が おおい です か。'],
    ['ph','A colleague at the desk','A guest speaker','質問の例を一つ伺えますか。','例を一つ limits your request. 伺えますか acknowledges the speaker’s time.','しつもん の れい を ひとつ うかがえます か。','たとえば、どんな しつもん です か。'],
    ['pc','A new partner','A teammate after a shift','送迎のこと、よく聞かれるんだね。','んだね signals you have just taken in what your teammate said.','そうげい の こと、よく きかれる ん だ ね。','そうげい に ついて の しつもん が おおい ん です ね。'],
    ['pc','A rental shop owner','A friend checking the tally','サイズのことが一番よく聞かれるの？','一番 still checks the ranking. の？ gives the friend space to correct you.','さいず の こと が いちばん よく きかれる の？','さいず の しつもん が いちばん おおい です か。']
  ],
  SB08: [
    ['pc','Ishii confirming an inbox','A teammate checking your draft','このアドレスで合ってる？','合ってる？ checks accuracy directly. よろしいですか can also ask for approval.','この あどれす で あってる？','こちら の あどれす で よろしい です か。'],
    ['ph','A desk employee','A senior contact','明日、メールをお送りしてもよろしいですか。','お送りする describes your own action modestly while asking permission.','あした、めーる を おおくり して も よろしい です か。','あした、めーる を おくって も いい です か。'],
    ['fc','A business host','A friend who showed you around','今日は時間を取ってくれてありがとう。','今日 sounds conversational. くれて acknowledges the time your friend gave you.','きょう は じかん を とって くれて ありがとう。','ほんじつ は ありがとう ございました。'],
    ['pc','A coordinator','Your travel companion','東口に集合だよ。','集合だよ turns a location update into a reminder for a friend.','ひがしぐち に しゅうごう だ よ。','しゅうごうばしょ は ひがしぐち です。'],
    ['ph','A fellow organiser','The guide receiving the message','事務所のメールアドレスにお送りします。','お送りします politely presents sending as something you do for the guide.','じむしょ の めーるあどれす に おおくり します。','じむしょ の めーる に おくります。']
  ],
  SB09: [
    ['pc','A meeting organiser','A teammate swapping shifts','木曜はどう？','木曜 drops the final 日. どう？ leaves room for another day.','もくよう は どう？','もくようび は いかが です か。'],
    ['pc','A resort manager','Your regular co-host','１５分で合ってる？','合ってる？ asks a familiar colleague to verify exactly what you heard.','じゅうごふん で あってる？','じゅうごふん です ね。'],
    ['pc','An overseas partner','A friend on the same call','日本時間で午後２時だよね？','Keep 日本時間で even in a quick check. だよね expects confirmation.','にほんじかん で ごご にじ だ よ ね？','にほんじかん で ごご にじ です ね。'],
    ['rp','An external host','Your own scheduling team','小野さんも参加しますか。','参加しますか asks about attendance directly. いらっしゃいますか shows additional respect for Ono.','おのさん も さんか します か。','おのさん も いらっしゃいます か。'],
    ['pc','An instructor from another school','A regular training partner','じゃあ、金曜にオンラインで会おう。','じゃあ and 会おう frame the meeting as a shared plan.','じゃあ、きんよう に おんらいん で あおう。','で は、きんようび に おんらいん で おねがいします。']
  ],
  SB10: [
    ['hp','Kato at a first meeting','A colleague helping with a project','時間を取ってくれて、ありがとうございます。','くれて sounds warmer with a teammate. いただき acknowledges a senior host’s generosity.','じかん を とって くれて、ありがとう ございます。','おじかん を いただき、ありがとう ございます。'],
    ['hp','A resort manager','A new teammate','今日は現場の話を聞きたいです。','聞きたいです states your interest simply. 伺いたい gives the speaker more deference.','きょう は げんば の はなし を ききたい です。','きょう は げんば の おはなし を うかがいたい です。'],
    ['pc','A resort director','A friend helping with research','平日のお客さんのことだね。','お客さん is conversational. だね confirms you have followed the correction.','へいじつ の おきゃくさん の こと だ ね。','へいじつ の おきゃくさま に ついて です ね。'],
    ['hp','A senior partner','A fellow coordinator','春にまた連絡してもいいですか。','てもいいですか still seeks permission. Wait for an answer before setting a reminder.','はる に また れんらく して も いい です か。','はる に また ごれんらく して も よろしい です か。'],
    ['pc','An inn owner','A long-time collaborator','じゃあ、今日はここまでにしよう。ありがとう。','しよう suggests wrapping up together. A simple ありがとう keeps the close warm.','じゃあ、きょう は ここまで に しよう。ありがとう。','で は、きょう は ここまで に します。ありがとう ございました。']
  ],
  SI01: [
    ['hc','Kato after the winter season','An old teammate','春にまた連絡してって言ってくれたから、電話したよ。','って recalls an invitation between friends. とのことでしたので credits the host more formally.'],
    ['hp','Ono’s new manager','Your own colleague','小野さんが異動したと聞きました。','伺いました modestly reports what you heard. 異動された also shows respect for Ono.'],
    ['pc','A partner at the lodge','A friend on the shuttle team','シーズン後半の送迎、どうだった？','どうだった？ invites an informal account. Pause for the driver’s story.'],
    ['hp','The new partnerships lead','A colleague joining the project','前回の話を簡単にまとめましょうか。','まとめましょうか offers a summary directly. お伝えしましょうか frames it as help for the listener.'],
    ['hp','The manager inheriting an inbox','Your own team lead','これからは誰に連絡すればいいですか。','誰に asks for a person. どちらに also leaves room for a department.']
  ],
  SI02: [
    ['rp','Mori discussing the lodge team','A teammate mapping the process','英語のメールは最初に誰が読みますか。','ご覧になる honours the reader. 読みます names the action directly.'],
    ['rc','A partner describing staff','A friend on morning duty','午後は誰が返事するの？','返信されます here honours whoever replies. In conversation 返事する covers the same job.'],
    ['pc','A booking clerk','A familiar colleague training you','ここでもう部屋を押さえるの？','もう conveys surprise at how early the room is held.'],
    ['pc','Mori explaining the process','Your teammate checking the diagram','空きがあるか確かめてから、お客さんに返事するんだね。','んだね checks your interpretation. てから preserves the disputed sequence.'],
    ['ph','A school coordinator','The school director','どの段階で予約が確定するのか、伺ってもよろしいでしょうか。','Wrap the question in 伺ってもよろしいでしょうか when requesting an explanation from a senior host.']
  ],
  SI03: [
    ['pr','Ishii discussing routine work','The owner who maintains prices','料金表はどのくらいの頻度で更新なさっていますか。','なさる honours the owner updating the prices. Check who actually does the work first.'],
    ['pc','The resort manager','A friend after a busy weekend','混んでる日は何が大変？','混んでる is conversational. Ask what feels hard before offering a fix.'],
    ['pc','A manager considering extra work','A close teammate','どの作業が一番負担になりそう？','Drop ご with a teammate. Keep なりそう because the burden is still a prediction.','どの さぎょう が いちばん ふたん に なりそう？','どの さぎょう が いちばん ごふたん に なりそう です か。'],
    ['pc','Ishii describing a frustration','A trusted co-worker','英語より、二度入力するのが大変なんだね。','二度入力する spells out the extra work. なんだね shows you have revised your understanding.'],
    ['pc','A rental supervisor','A friend on rental duty','返してもらうときより、貸すときのほうが時間かかるんだね。','貸す and 返してもらう describe the shop’s side without desk terminology.']
  ],
  SI04: [
    ['pc','Kato in a demonstration','A teammate on a video call','画面、共有してもいい？','A rising いい？ still asks permission. Wait before displaying the guest’s details.'],
    ['pc','A partner viewing a prototype','A teammate testing the design','車で来られない家族を想定してるんだ。','来られない expresses inability here. してるんだ explains the choice to a teammate.'],
    ['pc','A manager asking about launch','An internal design partner','これ、試しに作った画面だよ。予約の仕方はまだ考えてるところ。','試しに and まだ make the limits clear even without the formal label 試作.'],
    ['ph','A new guide','A director reviewing the demonstration','どのあたりが分かりにくかったか、教えていただけますか。','教えていただけますか asks for a favour and puts the difficulty on the presentation.'],
    ['pc','A guide reviewing a new itinerary','A friend testing your route','初めての人が迷いそうなところ、ある？','人 replaces 方. 迷いそう keeps the concern hypothetical and easy to discuss.']
  ],
  SI05: [
    ['fc','A photographer you just met','A friend who took the photo','この写真、載せてもいい？','載せる is conversational. Keep the permission question even when the photographer is a friend.'],
    ['pc','A contributor listed in the credits','A close collaborator','名前、どう書いたらいい？','どう書く focuses on the actual spelling. Give your collaborator time to dictate it.'],
    ['hp','The lodge owner','Your translation partner','載せる前に英訳をチェックしてもらえますか。','もらえますか requests help politely within the team. ご確認いただけますか gives the owner greater deference.'],
    ['pc','A lodge representative','A friend managing the booking page','公式の予約ページにリンクしてもいい？','もいい？ keeps the link a separate request even after publication is approved.'],
    ['ph','A colleague sorting photos','The rights holder','確認が取れるまで、この写真は使用いたしません。','使用いたしません states your own commitment formally. まで identifies exactly when it can change.']
  ],
  SI06: [
    ['pc','A ski school administrator','A teammate reading the roster','あと一人？　それとも一組？','一人 is conversational. Keep 一組 distinct because a group may include several people.'],
    ['pf','A school employee','A written enquiry to the school','連休中も同じ条件が適用されるのでしょうか。','適用 explicitly asks whether the rule applies to those dates.'],
    ['hc','The rental desk','A teammate collecting sizes','サイズ、前日の何時までに知らせればいい？','知らせれば drops the modest お知らせする. Keep 前日 and までに for a precise deadline.'],
    ['pc','A colleague handling enquiries','A close teammate watching the list','まだキャンセルって決まったわけじゃないよ。','わけじゃない warns a friend against assuming a place is free.'],
    ['hp','A transport partner','Your own dispatcher','空きが出たら、誰が知らせてくれますか。','くれますか asks who will help your side. Keep たら because availability is uncertain.']
  ],
  SI07: [
    ['fp','A rental owner in a meeting','A colleague relaying a question','掲載料のことですか。','のことですか checks the topic directly. Wait to hear whether they meant booking fees instead.'],
    ['pc','A partner reading a rate card','A teammate checking the example','この例だと、予約が一件入るたびに料金がかかるよ。','たびに makes each charge clear. この例だと keeps it hypothetical.'],
    ['pr','A team member checking receipts','The owner doing the calculation','ウェアのレンタル代も含めて計算なさいますか。','なさいますか respects the person doing the calculation. も still asks about the extra item.'],
    ['pf','A shop owner in conversation','An official pricing update','料金は現時点では未定です。','現時点では anchors the statement in time. 未定 fits a written update.'],
    ['pc','A new guide','Your long-time co-organiser','キャンセルのときどうするかは、また別に相談しよう。','相談しよう proposes a joint discussion. 別に keeps it separate from the sample pricing.']
  ],
  SI08: [
    ['pc','Ishii planning a trial','A teammate rehearsing with you','まずは三件だけ試してみない？','みない？ invites a familiar partner to try. だけ limits the commitment.'],
    ['ph','The team running the test','An external partner','こちらで英語の文例をあらかじめご用意いたします。','ご用意いたします formalises your offer. あらかじめ keeps the promise to prepare ahead.'],
    ['pc','A supervisor drawing up the rota','A co-worker sharing your shift','水曜は誰に頼めそう？','頼めそう？ asks who might be available without assigning the shift.'],
    ['pc','A partner short on time','Your usual rehearsal partner','毎日が難しかったら、週二回でどう？','どう？ invites a counterproposal. The condition leaves daily practice open.'],
    ['hp','An external partner reviewing a plan','A team member on duty','返事に時間がかかりそうなら、先にそう伝えます。','そう points back to the delay. その旨 is more typical of formal communication.']
  ],
  SI09: [
    ['fp','The director considering a proposal','A colleague hearing the proposal','何か気になることはありますか。','ありますか is polite in ordinary conversation. Keep 何か open so the listener can disagree.'],
    ['pc','Kato preparing a discussion','A friend briefing their team','社内で話し合うのに、どんな資料があると助かる？','助かる？ asks what would make a friend’s task easier.'],
    ['hp','Mori asking to pause','A fellow project lead','分かりました。連絡を待っていますね。','ね softens the pause with a familiar colleague. Leave the next move to them.'],
    ['rc','A colleague preparing a recap','A trusted teammate','今はまだ、向こうの社内で検討中だって。','だって marks information you heard. It leaves the decision with the partner.'],
    ['rp','A partner declining for the season','A fellow coordinator sharing the decision','今シーズンは見送るんですね。分かりました。','んですね acknowledges the decision. 分かりました accepts it without asking for a reason.']
  ],
  SI10: [
    ['pc','Regional partners at a meeting','Your small planning team','今日は海外からの問い合わせに絞ってもいい？','絞ってもいい？ seeks the team’s consent before limiting the agenda.'],
    ['ph','A project coordinator','The desk staff who gave feedback','現場の皆様からいただいたご意見を踏まえ、手順を見直します。','いただいた credits the people who offered their views. Keep the action with your team.'],
    ['pc','Partner businesses','A small group of co-workers','まずは問い合わせの受付だけ試してみない？','みない？ sounds collaborative. 受付だけ rules out an immediate booking trial.'],
    ['pc','External partners','Your regular planning partner','やるかどうかは次に会うときに相談しよう。','やるかどうか leaves both outcomes open. しよう proposes when to talk.'],
    ['fp','A formal meeting recap','A colleague returning to the office','今日決まったことと、これから考えることをまとめました。','今日 and 考えること replace meeting vocabulary while keeping decisions separate from open questions.']
  ],
  SI11: [
    ['pc','Mori at lunch','A long-time friend called Mori','この山菜、森さんのところで採れたの？','You can keep さん while using の？ in a familiar conversation.'],
    ['rp','A new host discussing family','A neighbour you know well','おじいさんの代から続いてるんですね。','おじいさん is familiar yet courteous here. んですね invites the story to continue.'],
    ['pc','A host sharing a meal','A close friend at lunch','春といえば、食堂のあの苗、何の苗？','春といえば bridges the topics. あの assumes you both noticed the seedlings.'],
    ['ph','An acquaintance with little time','A busy senior host','今度、お時間がありましたら、ぜひ拝見したいです。','拝見したい humbly expresses your own wish to see it. The timing remains optional.'],
    ['rc','A potter at the market','A friend at a market stall','お客さんが来たね。じゃあ、そろそろ行くね。お茶、ごちそうさま。','来たね acknowledges the interruption. ごちそうさま thanks your friend even as you leave.']
  ],
  SI12: [
    ['pc','The shuttle owner','A driver you know well','車によって載せられる荷物のサイズが違うんだね。','んだね confirms what you have just learned. 車によって keeps the vehicle distinction.'],
    ['pc','A shuttle operator','A friend checking the bag','ケース込みで百七十センチまでなら大丈夫？','込みで is a compact way to count the case. まで includes the limit.'],
    ['hc','A partner checking a route','A friend at the station','西口から階段を使わずに行けるか、確かめてくれる？','くれる？ asks for help. Keep 階段を使わずに explicit because access matters.'],
    ['hc','The operator arranging transport','A driver on your team','これからも荷物のサイズはメールで送ればいい？','これからも checks continuity. 送ればいい？ asks for the driver’s preferred channel.'],
    ['hp','A visiting music group','Your fellow organiser','搬入口がどこか、会場の担当者に聞いてから伝えます。','伝えます suits an internal update. てから avoids promising a location before checking.']
  ],
  SA01: [
    ['hp','Ono at a planning meeting','An internal project lead','最終決定の前に、誰の意見を聞けばいいですか。','聞けばいいですか asks for direction. 伺う shows deference to those whose views you seek.'],
    ['pc','Ishii explaining a hesitation','A teammate drawing up shifts','春だと、人を回すのが難しいってこと？','ってこと？ offers an interpretation. Pause so the other person can reject your guess.'],
    ['hc','A staff member sharing a concern','A trusted colleague speaking privately','名前は出さずに、引き継ぎのことだけ話してもいい？','Keep だけ and the promise of anonymity. Familiarity never supplies permission.'],
    ['ph','Kato setting a launch date','The regional board','日程を決める前に、当日の体制を一度確認させていただけますか。','いただけますか explicitly asks the board to allow time for the check.'],
    ['hp','Directors on a joint call','Your team comparing messages','掲載するかどうかは、理事会で決めると聞いています。','聞いています still identifies secondhand information. お決めになる honours the board making the decision.']
  ],
  SA02: [
    ['fc','A lodge owner checking charges','Your teammate checking invoices','この金額、一泊ごとにかかるの？　それとも予約一件ごと？','Specify 予約 even in shorthand so 一件 cannot be mistaken for one invoice.'],
    ['pc','A partner quoting a fee','A colleague checking the figures','朝食代を引いた一万八千円をもとに計算するの？','引いた names the subtraction directly. Repeat the exact base before doing the maths.'],
    ['fc','Ono receiving a report','A teammate comparing proposals','森さんの話だと、一泊の予約じゃほとんど手元に残らないんだって。','森さんの話だと names your source. んだって marks this as one owner’s account.'],
    ['fp','A meeting chair','Fellow project leads','キャンセル分をどう扱うかは、いったん保留にしませんか。','しませんか proposes joint action. いったん leaves the item open for discussion later.'],
    ['pc','A rental manager','A teammate testing family orders','家族でまとめて借りても、一点ずつ数えるの？','まとめて and 一点ずつ bring out the contrast between one order and separate items.']
  ],
  SA03: [
    ['hp','The photographer who owns the image','A staff photographer on your team','パンフレット用の写真を試作ページにも使っていいですか。','にも explicitly asks about an additional use. The shorter question still needs a reply.'],
    ['pc','Mori reviewing the draft','A designer working beside you','この写真だと、宿泊代にリフト券も入ってるように見えない？','見えない？ invites a second impression. ように keeps the inference separate from actual inclusions.'],
    ['fc','A photographer confirming conditions','A teammate setting up slides','今月末までは、関係者向けの説明会でしか使わないよ。','しか with a negative gives colleagues the same strict audience limit as に限って.'],
    ['ph','The owner reviewing a caption','The partner approving the revision','写真を差し替えて、リフト券は別売りと明記いたしましょうか。','いたしましょうか presents the edits as your offer. Leave the choice with the owner.'],
    ['pc','A partner sharing a draft advert','Your usual design partner','送迎の料金と、写真をどこまで公開できるか、別々に確認させて。','別々に keeps two checks distinct. させて is direct between collaborators.']
  ],
  SA04: [
    ['pc','Ono comparing draft proposals','A teammate reviewing the scope','全施設に広げるのは将来の話ってことでいい？','ってことでいい？ tests your interpretation informally. 将来 separates ambition from current scope.'],
    ['fc','Kato hearing a limited proposal','A close colleague planning staffing','まずは一軒だけで、平日だけ問い合わせを受けるのはどう？','Repeating だけ in conversation makes both limits audible. Pause for a counteroffer.'],
    ['hp','A colleague liaising with a partner','Your internal drafting team','告知は、先方に文面を確認してもらってからにしませんか。','もらってから is natural within a team. いただいてから shows extra consideration for the partner.'],
    ['fp','The organisation granting approval','A teammate checking the minutes','今回、承認されたのは試験運用だけと考えていいですか。','だけ makes the limit explicit. 考えていいですか invites correction before you circulate the minutes.','こんかい、しょうにん された の は しけんうんよう だけ と かんがえて いい です か。','こんかい の ごしょうにん は しけんうんよう に かぎる という りかい で よろしい でしょう か。'],
    ['hp','A school director','An internal project co-lead','二校目のことは、初日の結果を見てから改めて決めてもらえますか。','決めてもらえますか still assigns the decision to the listener. 見てから protects the review period.']
  ],
  SA05: [
    ['pc','A desk supervisor','A colleague handing you the desk','交代のときに来た問い合わせって、どっちのシフトが担当するの？','どっちのシフト keeps the focus on duties and avoids naming either employee.'],
    ['pc','A partner checking a response time','A teammate testing weekend cover','金曜の夕方に届いたら、次に連絡するのは月曜？','たら turns the rule into a concrete scenario. Raise your pitch on 月曜.'],
    ['hp','Ishii demonstrating a handover','A teammate in rehearsal','この例で実際の流れを一緒にたどってもらえますか。','一緒に makes the exercise collaborative. もらえますか keeps a polite request for help.'],
    ['pc','The team revising a procedure','A close co-worker sharing an inbox','返信を頼むときは、担当者の名前も書いておくね。','書いておくね promises preparation for the next person. も adds the detail that was missing.'],
    ['pc','A school handover meeting','A close colleague covering a shift','担当の人が休みなら、誰に引き継ごうか。','誰に names the person taking over. 引き継ごうか invites a shared decision.']
  ],
  SA06: [
    ['pc','Mori checking the calendar','Your teammate reviewing a group stay','仮押さえなのは二泊目の部屋だけ？','Keep 仮押さえ precise in informal speech. だけ asks which night the hold covers.'],
    ['pc','The group awaiting rooms','A teammate on the booking desk','午前中は一室空いてたって。その後どうなったかは、今確認してるよ。','って marks an earlier report. 今確認してる separates it from the current check.'],
    ['pc','A lodge partner','A teammate controlling the form','その日だけ、新しい問い合わせの受付を止めようか。','止めようか offers an action. Put だけ next to the date you intend to close.'],
    ['pc','A shift supervisor','A teammate taking over','宿から空室の確認が取れたらすぐ、受付を再開するんだね。','たらすぐ expresses the timing of 次第 in conversation. Keep confirmation as the trigger.'],
    ['pc','A shop supervisor','A familiar inventory clerk','今の在庫数に、返ってくる予定の分は入ってないよね？','よね expects exclusion. Use the more open desk question if you genuinely have no idea.']
  ],
  SA07: [
    ['hp','A guest waiting at reception','A colleague waiting to show evidence','長く待たせてすみません。画面を見てもいいですか。','拝見する humbles your act of looking. Even a colleague should hear the permission question.'],
    ['rp','Kato receiving a guest update','A teammate checking the log','お客さんは、部屋が取れたと思っています。','と思っています attributes the belief to the guest. Avoid reporting a confirmed reservation.'],
    ['hp','A guest needing another option','A colleague looking for a room','料金と移動時間を確認してから、別の宿を紹介してもいいですか。','紹介してもいいですか asks permission to suggest a place. Booking would require another decision.'],
    ['hp','A guest expecting a callback','A teammate waiting for news','確認が取れなくても、十五分以内に一度連絡します。','なくても keeps the commitment unconditional. 以内 sets the latest time for the update.'],
    ['hp','A visitor disputing a lesson date','A colleague managing the lesson list','別の日にできるか、責任者に確認してきます。','確認してきます conveys going to check and returning. できるか leaves the outcome open.']
  ],
  SA08: [
    ['fc','Ono reviewing the summary','Your co-writer','この書き方だと、宿のせいだと思われそうだよ。','かねません flags a risk formally. せい is blunter, so keep it in private discussion.'],
    ['hp','Mori representing the lodge','A colleague on the desk','こちらの説明が分かりにくくて、現場の皆さんの仕事を増やしてしまいました。','こちらの takes responsibility. しまいました conveys regret about the extra work.'],
    ['pf','A guest on the phone','A formal receipt','お問い合わせを受け付けました。ご予約はまだ確定しておりません。','おりません fits a formal notice. Keep the second sentence separate so guests catch the distinction.'],
    ['hp','Mori deciding whether to resume','A teammate preparing notices','再開については、先方の希望を聞くまでこちらからは案内しません。','案内しません makes the pause explicit internally. 先方 identifies whose wishes matter.'],
    ['pc','A guide disputing a public note','A long-time collaborator','名前は伏せて、いきさつの説明だけ直してもいい？','いきさつ is conversational. Keep だけ attached to the account you propose to correct.']
  ],
  SA09: [
    ['pc','Partners at the season review','A teammate checking totals','問い合わせの数と、実際に問い合わせたグループの数は別々に数えたよ。','Repeating 数 makes the two measures easy to hear. 別々に confirms separate counts.'],
    ['fc','Kato assessing growth','A teammate checking a chart','連休の影響もあるし、増えた分が全部試験運用のおかげとは言い切れないよ。','あるし introduces another cause conversationally. Keep 言い切れない to avoid claiming certainty.'],
    ['pc','A partner discussing workloads','A friend on the late shift','平均だけじゃ、夕方に対応が集中したことが伝わらないよ。','だけじゃ shortens だけでは. The objection concerns what the average hides.'],
    ['pc','A manager considering another trial','A co-worker running the figures','数字を直してから、次は対応にかかった時間も記録したいんだ。','たいんだ shares a proposal with a teammate. 直してから keeps the correction first.'],
    ['fc','A shuttle review meeting','A fellow analyst','運行日数をそろえて比べたら、どんな違いが見えてくるかな。','かな invites joint exploration without predicting the result.']
  ],
  SA10: [
    ['pc','Mori weighing another season','A long-standing collaborator','来季も一緒にやるなら、何を見直す必要があるかな。','やるなら keeps continuation conditional. かな invites your collaborator to think aloud.'],
    ['hp','Resort leaders considering expansion','A planning colleague','まず、参加したい施設から順番に話を聞きませんか。','聞きませんか proposes joint action. 参加したい still limits contact to willing properties.'],
    ['hp','The departing lodge owner','The team closing the listing','掲載が終わった後も、すでに届いた問い合わせには最後まで対応します。','届いた describes incoming messages internally. いただいた acknowledges those who sent them.'],
    ['pc','Partners approving an announcement','A co-writer preparing the notice','公表するのは、継続が決まった施設の名前と実施期間だけでいい？','だけでいい？ seeks approval for a narrow list. Keep private reasons outside the announcement.'],
    ['hp','Company representatives at the close','Your colleague writing minutes','今日合意した範囲と、各社が持ち帰って考える点を整理します。','各社が names the actors directly. いただく acknowledges their effort in front of them.']
  ],
  SA11: [
    ['hp','Owners invited to a joint meeting','A colleague organising the schedule','会議の前に、皆さんの意見を一人ずつ聞きたいです。','一人ずつ makes separate conversations clear. 伺えれば softens your wish when addressing the owners.'],
    ['rp','Three owners comparing priorities','The coordinator taking notes','電話の負担を減らしたいという点は、皆さん同じですね。','同じお考え addresses the owners respectfully. Keep the common ground limited to telephone work.'],
    ['fc','Kato awaiting a decision','A teammate drafting an announcement','参加するかどうか、まだ決まってないよ。','まだ決まってない is concise. It leaves both joining and declining possible.'],
    ['pc','Mori reviewing an agenda','A teammate setting priorities','まずは夕方以降の窓口をどうするかに絞らない？','絞らない？ seeks agreement informally. まずは signals that other issues can wait.'],
    ['fc','A market committee','A friend sharing the stall','一緒に使うことで話はまとまったけど、掃除の分担はまだ話し合ってるところだよ。','話し合ってるところ keeps the cleaning roster open even though the general direction is shared.']
  ],
  SA12: [
    ['pc','A rental owner requesting exclusivity','A co-founder clarifying the request','この地区だけは、ほかの店を載せないでほしいってこと？','ってこと？ checks the interpretation in private. だけは confines it geographically.'],
    ['hc','A shop owner who helped after hours','A friend helping with measurements','店を閉めたあとも採寸に付き合ってくれたおかげで、表ができたよ。','くれた recognises a friend’s help. おかげで links that effort to the finished chart.'],
    ['hp','A partner requesting sole placement','A shop owner asking for a clear answer','一店舗しか載せないという約束はできません。','できません states the same firm limit as いたしかねます. Neither promises a later exception.'],
    ['fp','An owner considering credit','A regular contributor','サイズ表の下に「取材協力」としてお店の名前を入れるのはどうですか。','どうですか invites a view directly. Quote the label so the contributor can assess it.'],
    ['pc','A photographer negotiating attribution','A photographer you know well','写真ごとに撮った人の名前を添えるのはどう？','撮った人 is conversational. 写真ごとに keeps the offer tied to individual images.']
  ],
  SA13: [
    ['pc','Mori checking a caption','A colleague proofreading beside you','英語版だと、宿泊代にリフト券も入ってるように読めるよ。','ように読める reports a possible reading. It leaves room for the translator’s explanation.'],
    ['pc','Mori confirming an offer','A teammate rewriting the caption','宿で別に買えるって意味で合ってる？','別に買える spells out a separate purchase. って asks whether your reading matches theirs.'],
    ['fc','The reviewer who signed off','Your fellow proofreader','この確認印、訳文だけが対象なの？','だけが対象 singles out the translation. Ask separately about the figures.'],
    ['pc','A project lead confirming publication','A familiar co-editor','宿に最後の確認をしてもらってから、小野さんに公開を頼むって流れでいい？','もらってから and 頼む make the two responsibilities explicit in conversation.'],
    ['pc','A café owner reviewing the menu','Your translation partner','前日までに予約が必要ってところが、訳から抜けてるよ。','ってところ pinpoints missing content conversationally. Keep 前日までに intact.']
  ],
  SA14: [
    ['pr','An inn owner showing an album','A host sharing family history','こちらで板を抱えていらっしゃるのが、先代ですか。','抱えていらっしゃる shows respect for the person in the photograph while you check their identity.'],
    ['pc','An owner recalling a disappointment','A close friend still waiting','それっきり連絡がないと、気になるよね。','よね invites shared understanding. A pause gives your friend the floor again.'],
    ['pc','A new acquaintance at dinner','A friend turning the album pages','宿と海外のお客さんをつなぐ仕事だよ。それで、この写真の続きが気になって。','だよ briefly answers the work question. Trailing off at て returns attention to the story.'],
    ['hc','An inn owner requesting a print','A friend who lives nearby','来週こっちに来るついでに、一枚届けようか。','届けようか makes a friendly offer. ついでに reassures them it fits an existing trip.'],
    ['pc','A maker at a festival supper','A friend searching for a recording','それなら、明日、録音した人に聞いてみるね。','聞いてみるね promises an attempt. It leaves the outcome of the search open.']
  ]
}
