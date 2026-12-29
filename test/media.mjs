import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {locales} from '../src/state.js'
import {out,write} from './kit.mjs'
const listing='store-listing/chrome-web-store'
const base=listing+'/media'
const result={images:[],descriptions:[]}
const seen=new Set()
async function check(file,width,height,icon=false){
  const bytes=await readFile(path.join(base,file))
  const pic=PNG.sync.read(bytes,{checkCRC:true})
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert(!seen.has(sha),file+' duplicates another image')
  seen.add(sha)
  assert.equal(pic.width,width,file)
  assert.equal(pic.height,height,file)
  assert.equal(bytes[25],icon?6:2,file+' PNG format')
  assert(bytes.length<2*1024*1024,file+' size')
  result.images.push({file,width,height,sha,bytes:bytes.length})
}
await mkdir(out,{recursive:true})
await check('icon-128.png',128,128,true)
await check('promo/small-promo.png',440,280)
await check('promo/marquee-promo.png',1400,560)
const codes=locales.map(c=>c.replace('-','_'))
const galleries=[]
for(const code of codes){
  const copy=(await readFile(listing+'/listing/'+code+'.txt','utf8')).trim()
  assert(copy.length<=16000&&copy.length>140&&copy.includes('U+00F1')&&copy.includes('1/2')&&!/\bTODO\b|[\u0000\uFFFD]/.test(copy))
  result.descriptions.push([code,copy.length])
  const folder='screenshots/'+code
  const files=(await readdir(base+'/'+folder)).sort()
  assert.equal(files.length,5)
  for(const name of files)await check(folder+'/'+name,1280,800)
  galleries.push({code,files:files.map(name=>pathToFileURL(path.resolve(base,folder,name)).href)})
}
const browser=await chromium.launch({channel:'chromium',headless:true})
try{
  const p=await browser.newPage({viewport:{width:1600,height:1140}})
  for(let offset=0;offset<galleries.length;offset+=5){
    const group=galleries.slice(offset,offset+5)
    const sheet=path.join(out,'listing-'+offset+'.html')
    await writeFile(sheet,'<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#241622;color:white;font:16px/28px system-ui}img{width:320px;height:200px;display:inline-block;vertical-align:top}</style>'+
      group.map(g=>'<div>'+g.code+'</div>'+g.files.map(src=>'<img src="'+src+'">').join('')).join(''))
    await p.goto(pathToFileURL(sheet).href)
    await p.evaluate(()=>Promise.all(Array.from(document.images,img=>img.decode())))
    await p.screenshot({path:path.join(out,'listing-'+offset+'.png')})
  }
}finally{await browser.close()}
result.pass=true
await write('media',result)
console.log(result.images.length,'distinct PNGs with valid dimensions and type,',result.descriptions.length,'descriptions')
