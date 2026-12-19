// Compile templates ahead of time and link Angular's partially compiled libraries.
// Two classic bundles keep file:// support without shipping a browser compiler.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile, writeFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {build} from 'esbuild'
import {transformAsync} from '@babel/core'
import linker from '@angular/compiler-cli/linker/babel'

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
async function bundle(entry, name, globalName, budget) {
  const result = await build({
    entryPoints:['dist/shell/' + entry + '.js'], bundle:true, write:false, format:'iife',
    // Select native RxJS modules and remove server-only Angular code.
    platform:'browser', conditions:['es2015'], target:'es2022', minify:true, legalComments:'inline', globalName,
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
  })
  const bytes = result.outputFiles[0].contents
  const size = gzipSync(bytes).length
  if (size > budget) throw Error(name + ' (' + size + ' bytes) exceeded the compressed budget of ' + budget + ' bytes')
  const file = name + '-' + sha(bytes) + '.js'
  console.log(file, bytes.length, 'bytes,', size, 'gzip')
  await writeFile(join(output, file), bytes)
  return file
}
const dashboard = await bundle('shell','dashboard','LearningDashboard',115000)
const bridge = await bundle('bridge','studio','LearningShell',16000)
const revision = sha(Buffer.concat(await Promise.all([
  'web/courses/ja/aobane/session-index.js',
  'web/courses/ja/aobane/course-map.js',
  'courses/ja/aobane/shared/word-recordings.json'
].map(path => readFile(path)))))
await writeFile(index, html.replace(marker, '<script id="learning-shell" src="' + bridge + '" data-dashboard="' +
  dashboard + '" data-revision="' + revision + '" defer></script>'))
