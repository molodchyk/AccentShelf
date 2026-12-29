import {readFile,writeFile,mkdir,readdir,lstat} from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import JSZip from 'jszip'
import assert from 'node:assert/strict'
import {locales} from '../src/state.js'

const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const text=async file=>(await readFile(file,'utf8')).replaceAll('\r\n','\n')
const manifest=JSON.parse(await text('manifest.json'))
const {version}=manifest
assert.equal(version,JSON.parse(await text('package.json')).version)
assert.equal(manifest.manifest_version,3)
assert.deepEqual(manifest.permissions,['activeTab','scripting','storage'])
for(const key of ['host_permissions','content_scripts','externally_connectable','web_accessible_resources'])assert(!manifest[key])
const files=new Map()
const put=(key,value)=>files.set(key,Buffer.from(value))
for(const file of ['manifest.json','popup.html','popup.css','LICENSE'])put(file,await text(file))
for(const n of [16,24,32,48,128]){
  const file='assets/icon-'+n+'.png'
  put(file,await readFile(file))
}
for(const locale of locales){
  const key='_locales/'+locale.replace('-','_')+'/messages.json'
  const value=await text(key)
  const {name,description}=JSON.parse(value)
  assert(name.message.length<=75&&description.message.length<=132,locale)
  put(key,value)
}
for(const name of ['popup','worker']){
  const result=await build({entryPoints:['src/'+name+'.js'],bundle:true,format:'iife',
    platform:'browser',charset:'utf8',target:'chrome120',write:false,legalComments:'inline',
    define:{__VERSION__:JSON.stringify(version)},minify:false})
  const js=result.outputFiles[0].text
  assert(!/\beval\(|\bnew Function\(|\bfetch\(|XMLHttpRequest/.test(js))
  put(name+'.js',js)
}
let css=''
let notices='AccentShelf includes the following open source components.\n'
for(const [family,sheet] of [['inter','index'],['source-serif-4','wght']]){
  const pkg='node_modules/@fontsource-variable/'+family+'/'
  const source=await text(pkg+sheet+'.css')
  for(const [,file] of source.matchAll(/url\(\.\/files\/([a-z0-9-]+\.woff2)\)/g)){
    put('fonts/'+file,await readFile(pkg+'files/'+file))
  }
  css+=source.replaceAll('url(./files/','url(fonts/')+'\n'
  notices+='\n'+family+'\n\n'+await text(pkg+'LICENSE')+'\n'
}
notices+='\nLucide\n\n'+await text('node_modules/lucide/LICENSE')+'\n\nUnicode 17 data\n\n'+await text('data/UNICODE-LICENSE.txt')
put('THIRD-PARTY-NOTICES.txt',notices)
put('fonts.css',css)
assert(!css.includes('./files')&&[...files.keys()].filter(f=>f.endsWith('.woff2')).length>=8)

const dir = 'build/chrome'
const destination = 'dist/accentshelf-'+version+'.zip'
const zip = new JSZip()
for (const folder of [dir,'build/checks','dist']) await mkdir(folder,{recursive:true})
const names = [...files.keys()].sort()
// Fail on stale/unexpected files rather than shipping a different unpacked build.
const old = await readdir(dir,{recursive:true})
for (const item of old) {
  const stat=await lstat(path.join(dir,item))
  assert(!stat.isSymbolicLink() && (stat.isDirectory() || names.includes(item.replaceAll('\\','/'))),'Check unexpected file in '+dir+': '+item)
}
for (const name of names) {
  await mkdir(path.dirname(path.join(dir,name)),{recursive:true})
  const data = files.get(name)
  await writeFile(path.join(dir,name),data)
  zip.file(name,data,{date:new Date('2000-01-01T00:00:00Z'),createFolders:false,unixPermissions:0o100644})
}
const bytes = await zip.generateAsync({type:'nodebuffer',platform:'UNIX',compression:'DEFLATE',compressionOptions:{level:9}})
await writeFile(destination,bytes)
const checked=await JSZip.loadAsync(await readFile(destination),{checkCRC32:true})
assert.deepEqual(Object.keys(checked.files).sort(),names)
const inventory = []
for(const name of names) {
  const unpacked=await checked.file(name).async('nodebuffer')
  assert(unpacked.equals(files.get(name)) && unpacked.equals(await readFile(path.join(dir,name))),name)
  inventory.push({name,bytes:unpacked.length,sha256:sha(unpacked)})
}
const meta={version,locales,destination,bytes:bytes.length,sha256:sha(bytes)}
await writeFile('build/checks/package.json',JSON.stringify({...meta,inventory},null,2)+'\n')
console.log(destination,meta.bytes,'bytes,',names.length,'files,',locales.length,'languages, SHA-256',meta.sha256)


// The standalone preview has no links to the extension package or external servers.
const uri=(file,mime)=>'data:'+mime+';base64,'+files.get(file).toString('base64')
const inlineCSS=css.replace(/url\((fonts\/[^)]+)\)/g,(_,file)=>'url('+uri(file,'font/woff2')+')')
const demo=(await text('popup.html'))
  .replace('<link rel="stylesheet" href="fonts.css">',()=>'<style>'+inlineCSS+'</style>')
  .replace('<link rel="stylesheet" href="popup.css">',()=>'<style>'+files.get('popup.css')+'</style>')
  .replace(/assets\/icon-\d+\.png/g,file=>uri(file,'image/png'))
  .replace('  <script defer src="popup.js"></script>\n','')
  .replace('</body>',()=>'<script>'+files.get('popup.js').toString().replace(/<\/script/gi,'<\\/script')+'</script>\n</body>')
  .replace('</html>',()=>'<!--\n'+(files.get('LICENSE')+'\n'+notices).replaceAll('--','–')+'\n-->\n</html>')
assert(!/<(?:script|link|img)[^>]+(?:src|href)="(?!data:)/i.test(demo))
await writeFile('dist/AccentShelf.html',demo)
const digest=sha(Buffer.from(demo))
await writeFile('dist/SHA256SUMS.txt',meta.sha256+'  '+path.basename(destination)+'\n'+digest+'  AccentShelf.html\n')
console.log('Offline preview',Buffer.byteLength(demo),'bytes, SHA-256',digest)
