// Render real extension views on local, translated store panels.
// This script never signs in, uploads media or contacts a website.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {launch,frames,dir,out,sleep} from '../test/kit.mjs'
import {action} from '../test/action.mjs'
import captions from './captions.json' with {type:'json'}
import {phrases} from '../src/i18n.js'

const media='store-listing/chrome-web-store/media'
const sources=path.join(out,'panels')
const stems=['01-shelf','02-search','03-insert','04-symbols','05-favorites']
const args=process.argv.slice(2)
const codes=args.length?args:Object.keys(captions)
const renderOnly=codes.includes('--cached')
assert(codes.every(code=>captions[code]||code==='--promo'||code==='--cached'))
for(const folder of [media,media+'/promo',media+'/screenshots',sources])await mkdir(folder,{recursive:true})
const data=(bytes,mime='image/png')=>'data:'+mime+';base64,'+bytes.toString('base64')
const logo=data(await readFile('assets/icon-256.png'))
await copyFile('assets/icon-128.png',media+'/icon-128.png')
let fonts=await readFile(path.join(dir,'fonts.css'),'utf8')
for(const [,file] of fonts.matchAll(/url\((fonts\/[^)]+)\)/g)){
  fonts=fonts.replace('url('+file+')','url('+data(await readFile(path.join(dir,file)),'font/woff2')+')')
}
const base=fonts+'*{box-sizing:border-box}html,body{margin:0;overflow:hidden}body{font-family:"Inter Variable",sans-serif}h1,b,i,strong,em,figure{font-family:"Source Serif 4 Variable",serif;font-style:normal;margin:0}img{display:block}'
const result=[]
async function output(stage,width,height,html,filename,validate=false){
  await stage.setViewportSize({width,height})
  await stage.setContent('<!doctype html><meta charset="utf-8"><style>'+base+'</style>'+html)
  await stage.evaluate(async()=>{
    await Promise.all([...document.images].map(img=>img.decode()))
    await document.fonts.ready
  })
  if(validate){
    const metric=await stage.evaluate(()=>{
      const title=document.querySelector('h1'),body=document.querySelector('p')
      for(let font=82;font>=38;font-=1){
        title.style.fontSize=font+'px'
        if(title.scrollWidth<=title.clientWidth)break
      }
      for(let font=30;font>=22;font--){
        body.style.fontSize=font+'px'
        if(body.offsetHeight<=155)break
      }
      return {titleSize:parseInt(title.style.fontSize),bodySize:parseInt(body.style.fontSize),
        bodyEnd:body.getBoundingClientRect().bottom,sample:document.querySelector('figure').getBoundingClientRect().top}
    })
    assert(metric.titleSize>=43&&metric.bodyEnd+22<=metric.sample,filename+JSON.stringify(metric))
  }
  const bytes=await stage.screenshot({animations:'disabled',scale:'css'})
  const picture=PNG.sync.read(bytes)
  assert.equal(picture.width,width)
  assert.equal(picture.height,height)
  for(let i=3;i<picture.data.length;i+=4)assert.equal(picture.data[i],255)
  const flat=PNG.sync.write(picture,{colorType:2,inputColorType:6})
  await writeFile(filename,flat)
  result.push([filename,flat.length,createHash('sha256').update(flat).digest('hex')])
}
async function capture(code,files,env){
  const tag=code.replace('_','-')
  const t=phrases(tag)
  const {open,context}=env
  const p=await open()
  const at=s=>p.locator(s)
  async function preferences(theme){
    await at('#settings').click()
    await at('#language').selectOption(tag)
    await p.waitForSelector('html[lang="'+tag+'"]')
    await at('#theme').selectOption(theme)
    await p.waitForSelector('html[data-tone='+theme+']')
    await at('#settings').click()
  }
  async function shot(i){
    await p.mouse.move(2,2)
    await p.evaluate(()=>document.fonts.ready)
    await frames(p)
    assert.equal(await at('#copy').innerText(),t.copy)
    assert.equal(await at('#notice').isVisible(),false)
    assert.equal(await at('#failure').isVisible(),false)
    await p.screenshot({path:files[i]})
  }
  try{
    await preferences('light')
    await at('#rowB').selectOption('de')
    await p.waitForSelector('#lineB-0[data-char="ä"]')
    await at('#fav-2').hover()
    await p.waitForSelector('#fav-2.active')
    await shot(0)
    await at('#query').fill('n')
    await p.waitForSelector('#results-0[data-char="ñ"]')
    await shot(1)
    await at('[data-key=symbols]').click()
    await preferences('dark')
    await p.waitForSelector('#library-0[data-char="±"]')
    await shot(3)
    await preferences('light')
    for(const index of [0,1,2,3,4,5,6,7]){
      await at('#library-'+index).click({modifiers:['Shift']})
      await p.waitForSelector('#library-'+index+'[data-pinned]')
    }
    await at('[data-key=shelf]').click()
    await at('#edit').click()
    await at('#fav-1').click()
    await shot(4)
    for(let i=15;i>=8;i--){
      await at('#fav-'+i).click({modifiers:['Shift']})
      await p.waitForSelector('#fav-'+i,{state:'detached'})
    }
    await at('#edit').click()
    await at('#insert').click()
    await p.waitForSelector('#insert[aria-pressed=true]')
  } finally {await p.close()}
  // Place the caret in a synthetic input, invoke the actual Chrome action,
  // and capture the browser's own toolbar only after the text is correct.
  const sheet=context.pages()[0]
  await context.route('https://field.test/**',r=>r.fulfill({contentType:'text/html',body:'<input aria-label="Example" value="Espaol">'}))
  await sheet.goto('https://field.test/')
  await sheet.focus('input')
  await sheet.locator('input').evaluate(el=>el.setSelectionRange(4,4))
  const a=await action(env,sheet,code)
  await a.click('#fav-1')
  for(let i=0;i<30&&await sheet.locator('input').inputValue()!=='Español';i++)await sleep(30)
  assert.equal(await sheet.locator('input').inputValue(),'Español')
  const geometry=await a.metrics()
  assert.equal(geometry.width,442)
  assert.equal(geometry.height,500)
  assert.equal(await a.run(()=>document.querySelector('#use').innerText),t.inserted)
  const raw=await a.send('Page.captureScreenshot',{format:'png'})
  const bytes=Buffer.from(raw.data,'base64')
  const actionImage=PNG.sync.read(bytes)
  console.log(code,'toolbar resolution',actionImage.width,actionImage.height)
  const corner=actionImage.data.subarray(0,3)
  const footer=actionImage.data.subarray(-4,-1)
  assert.deepEqual([...corner],[251,249,246])
  assert.deepEqual([...footer],[241,221,240])
  await writeFile(files[2],bytes)
  await a.close()
}

const palette=[
  ['#461c42','#6e2a56','#fff9ed','#ffa49a','#f7e6f4','ñ'],
  ['#fff8ea','#f5dccd','#381b36','#922657','#543a50','ň'],
  ['#f1d8ed','#ebcedc','#371528','#862955','#5b3048','é'],
  ['#262030','#493453','#fff6ec','#f5afd8','#f4e3f7','∑'],
  ['#fdf1e9','#ffdfd3','#421831','#992643','#593342','ß']
]
const samples=[
  '¡Hola, M<em>ü</em>nchen!',
  '<strong>n</strong><span>→</span><em>ñ</em> ń ň',
  'Espa<em>ñ</em><u></u>ol',
  '3<em>½</em> × π ≈ 11',
  '<strong>2</strong><span>→</span><em>ñ</em>'
]
function panel(code,i,picture){
  const [a,b,ink,accent,sub,letter]=palette[i],text=captions[code][i]
  const reverse=i===1||i===3
  return `<style>
  body{background:radial-gradient(ellipse at ${reverse?'12':'88'}% 49%,${b} 0%,${a} 73%);color:${ink};height:800px}
  .shadow{position:absolute;font:780 980px/.98 'Source Serif 4 Variable';color:${accent};opacity:.17;
    ${reverse?'left:-42px':'right:-18px'};top:-112px;transform:rotate(${reverse?9:-9}deg);user-select:none}
  .copy{position:absolute;left:${reverse?682:73}px;width:535px;top:82px;height:636px}
  header{display:flex;align-items:center;gap:12px}
  header img{width:53px;height:53px;border-radius:12px;box-shadow:0 0 0 1px #fff3}
  b{font-size:35px;font-weight:770;letter-spacing:-1.35px;padding-bottom:3px}
  article{position:absolute;top:119px;width:100%}
  h1{font-size:82px;line-height:1.04;letter-spacing:-.043em;font-weight:740;white-space:nowrap}
  h1 span{display:block;color:${accent}}
  p{width:492px;margin:29px 0 0;font-weight:460;letter-spacing:-.45px;text-wrap:pretty;line-height:1.28;color:${sub}}
  figure{position:absolute;bottom:2px;letter-spacing:-2px;font-weight:630;line-height:1.19;font-size:${i===0?62:78}px}
  figure span{display:inline-block;font:450 52px 'Segoe UI Symbol','Inter Variable',sans-serif;vertical-align:6px;margin:0 30px}
  figure strong{display:inline-grid;place-items:center;vertical-align:8px;line-height:1.07;font-size:53px;background:#fffaf6;color:#341a33;
    border-radius:15px;width:84px;height:83px;border:1.5px solid #50223838;box-shadow:0 5px #50223833,0 10px 24px #54264e14}
  figure em{font-weight:770;color:${accent}}u{display:inline-block;height:69px;width:3px;background:${accent};margin:0 1px;vertical-align:-9px}
  .screen{position:absolute;top:87px;${reverse?'left':'right'}:70px;width:552.5px;height:625px;border-radius:17px;
          overflow:hidden;box-shadow:0 30px 60px #250c283b,0 5px 16px #250c282b,0 0 0 1px #3313261f}
  .screen img{width:100%;height:100%}
  </style><div class="shadow">${letter}</div>
  <div class="copy" lang="${code.replace('_','-')}"><header><img src="${logo}"><b>AccentShelf</b></header>
  <article><h1>${text[0]}<span>${text[1]}</span></h1><p>${text[2]}</p></article><figure>${samples[i]}</figure></div>
  <div class="screen"><img src="${data(picture)}"></div>`
}
function promo(small){
  const items=small?
    [['ü',-125,-50,-15,105,1],['é',0,0,-5,166,2],['ñ',126,53,9,112,3],['→',-136,79,6,75,3],['ß',120,-78,9,85,1]]:
    [['¿',-565,105,-14,136,3],['ü',-396,-40,-10,233,1],['→',-211,138,4,135,3],['é',-12,-15,-5,343,2],['ñ',335,51,10,250,3],['ß',562,-124,12,152,1],['π',-604,-117,-19,101,0],['ø',201,-141,8,105,0],['©',584,134,19,108,0],['à',-174,-165,13,91,0]]
  return `<style>
    body{width:${small?440:1400}px;height:${small?280:560}px;background:radial-gradient(ellipse at 42% 14%,#a3406f,#66244f 59%,#381535)}
    strong{position:absolute;display:flex;align-items:center;justify-content:center;line-height:1;font-weight:730;letter-spacing:-.03em;
     background:linear-gradient(150deg,#fffdfa,#ffefe3);color:#441837;border-radius:21%;
     box-shadow:inset 0 2px 3px #ffffff90,0 .08em 0 #d9b8b2,0 .13em .04em #30102d2b,0 .17em .23em #28092266}
    strong:nth-child(even){color:#792457}
    strong.v0{color:#ffd7e2;background:linear-gradient(170deg,#af447a,#882a5d);box-shadow:inset 0 2px 3px #f7a6bf69,0 .08em #5b153e,0 .18em .2em #2810284d}
    strong.v2{background:#591139;box-shadow:inset 0 1px 5px #ffaaca38,0 .07em 0 #330923,0 .18em .23em #23072085}
    strong.v2 img{width:100%;height:100%;border-radius:20%}
    strong.v3{background:linear-gradient(160deg,#ffb9aa,#ff877c);color:#56193d;box-shadow:inset 0 2px 3px #ffe4dfc9,0 .08em #cb5264,0 .18em .2em #28102855}
  </style>`+items.map(([char,x,y,r,w,variant])=>`<strong class="v${variant}" style="left:calc(50% + ${x-w/2}px);top:calc(50% + ${y-w/2}px);
       width:${w}px;height:${w}px;transform:rotate(${r}deg);font-size:${w*.74}px">${variant===2?'<img src="'+logo+'">':char}</strong>`).join('')
}
for(const code of codes.filter(c=>captions[c])){
  const folder=path.join(media,'screenshots',code)
  await mkdir(folder,{recursive:true})
  const files=stems.map(name=>path.join(sources,code+'-'+name+'.png'))
  const env=await launch({toolbar:true,density:2,scaleChrome:true})
  try{
    if(!renderOnly)await capture(code,files,env)
    const stage=await env.context.newPage()
    for(const [index,name] of stems.entries()){
      const picture=await readFile(files[index])
      const {width,height}=PNG.sync.read(picture)
      assert(Math.abs(width/height-442/500)<.003,code+' '+name+' '+width+' by '+height)
      await output(stage,1280,800,panel(code,index,picture),path.join(folder,name+'.png'),true)
    }
    assert.deepEqual(env.errors,[])
    console.log(code,stems.length,'screenshots checked')
  }finally{await env.context.close()}
}
if(!args.length||args.includes('--promo')){
  const env=await launch()
  try{
    const stage=await env.context.newPage()
    await output(stage,440,280,promo(true),media+'/promo/small-promo.png')
    await output(stage,1400,560,promo(false),media+'/promo/marquee-promo.png')
    console.log('Promos checked')
  }finally{await env.context.close()}
}
await writeFile(path.join(sources,'checks-'+(args.join('-')||'all')+'.json'),JSON.stringify(result,null,2)+'\n')
