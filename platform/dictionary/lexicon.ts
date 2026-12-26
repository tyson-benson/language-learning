import type {Encounter} from './contract.ts'

// Aobane v1. Within a role and reading these forms have a fixed primary
// sense, except for the contextual assignments below. Append forms and
// aliases when editing a course. Never renumber based on display order.
//
// Each row starts with a key and lists its values. A trailing backslash
// continues the same row. The order of entries has no effect on saved IDs.
function groups(rows: string) {
  return rows.trim().split('\n').map(row => {
    const [key='', ...words] = row.split(/\s+/)
    return [key,words] as const
  })
}

function byWord(rows: string) {
  const map = new Map<string,string>()
  for (const [key,words] of groups(rows)) for (const word of words) map.set(word,key)
  return map
}

// Keep a form in every applicable role. The shared and referenceFirst
// tables below also register their words, so only add other roles here.
const forms = new Map(groups(`
phrase あ ありがとう あれ いいえ いかがでしょうか いらっしゃいませ うん お願い お願いします ください こちらこそ ごめん じゃあ すみません\
 そしたら そっか それなら では でも と申します どうかな どうぞ はい わかりました 二人とも 何とかなる 分かりました 口を挟んで 実は 承知しました\
 気になります 結構です えっ いえ うーん ええと
name あおばね そうた なお はる ミナ 小野 山本 星川 桜台 森 田中 田辺 石井 金沢 サカイ ナカ チェリーベル
grammar いただく いただけますか お かどうか かは かもしれません が くれて くれる けど こと ことなんです ございます ごろ させていただけますか\
 さん しませんか そうに だ だから だけでも だっけ だね だよ できなくなりまして でさ でしたか でしたら でしょ でしょうか です ですか ですね\
 でもいい という ということ ときに となりました となると とは と思う と思ったら なのですね なのは なら なりそう なんです にしていただけますか の\
 のか のかな のかも のかもしれない のために ので のでしょうか のは のを ほうが ほうがいい ほしかった までは みない もいい ようにも わけじゃない\
 んじゃないかな んじゃなくて んだ 保留とし 形で 様 次第 見ると 難しくても
noun 10時 10時20分 1話 21時40分 2時 2話 3番線 3話 4週間 5分 5番線 ○ いちご お名前 お弁当 お昼 お部屋 お飲み物 ご心配\
 ご承認 ご検討 ご負担 ご連絡 その後 その時点 とき のれん ひとつ ひとり ふたつ ほう もの アニメ カット クラブ ゲーム サンド ジャム チャット\
 トースト フルーツ レバー ロゴ 一番 一般公開 一階 三〇一号室 上演日 九百円 予約 予約受付 二〇三号室 二〇五号室 二重予約 二階 五百五十円 人 人数\
 今 今回 今度 何号室 何話 何階 作業 作業時間 使用 便 個人情報 入力 全部 内容 再開 列車 勤務表 午前 午後 双方 可否 可能性 名前 土曜 地図\
 場合 場所 声 変更 夜間 失礼 対応 山 席 息 想定 手間 承認 方 旅行 日 日曜 曲がり角 更新 更新作業 最初 最後 最終便 本部 条件 毎晩 気持ち\
 準備 片付け 現在 現場 理由 理解 発 発車 直後 相手 矢印 確保 確認 空 答え 絵 続き 行き 視線 試験運用 話 認識 調整 負担 途中 通常 週 運行\
 過ごし方 金曜 電話 頃 カフェ 半 向こう 四十分 宿 川 市場 帰り 海岸 湖 バンド ライブ 入り口 博物館 朝 次
particle か から が けど しか だけ って で でも と な に には ね の のみ は まで までに も よ より よりも を へ
adjective あの いい しょっぱい その どの どんな よろしい 冷たく 別の 同じ 好き 心配 忙しい 忙しくて 怖かった 次の 甘い 青い 高そう この\
 大丈夫
pronoun あちら あれ お互い こちら これ それ どちら どなた みんな 何 僕 当方 私 誰 いつ
adverb あと いかが いつ頃 そう その時に ただ どう どうも また まだ もう もう一度 やっと よろしく 一度 一番 一緒に 二度 今すぐ 先に 実は\
 改めて 本当は 毎週 特に 確かに どうやって まもなく
verb あった あります ある いただき います いれて お伝えします お知らせ お知らせします お話しできます かけ直して して しています しております\
 しない しました しましょう する できる とどめます どけた なった ジャンプして ジャンプする 一時停止し 上がって 下りていません 下りる 予定しています\
 会う 入ってしまう 入れて 入力されている 入力する 出さなきゃ 出たら 出ています 出られなくて 分からない 協議する 合図する 吸った 呼んでた\
 売り切れました 変わった 対応する 引いて 引かないで 引く 待ってる 思う 急がせちゃった 感じた 戻る 描けた 断られる 映らない 暮らしたい 暮らす\
 来ました 来れば 止めてください 止める 残せませんか 比べて 決めたい 決めつけてた 決められない 決める 泣き 渡ったら 申します 相談しましょう 着く\
 確認されています 確認する 空けた 突き放してる 終わる 絞れそう 継続する 考えたい 聞いて 聞かせて 聞きたい 聞こえた 聞こえなかった 聞こえる 見えれば\
 見せて 見たら 見ていません 見ました 解決して 言い切れない 言う 話したくない 話せる 話そう 誘いたかった 誘ってた 誘ってる 走る 超えた 足したら\
 送ったら 送って 途切れる 遅れて 遅れてる 限る 会いましょう 会おう 出ます 出る 曲がって 歩いて 歩きます 歩く 渡って 着きます 行く 見えます 通って\
 しよう 会いません 空いています 行かない 行きましょう 行きません 起きます 起きません 起きる 閉まります
`).map(([role,words]) => [role,new Set(words)]))

// These sheets teach a single primary sense per spelling and reading.
// Explicitly share the matching guide roles, keeping kana drills separate.
const sheets = new Set(`vowels beats small-kana scripts signs numbers large-numbers money counters
age quantities hours minutes duration weekdays months dates relative-time
names family jobs body health feelings character colours shapes animals
weather seasons directions locations food drinks ordering clothes home
objects places transport shopping verbs adjectives adverbs routines
preferences comparison desu questions particles tense negatives verb-groups
te-form requests invitations reasons politeness conditions clarification
quoting fillers aizuchi interjections onomatopoeia mimetics feelings-sounds
speech-endings familiarity respectful humble workplace softening
character-voice hiragana katakana`.split(/\s+/))
const shared = byWord(`
sound あ い う え お
name 青羽 レン えみ
noun 青 家 お茶 電車 バス 乗り場 二人 二つ 何時 土曜日 平日 明日 今週 仕事 運転手 赤 形 丸 前 間 部屋 かばん
phrase こんにちは はじめまして
adverb ちょっと 少し もう少し
verb 行きます 来ます
adjective 大きい
pronoun ここ
`)

// These words first appeared in Foundations. Keep their saved reference
// keys when a lesson adds a part of speech, so existing notes stay attached.
const referenceFirst = byWord(`
noun 鍵 お風呂 玄関 階段 食堂 右 左 今日 おにぎり コーヒー 二杯 サイズ 一杯 売り切れ 八百円 バス停 三十分 三時 九時 何曜日 十五分 十分 四時\
 東口 橋 西口 近く 金曜日 駅 駅前 七時 二十四日 二時 五時 八時 六時 十四日 四日 日曜日
pronoun そこ あそこ どこ
phrase おはようございます
adjective 小さい
verb 会います
`)

// The course model selects the sense, but isn't part of its identity.
// Use a slot only when a line uses the same word in two different senses.
// Rows give the form (optionally scoped to a role), fixed sense and cue IDs.
// Keep 1 for a form’s original sense when adding a new one. For example,
// お茶 on a bill and お茶 as an invitation to go out have different senses.
const contextual = new Map<string,Map<string,string>>()
for (const [text,[sense,...cues]] of groups(`
お茶 outing LB04-answer LB04-1-ren
お茶 tea LI05-alt-last drinks small-kana cups-tea cups-one stall-tea stall-total\
 stall-change
か question bus-check bus-short bus-sakura bus-hoshi intro-14 intro-17 FB01-reply\
 SB02-answer SI03-answer SI03-alt-last LB04-answer LB04-reply LB04-last B01-phrase\
 I05-phrase FB02-phrase SB02-phrase SI03-phrase LB04-listen LB01-phrase\
 inn-misheard keys-mine keys-mountain keys-distant room-floor room-number bath-ask\
 bath-here cafe-today cafe-rice cups-tea cups-size pick-ask stall-box stall-drink\
 bank-market grid-next grid-day grid-ask leg-plan bend-stop bend-right shore-west\
 shore-time shore-meet air-ask air-sunday bell-name bell-day bell-four bell-time\
 ping-where ping-gate slot-seven slot-model visit-ask visit-sat visit-two\
 visit-late visit-close
か invitation LA07-reply ping-invite slot-six
から from A07-last SA04-last LI05-last announcer cafe-lunch leg-then leg-walk\
 leg-direct leg-change shore-bus bell-time bell-half
から reason LI05-alt-reply FI04-listen
ただ however ishii kato FA01-alt-last
ただ simply LI05-answer LI05-2-aki
ちょっと little SB02-alt-reply LI05-last small-kana
ちょっと hesitation A07-listen SB02-listen LB04-listen ping-pause slot-hmm slot-model\
 slot-friend visit-no
ちょっと briefly nao
で basis A07-last SA04-answer:9 SA04-phrase kato
で means SI03-last SA04-last:8 leg-ride leg-friend
で group SA04-answer:22 SA04-last:13 LB04-answer LB04-1-ren LB04-alt-reply\
 LA07-listen
で place LB04-alt-last FA01-alt-reply LA07-answer shore-meet shore-half shore-friend\
 ping-where slot-meet visit-door
で point LI05-reply SA04-listen
で duration LI05-alt-reply
で choice cups-small slot-early
で total last-bill stall-total stall-check stall-friend stall-change
でも suggestion LI05-alt-last
でも even SA04-listen
と quote SB01-answer
と and SA04-answer cafe-board stall-total stall-change
と options cups-size
に time SB02-last SI03-alt-reply LA07-alt-last nao grid-ask grid-friend shore-time\
 shore-meet shore-half shore-friend shore-back shore-four air-week air-ask\
 air-seven air-no air-eight air-friend ping-show ping-six slot-six slot-meet\
 visit-close
に result SI03-answer SI03-phrase
に destination I05-answer FI04-last LI05-alt-reply announcer FI04-listen\
 SI03-listen LI05-listen:6 LA07-listen bend-left shore-train visit-ask
に limit SA04-answer SA04-phrase SA04-alt-last
に role A07-listen
に response LI05-listen:1
に choice pick-sandwich visit-agree visit-friend
は contrast dispatcher LA07-answer A07-phrase LA07-2-aki nao stall-gone bend-red\
 air-no ping-pause slot-hmm slot-model slot-friend visit-no
は topic question intro-8 intro-11 intro-17 FB01-reply SB02-alt-reply\
 SI03-alt-last LB04-reply viewer LB04-listen bus-no bus-other I05-answer\
 A07-answer A07-last SA04-answer SA04-last FA01-answer LA07-alt-reply\
 LA07-alt-last driver announcer SA04-phrase SA04-listen FB02-alt-last SB02-listen\
 LB04-answer LB04-last keys-mine keys-flower keys-distant room-floor room-stairs\
 bath-ask bath-here bath-beside bath-left hostel-welcome hostel-wrong cafe-intro\
 cafe-today cafe-rice cafe-lunch cups-offer cups-tea cups-ren cups-size pick-back\
 pick-salty stall-box stall-drink bank-market bank-home grid-next grid-ask\
 grid-half grid-yes grid-friday leg-plan leg-then leg-change shore-bus shore-time\
 shore-back air-week air-ask air-seven air-friend bell-day bell-date bell-friend\
 bell-other ping-gate slot-seven visit-sat visit-two visit-late visit-close
まで distance second-driver leg-ride leg-walk leg-friend
まで until attendant FI04-answer FI04-phrase FB02-phrase viewer slot-work
もう another intro-12
もう anymore LA07-alt-reply
を path FB02-alt-last hostel-turn bend-no bend-left bend-check bend-friend
を object A07-answer A07-last SI03-answer SI03-last SI03-alt-last SA04-answer\
 SA04-last FA01-answer FA01-alt-reply LA07-answer LA07-last LA07-alt-last\
 A07-phrase A07-listen FI04-phrase SA04-listen FB02-last FI04-answer FI04-last\
 FI04-alt-last LI05-reply FI04-listen nao LI05-listen LA07-listen hostel-offer\
 cups-two cups-confirm cups-one last-order last-swap stall-rice stall-tea
前 before A07-answer A07-listen nao
前 front locations bend-no ping-gate slot-meet
って 1 FA01-phrase LA07-listen
って topic grid-friend
の:grammar 1 cups-size nao
の:grammar question grid-friend
に position bank-station bank-near bank-friend bank-left
と if leg-direct
を departure shore-back shore-four
あります 1 bank-station bank-near bank-left cafe-today cafe-rice cafe-yes cups-tea\
 cups-choice last-toast last-available stall-box stall-gone SI03-listen
あります event ping-show
か response slot-oh
`)) {
  const byCue = contextual.get(text) ?? new Map<string,string>()
  for (const cue of cues) byCue.set(cue,'@'+sense)
  contextual.set(text,byCue)
}

const register = byWord(`
Polite こんにちは すみません お願いします はじめまして こちらこそ どうぞ 分かりました わかりました 結構です です ですか ですね ございます\
 行きます 来ます いいえ はい どなた しています います しました お名前 お部屋 おはようございます お飲み物 ください いかが あります 売り切れました\
 しましょう 会いましょう 会います 出ます 歩きます 着きます 見えます 会いません 空いています 行きましょう 行きません 起きます 起きません 閉まります
Respectful いらっしゃいませ 様
Formal 承知しました いかがでしょうか いただけますか させていただけますか ご連絡 ご承認 ご検討 当方
Humble 申します いただく お伝えします お知らせします と申します しております
Casual ごめん うん そっか じゃあ そしたら どうかな だよ だね だっけ って でしょ 僕 だ お願い 会おう しよう 行かない
Familiar ありがとう
`)

const readings = new Map(groups(`
明日 あした あす みょうにち
私 わたし わたくし
何階 なんがい なんかい
行き ゆき いき
家 いえ うち
間 ま あいだ
一日 ついたち いちにち
十 じゅう とお
人 ひと にん じん
何 なに なん
方 ほう かた
日 ひ にち か
四 よん し
七 なな しち
九 きゅう く
空 そら から
`))

const topicRegisters = byWord(`
Humble humble
Respectful respectful
Formal workplace
Polite verbs
`)
const nounTopics = new Set('jobs body colours animals home objects places weekdays months'.split(' '))

export function editorial(language: string, {word,source}: Encounter) {
  if (language!=='ja') return
  const text = word.text.normalize('NFKC')
  const sheet = source.kind==='reference' && word.role==='reference' &&
    source.course==='ja-aobane' && sheets.has(source.reference)
  const original = referenceFirst.get(text)
  const linked = shared.get(text) ?? original
  if (!sheet && linked!==word.role && !forms.get(word.role)?.has(text)) return
  const role = sheet ? linked ?? word.role : word.role
  const context = role==='reference' || (text==='でも' && role==='phrase') ? undefined
    : contextual.get(text+':'+role) ?? contextual.get(text)
  const cue = source.kind==='reference' ? source.reference : source.model
  const id = context
    ? source.course==='ja-aobane' && ((source.kind!=='reference' && context.get(cue+':'+source.slot)) || context.get(cue))
    : text==='こんにちは' ? '@hello' : text==='ありがとう' ? '@thanks' : '@1'
  // Unknown homographs keep their own original sense and note key.
  if (!id) return
  const topic = source.kind==='reference' ? source.reference : ''
  const partOfSpeech = role!=='reference' ? role : nounTopics.has(topic) ? 'noun' : topic==='verbs' ? 'verb' : undefined
  return {
    role:original===role ? 'reference' : role,id,partOfSpeech,
    register:register.get(text) ?? topicRegisters.get(topic),
    alternateReadings:readings.get(text)?.filter(kana=>kana!==word.kana)
  }
}
