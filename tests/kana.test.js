const test = require('node:test')
const assert = require('node:assert/strict')
const {charts, romaji} = require('../web/courses/ja/aobane/kana')

test('the kana shelf preserves grid alignment, gaps and the 46 basic sounds', () => {
  const [basic, voiced, combined] = charts
  assert.deepEqual(charts.map(c => c.id), ['basic','voiced','combined','loan'])
  const characters = (chart, key) => chart.rows.flat().filter(Boolean).map(cell => cell[key]).join('')
  assert.equal(characters(basic,'h'), 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん')
  assert.equal(characters(basic,'k'), 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン')
  assert.deepEqual(basic.rows[7].map(cell => cell?.h ?? null), ['や',null,'ゆ',null,'よ'])
  assert.deepEqual(basic.rows[9].map(cell => cell?.h ?? null), ['わ',null,null,null,'を'])
  assert.equal(characters(voiced,'h'), 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ')
  assert.equal(combined.rows.flat().filter(Boolean).length, 33)
  const seen = new Set()
  for (const chart of charts) {
    for (const row of chart.rows) {
      assert.equal(row.length, chart.id === 'combined' ? 3 : 5)
      for (const cell of row.filter(Boolean)) {
        assert.match(cell.h, /^[ぁ-ゖ]+$/)
        assert.match(cell.k, /^[ァ-ヶ]+$/)
        assert.ok(!seen.has(cell.k), cell.k)
        seen.add(cell.k)
        assert.equal(romaji(cell.h), cell.r)
        assert.equal(romaji(cell.k), cell.r)
      }
    }
  }
})

test('romanisation follows the sound pairs, including small kana, pauses and long marks', () => {
  for (const [kana, reading] of [
    ['れん、エミ！', 'ren、emi！'],
    ['し ち つ ふ じ ぢ づ を', 'shi chi tsu fu ji ji zu o'],
    ['きゅうじゅう', 'kyuujuu'],
    ['チケット', 'chiketto'],
    ['きって いっしょ まっちゃ', 'kitte issho matcha'],
    ['しんや しにゃ かんい', "shin'ya shinya kan'i"],
    ['おんな しんぶん', 'onna shinbun'],
    ['カーテン・コーヒー・スープ・ケーキ', 'kāten・kōhī・sūpu・kēki'],
    ['ヴァイオリン ティー シェフ ファン', 'vaiorin tī shefu fan'],
    ['A-12 青羽 えき。', 'A-12 青羽 eki。'],
    ['aー', 'aー'],
    ['', '']
  ]) assert.equal(romaji(kana), reading, kana)
})
