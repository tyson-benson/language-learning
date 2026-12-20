// Compare every deployable property, allowing for compiler metadata changes.
// The checked-in template lets Azure load an immutable, commit-pinned URI.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

function read(path) {
  const template = JSON.parse(readFileSync(path,'utf8'))
  delete template.metadata?._generator
  for (const resource of Object.values(template.resources)) {
    if (resource.type==='Microsoft.Resources/deployments') delete resource.properties.template.metadata?._generator
  }
  return template
}
assert.deepEqual(read(new URL('portal.json',import.meta.url)), read(process.argv[2]),
  'Rebuild infra/api/portal.json from portal.bicep before publishing')
