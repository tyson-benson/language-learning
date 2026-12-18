// Each row pairs the episode example with another way to address a different audience.
const advancedWays = {
  A06: [
    ['pc','Club briefing','Fellow snowboarder','この数字、青羽だけのじゃないよ。','だけの lets a friend fill in what the figures refer to.'],
    ['pc','Study partner','Friend comparing charts','一晩で降った量と、今積もってる雪の深さは別だよ。','Listen for 積もってる in quick conversation. だよ flags an important distinction.'],
    ['fp','Research interview','Club discussion','長い目で見た傾向が分かっても、今年の初雪がいつかまでは分かりません。','Repeated 分かる makes the limit of the forecast easy to follow aloud.'],
    ['fc','Venue manager','Club friends','雪が降っても降らなくても、予定どおりやろう。','Repeating 降る both ways is conversational. やろう invites the group along.'],
    ['pc','Tour organiser','Friend planning a trip','早く咲いたからって、見頃も同じだけ早くなるとは限らないよ。','からって shortens からといって while keeping the caution intact.']
  ],
  A07: [
    ['pc','Dispatcher','Fellow café worker','「送迎あり」って書いてあったから、帰りも送ってもらえると思ってた。','Keep the advert exact. って and 思ってた make the account personal.'],
    ['cp','Close colleague','New colleague','お名前は出さずに、その話を店長に伝えてもいいですか。','Lead with the privacy promise. お名前 acknowledges whose confidence is at stake.'],
    ['pf','Bus dispatcher','Transport committee','閉店した時点で退勤できるわけではありません。','退勤 names the end of a shift precisely for a formal hearing.'],
    ['ph','Dispatcher','Bus company director','毎晩は難しくても、上演日だけは最終便を残していただけないでしょうか。','いただけないでしょうか presents keeping the bus as a favour you would receive.','まいばん は むずかしくて も、じょうえんび だけ は さいしゅうびん を のこして いただけない でしょう か。','まいばん は むずかしくて も、じょうえんび だけ は さいしゅうびん を のこせません か。'],
    ['pc','Bakery supervisor','Regular shift partner','水曜に代わってくれたら、金曜は私が早番に入れるよ。','くれたら addresses the person who might help. よ offers something in return.']
  ],
  A08: [
    ['cp','Ren in private','Less familiar coworker','引っ越しというより、まずはしばらく向こうで暮らしてみるんですね。','というより restates the distinction carefully. ですね still invites correction.'],
    ['cp','Ren on the phone','New friend','今は、ただお話を聞くほうがいいですか。','Ask about your role with 聞くほうがいいですか to leave the choice open.'],
    ['fc','Transfer request','Trusted friend','家のことで、しばらく仙台で働きたいんだ。','家のことで can keep a private reason vague even between close friends.'],
    ['cp','Rehearsal friends','Full theatre group','詳しいことはご本人に任せて、今日は代役を決めましょう。','ご本人 recognises Ren’s say in the matter. ましょう redirects everyone gently.'],
    ['cp','Friend cancelling','New trip member','理由は伏せて、今回は参加できないとだけ伝えてもいいですか。','Keep だけ next to the agreed message. Ask permission with いいですか.']
  ],
  A09: [
    ['fc','Theatre committee','Fellow actor','議事録には「検討する」としか書いてないよ。まだ使っていいって決まったわけじゃない。','Quote the minutes exactly even when って introduces your own paraphrase.'],
    ['pc','Hearing participants','Rehearsal partner','要は、開演待ちの間も乗客が座れるかどうかだよね。','要は sums up the issue. だよね checks for shared understanding.'],
    ['fp','Budget hearing','Volunteer meeting','人件費を入れないと、どちらが安いか分かりません。','判断しかねます sounds restrained. 分かりません states the practical difficulty directly.'],
    ['pc','Public meeting','Production team friends','乗客の席を確保するって条件で、一晩だけ試してみない？','The rising みない？ invites an opinion while 条件 keeps the safeguard explicit.'],
    ['pf','Market committee','Recorded resolution','試行期間終了前に、改めて利用者の意見を聞くこととします。','こととします records the group’s decision after discussion has closed.']
  ],
  A10: [
    ['cp','Familiar actor','Visiting understudy','合図が聞こえなかったら、私がうなずくまで待っていてください。','待っていてください restores the い you hardly hear in 待ってて.'],
    ['fp','Programme note','Visitor asking afterwards','当時の写真をヒントに作った場面です。会話は想像で書きました。','Two short statements help a visitor hear where the fiction begins.'],
    ['rc','Waiting passengers','Fellow stagehand','バスを待ってる人が座れるように、舞台を少し奥に移すね。','お待ちの方 acknowledges passengers publicly. 待ってる人 identifies them backstage.'],
    ['fc','Public debrief','Cast friend','満席だからって、みんなが満足したと決めつけるのはまだ早いよ。','まだ早いよ challenges a conclusion in familiar language. Mind your tone on 決めつける.'],
    ['pc','Harbour organisers','Regular crew','青羽での経験は生かせるけど、ここでは船の発着を優先しよう。','けど links the two priorities. しよう includes the crew in the decision.']
  ],
  A11: [
    ['cp','Friend sharing the photo','Caller on air','「休業」の前に「改装のため」と書いてありますよ。','Read both quotations as printed. と marks the wording for listeners.'],
    ['rp','Caller on air','Fellow volunteer','自分で聞いたのは、棚を運び出すというところまでですか。','お聞きになった honours the caller as the one who heard the news.'],
    ['rp','Owner on air','Owner in conversation','来週をめどに再開するそうですが、日にちはまだ決まっていませんか。','再開なさる honours the owner. A straightforward 決まっていませんか checks the date politely.'],
    ['fc','Radio audience','Bathhouse regular you know','お店の人が、回数券はまだ使えるって言ってたよ。','って言ってたよ keeps the source clear in a friendly retelling.'],
    ['fp','Campus bulletin','Student asking live','今回、募集しないのは秋に出発する人の分だけです。','だけです makes the limit easy to catch in a spoken answer.']
  ],
  A12: [
    ['sc','Friends hearing a mock bulletin','Friend at breakfast','まだ煙が出てるって。','The long news formula makes toast sound momentous. A trailing って drops the act.'],
    ['cp','Café friends','New colleague','焼き加減どころか、焼いていたことすら忘れていました。','Keep the joke on yourself with すら. Full ていた suits a less familiar listener.'],
    ['cp','Emi in private','New club member','あ、本当に撮ってほしくないんですね。','んですね lets the other person hear that you have finally understood.'],
    ['cp','Friend after a joke','New teammate','笑ってくれたからといって、続けていいわけじゃなかったですね。すみません。','すみません ends the apology plainly once the joke stops.'],
    ['cp','Close teammates','Mixed team meeting','その話はそろそろ終わりにしましょう。次の対戦相手はどこですか。','ってば can sound exasperated. しましょう offers the whole team a change of subject.']
  ],
  A13: [
    ['cp','Emi at home','Neighbour over tea','「いつでもおいで」と言ったときから、毎週そのつもりで待っていたんですか。','Keep おいで inside the quote. The question around it can still be polite.'],
    ['cp','Childhood friend','New acquaintance','断るたびに、またがっかりさせてしまうと思うんでしょうか。','しまう spells out regret. でしょうか offers an interpretation tentatively.'],
    ['cp','Old friend','Neighbour you just met','迎えに行くより、帰りに一緒に歩くほうがいいですか。','ほうがいいですか asks for a preference before making arrangements.'],
    ['ch','Dinner guest you know well','Guest you barely know','当日のお昼までにご連絡いただけると助かります。','いただける frames the message as a favour received by the host.'],
    ['cp','Sibling','Family call organiser','全員そろうまで待つくらいなら、二人ずつでも話したいそうです。','そうです reports his wish politely. んだって passes it along within the family.']
  ],
  A14: [
    ['cp','Flatmate','Housing adviser','家賃は変わりませんが、共益費が月に二千円上がるんです。','変わりませんが makes the contrast explicit before you explain the extra cost.'],
    ['rc','Building manager','Flatmate checking the bill','さっき言ってた一万二千円って、年額だよね？','おっしゃった refers respectfully to someone else’s words. 言ってた works between flatmates.'],
    ['hp','Management office','Colleague preparing figures','任意なら、サポート料を抜いた内訳ももらえますか。','もらえますか requests the same favour with less ceremony than いただけますか.'],
    ['cp','Emi on the phone','Financial adviser','月々の差だけで、年間二万四千円増える計算になります。','Drop the explanatory よ when presenting a calculation for review.'],
    ['pc','Prospective member','Friend joining with you','一回千円の機材費は、月会費に入ってないよ。','一回千円 is compact speech. につき spells out the charge per session.']
  ],
  A15: [
    ['pc','Emi’s aunt','Emi over the map','この「松屋」って、今の花屋さんの所？','って introduces the name casually. Rising pitch turns the place into a question.'],
    ['sp','Local giving directions','Visitor from out of town','そちらは工事中ですから、一本手前の路地に入ってください。','Hear the reason in local じゃけえ. Use ですから in your own polite directions.'],
    ['sp','Neighbour on the balcony','First-time customer','青いのぼりが立っているのが見えますか。','Local 立っとる corresponds to 立っている here. Recognise it without copying the accent.'],
    ['cp','Emi on the lane','Delivery driver','坂を下り切る手前で、海側に抜ける細い道がありますよ。','ありますよ offers a useful landmark to a stranger while keeping the friendly よ.'],
    ['pc','Stallholder','Friend at the market','地元の人が「裏」って呼んでるのは、川に面したほうなんだね。','方 becomes 人 and なんだね shares a new discovery with a friend.']
  ],
  A16: [
    ['pc','Workshop visitor asking the family','Friend reading the leaflet','三代目って、工房の代表として三人目ってこと？','ってこと？ tests your reading informally. でしょうか leaves the family room to explain.'],
    ['pc','Sister addressing visitors','Sister chatting to a friend','お兄ちゃんに型の彫り方を教えたの、実はうちのおばあちゃんなんだ。','兄 and 祖母 introduce family publicly. Familiar names bring a friend closer.'],
    ['pf','Workshop discussion','Exhibition report','この印だけを根拠に染め手を特定するのは困難とみられます。','困難とみられます preserves the uncertainty in a measured written assessment.'],
    ['hr','Host thanking the siblings','Host introducing the siblings','今日はお二人が、祖母から孫へと受け継がれた技を見せてくださいます。','いただきます centres the grateful audience. くださいます makes the siblings the subject.'],
    ['pc','Choir audience','Choir friend','歌詞を書き留めた人と、節をつけた人は別なんだって。','方 shows consideration in public. なんだって keeps the source indirect among friends.']
  ],
  A17: [
    ['pc','Screening audience','Emi at the editing desk','話の途中で背を向けたように見えるけど、ここだけ次の日の映像だよ。','次の日 and けど make the timeline easier to point out in conversation.'],
    ['pc','Film discussion','Friend watching with you','船が出るかと思ったら、布が画面いっぱいに広がるんだよ。','と思ったら recreates the surprise without the dramatic flourish of と思いきや.'],
    ['pc','Subtitle review group','Fellow editor','「私が」って足すと、自分の手柄だって言ってるように聞こえない？','The first って quotes the edit. Rising 聞こえない？ invites a second ear.'],
    ['ph','Editing partner','Visiting editor','ここは余韻を残したいので、次のせりふを少し遅らせていただけませんか。','ませんか suggests a joint choice. いただけませんか asks the editor to act.'],
    ['pc','Producer','Teammate reviewing the cut','歓声をどこに重ねるかで、相手の失敗を喜んだようにも見えるよ。','どこに invites a look at the timeline. Keep も to allow another interpretation.']
  ],
  A18: [
    ['cp','Emi packing','Volunteer sorting cards','「好きなのを持っていって」とはありますが、箱ごととは書いてありませんね。','Leave the invitation casual inside the quote. ありませんね politely checks the wording.'],
    ['pc','Emi’s aunt','Friend with a private postcard','絵のほうはともかく、宛名のほうは人に見せたくないんだね。','んだね reflects a friend’s concern without pressing for details.'],
    ['hc','Card owner','Emi discussing the loan','借りるにしても、実物はこの一枚だけで十分だよ。','お借りする shows consideration to the lender. 借りる works between borrowers.'],
    ['cp','Ren on the train','Theatre volunteer','先にお伝えしますが、叔母の了解を得るまでは写真を転送しないでください。','叔母 identifies your aunt outside the family. ください keeps the limit clear.'],
    ['cf','Relative borrowing the jacket','Shop representative','式での着用は認めましたが、お店の広告への掲載までは認めていません。','着用 and 掲載 distinguish two permissions precisely in a formal objection.']
  ],
  A19: [
    ['sp','Story narrator','Cast at the table read','改札に向かうかと思ったら、彼女はくるりと引き返します。','The narrative present pulls you in. ます suits a spoken walkthrough for the cast.'],
    ['cp','Emi in rehearsal','Visiting actor','切符を渡す寸前で、少し手を止めてみてもらえますか。','みてもらえますか invites an actor to experiment with a direction.'],
    ['pc','Script discussion','Friend revising the line','「隠す」って言うと、何か後ろめたいことがあるようにも聞こえるね。','聞こえるね shares your impression of the word with a friend.'],
    ['sp','Recorded narration','Audience using a live guide','彼女の袖口から、切符の端がのぞきます。','のぞく ends a narrative beat. のぞきます addresses listeners politely with the same image.'],
    ['sc','Scripted description','Friend watching the clip','男の人が植え込みの陰で立ち止まって、時計をちらっと見るよ。','男の人 sounds conversational. ちらっと captures the brief glance for a friend.']
  ],
  A20: [
    ['cp','Ren at the café','Colleague who enjoys teasing','一泊にしては、ずいぶん身軽ですね。','ですね keeps a polite ending. The huge suitcase still makes this teasing.'],
    ['cs','Friend trading jokes','Mock announcement','旅行というより、もはやお引っ越しでございます。','でございます is deliberately grand here. Let the pause sell the joke.'],
    ['cp','Close castmate','New actor in private','さっきは、しつこかったでしょうか。途中から静かになったので。','静かになった reports a change gently. でしょうか invites them to correct you.'],
    ['cs','Haru after rehearsal','Mock thank-you speech','先にオチまで教えてくださるとは、ずいぶんご親切なことですね。','Elaborate courtesy can sharpen sarcasm. Save this for someone who shares the joke.'],
    ['pc','Wedding guests','Friends after the reception','二人を引き合わせたのは僕だよ。まあ、僕が紹介する前から付き合ってたんだって。','Pause before まあ. んだって lets the punchline land like a friendly rumour.']
  ],
  A21: [
    ['cp','Ren in confidence','Dinner organiser','自分から人数に入れてほしいとお願いした手前、今さら断りにくいんです。','Finishing with んです takes responsibility for the explanation. くて trails off to Ren.'],
    ['cp','Friend who changed plans','Less familiar castmate','行ってもいいと言いましたが、もう少し早く知らせてもらえるとよかったです。','のに can leave disappointment hanging. よかったです states the missed opportunity more evenly.'],
    ['cf','Haru asking privately','Committee asking for details','詳しい事情については、私からはお話しできません。','私からは makes the boundary about your role and protects the other person.'],
    ['ch','Haru after dinner','Haru’s sister','両方にいい顔をしようとして、かえってご迷惑をおかけしました。','ご迷惑をおかけしました owns the inconvenience without asking the listener to agree.'],
    ['hc','Neighbour receiving a key','Close neighbour','私が日にちを間違えたんだ。今夜、直接届けに行ってもいい？','お届けする marks consideration for the recipient. Keep 私が to own the mistake.']
  ],
  A22: [
    ['pc','Customer at the desk','Child with a ticket','この十七番はね、修理を受け付けた順番なんだよ。','はね gives a child time to look at the number before the explanation.'],
    ['pc','Caller describing an umbrella','Friend looking for one','留めひもの辺りに、何か目印ある？','ある？ invites a quick answer. ありませんか makes a gentle enquiry with a stranger.'],
    ['fc','Hall announcement','Regular helpers','雨漏りしてるから、傘の受け渡しだけ奥の部屋に移すよ。','から links cause and action plainly. Keep だけ beside what actually moves.'],
    ['fp','Broadcast audience','Parent asking at the fair','時計は今までどおり正面の窓口で受け取れるそうです。','そうです keeps the information second-hand while spelling out the action for one listener.'],
    ['ph','Volunteer on duty','Senior volunteer stepping in','西門に並んでいる方を、川沿いの通路から案内していただけますか。','いただけますか acknowledges the helper’s favour. 方 still refers to those in line.']
  ],
  A23: [
    ['rp','Studio lead','New teammate','表紙に名前がある人が発表するんですよね。','担当される honours the presenter. ですよね checks a shared assumption with a peer.'],
    ['pc','New project colleague','Trusted work friend','名前は別にいいんだけど、あの線を引いた理由だけは自分で話したいんだ。','話したくて leaves room for help. 話したいんだ states the wish more openly.'],
    ['pc','Studio meeting','Fellow designer','岸さんのスケッチをもとに、列の流れを図にしたよ。','Keep 岸さん even when chatting informally. The credit belongs in both versions.'],
    ['pc','Minute taker at a meeting','Familiar teammate','この案がどうやって出てきたかも、一行だけ残しておかない？','どうやって unpacks 経緯. おかない？ proposes preserving a record together.'],
    ['fc','Recording committee','Fellow choir member','編曲は合唱団のみんなでやったんだ。ソリストは本名を出したくないんだって。','んだって passes on the soloist’s own preference without revealing their name.']
  ],
  A24: [
    ['pc','Booking agent','Friend comparing rooms','一泊三千円って、三十泊以上のときだけなんだね。','だけなんだね shares a discovery. んですね checks the condition with the agent.'],
    ['pc','Accommodation office','Flatmate who knows the fees','シーツを替えるのって、一回いくらかかる？','一回いくら is a compact way to ask about a unit price.'],
    ['cp','Kishi looking at quotes','Studio administrator','後で返ってくる保証金を除くと、パン屋の上のほうが安いです。','除くと introduces a calculation neutrally. 安いよ points out the result to a friend.'],
    ['ph','Reception desk','Host in a formal enquiry','仕事の進み具合によっては、一週間の延長をお願いすることもあろうかと存じます。','存じます adds deference to your estimate. Keep the extension conditional.'],
    ['pc','Parent hiring an instrument','Orchestra friend','途中で返しても、最初の一か月は日割りにならないんだって。','んだって relays the hire shop’s rule in familiar speech.']
  ],
  A25: [
    ['hp','Studio director','Design colleague','線が重なって見えるところが気になっているんでしょうか。','お見受けします humbly offers your impression. でしょうか checks a colleague’s concern directly.'],
    ['pc','Client reviewing proofs','Designer beside you','色はそのままで、線の太さだけ変えてみない？','いかがでしょうか invites a client’s judgement. みない？ invites a teammate to experiment.'],
    ['cp','Kishi near closing time','Project lead','全部やり直すとなると、今日の便には間に合いませんよね。','よね still seeks confirmation even after the polite negative ません.'],
    ['hc','Recipient of a test copy','Ren on the phone','現地で試すためだけの見本ってことで送るね。','ってことで restates the condition informally. だけ keeps the limit explicit.'],
    ['hp','Hotel buyer','Workshop partner','明日は深さだけ決めてもらって、釉薬の色は次回に回せますか。','もらって is familiar within a team. いただいて acknowledges the buyer’s decision.']
  ],
  A26: [
    ['pc','Research meeting','Ren checking the map','参加者が同意したのは、調査チームの中で共有することだけだよ。','チームの中 unpacks the boundary. だけ matters even when speaking casually.'],
    ['cp','Ren confiding in a friend','Designer reviewing a route','この時間に裏口の鍵を開ける人は、一人しかいないんです。','んです supplies the missing explanation while leaving the person unnamed.'],
    ['pc','Developer at a demonstration','Close colleague reviewing the demo','名前を消すだけで誰だか分からなくなるって、本当に言い切れる？','本当に gives this challenge force. A gentle rise makes room for doubt.'],
    ['fc','Volunteer briefing','Friend testing the map','経路をそのまま載せたら、どこで働いてるかまで分かっちゃうかもしれないよ。','分かっちゃう voices a worry. かねません warns a group of an unwelcome possibility.'],
    ['pc','Museum representative','Fellow contributor','録音を流すのは館内だけって約束だったよね？','お約束 recalls an agreement politely. だったよね checks a shared memory.']
  ],
  A27: [
    ['pc','Young observer at an interview','Child you know','この線、一羽もいなかったってこと？それとも見に行けなかったの？','Offer both possibilities. The two short questions let a familiar child explain.'],
    ['pc','Survey organiser','Haru at the river','工事が始まってから、柳の手前までしか行けなくなったんだ。','んだ supplies background for a friend. しか still needs the negative 行けなく.'],
    ['fp','Survey report','Visitor on the riverbank','鳴き声を一度聞いただけなので、巣があるかどうかまでは分かりません。','だけなので gives a visitor the same limit in lighter spoken language than にすぎないので.'],
    ['cp','Child counting birds','Volunteer group','場所の違いを調べるので、時間帯はそろえたいですね。','ので explains the reasoning gently. ですね invites the group to agree.'],
    ['pc','Farm staff','Regular field partner','動物が来なかったのかもしれないけど、隣のカメラには何か映ってた？','かもしれないけど keeps one possibility open before a quick check with a partner.']
  ],
  A28: [
    ['pc','Sponsor’s director','Haru before the interview','この質問を外すのが、協力してくれる条件なの？','ご協力 acknowledges the sponsor directly. くれる describes the help to a teammate.'],
    ['pc','Company director','Fellow producer','事実の確認と、編集をどうするかは分けて考えたいんだ。','のですが leaves the director a turn. んだ explains your position to a peer.'],
    ['pc','Guest on air','Friend familiar with the river','新しい道のことは分かった。前の道は今も通れるの？','分かった closes one topic. Pause before 前の道 to bring the question back.'],
    ['hp','Caller questioning sponsorship','Club audience','会社が番組のスポンサーでも、出演者までその会社が決めたわけではありません。','いただいた acknowledges support gratefully. スポンサーでも simply identifies the company’s role.'],
    ['fc','Contest sponsor','Student organisers you know','誰が賞品を出しても、審査は生徒に任せてるよ。','誰が出しても makes the policy easy to hear. ご提供 recognises the donor’s contribution.']
  ],
  A29: [
    ['pc','Inn owner','Haru comparing notes','今の「手袋をはく」って、手袋をするってこと？','Keep はく exactly as spoken. Change the question around the quote.'],
    ['pc','Owner telling the story','Close friend using the same word','さっきの「こわい」って、怖かったっていうより、疲れたって意味？','っていうより offers a possible meaning. Let the speaker decide what こわい meant.'],
    ['cr','Haru sharing the joke','Guests hearing the story','お客様は、おばけでも出たのかとお思いになったそうです。','お思いになった honours the guest. そうです keeps the tale second-hand.'],
    ['pc','Owner reviewing captions','Haru editing the clip','「へとへと」とか言えば伝わるけど、先に説明しちゃうと笑えなくなるよね。','とか floats a wording informally. しちゃう suggests spoiling the timing by accident.'],
    ['pc','Visitor at the orchard','Friend hearing the mix-up','「なおして」って、片付けてほしかっただけなのに、運転手さんは工具を取りに行ったんだって。','Keep the regional word intact. んだって gives the punchline a familiar voice.']
  ],
  A30: [
    ['pc','Café manager','Friend on the same shift','鍵を預かる日は、私が最後まで残ることになってるの？','ことになってるの asks a friend about the rule without volunteering for it.'],
    ['pc','Shift supervisor','Friend after work','てっきり今日は先輩がついてくれると思ってた。','てっきり conveys the surprise even when the longer ものだ is left out.'],
    ['hp','Senior trainer','Fellow trainee','金額が合わなかったときの手順を、もう一度見せてもらえますか。','もらえますか stays polite between peers. いただけますか gives the trainer extra consideration.'],
    ['hc','Emi as manager','Trusted coworker','一人でレジを締められるまでは、誰かが残ってくれるって聞いてたんだ。','くださる honours the helper. 伺う humbles the speaker’s own act of hearing.'],
    ['rp','Cinema supervisor','Coworker at the desk','担当の人が休みなら、誰に立ち会いを頼めばいいですか。','どなた and よろしいでしょうか soften a professional enquiry. 誰 and いいですか work among peers.']
  ],
  A31: [
    ['rc','Café manager','Fellow worker after closing','ケースが空だったから、売り切れだと思って帰ったみたいだよ。','お帰りになった honours the customer. みたい still signals an inference in casual conversation.'],
    ['cp','Chika in the kitchen','New colleague who was interrupted','さっき、「急いで片付けたばかりに」って言いかけていましたよね。','Repeat the unfinished words exactly. A pause after よね gives the speaker room.'],
    ['cp','Chika after the shift','Staff meeting','最後に一人で洗い物をする側にも、言い分がありますよね。','にも acknowledges another perspective. ありますよね checks whether the group recognises it.'],
    ['pc','Staff at the café','Regular closing partner','一週間だけ、売り逃した数も片付けが終わった時間も、両方記録してみない？','してみない？ offers a trial. Repeating も keeps both measurements in view.'],
    ['pc','Book fair volunteers','Friend sorting donations','仕分けする側からすると、終わる直前に箱ごと届いたら困るよね。','側からすると gives the sorters a voice. よね seeks recognition of their difficulty.']
  ],
  A32: [
    ['cr','Chika comparing flats','New tenant','共益費を含めると、今のお住まいより月に八千円高くなりますね。','お住まい respectfully names the listener’s home when making a comparison.'],
    ['cp','Chika checking the drawer','Property agent','この請求書をよく見ると、二か月分がまとめて請求されていますね。','よく見ると points to the document. ね lets the agent check along with you.'],
    ['cp','Friend working late','Housing adviser','遅番の回数によっては、交通費の節約だけで家賃の差を埋められそうです。','そうです after 埋められ expresses your estimate. The estimate stays tentative.'],
    ['cp','Chika after the quote','Moving company','ピアノの運搬費の分だけ、初期費用が増えるんですね。','運搬費 and 初期費用 match the quotation. んですね checks what changed.'],
    ['pc','Workshop owner','Fellow potter','窯の使用料は二人で半分ずつ払うつもりで計算してたんだ。','半分ずつ makes 折半 conversational. つもりで explains the assumption behind your figures.']
  ],
  A33: [
    ['pc','Baker checking a chart','Kitchen teammate','この六十個って、もう焼けた分も入ってる？','って points to the pencilled total. 入ってる？ checks inclusion at speed.'],
    ['pf','Teacher on the phone','Written delivery confirmation','二回に分けての納品は、出発までに全数がそろうことが条件という理解でよろしいでしょうか。','という理解でよろしいでしょうか asks for confirmation before the written terms become final.'],
    ['rp','Hotel guest at breakfast','Fellow volunteer at breakfast','ロールパンの代わりにトーストも用意できますが、どうしますか。','なさいますか honours the guest’s choice. どうしますか fits a decision between peers.'],
    ['rc','Guests awaiting an update','Colleague after the rush','出発時間ばかり気にして、待ってる人に知らせるのが遅れちゃった。','お待ちの方 honours those waiting. 遅れちゃった can express regret to a colleague.'],
    ['pc','Dance organiser','Backstage friend','伝票と運転手さんの話を合わせて考えると、先に届くのは子ども用の衣装だよ。','合わせて考えると explains the reasoning conversationally. だよ flags the result.']
  ],
  A34: [
    ['hp','Hospital receptionist','Volunteer at the entrance','荷物を届けるだけでも、ここで受付ができますか。','受付ができますか asks about procedure. いただけますか asks someone to help.'],
    ['cp','Ren in the lobby','Relative confirming plans','今日はレンさんだけに来てほしいということですね。','Add さん when checking Ren’s role with a relative you barely know.'],
    ['rp','Receptionist at the ward','Another visitor by the seats','家族の方が取りに来るそうです。ここで待っていてもいいですか。','いらっしゃる honours the arriving relative. いいですか seeks permission to wait.'],
    ['cp','Emi in private','Sewing circle members','布は無事に届きました。皆さんにもよろしくとのことです。','とのことです relays the greeting politely. A trailing って works between friends.'],
    ['hc','Stage coordinator','Backstage friend','受け渡しの場所だけ、みんなに知らせてくれると助かるよ。','くれると助かるよ asks a familiar helper. Keep だけ directly after the permitted information.']
  ],
  A35: [
    ['rc','Ren discussing his grandmother','Close relative in the family chat','「そろそろ引退」って、おばあちゃんが自分で言ったの？','おっしゃった honours Ren’s grandmother even inside a casual question. Family wording can differ.'],
    ['rc','Ren’s grandmother','Your own grandmother at home','さっき、「木曜だけは」って言いかけてたよね。','おっしゃりかけました respectfully returns the floor. Keep the unfinished quote in either version.'],
    ['cp','Grandmother talking to family','Grandmother addressing the club','箱が重いからといって、針まで置くつもりはありません。','のよ carries her personal voice. ありません states her decision firmly to the group.'],
    ['cp','Family planning lunch','Club organising committee','せっかく皆さんが集まるので、三十周年のお祝いにしませんか。','皆さん widens the invitation. しませんか proposes the change for everyone to consider.'],
    ['pr','Football club members','Parents hearing about the coach','監督は、遠征の手配を任せても、練習は引き続き見たいとおっしゃっています。','おっしゃっています attributes the wish respectfully when you have the coach’s own words.']
  ],
  A36: [
    ['cp','Ren reading his messages','Coworker juggling tasks','一つ一つはすぐ済んでも、全部はこなしきれませんよね。','ませんよね offers sympathy while keeping a polite distance with a colleague.'],
    ['cr','Ren at breakfast','Senior colleague in private','先ほどは笑っていらっしゃいましたが、ひょっとして無理をなさっていませんか。','なさる respects the colleague. ひょっとして leaves space for a different answer.'],
    ['cp','Ren asking for help','New rehearsal coordinator','稽古の連絡だけでも、私がまとめて引き受けましょうか。','ましょうか offers your own time. だけでも limits the offer to rehearsal messages.'],
    ['fc','Depot supervisor','Family group call','夜八時からは電話に出られないけど、次の朝こっちからかけ直すね。','出かねます is restrained. With family, state the limit and offer a callback with ね.'],
    ['pc','Photography client','Teammate organising prints','納品までは手分けできるけど、追加で印刷するとなると話は別だよ。','話は別だよ draws a firm boundary. Pause before 追加 to flag the extra work.']
  ],
  A37: [
    ['pc','Council adviser','Family member','仕事を始める日は決まってるけど、引っ越す日はまだ決まってないよ。','Replace 勤務開始日 and 転居 with everyday verbs when explaining the two dates at home.'],
    ['pc','Clerk at the counter','Friend checking the form','ここって、今泊まってる所の電話番号のこと？','ここ works when you can point. この欄 identifies the field politely.'],
    ['pc','Clerk returning to the desk','Friend who came along','さっきの「日程が決まり次第」って、どの手続きのこと？','さっき replaces 先ほど in conversation. Keep the clerk’s wording in the quote.'],
    ['ch','Ren’s mother at home','Adviser following up','今日は、何を用意すればよいか伺っただけです。','伺う humbles your own enquiry. だけ keeps the visit’s purpose narrow.'],
    ['pc','Council office','Friend sharing the stall','申し込みの締め切りと、お金を払う締め切りを間違えてたみたい。','みたい admits an apparent mix-up between friends. Name both deadlines before correcting one.']
  ],
  A38: [
    ['pc','Archive discussion','Emi with the banner','名字が同じってだけじゃ、誰が縫ったかまでは分からないよ。','分からないよ cautions a friend. 特定できません describes the limit of the evidence more precisely.'],
    ['cr','Haru checking the recording','History group','この方がおっしゃる「うち」は、峠の向こうの集落のことではないでしょうか。','おっしゃる honours the speaker. ではないでしょうか offers the interpretation tentatively to the group.'],
    ['fc','Exhibition introduction','Friend comparing lyrics','ずっと歓迎の歌だって言われてきたけど、見送りにも歌ってたみたいだよ。','みたいだよ keeps the new reading tentative in a friendly account.'],
    ['fp','Opening speech','Visitors at the station','青羽の歌を受け継いできたのは、ここで働いた人たちなんです。','なんです explains who carried the song. にほかなりません gives the credit ceremonial emphasis.'],
    ['fc','Museum audience','Friend reading the diary','窯開きが始まりだって説もあるけど、日記には違うことが書いてあるよ。','書いてあるよ points a friend to the evidence behind your correction.']
  ],
  A39: [
    ['cp','Emi reviewing the photo','Kiosk owner','この写真だけでは、誰がロープを動かしたかまでは分かりません。','だけでは spells out the limit. A neutral ending helps avoid assigning blame.'],
    ['pc','Owner at the hearing','Friend discussing the kiosk','店の側からすると、電車が着いた直後が一番の稼ぎ時なんだね。','なんだね shares a new understanding. お店 acknowledges the business when addressing its owner.'],
    ['pc','Passenger needing access','Friend testing the route','列を柱の向こうに移したら、ベンチまで通れそう？','通れそう？ asks how the route looks to someone actually trying it.'],
    ['pc','Rehearsal committee','Familiar stage crew','本番の配置はひとまず置いといて、次の稽古では通路を空けておこう。','置いといて sets one issue aside informally. おこう invites joint action.'],
    ['pf','Residents at the meeting','Written meeting summary','門の前を空けておくことについては、全員の意見が一致している。','A plain verb like 一致している can close a formal written record.']
  ],
  A40: [
    ['pc','Waiting passenger','Friend meeting you there','六時は開場で、幕が上がるのはその三十分後だよ。','だよ corrects a friend’s timing. Stress 開場 to distinguish admission from curtain time.'],
    ['hc','Guest at the entrance','Friend attending the show','時間が変わったら、どうやって知らせたらいい？','お知らせする humbles your own action. どうやって asks a friend for their preference.'],
    ['pc','Volunteer covering a shift','Friend on the door','交代の人が来るまで、入口の案内を頼める？','頼める？ asks a familiar helper. State the end point before requesting cover.'],
    ['pc','Display volunteer','Regular backstage partner','放送と同時に、掲示も「開場まであと十分」に替えてね。','ね softens the cue between regular partners. Keep the sign text exact.'],
    ['pc','Sports centre guest','Friend finding the ceremony','正面受付に向かって右に、段差のない通路があるよ。','右手にあります gives formal directions. 右に and あるよ guide a friend.']
  ]
}
