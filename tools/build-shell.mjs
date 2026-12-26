// Compile templates ahead of time and link Angular's partially compiled libraries.
// Classic scripts preserve file:// support without shipping a browser compiler.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile, writeFile, rm} from 'node:fs/promises'
import {basename, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {transformAsync} from '@babel/core'
import linker from '@angular/compiler-cli/linker/babel'
import {courseRevision} from './course-revision.mjs'
import {studyPage} from './account-page.mjs'
import {writeTravelManifest} from './travel-manifest.mjs'
import {buildIdentity} from './build-identity.mjs'

const output = 'dist/site'
const index = join(output, 'index.html')
const html = await readFile(index, 'utf8')
const marker = '<!-- learning-shell -->'
if (html.split(marker).length !== 2) throw Error('Build the clean site before compiling the shell')
await rm('dist/shell', {recursive:true, force:true})
const compiler = new URL(import.meta.resolve('@angular/compiler-cli/package.json'))
const {bin} = JSON.parse(await readFile(compiler, 'utf8'))
execFileSync(process.execPath, [fileURLToPath(new URL(bin.ngc, compiler)), '-p', 'platform/tsconfig.json'], {stdio:'inherit'})

const sha = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,16)
const options = {
  bundle:true, write:false,
  // Select native RxJS modules and remove server-only Angular code.
  platform:'browser', conditions:['es2015'], target:'es2022', minify:true, legalComments:'inline', charset:'utf8',
  define:{ngDevMode:'false', ngServerMode:'false', ngJitMode:'false', ngI18nClosureMode:'false'},
  plugins:[{
    name:'angular-linker',
    setup(builder) {
      builder.onLoad({filter:/[\\/]@angular[\\/].*\.mjs$/}, async ({path}) => {
        const source = await readFile(path, 'utf8')
        if (!source.includes('ɵɵngDeclare')) return
        const result = await transformAsync(source, {
          filename:path, babelrc:false, configFile:false, plugins:[[linker, {linkerJitMode:false}]]
        })
        return {contents:result.code, loader:'js'}
      })
    }
  }]
}
async function save(name, bytes, budget) {
  const size = gzipSync(bytes).length
  if (size > budget) throw Error(name + ' (' + size + ' bytes) exceeded the compressed budget of ' + budget + ' bytes')
  const file = name + '-' + sha(bytes) + '.js'
  console.log(file, bytes.length, 'bytes,', size, 'gzip')
  await writeFile(join(output, file), bytes)
  return file
}
// Split after linking. Repackage the ES entries as classic scripts so the
// preview also runs without an HTTP server. Export only the shared symbols
// requested by the splitter, keeping a single instance of Angular and its DI.
const identity = await buildIdentity()
const journal = process.env.LEARNER_JOURNAL === '1'
const offline = !identity.identity || journal
options.define.JOURNAL_TRAVEL = JSON.stringify(journal)
const split = await build({
  ...options, format:'esm', splitting:true, outdir:'dist/chunks',
  entryPoints:{
    cast:'dist/shell/cast/cast.js',
    dashboard:'dist/shell/shell.js', player:'dist/shell/player/player.js',
    guide:'dist/shell/shared/word-guide.js', study:'dist/shell/study.js', practice:'dist/shell/practice/practice.js',
    shelf:'dist/shell/shelf/shelf.js', reader:'dist/shell/reader/mount.js',
    learner:'dist/shell/learner/panel.js', tools:'dist/shell/tools.js', insights:'dist/shell/insights/insights.js',
    dictionary:'dist/shell/dictionary/mount.js',
    ...offline && {travel:'dist/shell/travel/panel.js'}
  }
})
const modules = new Map(split.outputFiles.map(file=>[basename(file.path), file.text]))
const shared = [...modules.keys()].filter(name=>name.startsWith('chunk-')).sort()
if (!shared.length) throw Error('Expected a shared Angular runtime')
async function classic(entry, contents, defines = {}) {
  const result = await build({
    ...options, define:{...options.define,...defines}, format:'iife', globalName:'Learning'+entry, stdin:{contents},
    plugins:[{
      name:'shared-runtime',
      setup(builder) {
        builder.onResolve({filter:/^\.\//}, args=>({path:args.path.slice(2), namespace:'split'}))
        builder.onLoad({filter:/.*/, namespace:'split'}, ({path})=>{
          if (!modules.has(path)) throw Error('Unexpected import '+path)
          const index = shared.indexOf(path)
          return {contents:index>=0 && entry!=='Dashboard'
            ? 'module.exports=LearningDashboard.runtime'+index : modules.get(path)}
        })
      }
    }]
  })
  return result.outputFiles[0].contents
}
const runtime = shared.map((path,i)=>`export * as runtime${i} from './${path}'`).join('\n')
const dashboard = await save('dashboard', await classic('Dashboard', `export * from './dashboard.js';\n${runtime}`),115000)
const player = await save('player', await classic('Player',modules.get('player.js')),10000)
const guide = await save('guide', await classic('Guide',modules.get('guide.js')),7000)
const study = await save('study', await classic('Study',modules.get('study.js')),14000)
const practice = await save('practice', await classic('Practice',modules.get('practice.js')),16000)
const shelf = await save('shelf', await classic('Shelf',modules.get('shelf.js')),14000)
const reader = await save('reader', await classic('Reader',modules.get('reader.js')),6000)
// Inject the index only into the lazy entry. Defining structured data during
// splitting would also put it into the initial shared runtime.
const cast = await save('cast', await classic('Cast',modules.get('cast.js'),{
  AOBANE_CAST_PROFILES:await readFile('courses/ja/aobane/shared/cast-profiles.json','utf8'),
  AOBANE_CAST_APPEARANCES:await readFile('courses/ja/aobane/shared/cast-appearances.json','utf8')
}),18000)
const tools = await save('tools', await classic('Tools',modules.get('tools.js')),24000)
const dictionary = await save('dictionary', await classic('Dictionary',modules.get('dictionary.js')),14000)
const insights = await save('insights', await classic('Insights',modules.get('insights.js')),12000)
// Keep the authored prompts independent of Angular. Adding a lesson only
// invalidates this part of the report, including in the offline shell.
const skills = await build({...options, entryPoints:['dist/shell/insights/milestones.js'],format:'iife',globalName:'LearningMilestones'})
const milestones = await save('milestones',skills.outputFiles[0].contents,8500)
const learner = await save('learner', await classic('Learner',modules.get('learner.js')),19000)
// The course verifier has no Angular dependencies and stays out of profile editing.
const verifier = await build({...options, entryPoints:['dist/shell/learner/verification.js'],format:'iife',globalName:'LearningVerification'})
const verification = await save('verification',verifier.outputFiles[0].contents,4000)
const service = await build({...options, entryPoints:['dist/shell/bridge.js'],format:'iife',globalName:'LearningShell'})
const bridge = await save('studio',service.outputFiles[0].contents,16000)
const revision = await courseRevision()
// The journal worker also serves the static account player, never the callback.
// Demo and profile-only builds have no offline entry point.
const downloads = {}
if (offline) {
  downloads.travel = await save('travel', await classic('Travel',modules.get('travel.js')),11000)
  const serviceWorker = await build({...options, entryPoints:['dist/shell/travel/worker.js'],format:'iife'})
  downloads.worker = await save('travel-worker',serviceWorker.outputFiles[0].contents,5000)
}
const attributes = Object.entries({dashboard, player, guide, study, practice, shelf, reader, learner, cast, tools, insights, milestones, dictionary, verification, revision, ...identity, ...downloads})
  .map(([name,value])=>`data-${name}="${value}"`).join(' ')
let site = html.replace(marker, `<script id="learning-shell" src="${bridge}" ${attributes} defer></script>`)
if (journal) {
  // A cached guest-only bootstrap must never run inside account study.
  const boot = await save('account-boot',await readFile(join(output,'shared/boot.js')),2500)
  await writeFile(join(output,'account-study.html'),studyPage(site,boot))
  site = site.replace('id="learning-shell"','id="learning-shell" data-account-page="account-study.html"')
}
if (offline) {
  // Only the top-level app can own installation and registration. The
  // signed-in study frame and the authentication callback never request it.
  const app = await build({...options, entryPoints:['dist/shell/travel/app.js'],format:'iife'})
  const entry = await save('pwa',app.outputFiles[0].contents,5000)
  site = site.replace('</head>', `  <link rel="manifest" href="pwa/manifest.webmanifest">
  <link rel="icon" type="image/png" sizes="192x192" href="pwa/icon-192.png">
  <link rel="apple-touch-icon" sizes="180x180" href="pwa/apple-touch-icon.png">
  <meta name="apple-mobile-web-app-title" content="Aobane">
  <meta name="mobile-web-app-capable" content="yes">
  <script src="${entry}" defer></script>
</head>`)
}
await writeFile(index,site)
if (offline) await writeTravelManifest(output,{journal})
