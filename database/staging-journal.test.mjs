import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {stagingJournal} from './staging-journal.mjs'

test('the portal batch reconstructs only the six journal migrations in order', () => {
  const sql = stagingJournal('Worker')
  assert.doesNotMatch(sql,/^\s*GO\s*$/mi)
  const blocks = [...sql.matchAll(/EXEC sys\.sp_executesql N'((?:[^']|'')*)';/g)]
    .map(match => match[1].replaceAll("''","'"))
  assert.equal(blocks.pop(), 'ALTER ROLE LearnerJournalRuntime ADD MEMBER [Worker];')
  const expected = ['002-journal','003-sync','004-reset','005-devices','006-sessions','007-journal-role']
    .flatMap(name => readFileSync(new URL(name+'.up.sql',import.meta.url),'utf8').replaceAll('\r\n','\n')
      .replace(/^BEGIN TRANSACTION;$/m,'').replace(/\nCOMMIT;\s*$/,'')
      .split(/^GO$/m).map(s=>s.trim()).filter(Boolean))
  assert.deepEqual(blocks,expected)
  assert.equal(blocks.filter(s=>s.includes('CREATE OR ALTER PROCEDURE')).length,4)
  assert.equal(blocks.filter(s=>s.includes('CREATE OR ALTER TRIGGER')).length,4)
  assert.doesNotMatch(sql,/CREATE USER|DROP USER|GRANT (?:CONTROL|ALTER)|ALTER ROLE db_/i)
})

test('preview is the default and a transaction rolls back on every failure', () => {
  const preview = stagingJournal('learn-stage-test')
  const apply = stagingJournal('learn-stage-test','--apply')
  assert.equal(stagingJournal('learn-stage-test','--preview'),preview)
  assert.match(preview,/ROLLBACK TRANSACTION;\n    SELECT N'Preview rolled back'/)
  assert.doesNotMatch(preview,/COMMIT TRANSACTION;/)
  assert.match(apply,/COMMIT TRANSACTION;\n    SELECT N'Applied'/)
  for (const sql of [preview,apply]) {
    assert.match(sql,/DB_NAME\(\) = N'learner-stage'/)
    assert.match(sql,/IF XACT_STATE\(\) <> 0 ROLLBACK TRANSACTION;\s+THROW;/)
    assert.ok(sql.indexOf("permission_name = 'EXECUTE'") < sql.indexOf('CREATE TABLE'))
    assert.match(sql,/WHERE member_principal_id = @worker/)
    assert.equal(sql.match(/ADD MEMBER/g).length,1)
  }
})

test('reject missing or ambiguous workers, unsafe identifiers and unknown actions', () => {
  for (const worker of [undefined, null, '', 'Worker]', 'w;--', "w'","w\n", 'x'.repeat(129)])
    assert.throws(()=>stagingJournal(worker))
  assert.throws(()=>stagingJournal('Worker','apply'))
})
