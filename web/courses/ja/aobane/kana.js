// A dash holds the empty cells in the five-vowel grid. Each pair lists
// a single sound and its Hepburn spelling, including two-kana sounds.
const Kana = (() => {
  const sounds = new Map()
  function chart(id, title, lines) {
    const rows = lines.map(line => line.split(' ').map(pair => {
      if (pair === '-') return null
      const [, h, r] = pair.match(/^([ぁ-ゖ]+)([a-z]+)$/)
      // Corresponding hiragana and katakana occupy parallel Unicode blocks.
      const k = h.replace(/./g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
      sounds.set(h, r)
      sounds.set(k, r)
      return {h, k, r}
    }))
    return {id, title, rows}
  }

  const charts = [
    chart('basic', 'Basic', [
      'あa いi うu えe おo',
      'かka きki くku けke こko',
      'さsa しshi すsu せse そso',
      'たta ちchi つtsu てte とto',
      'なna にni ぬnu ねne のno',
      'はha ひhi ふfu へhe ほho',
      'まma みmi むmu めme もmo',
      'やya - ゆyu - よyo',
      'らra りri るru れre ろro',
      'わwa - - - をo',
      'んn - - - -'
    ]),
    chart('voiced', 'Voiced', [
      'がga ぎgi ぐgu げge ごgo',
      'ざza じji ずzu ぜze ぞzo',
      'だda ぢji づzu でde どdo',
      'ばba びbi ぶbu べbe ぼbo',
      'ぱpa ぴpi ぷpu ぺpe ぽpo'
    ]),
    chart('combined', 'Combined', [
      'きゃkya きゅkyu きょkyo',
      'しゃsha しゅshu しょsho',
      'ちゃcha ちゅchu ちょcho',
      'にゃnya にゅnyu にょnyo',
      'ひゃhya ひゅhyu ひょhyo',
      'みゃmya みゅmyu みょmyo',
      'りゃrya りゅryu りょryo',
      'ぎゃgya ぎゅgyu ぎょgyo',
      'じゃja じゅju じょjo',
      'びゃbya びゅbyu びょbyo',
      'ぴゃpya ぴゅpyu ぴょpyo'
    ]),
    chart('loan', 'Loanwords', [
      '- うぃwi - うぇwe うぉwo',
      '- - - いぇye -',
      'ふぁfa ふぃfi ふゅfyu ふぇfe ふぉfo',
      'ゔぁva ゔぃvi ゔvu ゔぇve ゔぉvo',
      'くぁkwa くぃkwi - くぇkwe くぉkwo',
      'つぁtsa つぃtsi - つぇtse つぉtso',
      '- てぃti とぅtu しぇshe -',
      '- でぃdi どぅdu じぇje -',
      '- - てゅtyu ちぇche -',
      '- - でゅdyu - -'
    ])
  ]

  const longVowels = {a:'ā', i:'ī', u:'ū', e:'ē', o:'ō'}
  function pairAt(text, i) {
    if (i + 1 < text.length) return sounds.get(text.slice(i, i + 2))
  }
  function soundAt(text, i) {
    return pairAt(text, i) || sounds.get(text[i])
  }

  // Transcribe kana readings, not arbitrary Japanese. Keep spelling such as
  // こう (kou) visible and leave word boundaries and particles to the lesson.
  function romaji(text) {
    let result = '', vowel = ''
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (c === 'ー' && vowel) {
        result = result.slice(0, -1) + longVowels[vowel]
        vowel = ''
        continue
      }
      vowel = ''
      if (c === 'っ' || c === 'ッ') {
        const next = soundAt(text, i + 1)
        if (next && !/^[aiueoyn]/.test(next)) {
          result += next.startsWith('ch') ? 't' : next[0]
          continue
        }
      }
      const pair = pairAt(text, i)
      const sound = pair || sounds.get(c)
      if (!sound) {
        result += c
        continue
      }
      if (pair) i++
      result += sound
      if (sound === 'n' && /^[aiueoy]/.test(soundAt(text, i + 1) || '')) result += "'"
      if (longVowels[sound.at(-1)]) vowel = sound.at(-1)
    }
    return result
  }

  return {charts, romaji}
})()
if (typeof module !== 'undefined') module.exports = Kana
