// A sheet is shared by all four stories. Looking something up never earns a score.
const Foundations = (() => {
  const groups = ['Sounds and writing', 'Numbers and quantities', 'Time and calendar',
    'People and feelings', 'The world around us', 'Everyday life', 'Actions and descriptions', 'Building sentences', 'Conversation and speech styles']
  const skills = ['Reading', 'Listening', 'Speaking']
  const sheets = new Map(foundationSheets.map(sheet => [sheet.id, sheet]))
  const kanaIds = ['hiragana', 'katakana']
  for (const [index, id] of kanaIds.entries()) {
    const rows = Kana.charts.filter(chart => index || chart.id !== 'loan')
      .flatMap(chart => chart.rows.flat().filter(Boolean)).map(sound => [
        index ? sound.k : sound.h, index ? sound.k : sound.h, sound.r, sound.r
      ])
    sheets.set(id, {id, title: index ? 'Katakana' : 'Hiragana', rows, group: 0})
  }
  const arrivals = [
    ['names', 'desu','politeness'], ['vowels', 'hiragana'], ['beats', 'katakana'], ['names', 'questions'],
    ['scripts', 'katakana'], ['clarification', 'requests','fillers'], ['questions', 'desu','aizuchi'], ['names', 'vowels'],
    ['names','beats','scripts','politeness']
  ]
  const podcast = [
    ['names', 'scripts','politeness'], ['names', 'desu'], ['names', 'questions','aizuchi'], ['particles', 'hiragana'],
    ['desu', 'beats'], ['questions', 'politeness'], ['names', 'desu'], ['beats', 'names']
  ]
  const related = {
    politeness:['speech-endings','familiarity','respectful','humble','workplace','softening','character-voice'],
    'speech-endings':['politeness','tense','negatives'], familiarity:['politeness','names','aizuchi'],
    respectful:['humble','workplace','politeness'], humble:['respectful','workplace','politeness'],
    workplace:['aizuchi','softening','respectful','humble'], softening:['invitations','requests','politeness'],
    'character-voice':['interjections','onomatopoeia','speech-endings'],
    fillers:['aizuchi','interjections','workplace'], aizuchi:['fillers','interjections','politeness'],
    interjections:['aizuchi','fillers','onomatopoeia'], onomatopoeia:['mimetics','feelings-sounds','interjections'],
    mimetics:['onomatopoeia','feelings-sounds','weather'], 'feelings-sounds':['mimetics','onomatopoeia','feelings'],
    names:['desu','questions'], desu:['names','negatives'], questions:['particles','politeness'],
    signs:['scripts','directions'], beats:['small-kana','vowels'], vowels:['hiragana','beats'],
    particles:['questions','locations'], scripts:['hiragana','katakana'],
    counters:['animals','quantities'], animals:['counters'], hours:['minutes','duration'],
    weekdays:['months','dates'], dates:['months','relative-time'], drinks:['counters','ordering'],
    locations:['places','directions'], feelings:['adjectives','tense'], home:['objects','locations']
  }
  const clips = new Map()
  for (const number of [0,6,7,8,9,10,11,12,13,14,15,16,17]) {
    const id = 'intro-' + number
    clips.set(recordings[id].text.replace(/。$/, ''), id)
  }
  for (const [i, kana] of Array.from('あいうえおアイウエオ').entries()) clips.set(kana, 'intro-vowel-' + i%5)
  function links(ids, label=true) {
    return `<div class="fd-links">${label ? `<button class="fd-label" type="button" aria-haspopup="dialog" onclick="Shelf.open('topics',this)">${icon('book')} Foundations</button>` : ''}` +
      ids.map(id => `<button type="button" aria-haspopup="dialog" onclick="Shelf.open('${id}',this)">${sheets.get(id).title}${icon('chev')}</button>`).join('') + '</div>'
  }
  function roman([,reading,,override]) {
    return override || Kana.romaji(reading)
  }
  function voiceFor([jp,reading]) {
    return {clip:clips.get(jp.replace(/。$/, '')),voice: reading.replaceAll('→','、')}
  }
  function findRow(sheet, jp) {
    return sheet.rows.find(row => row[0] === jp) || (sheet.example?.[0] === jp ? sheet.example : null)
  }
  function cardKey(id, row) { return 'fd:' + id + ':' + row[0] }
  function card(key) {
    const [, id, jp] = key.split(':')
    const sheet = sheets.get(id)
    const row = sheet && findRow(sheet, jp)
    if (!row) return {track:4,ref:'Saved', title:'Japanese',level:'Foundations',text:jp,voice:jp,prompt:'Recall the saved expression.'}
    return {
      track:4,ref:sheet.title, title:groups[sheet.group],level:'Foundations',
      prompt:kanaIds.includes(id) ? 'Which ' + sheet.title + ' spells “' + row[2] + '”?' : row[2],
      text:row[0], reading:row[1], ...voiceFor(row)
    }
  }
  function alreadySaved(row) {
    const text = row[0].replace(/\s/g,'')
    return Object.keys(db.cards).some(k => {
      const card = cardContent(k)
      return card.text.replace(/\s/g,'') === text && (!card.reading || card.reading === row[1])
    })
  }
  function addCard(id, row) {
    if (alreadySaved(row)) return
    db.cards[cardKey(id, row)] = {stage:0,at:0}
    save()
    nav()
  }
  // One latest unaided attempt per prompt and skill. Review ratings stay independent.
  function rate(id, row, skill, ok) {
    const scores = db.foundationPractice ??= {}
    const topic = scores[id] ??= {}
    const attempts = topic[skill] ??= {}
    attempts[row[0]] = ok
    save()
  }
  function results(id, skill) {
    const attempts = Object.values(db.foundationPractice?.[id]?.[skill] || {})
    return {count: attempts.length, recalled: attempts.filter(Boolean).length}
  }
  function progress() {
    const practised = Array.from(sheets.values()).filter(s => db.foundationPractice?.[s.id])
    return `<div class="box fd-progress">
      <div class="between"><h2>Foundations</h2><button class="link" onclick="Shelf.open('topics',this)">All topics ${icon('chev')}</button></div>
      <p>${practised.length ? 'Your latest self-checks across all stories. Each score shows items recalled out of those tried.' : 'Practise a topic in any story to track your reading, listening and speaking here.'}</p>
      ${practised.length ? `<table><thead><tr><th>Topic</th>${skills.map(s=>'<th>'+s+'</th>').join('')}</tr></thead>
      <tbody>${practised.map(s => `<tr><th><button class="link" onclick="Shelf.open('${s.id}',this)">${s.title}</button></th>${skills.map((_,i) => {
        const {count,recalled} = results(s.id, i)
        return '<td>' + (count ? recalled + '/' + count : '–') + '</td>'
      }).join('')}</tr>`).join('')}</tbody></table>` : ''}
    </div>`
  }
  return {groups, sheets, kanaIds, skills, arrivals, podcast, related, links, roman, voiceFor, card, alreadySaved, addCard, rate, results, progress}
})()
