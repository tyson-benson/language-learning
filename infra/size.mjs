// Run against the actual, expanded publication directory after LFS checkout.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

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

// The private manifest is a sibling of the public shell. Its active media
// footprint excludes older revisions retained for offline clients and rollback.
const manifest = join(root, '..', 'media-manifest.json')
if (resolve(root) === resolve('dist/site') && existsSync(manifest)) {
  const {files: assets} = JSON.parse(readFileSync(manifest, 'utf8'))
  const total = assets.reduce((n, file) => n + file.bytes, 0)
  const recorded = assets.filter(file => file.type === 'audio/mpeg').reduce((n, file) => n + file.bytes, 0)
  console.log(`Current Blob release ${total} bytes in ${assets.length} files (${mb(recorded)} MB audio, ${mb(total-recorded)} MB artwork)`)
  // The actual bundled build remains the authority on rollback readiness.
  if (bytes+total >= 200e6 || files+assets.length >= 12000)
    console.warn('::warning::The combined release is approaching the bundled rollback limits. Keep a tested split release available.')
}
