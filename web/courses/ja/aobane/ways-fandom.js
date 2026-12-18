// Anime and gaming. Pairs follow episode order within each permanent module ID.
const fandomWays = {
  FB01: [
    ['ph','New club members','Hosts at a formal event','はじめまして。なおと申します。','と申します is a humble way to introduce yourself to the hosts.','はじめまして。なお と もうします。','はじめまして。なお です。'],
    ['pc','Club introductions','Friend picking a show','アニメが好きだよ。','だよ offers a personal tip to someone who knows you.','あにめ が すき だ よ。','あにめ が すき です。'],
    ['pc','New member','Regular gaming partner','私もゲーム好き！','Keep も for the shared interest. Friends often leave out が here.','わたし も げーむ すき！','わたし も げーむ が すき です。'],
    ['pc','Sōta on your first call','Sōta after agreeing on names','そうたは？','Keep さん until you know Sōta is comfortable using first names alone.','そうた は？','そうた さん は？'],
    ['pc','Fans you just met','Friend browsing games','どんなゲームが好き？','Raise your voice slightly on 好き to invite an answer.','どんな げーむ が すき？','どんな げーむ が すき です か。']
  ],
  FB02: [
    ['pc','Club check-in','Friend about to discuss the plot','２話まで見たよ。','第 can drop in chat. まで still includes episode two.','にわ まで みた よ。','だいにわ まで みました。'],
    ['pc','New fan','Close friend','何話まで見た？','見ましたか welcomes a newcomer. With a friend, a rising 見た？ asks the same question.','なんわ まで みた？','なんわ まで みました か。'],
    ['pc','Fan in the group chat','Friend about to spoil the ending','まだ。ネタバレなしでね。','ね asks for cooperation. A sharp まだ alone could sound abrupt.','まだ。ねたばれ なし で ね。','まだ です。ねたばれ は なし で おねがいします。'],
    ['pc','New club members','Friends watching together','１話の話をしよう。','しよう includes your friends in the plan, just as しましょう includes the group.','いちわ の はなし を しよう。','いちわ の はなし を しましょう。'],
    ['pc','Mixed viewing group','Regular watch party','じゃあ、２話までにしようか。','Adding か gives friends a chance to agree on the limit.','じゃあ、にわ まで に しよう か。','じゃあ、にわ まで に しましょう。']
  ],
  FB03: [
    ['pc','Owner of the borrowed game','Friend sharing the controls','「つづきから」でいい？','Keep the menu label exact. Only the check after で changes.','「つづき から」 で いい？','「つづき から」 で いい です か。'],
    ['pc','Player showing you the menu','Your usual teammate','音の設定ってどれ？','って brings up the setting while your friend is looking at the screen.','おと の せってい って どれ？','おと の せってい は どれ です か。'],
    ['pc','Club instructor','Friend testing captions','字幕、出たよ。','よ lets your friend know the fix worked on your screen.','じまく、でた よ。','じまく が でました。'],
    ['pc','New player at the controls','Friend about to erase a save','戻って！','A quick て request can sound urgent. Use it when the danger is clear.','もどって！','もどって ください。'],
    ['pc','New partner','Friend checking the language','字幕は日本語だよ。','だよ supplies information your friend cannot see from their side.','じまく は にほんご だ よ。','じまく は にほんご です。']
  ],
  FB04: [
    ['cp','Fellow traveller in the scene','Station attendant','切符はどこですか。','Adding ですか turns the quick search into a question for staff.','きっぷ は どこ です か。','きっぷ は どこ？'],
    ['pc','Screening host','Friend watching beside you','今の、ミナだった？','だった asks about the voice that just ended while the scene is still fresh.','いま の、みな だった？','いま の は みな です か。'],
    ['pc','Conductor checking tickets','Friend helping you search','切符がないんだ。','ないんだ explains why you are looking through your bag.','きっぷ が ない ん だ。','きっぷ が ありません。'],
    ['pc','Another viewer','Friend replaying the clip','誰の切符？','Finish on 切符 with a questioning rise when the object is already clear.','だれ の きっぷ？','だれ の きっぷ です か。'],
    ['pc','Club discussion leader','Friend checking your guess','荷物、船の中にある？','ある asks directly where the parcel is. The pause sets up the topic.','にもつ、ふね の なか に ある？','にもつ は ふね の なか です か。']
  ],
  FB05: [
    ['pc','Nao in a new group','Regular gaming partner','今夜、一緒に遊ばない？','A rising 遊ばない？ invites your friend and leaves room to decline.','こんや、いっしょ に あそばない？','こんや、いっしょ に あそびません か。'],
    ['pc','Session organiser','Friend arranging a match','８時だよね？','だよね checks a time you think you both remember.','はちじ だ よ ね？','はちじ です ね。'],
    ['pc','Host of an unfamiliar room','Friend running a private room','あと一人、入れる？','入れる？ checks capacity before you invite someone into your friend’s room.','あと ひとり、はいれる？','あと ひとり、はいれます か。'],
    ['pc','New voice chat group','Friends in your team','チャットでもいい？','でも presents text as an alternative. Keep the question so others can respond.','ちゃっと でも いい？','ちゃっと でも いい です か。'],
    ['pc','New host','Friend organising the team','９時までなら大丈夫だよ。','なら keeps your limit clear even with a reassuring だよ.','くじ まで なら だいじょうぶ だ よ。','くじ まで なら だいじょうぶ です。']
  ],
  FB06: [
    ['pc','New club member','Friend rushing ahead','ちょっと待って。','Keep ちょっと to soften the request. The rival’s 待て！ gives an order.','ちょっと まって。','ちょっと まって ください。'],
    ['pc','Stranger at a screening','Friend blocking your seat','ごめん、ちょっと通っていい？','ごめん prepares your friend to move. Leave the rival’s どけ！ in the scene.','ごめん、ちょっと とおって いい？','すみません。とおって も いい です か。'],
    ['cp','Nao sharing a picture','Artist you just met','ちょっと見せてもらえますか。','もらえますか asks whether the artist can do you a favour.','ちょっと みせて もらえます か。','ちょっと みせて くれる？'],
    ['cp','Friend watching the rival','Viewer at a first screening','あの声、おもしろいですね。','Keep ね for shared amusement while です adds a little distance.','あの こえ、おもしろい です ね。','あの こえ、おもしろい ね。'],
    ['pc','New screening host','Friend holding the remote','音、少し下げてくれる？','少し limits the change and くれる？ asks for help without issuing an order.','おと、すこし さげて くれる？','おと を すこし さげて もらえます か。']
  ],
  FB07: [
    ['cp','Friend driving the cart','New driver on voice chat','青いドアです。','A clear です identifies the door for a driver you just met.','あおい どあ です。','あおい どあ だ よ。'],
    ['cp','Regular teammate','Player joining the tutorial','次は右に曲がってください。','ください suits a guided instruction. Put 右 early enough for the player to react.','つぎ は みぎ に まがって ください。','つぎ は みぎ に まがって。'],
    ['cp','Friend correcting the route','New team navigator','右ではなくて、左ですね。','ではなくて expands じゃなくて. ですね checks that you heard the correction.','みぎ で は なくて、ひだり です ね。','みぎ じゃ なくて、ひだり だ ね。'],
    ['cp','Friend on a broken connection','Unfamiliar map reader','もう一度、ゆっくり言ってもらえますか。','もう一度 and もらえますか ask for another attempt without blaming the speaker.','もう いちど、ゆっくり いって もらえます か。','もう いっかい、ゆっくり いって。'],
    ['cp','Regular driver','Guest driving for the first time','橋を渡ってから、左です。','Keep てから in both versions so the driver crosses before turning.','はし を わたって から、ひだり です。','はし を わたって から、ひだり だ よ。']
  ],
  FB08: [
    ['pc','Screening organiser','Friend choosing a trailer','１話って何分？','って marks one episode as the unit you want to time.','いちわ って なんぷん？','いちわ は なんぷん です か。'],
    ['pc','New viewer','Friend comparing trailers','明るい話だね。','だね invites your friend to share the impression.','あかるい はなし だ ね。','あかるい はなし です ね。'],
    ['pc','Club poll discussion','Friend choosing between shows','こっちのほうが好きかな。','かな makes your preference sound tentative and leaves room for another choice.','こっち の ほう が すき かな。','こっち の ほう が すき です。'],
    ['pc','Club review readers','Nao asking for a short show','短くておもしろいから、おすすめだよ。','だよ points the recommendation directly at a friend who asked for it.','みじかくて おもしろい から、おすすめ だ よ。','みじかくて おもしろい から、おすすめ です。'],
    ['pc','Fan you just met','Friend in a quiet mood','静かなアニメはどう？','どう？ invites a reaction without assuming your friend wants the same mood.','しずかな あにめ は どう？','しずかな あにめ は どう です か。']
  ],
  FB09: [
    ['pc','New trading partner','Friend checking items','白い封筒、持ってるよ。','持ってる shortens 持っている. よ tells your teammate what is in your inventory.','しろい ふうとう、もってる よ。','しろい ふうとう を もっています。'],
    ['pc','Session leader','Friend collecting items','切手、あと２枚いるよ。','いる means “need” here. Keep 枚 for the flat stamps.','きって、あと にまい いる よ。','きって が あと にまい ひつよう です。'],
    ['pc','Member exchanging duplicates','Friend with spare envelopes','青い封筒、１枚くれる？','くれる？ asks if your friend will give you one. Wait for their answer.','あおい ふうとう、いちまい くれる？','あおい ふうとう を いちまい ください。'],
    ['cp','Sōta before signing off','New player leaving the room','もうセーブしましたか。','しましたか keeps the check polite while もう asks whether saving has finished.','もう せーぶ しました か。','もう せーぶ した？'],
    ['pc','New delivery partner','Regular teammate','３個だね。今、届けたよ。','ね confirms the count with your partner. よ reports a new result.','さんこ だ ね。いま、とどけた よ。','さんこ です ね。いま、とどけました。']
  ],
  FB10: [
    ['pc','New club member','Friend sharing favourites','私もそのアニメ好き！','も signals a shared interest. The short ending sounds enthusiastic between friends.','わたし も その あにめ すき！','わたし も その あにめ が すき です。'],
    ['pc','Guest without captions','Friend on the sofa','字幕、つけようか？','ようか offers to handle it yourself and gives your friend the choice.','じまく、つけよう か？','じまく を つけましょう か。'],
    ['cp','Friend after the finale','Guest at their first screening','最後の場面、ちょっと悲しかったですね。','Add です after 悲しかった and keep ね to invite the guest’s reaction.','さいご の ばめん、ちょっと かなしかった です ね。','さいご の ばめん、ちょっと かなしかった ね。'],
    ['cp','Friend leaving early','Guest with a short break','じゃあ、１回だけ遊びましょう。','ましょう includes the guest. だけ shows you heard their time limit.','じゃあ、いっかい だけ あそびましょう。','じゃあ、いっかい だけ あそぼう。'],
    ['pc','Guest at another club','Friend planning a regular watch party','また来週、一緒に見ない？','見ない？ is a friendly invitation here. Let the final vowel rise.','また らいしゅう、いっしょ に みない？','また らいしゅう、いっしょ に みません か。']
  ],
  FI01: [
    ['cp','Friend comparing voices','Club viewing group','切符を買うのはミナだと思います。','Keep だ inside the thought. The polite ending goes on 思います.'],
    ['cp','Nao replaying a line','Subtitling workshop host','「買っとく」は「買っておく」という意味ですか。','Quote the contraction unchanged and use という意味ですか to check its meaning.'],
    ['cp','Friend debating a take','Visiting voice coach','私には「予約しようか」と聞こえました。','私には marks your own hearing of the line, allowing the coach to disagree.'],
    ['cp','Friend reading along','Caption editor asking for feedback','字幕だけだと、誰が頼んだのか少し分かりにくいです。','少し softens the criticism. 字幕だけ narrows it to what readers can see.'],
    ['cp','Friends comparing notes','Club discussion leader','聞き直してみたら、頼まれたのは弟のほうでした。','みたら presents the correction as a discovery you made by checking.']
  ],
  FI02: [
    ['cp','Regular teammate','New player asking for help','今、どのバージョンで遊んでいますか。','Expand 遊んでる to 遊んでいます when checking a newcomer’s setup.'],
    ['cp','Teammate testing the gate','Public guide readers','今は夜だけ通れるようになりました。','今は flags the update for readers who remember the old daytime route.'],
    ['cp','Friend blaming a stamp','Player reporting a problem','切手が原因かどうかは、まだ分かりません。','原因 neutrally names a possible cause. せい can already sound like blame.'],
    ['pc','Author of an old guide','Friend sharing a screenshot','前のバージョンなら、それで行けたよね。','なら limits agreement to the older version. よね recalls how you played together.'],
    ['cp','Teammate stuck in rain','A player you just met','雨が降っていたら、別の入口を試してみてください。','試してみてください presents the route as something the player can test.']
  ],
  FI03: [
    ['cp','Nao comparing takes','Guest actor at a screening','話し方が変わっても、声は同じですね。','ですね invites the guest to comment on the contrast you heard.'],
    ['pc','New club member','Friend juggling two jobs','よかったら、私がやるよ。','よかったら lets a friend decline. The rival’s 任せたまえ would sound theatrical.'],
    ['cp','Friends guessing a backstory','New discussion partner','二人は前から仲がいいみたいですね。','Keep みたい for an inference. ですね lets the listener offer another interpretation.'],
    ['cp','Sōta replaying the scene','Guest leading a listening exercise','ここだけ、急に素に戻ったように感じました。','ように感じました presents the change as your impression of the performance.'],
    ['pc','New performer','Friend rehearsing with you','もう一回、お願いしてもいい？','一回 suits another rehearsal take. てもいい？ gives your friend a choice.']
  ],
  FI04: [
    ['cp','Nao at the lever','New partner on voice chat','そちらには何が見えていますか。','そちら pairs naturally with 見えていますか when you first connect.'],
    ['cp','Nao watching the lever','New co-op partner','三つ目が光ったら、私が合図しますね。','私が makes the caller explicit. ね invites the other player to acknowledge the plan.'],
    ['cp','Friend at the lever','Player learning the puzzle','私が合図するまで、レバーを引かないでください。','ください makes the warning courteous. The limit before まで stays exact.','わたし が あいず する まで、ればー を ひかないで ください。','わたし が あいず する まで、ればー を ひかないで。'],
    ['cp','Friend after a false start','Guests on a group call','すみません、今の合図は取り消します。もう一度やりましょう。','Name the cancelled signal when several players may have heard different things.'],
    ['cp','Regular team','New puzzle group','合図する人を一人に絞りませんか。','ませんか invites agreement before assigning the caller in a new team.']
  ],
  FI05: [
    ['pc','Member explaining a listing','Friend comparing games','これって、１回にかかる時間？','って already sounds conversational. A rising 時間？ works between friends.'],
    ['cp','Sōta considering a game','New member asking for advice','途中でやめにくいと言っていましたよ。','Expand って言ってた to と言っていました while keeping the warning attributed to the reviewer.'],
    ['cp','Friend checking the patch','New player reading an old review','今は途中でも保存できるようです。','ようです keeps the update tentative until you have tested it yourself.'],
    ['cp','Sōta between shifts','New fan choosing a game','短時間で遊ぶなら、こちらのほうが向いていますよ。','こちら points politely to one listing. よ still makes it a personal recommendation.'],
    ['cp','Fellow gamer looking for co-op','Visitor at the demo table','お二人で遊ぶなら、もう一つのほうがよさそうです。','お二人 acknowledges both visitors. よさそう leaves the decision with them.']
  ],
  FI06: [
    ['cp','Friends recalling the first episode','New viewers comparing clues','この音、最初の駅でも聞きましたよね。','よね asks about a shared memory. Use it with viewers who saw that scene.'],
    ['cp','Friend sorting stills','Club member checking the order','出発する前に、手紙を渡したんですよ。','んですよ keeps the explanation warm. Stress 前 to settle the order.'],
    ['cp','Friend retelling the flashback','Guest leading a discussion','「あの子」というのは、駅で会った子のことですか。','というのは marks the words you need clarified before you name a candidate.'],
    ['cp','Nao disagreeing about the order','Discussion group revisiting a scene','先に降りたのはミナではなかったでしょうか。','でしょうか offers a competing memory gently when the group recalls another order.'],
    ['cp','Friends checking a time jump','Club audience after a correction','私が順番を逆に覚えていたようです。','私が takes responsibility for the mix-up without suggesting the other viewer was mistaken.']
  ],
  FI07: [
    ['cp','Friend comparing saves','Player sharing a walkthrough','どの時点で庭が変わりましたか。','Ask about 庭 rather than the player’s choices to avoid inviting spoilers.'],
    ['cp','Nao at sunset','New partner sharing the save','日が暮れる前に返さないといけませんね。','Finish the thought after ないと so a new partner hears the obligation clearly.'],
    ['cp','Teammate giving hints','Club helper at a puzzle table','答えは言わずに、ヒントだけもらえますか。','だけ sets your boundary. もらえますか asks the helper to work within it.'],
    ['cp','Sōta checking your choices','Member giving feedback','先に種を預けておけばよかったです。','よかったです expresses your own regret here, leaving the other player free to experiment.'],
    ['cp','Friend avoiding spoilers','Reader of a public hint thread','選択肢を一つ変えたところ、先に進めました。','ところ links your test to its result without revealing which option worked.']
  ],
  FI08: [
    ['cp','Nao comparing times','Festival volunteer','上映のあとでもトークに間に合いますか。','かな wonders aloud. ますか addresses the volunteer directly and invites an answer.'],
    ['pc','Fans gathering outside','Friend heading to the old room','会場、２階に変わったんだって。','んだって passes on news from the announcement in a conversational voice.'],
    ['pc','Stranger with a fan badge','Friend sharing a favourite','私もその作品、好きなんだ。','なんだ keeps the sense of revealing a personal connection to the show.'],
    ['hp','Visiting creator at a panel','Fellow club artist','空の色について、もう少し教えてもらえますか。','いただけますか shows deference to the guest. もらえますか works well between club members.'],
    ['pc','Festival volunteer confirming plans','Friend checking the forecast','雨でも上映するんだね。','んだね shares the news that your plans can go ahead.']
  ],
  FI09: [
    ['pc','Organiser of the stream','Friend handling the stream','この部屋の音声も配信されるの？','も asks whether this room is included too. の requests clarification from your friend.'],
    ['pc','Player speaking privately','Friend checking privacy settings','名前、出さないほうがいい？','Keep the question private even when the wording is casual. Wait for a clear reply.'],
    ['cp','Friends sharing a call','Guest players in the relay','次の回から通話を分けましょうか。','次の回 names the changeover clearly for guests who just joined.'],
    ['cp','Friend about to repost','Public relay team','共有する前に、参加者全員に確認しましょう。','参加者全員 specifies whose permission the team needs before sharing.'],
    ['pc','Players and stream audience','Friends in the private room','ここからは配信を止めて続けるね。','ね signals the change to teammates. Leave the guest’s reasons private.']
  ],
  FI10: [
    ['pc','Guest choosing an activity','Friends planning a game night','先にアニメを見てから遊ばない？','見てから keeps the order clear while 遊ばない？ invites a friend to join.'],
    ['cp','Friend recalling the scene','Guest who queried your recap','最後に電気を消したのは誰でしたっけ。','でしたっけ politely asks the guest to help you remember a shared detail.'],
    ['cp','Usual co-player','Guest showing you the game','ゲームでは自分で行き先を選べるんですね。','んですね acknowledges what you just learnt from the guest’s demonstration.'],
    ['cp','Player comfortable with casual chat','Guest trying the controls','操作だけ説明しましょうか。','だけ reassures the guest that your explanation will stop short of solving the puzzle.'],
    ['cp','Regulars ending a session','Group including a first-time visitor','続きは次に集まったときにしませんか。','しませんか invites agreement without drawing attention to the person leaving early.']
  ],
  FI11: [
    ['cp','Student talking to herself','Student explaining to a teacher','早く洗濯物を取り込まないといけません。','なきゃ is enough in self-talk. Complete the obligation when explaining why you must leave.'],
    ['cp','Friend climbing the stairs','Neighbour coming to help','もう取り込みましたから、上まで来なくても大丈夫ですよ。','大丈夫ですよ reassures the neighbour that no further help is needed.'],
    ['cp','Friend on the landing','Neighbour asking why you ran','こんなに慌てて走らなければよかったです。','なければ expands なきゃ. よかった turns the rushed run into a regret.'],
    ['cp','Sibling spotting the sock','Neighbour at the stairwell','あっ、やっぱり屋上に戻らなくてはいけません。','なくてはいけません spells out the obligation hidden in なくちゃ.'],
    ['cp','Friend debating the line','Club listening tutor','「頼まなきゃ」の後に「よかった」と言っていました。','Keep the student’s clipped words intact. Make only your report polite.']
  ],
  FI12: [
    ['cp','Nao checking materials','Player demonstrating the recipe','一つ作るのに、竹が四本もいるんですか。','四本も carries the surprise. んですか asks the demonstrator to confirm the count.'],
    ['cp','Friend sharing bamboo','New crafting partner','では、あと二本あれば二人分そろいますね。','では introduces your calculation. ね leaves space for the other player to correct it.'],
    ['cp','Friend trading materials','Player at the market stall','青い紙三枚と竹二本を交換してもらえますか。','交換 frames both sides as a trade, avoiding any suggestion that one is a gift.'],
    ['cp','Sōta joining mid-game','Newcomer asking about your lantern','ナオさんからもらった竹で作りました。','から makes the source clear for a listener who missed the exchange.'],
    ['cp','Familiar boat builder','Player checking the shared inventory','帆を一枚使ったので、あと二枚残っています。','ので connects your action to the count. 残っています states what is still available.']
  ],
  FI13: [
    ['cp','Sōta with the sketch','Costume maker at the workshop','こちらは頭の大きさではなく、帽子の幅で合っていますか。','で合っていますか checks your interpretation without suggesting the maker measured incorrectly.'],
    ['cp','Friend laughing about the hat','Costume club member joking with you','その帽子、私も一緒に入れそうですね。','ですね invites shared amusement. Save this joke for someone already laughing about the size.'],
    ['cp','Nao adjusting her hat','Guest wearing the costume','後ろにリボンをつけてみてはいかがですか。','いかがですか offers the wearer an option while leaving the design decision to them.'],
    ['cp','Friend posing for a photo','Guest posing for the club','帽子をかぶったまま、少し横を向いてもらえますか。','まま keeps the hat in place. もらえますか requests a small adjustment from the guest.'],
    ['cp','Friends arranging the shot','Unfamiliar mascot team','しっぽを前に出せば、全員写るのではないでしょうか。','のではないでしょうか offers a possibility for the team to consider together.']
  ],
  FI14: [
    ['cp','Nao remembering the opening','Fans at a listening event','この音を聞くたびに、最初のホームを思い出します。','思い出します shares a personal memory politely without assuming other fans remember it too.'],
    ['cr','Sōta choosing the track','Senior club member at karaoke','予約なさったのはテレビで流れる短いほうですか。','なさった honours the senior member who selected the track.'],
    ['cp','Friend sharing the microphone','New duet partner','二番をお願いしてもいいですか。サビから一緒に歌いますね。','The question lets your partner choose. ね reassures them about your return.'],
    ['cp','Friend after a high note','New group choosing a key','キーを二つ下げると、私も歌いやすくなりそうです。','私も keeps the focus on your own comfort. そうです makes the suggestion tentative.'],
    ['pc','Ceremony host','Friend helping with announcements','太鼓が鳴ったところから、名前を読み上げてくれる？','くれる？ asks your friend to help. Keep the drum cue intact.']
  ],
  FI15: [
    ['cp','Regular teammates','New team comparing builds','いつも収穫量を増やすスキルを先に取るようにしています。','ようにしています describes your deliberate habit without prescribing the same build for others.'],
    ['cp','Friends choosing rain skills','Players in a public tutorial','範囲が広い代わりに、次に使えるまで時間がかかります。','かかります states the drawback neutrally. 代わりに keeps the trade-off explicit.'],
    ['cp','Nao dividing up roles','New team selecting roles','雨を降らせる役なら、今回は私が担当しましょうか。','担当しましょうか offers to take responsibility without assigning someone else a role.'],
    ['cp','Sōta testing a prediction','New player comparing equipment','この指輪さえあれば、朝まで持ちそうですね。','さえ signals the minimum. そうですね invites the other player to assess the prediction.'],
    ['cp','Friend on your rescue crew','New pilot joining you','二人とも速いので、どちらか一人が救助用のロープを持っていきませんか。','どちらか leaves the carrier undecided. ませんか lets the pilot weigh in.']
  ],
  FI16: [
    ['hp','Artist at a formal signing','Artist at a relaxed club stall','この見本、見てもいいですか。','拝見する humbly describes your own looking. 見てもいいですか still asks permission politely.'],
    ['pc','Artist signing copies','Nao looking at the panel','雨にぬれた道に光が映ってるところが好きなんだ。','映ってる contracts 映っている. なんだ shares what drew you to the panel.'],
    ['pc','Artist at the table','Friend who read the series','前の巻を読んでなくても楽しめる？','読んでなくても drops い in conversation. Keep ても for the missing volume.'],
    ['cp','Nao waiting in line','Another visitor checking the time','サインはトークが終わってからだそうです。','だそうです passes on what you heard without claiming to organise the signing.'],
    ['pc','Seller at the music stall','Friend checking the download card','このカードで全曲ダウンロードできるんだね。','んだね checks your understanding with a friend. Stress 全曲 if coverage matters.']
  ],
  FA01: [
    ['cp','Friends watching the reunion','Guest asking about the opening','あの二人はしばらく会っていなかったようですね。','ようですね offers a reading of the images without claiming you know the characters’ history.'],
    ['cp','Sōta comparing takes','Guest actor discussing delivery','返事の前に少し間がありましたね。','少し間がありましたね observes the timing and lets the actor explain its purpose.'],
    ['cp','Nao and Sōta in debate','Club discussion audience','「来れば？」という一言は、誘っているようにも、突き放しているようにも聞こえますね。','Keep 来れば？ intact. The two ようにも phrases give each interpretation equal space.','「くれば？」という ひとこと は、さそって いる よう に も、つきはなして いる よう に も きこえます ね。','「くれば？」って、さそってる よう に も、つきはなしてる よう に も きこえる ね。'],
    ['pc','New member at a screening','Friend who likes the series','よかったら、今度一緒に見ない？','よかったら signals a genuine invitation. Bare 来れば？ can sound dismissive in this scene.'],
    ['cp','Friend debating the farewell','Viewer with a different interpretation','冷たいとまでは言えませんが、私には少し距離が感じられました。','私には gives the other viewer room to have heard warmth in the same farewell.']
  ],
  FA02: [
    ['cp','Nao sharing her save','New member comparing quest logs','この時点で、鍵を預けた相手が違いますね。','この時点 limits the claim to the visible logs. ね asks for confirmation.'],
    ['cp','Player thinking aloud','Guest comparing narrators','返してほしいと言ったのは、灯台守のほうだったんですね。','A falling か can signal private realisation. んですね shares that discovery with someone.'],
    ['cp','Friends laughing over a choice','Game tester recording feedback','手伝うつもりで選んだのですが、全部任されてしまいました。','てしまいました expands ちゃった and keeps the sense of an unintended commitment.'],
    ['ch','Sōta asking for a hint','New player avoiding spoilers','場所だけならお伝えしてもいいですか。','お伝えする puts the offer modestly. Wait for permission before naming the place.'],
    ['cp','Friend deciding a route','Player reading the hint board','あの約束を思い出すと、選びやすくなりますよ。','よ still sounds encouraging. あの points back to a familiar promise.']
  ],
  FA03: [
    ['cp','Viewer thinking aloud','Guest comparing the two readings','パンというのは、フライパンのことだったんですね。','のか marks a private discovery. んですね turns the realisation into a shared moment.'],
    ['cp','Friend pointing to the prop','Group checking the wordplay','ここでの「はし」は、橋ではなく箸のことですね。','ここでの limits your explanation to this scene. ですね checks the group’s reading.'],
    ['cp','Friend enjoying the sketch','Club audience discussing delivery','あんパン一つに、ずいぶん大げさな演出ですね。','演出 directs your amusement at the staging rather than the performer personally.'],
    ['cp','Friend who missed the joke','First-time viewer at the club','私も二回目でようやく気づきました。','Lead with 私も to reassure another viewer without teasing them about missing the joke.'],
    ['cp','Friend teasing you about the ending','Guest discussing the payoff','最後の一言で、看板の意味が変わるんですよ。','んですよ explains the payoff to a guest while keeping the comic insult out.']
  ],
  FA04: [
    ['cp','Regular backstage team','New players comparing cues','照明が消えたら、私が音を出します。','私が clearly assigns responsibility. Finish the sentence before the next live cue.'],
    ['ch','Friends on open microphones','Guest caller on a busy channel','すみません、声が重なったので、最後の部分をもう一度お願いできますか。','声が重なった describes the overlap without blaming a particular caller.'],
    ['cp','Regular curtain operator','Guest following the cue sheet','幕はまだ待ってください。曲が終わってからお願いします。','Give the hold first. End with お願いします once the immediate risk has passed.'],
    ['cp','Teammates covering a dropout','New production group','戻ってくるまで、両方とも私が担当します。','担当します explicitly commits you to both tasks. まで keeps the arrangement temporary.'],
    ['cp','Friends running the parade','New group following your calls','順番を逆に伝えてしまいました。先に太鼓をお願いします。','伝えてしまいました owns the mistaken call before you issue the corrected order.']
  ],
  FA05: [
    ['cp','Friend watching the opening','Guest hearing your recap','語っているのは、大人になってからの主人公ですね。','Expand 語ってる and invite the guest to confirm the narrator’s identity with ですね.'],
    ['cp','Nao checking your timeline','Club audience hearing the recap','時計を直したのは、手紙が届く前だったと思います。','Keep the uncertainty in と思います even if the audience expects a clear timeline.'],
    ['cp','Friend disputing a clue','Guest leading a sound discussion','あの声は、店の奥から聞こえたんですよ。','んですよ explains why the voice matters. Avoid stressing よ as if correcting the guest.'],
    ['cp','Nao challenging your account','Viewers comparing competing accounts','先に映ったからといって、先に起きたとは限りません。','からといって expands からって and turns a quick objection into a reasoned qualification.'],
    ['cf','Friends asking about the alibi','Formal screening report','確かなのは、二人ともその場にいたということです。','ということです replaces ってことだよ when stating the conclusion for the record.']
  ],
  FA06: [
    ['cp','Sōta testing a button','Designer at the playtest','「戻る」を押すと、前の画面に戻りますか。それともタイトル画面ですか。','Name both destinations so the designer hears exactly which part of the label was ambiguous.'],
    ['cp','Friend comparing goodbye lines','Club guest discussing the ending','また会えるような言い方でしたよね。','でしたよね checks a shared impression. ような leaves a reunion uncertain.'],
    ['cp','Friend checking a new save','Player reading your test notes','持ち物は引き継げますが、好感度はリセットされます。','ますが sets up the contrast clearly for a player deciding whether to restart.'],
    ['cp','Another tester in your group','Designer reviewing a label','「会話を終了」なら、何が終わるか分かりやすいと思います。','と思います presents your proposal without expecting the designer to agree immediately.'],
    ['pc','Player checking the gallery','Friend worried about losing work','消えるのは履歴だけだよ。作品は残るからね。','からね gives reassurance. Stress だけ so your friend hears the limit on deletion.']
  ],
  FA07: [
    ['cp','Nao checking a repost','Group reviewing the full post','そこだけ読むと、絶賛しているように見えますね。','ように見えます describes an impression of the excerpt, leaving the writer’s position open.'],
    ['cr','Sōta discussing an interview','Moderator discussing a guest director','監督はそこまで断言なさったわけではありません。','なさった honours the director. わけではありません limits the claim without dismissing the speaker.'],
    ['ch','Friend avoiding spoilers','Newcomer halfway through the series','どこまでならお話ししても大丈夫ですか。','どこまでなら lets the newcomer set the boundary before you mention any plot details.'],
    ['cp','Nao and Sōta after the ending','Mixed group of viewers','あの沈黙をどう受け取るかで、意見が分かれそうですね。','そうですね anticipates disagreement without assigning either position to a particular guest.'],
    ['cp','Regular group starting a debate','Guest who may leave before spoilers','ここからは最終話の話になりますが、続けてもいいですか。','Pause after the question. Polite wording protects a newcomer only if they can respond.']
  ],
  FA08: [
    ['cp','Teammate checking eligibility','Players at the event briefing','今回は、更新前の記録も集計に入ります。','Lead with 今回は so players know the rule applies to this event.'],
    ['cp','Late teammate','Guest team asking about the ruling','ただし、二人用のモードに限るとのことです。','とのことです attributes the restriction to the organiser. Leave their condition intact.'],
    ['cp','Friend forwarding an image','Player posting in a public thread','その画像は前の大会のものかもしれませんね。','かもしれませんね keeps the correction tentative while you check the date together.'],
    ['cp','Familiar players discussing a rematch','Both teams at a rules meeting','希望する方だけ、もう一度挑戦してみてはいかがですか。','方 refers courteously to volunteers. だけ ensures a second try remains optional.'],
    ['pc','Teams hearing your decision','Friends waiting to play','この条件なら、どっちのチームも参加できるよ。','どっち is conversational. Keep も to make clear that both teams qualify.']
  ],
  FA09: [
    ['cp','Nao matching the voices','Guest actor discussing the clip','敬語に変わったところで、お客さんが来たと分かりました。','と marks what you inferred. Report the switch politely without copying the character.'],
    ['cp','Nao checking regional dialogue','Guest explaining local speech','「分からへん」は、ここでは「分からない」という意味ですか。','Keep the regional quote intact. Dialect alone tells you little about the relationship.'],
    ['cp','Friend discussing a performance','Guest voice coach','声が少し低くなって、急に素に戻ったように感じました。','ように感じました identifies your impression without presuming to know the actor’s intent.'],
    ['pc','First-time guest with the remote','Close friend replaying a tricky line','ごめん、今のところ、もう一回流してくれる？','流してくれる？ asks your friend for a replay without copying the character’s command.'],
    ['pc','Guest discussing the ending','Friend comparing earlier scenes','呼び方が変わってから、二人の距離が縮まった気がする。','気がする still leaves room for doubt when sharing a reading with a friend.']
  ]
}
