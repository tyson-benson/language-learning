#!/usr/bin/env bash
# Run after azure/login. Never overwrite a published URL or remove an earlier release.
set -euo pipefail
cd "$(dirname "$0")/.."
origin=${1:?Supply the production HTTPS site origin}
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

node - "$origin" "$stage" <<'NODE'
const {readRelease}=require('./infra/verify-media.cjs')
const {sha256}=require('./infra/build-site.cjs')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs'), path=require('node:path')
const {account,container,files}=readRelease(process.argv[2])
const stage=process.argv[3]
fs.writeFileSync(path.join(stage,'account'),account)
fs.writeFileSync(path.join(stage,'container'),container)
const existing = new Set(JSON.parse(execFileSync('az',[
  'storage','blob','list','--auth-mode','login','--account-name',account,
  '--container-name',container,'--prefix','courses/','--num-results','*',
  '--query','[].name','--output','json','--only-show-errors'
],{encoding:'utf8',maxBuffer:128*1024*1024})))
let count=0, addedBytes=0
for (const {blob,sha256:hash} of files) {
  if (existing.has(blob)) continue
  const data=fs.readFileSync(path.join('dist/media',blob))
  if (sha256(data)!==hash) throw Error('Rebuild changed media '+blob)
  const file=path.join(stage,path.extname(blob).slice(1),blob)
  fs.mkdirSync(path.dirname(file),{recursive:true})
  fs.writeFileSync(file,data)
  count++
  addedBytes+=data.length
}
console.log(count+' new files out of '+files.length+' ('+addedBytes+' new bytes). Retaining prior media revisions.')
NODE

for ext in mp3 webp; do
  [[ -d "$stage/$ext" ]] || continue
  if [[ $ext == mp3 ]]; then type=audio/mpeg; else type=image/webp; fi
  az storage blob upload-batch --auth-mode login --account-name "$(cat "$stage/account")" \
    --destination "$(cat "$stage/container")" --source "$stage/$ext" --type block \
    --content-type "$type" --content-cache-control 'public, max-age=31536000, immutable' \
    --overwrite false --no-progress --only-show-errors --output none
done
node infra/verify-media.cjs "$origin"
