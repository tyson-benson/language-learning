// Later specialist modules. Each row follows the permanent episode order.
const moreWays = {
  FA10: [
    ['cp','Gaming friend','First-time visitor','最初のステージでしたら、先の展開を知らずに遊べますよ。','でしたら introduces a polite option. よ still sounds encouraging.'],
    ['cp','Fellow fan','Screening audience','アニメでは見ているだけだった場面で、今度は自分が選ぶ側になるんです。','Keep the explanation in んです and let the audience imagine making the choice.'],
    ['cp','Regular teammate','New voice chat member','聞いているだけでも構いませんし、チャットでの参加も歓迎です。','歓迎です makes typing sound welcome, especially to someone hesitant about the microphone.'],
    ['cp','Club friends','Open screening group','続きはネタバレ用の部屋で話しませんか。','話しませんか invites everyone to move without singling out the person who nearly spoiled it.'],
    ['cp','Usual group','Visiting fans','次は皆さん、どんな作品を一緒に楽しみたいですか。','皆さん draws the visitors in. たいですか asks for their own preferences.']
  ],
  FA11: [
    ['cp','Close classmate','Reunion organiser','「みおっち」というのは、名簿の高瀬美緒さんのことですか。','というのは quotes the nickname without assuming you may use it yourself.'],
    ['cp','Watch party friend','Discussion group','同僚が来た途端、急に名字で呼ぶようになりましたね。','ましたね invites agreement on the timing while leaving the motive open.'],
    ['cp','Sōta','New club member','役職で呼んでも、必ずしもよそよそしいとは言えませんね。','とは言えませんね questions the interpretation gently, leaving room for another reading.'],
    ['hc','New guest','Longtime co-host','配信では何て呼んだらいい？','お呼びする humbles your action. Even with friends, ask before using a name publicly.'],
    ['cp','Close fellow fan','Guest commentator','今も先輩と呼んでいますが、もう同じチームではないんですね。','と marks the title in a measured recap. んですね conveys a new realisation.']
  ],
  FA12: [
    ['cp','Nao','New puzzle partner','文字盤そのものに塩が残っているなら、一度は中まで水が入ったはずです。','はずです presents your deduction confidently while signalling that you inferred it.'],
    ['cp','Familiar teammate','Club newcomer','ここに何か置いてあった形跡はありますが、時計にしては跡が大きいですね。','ありますが links the observations politely. ね invites a second look.'],
    ['cp','Sōta','Panel guest','今の音が録音だとすれば、鐘を外した日付と矛盾しませんね。','Keep the condition だとすれば. The polite ending belongs to the conclusion.'],
    ['cp','Sōta','Visitor asking for a hint','音が鳴る直前に何が聞こえるか、そこだけ意識してみてください。','てみてください offers a small experiment without giving away the solution.'],
    ['cp','Friend at the controls','First-time player','床をよく見ると、足跡が途中で消えた理由が分かるかもしれません。','かもしれません expands かも and preserves the uncertainty of a hint.']
  ],
  FA13: [
    ['cp','Regular teammate','New teammate','箱にしまうという意味で合っていますか。','という意味 spells out the interpretation for someone whose calls you are still learning.'],
    ['sp','Local teammate','Unfamiliar teammate','ちょっと待ってください。これは捨ててはいけないんですか。','あかん is regional here. いけないんですか checks the same prohibition in standard polite speech.'],
    ['cp','Usual driver','Visiting player','あと一箱は載りますが、積み込むのに十秒はかかりますよ。','Keep both は particles. The minimum time still matters when you soften the delivery.'],
    ['cp','Sōta','New team member','修理するつもりで運んでいたんですね。次は「箱に入れて」にしませんか。','んですね acknowledges the misunderstanding first. Leave the quoted team call short.'],
    ['cp','Kitchen teammates','New shift helpers','空いたお皿だけ下げてください。料理が残っているほうはそのままでお願いします。','お願いします completes the second instruction where familiar teammates could fill in the gap.']
  ],
  FA14: [
    ['cp','Recording partner','Guest director','二つ目は、語尾を上げる直前に少し息が漏れていますね。','ていますね draws attention to an audible detail without judging the performance.'],
    ['cp','Nao','Screening group','笑っているというより、泣くのをこらえているように見えてきました。','見えてきました makes the change in your own perception explicit.'],
    ['cp','Friend acting the part','Guest actor','相手を安心させるつもりで、最後だけ少し明るくしてみてもらえますか。','てもらえますか asks the actor to try a direction and leaves them room to respond.'],
    ['pc','Guest editor','Sōta at the mixing desk','ためらいは残して、返事を少しかぶせてくれる？','てくれる？ asks a familiar collaborator for a favour. は protects the important pause.'],
    ['pc','Animation team','Close animator friend','目が開くまで間を取ったほうが、次の一言が生きると思うよ。','と思うよ sounds conversational while keeping this a suggestion about comic timing.']
  ],
  FA15: [
    ['cp','Nao','Public screening audience','時計屋さんが頭を下げる辺りで、隣の屋台の声に耳を澄ませてみてください。','てみてください invites the audience to listen for themselves and make their own judgement.'],
    ['cp','Watch party friend','Guest subtitler','「れん」の後はセミの声にかき消されて、よく聞こえないんです。','んです explains the gap in your transcript without implying the speaker trailed off.'],
    ['cp','Sōta','New discussion partner','路地に画面が切り替わっても、呼び込みの声はまだ続いていますよ。','続いていますよ points out the continuing voice politely, with the key cue at the end.'],
    ['cp','Close friend','Club presenter','三秒ほど戻すと、「れんげ」とも聞き取れますね。','ほど replaces the offhand かそこら. とも keeps both readings open.'],
    ['cp','Classmate','Mystery panel','「返した」と言ったのは先輩のほうです。後輩の返事は聞き逃しました。','Use と for the quotation. Give the missed reply a separate sentence to flag uncertainty.']
  ],
  FA16: [
    ['cp','Fan chat friends','Visiting critic','右手に着けているように見えるのは、床屋の場面だけです。','だけです limits the claim. ように見える still leaves room for a reflection.'],
    ['cp','Nao','Screening group','「あの夏」と言いかけて、「その頃」に言い直していますね。','Use と for the quoted start. ね invites others to check the correction.'],
    ['cf','Puzzle partner','Film society presentation','鏡に映っていると仮定すれば、髪の分け目が逆であることにも説明がつきます。','であること packages the observation in a more formal analysis. The mirror remains a hypothesis.'],
    ['cp','Usual club circle','Stream viewers','同じ時計にしては傷の位置が違うと最初に気づいたのは、ソウタさんです。','と introduces the observation. Adding さん credits Sōta by name for a wider audience.'],
    ['cp','Fellow fan','Guest speaker','荷物だけ先に着いていたのなら、ご本人が昨日ここにいたとは言えませんね。','ご本人 acknowledges the traveller respectfully while 言えませんね questions the conclusion.']
  ],
  FA17: [
    ['pc','Stream audience','Friend holding the timer','画面が明るくなっても、まだ計測は始まらないよ。','なっても makes a quick correction. よ alerts your friend before they hit the timer.'],
    ['pc','Live viewers','Friend watching beside you','一隻見送ったかと思ったら、もう次の船に乗ってるね。','The live surprise survives in もう and ね even after ます disappears.'],
    ['pc','Event spectators','Regular gaming partner','この区間だけだと遅れてるけど、全体ではまだ〇・八秒リードだよ。','けど lets you correct a misleading split in one conversational breath.'],
    ['pc','Stream audience','Friend watching the replay','屋根伝いに飛んで、港で失った分を取り戻したよ。','取り戻したよ sounds like sharing good news with the person next to you.'],
    ['pc','Event viewers','Teammates after the run','最後の分岐で差が縮まって、自己ベストまであと〇・二秒だったね。','だったね invites teammates to share the near miss. あと keeps the margin clear.']
  ],
  FA18: [
    ['cp','Nao','Translation workshop','「そんな言い方じゃ角が立つよ」と星が言うところが面白いんです。','Keep the star’s casual よ inside the quote. Only the explanation changes register.'],
    ['cp','Regular voice partner','Guest actor','最後の角がぴょんと立つまで、少し間を空けてもらえますか。','少し and もらえますか soften the direction. ぴょん still gives the actor a vivid cue.'],
    ['cp','Sōta','New translation partner','星の形を生かすなら、言葉のとげにかけてみてはどうでしょうか。','てはどうでしょうか puts an idea on the table for the other translator to weigh.'],
    ['cp','Fellow writer','Playtest group','短くした分、誰に怒っているのか分かりにくくなりましたね。','なりましたね lets the group consider a trade-off without blaming an individual writer.'],
    ['cp','Close collaborator','Guest editor','絵を見ればキノコの傘だと分かるので、せりふには雨の話だけ残しませんか。','ので gives the reasoning first. 残しませんか invites the editor into the decision.']
  ],
  FA19: [
    ['cp','Sōta','New reader','見開きの左下のコマに当たるのが、この引きのカットです。','この points out the shot. A simple です is enough for a new reader.'],
    ['cp','Familiar watch partner','Discussion group','ドアがきしむ音を境に、お姉さんの声が急に小さくなりますね。','なりますね invites a shared observation during playback, even with people you have just met.'],
    ['cp','Club friend','Visiting actor','最後に「よ」がつくと、相手を気遣っているようにも聞こえます。','にも keeps this one possible reading. The quoted よ belongs to the character.'],
    ['cp','Nao','Guest reviewer','原作では笑っているのが見えますが、アニメでは息を吐く音しか聞こえないんです。','Paired では frames a careful comparison. んです explains why your reading differs.'],
    ['pc','Fan at a panel','Close manga friend','握手を省いた分、相手の名前を呼ぶところが印象に残ったよ。','残ったよ shares a personal impression and gives your friend space to disagree.']
  ],
  FA20: [
    ['cp','Usual team','Newly matched players','こちらからだと左右が逆になるので、灯台側と呼びましょう。','こちら and ましょう give a mixed team a shared reference point politely.'],
    ['sp','Rapid team call','Match commentator','倉庫の裏に一人確認しました。もう一人いるかどうかは見えません。','The clipped call ends at 確認. Expand it for listeners following the evidence.'],
    ['cp','Close teammates','Visiting players','両方失うくらいなら北は諦めましょう。ナオさんは橋、ソウタさんは港をお願いします。','Use さん and one shared お願いします to assign both roles quickly and politely.'],
    ['sp','Emergency game call','New team in practice','今の指示は取り消します。橋を渡らずに坂を上がってください。','取り消します clearly cancels the first order. A polite instruction can still be urgent.'],
    ['pc','Post-match audience','Regular teammate','渋滞を見越して一人を地上に残したのが効いたね。','効いたね invites a teammate to share the satisfaction of a good call.']
  ],
  FA21: [
    ['pc','Winning pair','Friends on the winning team','最後のあの切り替えにはやられたよ。どうやってあんなに息を合わせたの？','やられたよ can sound admiring among friends. Follow it with genuine curiosity.'],
    ['cp','Close friends','Event host','かっこよく決めるつもりが、最後だけソロになってしまいました。','Expand ちゃった to てしまいました for the host. The joke stays on you.'],
    ['cp','Sōta','New teammate in private','あの動画は削除してほしいですか。それとも、仲間内だけなら大丈夫ですか。','仲間内だけ names a limited audience. Ask privately even when your wording is polite.'],
    ['hc','Unknown poster','Close group chat','本人がそうしてほしいって言ってるから、この切り抜きはもう共有しないでくれる？','A familiar request can stay firm. もう共有しないで names the boundary explicitly.'],
    ['cp','Close teammate','New racing partner','軽い気持ちで言いましたが、あれではあなたのせいにしているように聞こえましたね。すみません。','すみません fits a newer partnership. Name the hurtful implication before apologising.']
  ],
  FA22: [
    ['pc','Meet organiser','Gaming friend','船が出る合図さえ聞こえれば、波の音は小さくても平気だよ。','平気だよ reassures a friend. Keep さえ to protect the one sound you need.'],
    ['cp','Nao','Caption volunteer','どちらも「鐘の音」だと、何の合図か見分けがつきませんね。','どちらも is more measured than どっちも. Describe the difficulty without blaming the volunteer.'],
    ['pc','Display technician','Regular setup partner','ここだと二行になったときにランプが隠れちゃうよ。','隠れちゃうよ flags an unintended consequence while you both look at the screen.'],
    ['pc','First-time visitor','Nao','さっきより飛び立つタイミング、つかみやすくなった？','The shorter question still asks Nao to judge the change for herself.'],
    ['pc','Players at a demo','Regular gaming partners','光る合図に合わせて一度入ってみて、ずれるようなら元に戻そう。','戻そう includes everyone in the decision and makes the trial reversible.']
  ],
  FA23: [
    ['hp','Guest illustrator','Fellow student artist','同窓会の会場の背景を担当したと聞いたんですが、少しお話を聞いてもいいですか。','伺った humbles your hearing the news. 聞いた is natural between peers meeting politely.'],
    ['pc','Convention guest','Close artist friend','椅子の形は別の人で、あの傷を描き込んだのは君なんだね。','先生 acknowledges the guest’s role. Use 君 only if it already fits your friendship.'],
    ['rp','Visiting illustrator','Peer at a workshop','写真に写っていた傷まで残そうと思ったのは、どうしてですか。','思われた honours the artist’s decision. 思った keeps the embedded question plain with a peer.'],
    ['hc','Visiting artist','Close club friend','今の話、会報で紹介してもいい？','ご紹介する humbles the act of publishing. Ask permission even when the guest is a friend.'],
    ['fp','Interview guest','Fellow club member','足音はチームの皆さんが収録して、場面ごとに選んだのが山田さんで合っていますか。','合っていますか checks the credits directly. Keep both roles clear as the wording gets shorter.']
  ],
  FA24: [
    ['cp','Familiar viewer','First-time visitor','あの引き出し、何膳入っていたんでしょうね。包み紙のところ、もう一度見ますか。','でしょうね shares the puzzle without quizzing the visitor. 見ますか leaves the replay optional.'],
    ['cp','Watch party friends','Audience at a screening','おじいさんは新しい橋を渡るたびに箸を買ってくるそうです。','そうです reports the family’s account. おじいさん sounds less intimate than おじいちゃん.'],
    ['cp','Club friend','Visiting learner','橋と箸は、どちらもひらがなで書くと「はし」になります。','A direct explanation avoids implying the visitor should already see the joke.'],
    ['cp','Fellow fan','Visitor asking about Japan','旅先でのお決まりといっても、あの家族だけの話のようです。','ようです makes this a tentative observation based on one family’s story.'],
    ['cp','Regular puzzle partner','Player at a demonstration','看板にも「ありがとう」とありますし、三と九で「サンキュー」と読ませたいのかもしれません。','と quotes the clue more formally. かもしれません keeps the proposed solution tentative.']
  ],
  LA10: [
    ['cp','Ren to Aki','Recounting the memory to a visitor','時刻表を開くたびに、あの日のことを思い出していました。','思い出していました gives the same recurring memory a measured pace when telling someone else.'],
    ['cp','Aki to Ren','Aki telling a café regular','私にしてみれば、お茶に誘われる前から、もうデートだったんです。','んです lets Aki offer her version politely without settling who remembers correctly.'],
    ['cp','Partners at home','Partners choosing a careful tone','６月１日から一緒に暮らしてみて、３０日にまた話しませんか。','話しませんか makes the review date an invitation. みて keeps the arrangement a trial.'],
    ['cp','Ren thinking aloud','Ren answering a neighbour','朝、寝ぼけたまま二人でコーヒーをいれるのが楽しみです。','だな sounds like savouring the thought aloud. です addresses the neighbour directly.'],
    ['cp','Partners over breakfast','Partners opening a serious discussion','一緒にいられてうれしいです。朝の過ごし方だけ、少し変えてみませんか。','A deliberate polite opening can sound earnest here. だけ keeps the proposed change small.']
  ],
  LA11: [
    ['cp','Aki asking Ren','Card committee member','「新生活」と書くと、向こうに住むことにしたように聞こえませんか。','と frames the printed wording for discussion. 聞こえませんか checks its possible effect.'],
    ['cp','Aki to Ren','Café host checking with Ren','皆さんに会いたいけれど、わざわざ集まってもらうとなると気が引けるんですね。','んですね reflects the hesitation back gently instead of pressing for a decision.'],
    ['cp','Aki chatting with Emi','Aki addressing the organisers','一言添えるなら、いつもの「いってらっしゃい」くらいがレンさんらしいかなと思いました。','Complete the trailing かなって with かなと思いました. The tentative suggestion still sounds warm.'],
    ['pc','Curious regular','Close café friend','家のことでちょっと留守にするんだ。ここのコーヒー、恋しくなりそうだな。','家のことで keeps the reason private even as だな brings the friend closer.'],
    ['pf','Audience member','Public announcement','今回は客演であり、移籍が決定したわけではありません。','であり suits an official clarification. The denial concerns the decision to transfer.']
  ],
  LA12: [
    ['cp','Ren to Aki','Ren explaining to a colleague','それを聞かないと、なんだか出かけた気がしないんです。','なんだか keeps the feeling hard to pin down even in a polite explanation.'],
    ['cp','Aki’s folded note','Note to a new travel companion','中身は仙台に着いてからのお楽しみです。','A playful noun ending works between friends. Adding です keeps the surprise intact.'],
    ['cp','Aki to Ren','Travel club acquaintance','先ほど言いそびれたんですが、着いたら写真を一枚だけ送ってもらえますか。','先ほど sounds measured. 一枚だけ keeps the favour small and もらえますか invites a reply.'],
    ['cp','Partners apart','Two new pen pals','これからは、どちらかが旅に出たら、窓の外を撮ることにしませんか。','どちらか and しませんか propose a shared custom without assuming the other person agrees.'],
    ['cp','Actor’s close friend','New castmate','終演の合図が聞こえたら、今度は僕から拍手を送りますね。','送りますね keeps the promise warm. 僕から still marks whose turn it is.']
  ],
  LA13: [
    ['cf','Aki back in her own voice','Aki playing the restaurant host','本日は、そちらの窓とこちらの窓が向かい合っていることにいたしましょう。','本日 and いたしましょう put Aki back in character. The formality is part of their joke.'],
    ['cr','Aki teasing Ren','Aki pretending to greet a VIP','プリンを召し上がるだけにしては、ずいぶん気合いが入っていますね。','召し上がる honours Ren’s eating. Among partners, that exaggerated courtesy can be playful.'],
    ['cp','Aki to Ren','Host guiding new guests','私が「せーの」と言い終わってからにしてくださいね。','と quotes the cue exactly. くださいね helps a group wait for the last sound.'],
    ['cp','Partners laughing on a call','Recounting the mishap to guests','スプーンを入れた途端に、さくらんぼが転がっていってしまいました。','いっちゃった expands to いってしまいました. The sense of an accidental escape remains.'],
    ['pc','Guests at a public toast','Friends on a video call','今度はみんなのグラスが見えたところで乾杯しよう。','みんな and しよう draw friends together. ところで still gives everyone the exact cue.']
  ],
  LA14: [
    ['cp','Aki messaging Ren','Aki explaining the photo to a guest','みんなが笑い出す直前の顔が、いかにも私たちらしいんです。','らしくて leaves an affectionate thought hanging. らしいんです supplies an explanation for a newcomer.'],
    ['cp','Aki confiding in Ren','Aki recounting the evening to a colleague','さっきまでにぎやかだっただけに、帰り道がやけに静かに感じられました。','静かでね makes room for a response. 感じられました finishes the reflection for another listener.'],
    ['cp','Aki to Ren','Someone you have just started dating','予定を変えてほしいというわけではありません。会いたい気持ちは本当ですけど。','というわけではありません clarifies the limit. The softer けど leaves the affection audible.'],
    ['cp','Ren remembering with Aki','A walking partner you address politely','あの信号、二人で渡るときに限ってすぐ青になりますね。','よな sounds reflective and familiar. ますね invites shared recognition more politely.'],
    ['cp','Close friend on a voice note','Prizewinner you just met','こんなにうれしい日だからこそ、一番に報告したかったんですね。','んですね reflects what the winner expressed. Allow a pause for them to add more.']
  ],
  LA15: [
    ['cp','Aki to Ren','Aki clarifying with his family','私も皆さんと一緒に包むものとばかり思っていました。','思っていました describes your past assumption. 皆さん includes the family without claiming an invitation.'],
    ['cr','Aki asking Ren','Aki asking his older sister politely','「今度一緒に」とおっしゃったのは、お母さんですか。','おっしゃった honours his mother as the speaker. Only the quoted words stay unchanged.'],
    ['cp','Grandmother with family','Grandmother greeting a visitor','甘いものが苦手な人に限って、当たりを引くんですよ。','んですよ lets a visitor in on the family joke without assuming they know it.'],
    ['hc','Aki to Ren’s mother','Aki privately to Ren','今度そっちに行くときに作るなら、私も包んでみたいな。','伺う shows consideration to your host. 行く and たいな share a wish with Ren.'],
    ['hc','Aki politely answering an uncle','Aki replying to a close cousin','私も写るなら、三脚持っていこうか？','持っていこうか offers the same help without the humble verb for visiting.']
  ],
  LA16: [
    ['cp','Aki telling Ren','Aki telling an acquaintance','見本が通れば、表紙まで任せてもらえるそうです。','そうです reports the publisher’s offer politely. Keep the condition so the job stays tentative.'],
    ['cr','Ren to Aki','Interviewer addressing Aki','ずっと描きたいとおっしゃっていた夜の街ですね。','おっしゃっていた honours what Aki said. 描きたい stays in her own voice.'],
    ['cp','Aki explaining to Ren','Aki speaking to the editor','すべての日程を空けておくと、ほかの仕事まで断ることになりかねません。','日程 names the scheduling issue explicitly. なりかねません frames a possible cost without assigning blame.'],
    ['ch','Aki planning with Ren','Aki checking with the publisher','お引き受けするにしても、毎週通う必要があるかどうか、事前に伺いたいです。','お引き受けする and 伺う refer to your own actions when addressing the publisher.'],
    ['cp','Flatmate','Performer at rehearsal','これを機に、もう一度舞台に立ちたいんですね。','んですね acknowledges the performer’s hopes before raising the clash with rehearsal.']
  ],
  LA17: [
    ['cp','Ren to Aki','Walk organiser to visitors','空模様を見てから、橋を渡る時間を決めましょう。','見てから spells out when the decision comes. ましょう keeps the group involved.'],
    ['cp','Aki describing a sketch to Ren','Aki answering a gallery visitor','雨上がりならではの、足元にもう一つ町があるような感じが好きです。','ような spells out the visual comparison. 好きです keeps the explanation personal.'],
    ['cp','Ren imagining with Aki','Ren chatting to a visitor','選べるものなら、五分だけ降って、あとは晴れてほしいですね。','ほしいですね shares the wish with your listener. な sounds more like musing aloud.'],
    ['cp','Aki to Ren','Guide to a new walking group','逆に歩けば、ちょうどあの店の明かりがつく頃に着きますよ。','着きますよ offers a reassuring prediction without revealing the surprise.'],
    ['cp','Visiting cousin','New visitor to town','風が弱くても、工房で作り方を見せてもらえるそうです。','Replace the quoted news ending って with そうです when passing it on politely.']
  ],
  LA18: [
    ['cp','Aki wondering with Ren','Aki speaking with a sewing circle member','ここだけ空けてあるのは、あとで何か縫い足すためでしょうか。','ためでしょうか turns private speculation into a gentle question for someone who might know.'],
    ['cp','Ren quoting Grandma to Aki','Ren relaying the request to visitors','糸は切らずにそのままにしておいてほしいとのことです。','とのことです marks the request as someone else’s. Keep 切らずに so nobody trims the thread.'],
    ['cp','Aki showing Ren','Aki explaining to a guest','道が途切れたと見せかけて、実は裏まで続いているんです。','実は sets up the reveal. んです explains the trick as you turn the fabric.'],
    ['pc','Thank-you to the sewing circle','Aki talking to Ren','おばあちゃんのあの一針があってこそ、バスが動き出したんだよ。','んだよ sounds intimate. あってこそ gives Grandma just as much credit in private.'],
    ['pr','Fellow animator','Guest composer','音を入れないままになさったのは、絵の動きを際立たせるためですか。','なさった honours the composer’s choice. The question still leaves the intention open.']
  ],
  LA19: [
    ['cp','Aki to Ren','Visitor sharing the booth','撮り直せるのは一回だけですし、失敗してもそのままにしませんか。','しませんか invites agreement on keeping mistakes. ですし gives a reason without insisting.'],
    ['cp','Ren reacting to Aki','Ren checking with a colleague','えっ、僕が朝礼で話を聞いているときの顔ですか。','The surprised えっ can stay. 顔ですか makes the rest a polite check.'],
    ['cp','Aki telling Ren','Aki recounting the story at the café','我慢していたのに、レンと目が合った途端に吹き出してしまいました。','Expand ちゃった to てしまいました while keeping the instant of eye contact in 途端に.'],
    ['cp','Aki explaining to Ren','Aki showing the picture to a visitor','二人ともぶれているからこそ、あのときの笑い声まで思い出せるんです。','からこそ still celebrates the blur. んです explains why the picture matters to you.'],
    ['cp','Birthday group chat','Acquaintances recording together','最後の一回に限って、犬まで歌い出しましたね。','ましたね shares the laugh politely. まで treats the dog as one more singer.']
  ],
  LA20: [
    ['cp','Aki to Ren','Aki to another invited guest','招待状は一通ですが、返事は一人ずつ出すようです。','ようです passes on your reading of the instructions without claiming to speak for the hosts.'],
    ['cr','Close friends getting married','Older couple you know socially','初めて出会われた本屋さんで写真を撮るなんて、お二人らしいですね。ご結婚おめでとうございます。','出会われた and お二人 honour the couple. Keep the bookshop detail for warmth.'],
    ['rc','Older acquaintance','Close musician friend','私たちの話は置いといて、当日はどんな曲を演奏するの？','演奏するの？ redirects attention to a friend’s music without the honouring なさる.'],
    ['cp','Aki to Ren','Aki confiding in an older friend','うれしかったです。だからといって、明日にでも式を挙げたいわけではないんです。','わけではないんです corrects a possible assumption while leaving the happiness intact.'],
    ['cp','Fellow artist friend','Gallery acquaintance','自分の絵が並ぶところを、つい想像してしまいますね。','してしまいますね admits a private daydream without suggesting the gallery made an offer.']
  ],
  LA21: [
    ['cp','Aki asking Ren','New pet sitter','丸がついているのは、誰かが来たという意味ですよね。','という意味ですよね checks your reading of the mark. Wait for confirmation before feeding.'],
    ['rc','Ren treating the cat as a VIP','Ren dropping the joke','今朝はまだ何も食べてないって、この子が言ってるよ。','召し上がる and おっしゃる give the cat comic dignity. 食べる and 言う bring it back down.'],
    ['cp','Ren reassuring Aki','Ren updating the owner politely','朝ご飯は僕があげました。記録もしたつもりだったんですが。','State the feeding clearly with ました. The uncertainty in つもり concerns only the log.'],
    ['cp','Owner who is a friend','Owner you have just met','窓は閉めておきました。今は例の座布団で大の字になっています。','ておきました confirms the precaution. 大の字 still gives the owner an affectionate picture.'],
    ['pc','Garden organiser','Neighbour you know well','朝採った分は、もうお隣に届けてあるよ。','てあるよ reassures a friend that the delivery is already taken care of.']
  ],
  LA22: [
    ['cp','Ren reacting to Aki','Workshop visitor to the artist','捨てるのかと思ったら、その青い切れ端が川になったんですね。','んですね shares your discovery with the artist. 思ったら preserves the surprise.'],
    ['cp','Ren asking Aki','Visitor in the studio','あえてそのまま並べてあるんですか。','あえて can suggest a deliberate artistic choice. わざと may sound accusatory with a sharp delivery.'],
    ['cp','Aki explaining to Ren','Aki answering a visitor','こう見えても私なりに、影の濃さで分けているんです。','私なりに lets Aki own her method. んです invites the visitor into the process.'],
    ['cp','Aki asking Ren','Aki asking a workshop volunteer','次に来るとき、厚紙だけ切ってもらえると助かります。','助かります frames the task as helpful. 厚紙だけ sets a clear limit on the favour.'],
    ['pc','Workshop volunteer','Friend helping out','布をかけるのは手前の台だけで、奥はそのままってことだね。','ってことだね checks the shared plan conversationally. Keep both bench positions explicit.']
  ],
  LA23: [
    ['cp','Aki updating Ren','Aki answering an acquaintance','原稿を見てもらえることにはなりましたが、出版が決まったとまでは言えません。','までは言えません politely stops the listener from taking a review as a publishing deal.'],
    ['cp','Ren confiding in Aki','Ren talking to a mentor','ゆくゆくは、僕も路線を考える側に回りたいと思っています。','たいと思っています presents the ambition as something Ren has been thinking about.'],
    ['cp','Aki to Ren','Aki to a new collaborator','早いに越したことはありませんが、睡眠時間まで削らないでくださいね。','くださいね softens the concern. Keep the limit audible after expressing your preference for speed.'],
    ['cp','Ren answering his mother','Ren answering a family acquaintance','僕は研修に申し込みました。あきのことは本人から聞いてくださいね。','本人から聞いてくださいね gently hands the other half of the news back to Aki.'],
    ['pc','Reunion acquaintance','Close friend backstage','二人で出てみようって話はしてるけど、まだ応募はしてないよ。','The original already uses conversational って. Changing the ending keeps the partner equally anonymous.']
  ],
  LA24: [
    ['cp','Aki welcoming Ren','Aki’s carefully rehearsed greeting','言いたいことがあんなにあったのに……。おかえりなさい。','おかえりなさい gives the greeting its full shape. The pause can still carry the emotion.'],
    ['cp','Aki talking to Ren','Aki telling a café regular','帰りにここを通ると、「お疲れさま」と言ってくれるんです。','Keep the machine’s greeting verbatim. くれるんです conveys why Aki enjoys hearing it.'],
    ['cp','Partners on an errand','New walking companion','散歩がてら、商店街のほうまで買いに行きませんか。','行きませんか invites someone along politely. がてら still combines the errand and the walk.'],
    ['cp','Ren sharing a wish with Aki','Two friends who still use です','こうやって、どうでもいい話をしながら歩きたかったんです。','んです can convey a heartfelt admission even when the two speakers retain polite endings.'],
    ['cp','Returning childhood friend','Old friend you address politely','また二人で、船を見ながらコロッケを食べられてよかったですね。','ですね invites the listener to share that feeling about a familiar ritual.']
  ],
  SA15: [
    ['rp','Guest planning a visit','Fellow traveller','どの辺りの写真があれば、予定を立てやすいですか。','ご予定 and でしょうか show consideration to a guest. Let the traveller choose which photos matter.'],
    ['pc','Ishii at a meeting','Colleague sorting photos','これだと、降り場から通用口までがどうなってるか分からないね。','これだと points to the photos. Keep both endpoints so the missing stretch is clear.'],
    ['rp','Partner checking the guest’s route','Fellow staff member','利用する金曜の夜も、この扉は開いていますか。','ご利用になる honours the guest using the door. A staff check can use 利用する.'],
    ['hp','Guest awaiting an update','Colleague coordinating the visit','幅は確認できました。夜の出入りについては六時までに連絡します。','ご連絡します humbles the update to a guest. Keep the same deadline with your colleague.'],
    ['hp','Theatre guest','Fellow volunteer','開場前の様子を短い動画で送ることもできます。','お送りする shows consideration for the recipient. も keeps the video an option.']
  ],
  SA16: [
    ['pc','Ski school partner','Familiar ski instructor','英語で案内するのは最初の説明だけなの？','だけなの？ checks the limit directly with a friend. のでしょうか gives a partner more space.'],
    ['pr','Instructor explaining a rota','School director describing the instructors','後半は二班に分かれて、それぞれ別の先生が担当なさるんですね。','担当なさる raises the teachers doing the work. んですね checks the plan as before.'],
    ['rp','Guest deciding on a lesson','Fellow parent at the school','最初から最後まで、家族みんなで一緒にレッスンを受けたいですか。','ご希望 asks about the guest’s wishes tactfully. たいですか asks a peer directly.'],
    ['pc','Kato in a planning meeting','Close colleague comparing options','九十分なら、最初から最後まで両方の言葉で対応できるんだって。','んだって reports what you heard informally. Keep the ninety-minute condition explicit.'],
    ['pc','Family at the counter','Friends choosing a workshop','午後の回に変えれば、みんな一緒に参加できるよ。','変えれば gives friends the practical condition quickly. The promise still depends on switching sessions.']
  ],
  SA17: [
    ['pc','Guest with an old notice','Friend checking the lift','これ、昨日の発表だよ。今日の再開時刻はまだ出てないよ。','今日 replaces 本日. Keep まだ so nobody takes yesterday’s time as a new estimate.'],
    ['hp','Resort contact on the phone','Colleague handling the call','十一時ごろにまた状況を知らせてくれるということですね。','いただける acknowledges a favour formally. くれる works internally. Both promise a further update.'],
    ['rp','Coach company dispatcher','Colleague counting seats','早い便について聞いてきた人が、全員乗るとは限りません。','お問い合わせのあった方 respectfully describes guests. With colleagues, keep the caution in とは限りません.'],
    ['hc','Group awaiting a call','Close travel companion','何も変わらなくても、お昼の十二時にもう一度連絡するよ。','連絡するよ sounds personal. Retaining the midday promise matters even when you have no news.'],
    ['pc','Guest at the cinema','Friend waiting outside','二時って、上映を再開できるかどうか決める時間だよ。','って introduces the disputed time. Keep かどうか to separate a decision from a definite restart.']
  ],
  SA18: [
    ['rc','Receptionist during a shift','Close colleague in private','この前のこと、ちょっと話したいんだけど、今いい？','今いい？ works with an established colleague. Pause for an answer before discussing anything personal.'],
    ['hp','Receptionist affected by the report','Peer in a private debrief','私の書き方のせいで、説明の手間までかけてしまって、すみませんでした。','すみませんでした fits a peer. Keep 私の書き方 to own the burden your wording created.'],
    ['pc','Receptionist agreeing on limits','Close colleague preparing training','研修では、受付と予約確定の違いだけ取り上げるよ。','だけ carries the privacy promise. Preserve it even in a shorter handover.'],
    ['rp','Trainee in a formal session','New colleague in practice','この表示を見たら、お客様にどう伝えますか。','お伝えになる honours the trainee. 伝えますか addresses them politely while お客様 respects the guest.'],
    ['ph','Volunteer receiving an apology','Event director receiving an apology','修正したつもりでしたが、私が古い進行表をお渡ししてしまいました。','お渡しする humbles your action. Retain 私が so the apology owns the mistake.']
  ],
  SA19: [
    ['fp','Campaign review panel','Colleague drafting the headline','これは問い合わせの件数です。実際に何人来たかは、この数字からは分かりません。','Two short sentences explain the evidence limit more directly than 裏付けるものではありません.'],
    ['pc','Project partners','Regular design teammate','実際に届いた質問をもとに、駅からの行き方を紹介しない？','紹介しない？ invites your teammate to build on the idea. 届いた sounds conversational.'],
    ['hp','Partner organisation','Peer on a shared team','こちらで英訳を引き受ける代わりに、そちらで経路を確認してもらえますか。','いただけますか gives extra deference. もらえますか still invites agreement to the exchange.'],
    ['fp','Organisers deciding on a deadline','Colleague preparing artwork','明日の朝までに確認が取れなければ、今回は地図を外しませんか。','外しませんか makes the proposal direct. It still leaves the decision open until morning.'],
    ['hp','Two growers awaiting a draft','Print coordinator','両方の農園が原稿を確認してから、印刷に回します。','ご確認いただく recognises the growers’ help. An internal brief can simply name who checks.']
  ],
  SA20: [
    ['fp','Shuttle owner at a meeting','Longstanding project colleague','来季は共同企画への参加を見送るということですね。','ということですね checks the scope. Mention the joint project to avoid implying a service closure.'],
    ['rp','Owner who drew the map','Fellow team member who drew it','前に描いてくれた地図のおかげで、乗り場の説明がずいぶん楽になりました。','くださった honours the owner’s contribution. くれた still recognises a teammate’s help.'],
    ['hp','Owner requesting discretion','Fellow organiser sitting out','会議では、今回は参加を見送るとだけ伝えます。','見送られる honours the owner. とだけ protects the agreed limit on what you may share.'],
    ['hc','Owner extending an invitation','Longtime friend in the same town','春にそっちに行くときは、ぜひ一緒に行かせてね。','伺う becomes 行く between friends. ぜひ keeps your enthusiasm audible.'],
    ['hp','Orchestra director','Fellow festival organiser','次回の案内は、そちらから連絡をもらってからのほうがいいですか。','ご連絡をいただく acknowledges the director’s initiative. もらう still lets a peer choose the timing.']
  ]
}
