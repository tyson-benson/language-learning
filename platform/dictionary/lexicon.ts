import type {Encounter} from './contract.ts'

// Aobane v1. Within a role and reading these forms have a fixed primary
// sense, except for the contextual assignments below. Append forms and
// aliases when editing a course. Never renumber based on display order.
const forms = new Map([
  ['phrase',new Set([
    'こんにちは ありがとう はい すみません いいえ お願いします はじめまして こちらこそ あ どうぞ 何とかなる では じゃあ ごめん 二人とも うん',
    '分かりました 気になります いかがでしょうか 結構です 実は 承知しました でも わかりました 口を挟んで それなら そっか そしたら どうかな',
    'いらっしゃいませ と申します あれ'
  ].join(' ').split(' '))],
  ['name',new Set('レン えみ 青羽 桜台 星川 はる 小野 あおばね 金沢 森 石井 ミナ なお そうた 田中 田辺 山本'.split(' '))],
  ['grammar',new Set([
    'です お ございます さん ということ ですか ですね ので だけでも できなくなりまして なら かもしれません いただけますか でしたか のは だっけ',
    'だよ くれる ごろ なりそう のでしょうか なのですね のか という でしょうか 保留とし 形で ときに 次第 にしていただけますか までは',
    'させていただけますか しませんか なんです ほうが くれて ほしかった んじゃなくて んだ と思ったら でさ そうに もいい けど のを 見ると のかも',
    'のために のかもしれない かは だね とは みない でもいい と思う ほうがいい のかな わけじゃない となりました 難しくても となると でしたら',
    'いただく こと ようにも でしょ の んじゃないかな なのは ことなんです が かどうか 様 だ'
  ].join(' ').split(' '))],
  ['noun',new Set([
    '名前 ゲーム 行き バス 絵 3番線 発車 5分 片付け 頃 通常 便 前 週 金曜 人数 上演日 21時40分 土曜 運転手 確保 日曜 ご検討 運行',
    '可否 ご連絡 1話 話 アニメ 空 電車 旅行 レバー ほう 最後 赤 青 チャット 丸 何時 明日 午前 10時 今週 今度 作業 ご負担 今 内容',
    '手間 二重予約 一番 ご心配 更新作業 個人情報 形 入力 夜間 変更 とき 対応 現在 今回 ご承認 試験運用 理解 一般公開 予約受付 ロゴ 使用',
    '双方 作業時間 認識 負担 再開 本部 承認 準備 確認 二人 お茶 土曜日 仕事 午後 2時 クラブ 途中 続き 最初 家 間 かばん 席 人 直後',
    '視線 カット 相手 可能性 理由 気持ち 場所 勤務表 平日 過ごし方 その後 日 乗り場 10時20分 発 列車 5番線 毎晩 最終便 条件 調整 何話',
    '2話 3話 声 ○ 息 更新 部屋 予約 二つ 4週間 現場 想定 場合 その時点 電話 地図 曲がり角 矢印 答え ひとり',
    'お部屋 鍵 山 何階 二階 何号室 二〇三号室 階段 二〇五号室 お風呂 玄関 右 一階 のれん 食堂 左 お名前 三〇一号室 失礼'
  ].join(' ').split(' '))],
  ['particle',new Set('は が か と の ね まで よ に には までに を だけ で から しか も よりも より でも な のみ って けど'.split(' '))],
  ['adjective',new Set('好き あの どんな 青い よろしい 忙しくて どの 同じ 心配 その 大きい いい 冷たく 別の 次の 高そう 怖かった 忙しい'.split(' '))],
  ['pronoun',new Set('これ あちら こちら どなた 私 それ 誰 当方 みんな お互い あれ 僕 ここ そこ あそこ どこ'.split(' '))],
  ['adverb',new Set([
    'そう もう 一度 よろしく あと 実は いつ頃 どう まだ 少し また ちょっと 一番 二度 ただ 毎週 先に 改めて やっと 本当は 確かに もう少し',
    '一緒に 今すぐ もう一度 その時に どうも'
  ].join(' ').split(' '))],
  ['sound',new Set('あ い う え お'.split(' '))],
  ['verb',new Set([
    '申します 行きます 変わった 終わる 出ています お伝えします 残せませんか お知らせします 見ていません しましょう 走る 合図する 引かないで 引く',
    '聞こえなかった 送ったら 引いて 遅れてる 渡ったら ジャンプして ジャンプする 見たら お話しできます 来ます 入力されている 映らない 見せて あった',
    '対応する 確認されています 限る 確認する 止める 決めたい いただき 一時停止し 協議する 下りていません 下りる とどめます 会う かけ直して',
    '解決して 聞いて 聞かせて 描けた 泣き なった 聞きたい 着く いれて 待ってる 感じた どけた 誘いたかった 思う 空けた 分からない 見えれば',
    '絞れそう 呼んでた 誘ってた 暮らしたい ある 言い切れない する 考えたい 急がせちゃった 出たら 話そう 比べて 決める 暮らす しない 話したくない',
    '決められない 話せる お知らせ できる 見ました 途切れる 送って 来れば 誘ってる 突き放してる 聞こえる 聞こえた 言う 吸った 断られる 入力する',
    'あります 遅れて 入ってしまう 予定しています 超えた 止めてください 継続する 相談しましょう 出られなくて 足したら 戻る 出さなきゃ 決めつけてた',
    '来ました しています しております して います しました 上がって'
  ].join(' ').split(' '))]
])

// These sheets teach a single primary sense per spelling and reading.
// Explicitly share the matching guide roles, keeping kana drills separate.
const sheets = new Set([
    'vowels beats small-kana scripts signs numbers large-numbers money counters',
    'age quantities hours minutes duration weekdays months dates relative-time',
    'names family jobs body health feelings character colours shapes animals',
    'weather seasons directions locations food drinks ordering clothes home',
    'objects places transport shopping verbs adjectives adverbs routines',
    'preferences comparison desu questions particles tense negatives verb-groups',
    'te-form requests invitations reasons politeness conditions clarification',
    'quoting fillers aizuchi interjections onomatopoeia mimetics feelings-sounds',
    'speech-endings familiarity respectful humble workplace softening',
    'character-voice hiragana katakana'
  ].join(' ').split(' '))
const shared = new Map<string,string>()
for (const [role,words] of [
  ['sound','あ い う え お'],
  ['name','青羽 レン えみ'],
  ['noun','青 家 お茶 電車 バス 乗り場 二人 二つ 何時 土曜日 平日 明日 今週 仕事 運転手 赤 形 丸 前 間 部屋 かばん'],
  ['phrase','こんにちは はじめまして'],
  ['adverb','ちょっと 少し もう少し'],
  ['verb','行きます 来ます'],
  ['adjective','大きい'],
  ['pronoun','ここ']
] as const) for (const text of words.split(' ')) shared.set(text,role)

// These words first appeared in Foundations. Keep their saved reference
// keys when a lesson adds a part of speech, so existing notes stay attached.
const referenceFirst = new Map<string,string>()
for (const text of '鍵 お風呂 玄関 階段 食堂 右 左'.split(' ')) referenceFirst.set(text,'noun')
for (const text of 'そこ あそこ どこ'.split(' ')) referenceFirst.set(text,'pronoun')

// The course model selects the sense, but isn't part of its identity.
// Use a slot only when a line uses the same word in two different senses.
const contextual = new Map<string,Map<string,string>>()
function assign(text: string, sense: string, cues: string) {
  const byCue = contextual.get(text) ?? new Map<string,string>()
  for (const cue of cues.split(' ')) byCue.set(cue,'@'+sense)
  contextual.set(text,byCue)
}
assign('に','time','SB02-last SI03-alt-reply LA07-alt-last nao')
assign('に','result','SI03-answer SI03-phrase')
assign('に','destination','I05-answer FI04-last LI05-alt-reply announcer FI04-listen SI03-listen LI05-listen:6 LA07-listen')
assign('に','limit','SA04-answer SA04-phrase SA04-alt-last')
assign('に','role','A07-listen')
assign('に','response','LI05-listen:1')
assign('で','basis','A07-last SA04-answer:9 SA04-phrase kato')
assign('で','means','SI03-last SA04-last:8')
assign('で','group','SA04-answer:22 SA04-last:13 LB04-answer LB04-1-ren LB04-alt-reply LA07-listen')
assign('で','place','LB04-alt-last FA01-alt-reply LA07-answer')
assign('で','point','LI05-reply SA04-listen')
assign('で','duration','LI05-alt-reply')
assign('と','quote','SB01-answer')
assign('と','and','SA04-answer')
assign('でも','suggestion','LI05-alt-last')
assign('でも','even','SA04-listen')
assign('から','from','A07-last SA04-last LI05-last announcer')
assign('から','reason','LI05-alt-reply FI04-listen')
assign('前','before','A07-answer A07-listen nao')
assign('前','front','locations')
assign('もう','another','intro-12')
assign('もう','anymore','LA07-alt-reply')
assign('ただ','however','ishii kato FA01-alt-last')
assign('ただ','simply','LI05-answer LI05-2-aki')
assign('お茶','outing','LB04-answer LB04-1-ren')
assign('お茶','tea','LI05-alt-last drinks small-kana')
assign('ちょっと','little','SB02-alt-reply LI05-last small-kana')
assign('ちょっと','hesitation','A07-listen SB02-listen LB04-listen')
assign('ちょっと','briefly','nao')
assign('を','path','FB02-alt-last')
assign('を','object','A07-answer A07-last SI03-answer SI03-last SI03-alt-last SA04-answer SA04-last FA01-answer FA01-alt-reply LA07-answer LA07-last LA07-alt-last A07-phrase A07-listen FI04-phrase SA04-listen FB02-last FI04-answer FI04-last FI04-alt-last LI05-reply FI04-listen nao LI05-listen LA07-listen')
assign('は','contrast','dispatcher LA07-answer A07-phrase LA07-2-aki nao')
assign('は','topic','question intro-8 intro-11 intro-17 FB01-reply SB02-alt-reply SI03-alt-last LB04-reply viewer LB04-listen bus-no bus-other I05-answer A07-answer A07-last SA04-answer SA04-last FA01-answer LA07-alt-reply LA07-alt-last driver announcer SA04-phrase SA04-listen FB02-alt-last SB02-listen LB04-answer LB04-last')
assign('まで','distance','second-driver')
assign('まで','until','attendant FI04-answer FI04-phrase FB02-phrase viewer')
assign('か','question','bus-check bus-short bus-sakura bus-hoshi intro-14 intro-17 FB01-reply SB02-answer SI03-answer SI03-alt-last LB04-answer LB04-reply LB04-last B01-phrase I05-phrase FB02-phrase SB02-phrase SI03-phrase LB04-listen LB01-phrase inn-misheard')
assign('か','invitation','LA07-reply')

// At the hostel the clerk offers the key, then gives a route up the stairs.
assign('を','object','hostel-offer')
assign('を','path','hostel-turn')
assign('は','topic','keys-mine keys-flower keys-distant room-floor room-stairs bath-ask bath-here bath-beside bath-left hostel-welcome hostel-wrong')
assign('か','question','keys-mine keys-mountain keys-distant room-floor room-number bath-ask bath-here')

const register = new Map<string,string>()
for (const [label,words] of [
  ['Polite','こんにちは すみません お願いします はじめまして こちらこそ どうぞ 分かりました わかりました 結構です です ですか ですね ございます 行きます 来ます いいえ はい どなた しています います しました お名前 お部屋'],
  ['Respectful','いらっしゃいませ 様'],
  ['Formal','承知しました いかがでしょうか いただけますか させていただけますか ご連絡 ご承認 ご検討 当方'],
  ['Humble','申します いただく お伝えします お知らせします と申します しております'],
  ['Casual','ごめん うん そっか じゃあ そしたら どうかな だよ だね だっけ って でしょ 僕 だ'],
  ['Familiar','ありがとう']
] as const) for (const form of words.split(' ')) register.set(form,label)

const readings = new Map([
  ['明日',['あした','あす','みょうにち']],
  ['私',['わたし','わたくし']],
  ['何階',['なんがい','なんかい']],
  ['行き',['ゆき','いき']],
  ['家',['いえ','うち']],
  ['間',['ま','あいだ']],
  ['一日',['ついたち','いちにち']],
  ['十',['じゅう','とお']],
  ['人',['ひと','にん','じん']],
  ['何',['なに','なん']],
  ['日',['ひ','にち','か']],
  ['四',['よん','し']],
  ['七',['なな','しち']],
  ['九',['きゅう','く']],
  ['空',['そら','から']]
])

const topicRegisters = new Map([
  ['humble','Humble'],['respectful','Respectful'],['workplace','Formal'],['verbs','Polite']
])
const nounTopics = new Set('jobs body colours animals home objects places weekdays months'.split(' '))

export function editorial(language: string, {word,source}: Encounter) {
  if (language!=='ja') return
  const text = word.text.normalize('NFKC')
  const sheet = source.kind==='reference' && word.role==='reference' &&
    source.course==='ja-aobane' && sheets.has(source.reference)
  if (!sheet && !forms.get(word.role)?.has(text)) return
  const original = referenceFirst.get(text)
  const role = sheet ? shared.get(text) ?? original ?? word.role : word.role
  const context = role==='reference' || (text==='でも' && role==='phrase') ? undefined : contextual.get(text)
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
