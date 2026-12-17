// Run against the actual, expanded publication directory after LFS checkout.
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] || 'web'
let bytes = 0, files = 0, audio = 0
for (const name of readdirSync(root, { recursive: true })) {
  const file = statSync(join(root, name))
  if (!file.isFile()) continue
  files++
  bytes += file.size
  if (name.endsWith('.mp3')) audio += file.size
}
const mb = n => (n / 1e6).toFixed(2)
console.log(`Site ${mb(bytes)} MB in ${files} files, including ${mb(audio)} MB of MP3s`)
if (!files || files > 15000 || bytes > 250e6) {
  throw new Error('Expected a non-empty site within the Free plan limits of 250 MB and 15,000 files')
}
if (bytes >= 200e6 || files >= 12000) {
  console.warn('::warning::Site uses at least 80% of a Free plan limit. Consider moving media to Blob Storage.')
}
