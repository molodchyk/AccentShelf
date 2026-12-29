import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {locales} from '../src/state.js'
import {phrases} from '../src/i18n.js'
import {setKeys,languages,variants} from '../src/sets.js'
import {launch,shot,frames} from './kit.mjs'
const {open,context,errors,report}=await launch({locale:'de-DE'})
const data={checks:[],overflow:[],groups:[]}
try{
  const p=await open()
  const demo=await context.newPage()
  await demo.setViewportSize({width:320,height:600})
  await demo.goto(pathToFileURL(resolve('dist/AccentShelf.html')).href)
  await demo.waitForSelector('html[data-ready=true]')
  const initial=await p.locator('html').getAttribute('lang')
  data.initial=initial
  const measure=page=>page.evaluate(()=>{
    const problems=[]
    const box=document.querySelector('#app').getBoundingClientRect()
    const content=document.querySelector('#content')
    const scroll=content.scrollHeight-content.clientHeight
    for(const node of document.querySelectorAll('h1,#brand,#modes,#modes button,#settings,#query,nav,nav button,footer,#use,#star,#preview,.row-head,.key,.pref-line,#preferences h2,#preferences p')){
      const r=node.getBoundingClientRect()
      if(!r.width)continue
      if(r.x<box.x-1||r.right>box.right+1||node.scrollWidth>node.clientWidth+2||node.scrollHeight>node.clientHeight+2)
        problems.push([node.id||node.tagName,Math.round(r.x-box.x),Math.round(r.right-box.right),node.scrollWidth-node.clientWidth,node.scrollHeight-node.clientHeight])
    }
    const brand=document.querySelector('#brand h1').getBoundingClientRect()
    const modes=document.querySelector('#modes').getBoundingClientRect()
    if(brand.right>modes.left-2)problems.push(['header collision',brand.right-modes.left])
    if(box.width>innerWidth||box.height>innerHeight)problems.push(['page bounds'])
    const field=document.querySelector('#query')
    if(field.clientWidth){
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.font=getComputedStyle(field).font
      const excess=Math.ceil(ctx.measureText(field.placeholder).width-field.clientWidth)
      if(excess>1)problems.push(['placeholder',excess])
    }
    if(innerWidth===442&&scroll>0&&content.querySelector('.favorites'))problems.push(['scroll',scroll])
    return problems
  })
  for(const [page,width] of [[p,442],[demo,320]]){
    await page.bringToFront()
    for(const code of locales){
      const id=width+'-'+code
      const t=phrases(code)
      await page.locator('#settings').click()
      await page.locator('#language').selectOption(code)
      await page.waitForSelector('html[lang="'+code+'"]')
      await page.evaluate(()=>document.fonts.ready)
      const prefIssues=await measure(page)
      await page.locator('#settings').click()
      await page.waitForSelector('#rowA')
      assert.equal(await page.locator('#copy').innerText(),t.copy)
      assert.equal(await page.locator('.lineA .chooser span').innerText(),t.setName('es'))
      await frames(page)
      const gridIssues=await measure(page)
      const issues=[...prefIssues,...gridIssues]
      if(issues.length)data.overflow.push([id,issues])
      data.checks.push(id)
      await shot(page,'locale-'+id)
    }
  }
  await p.bringToFront()
  for(const k of setKeys){
    const tab=Object.hasOwn(languages,k)?'accents':'symbols'
    await p.locator('[data-key='+tab+']').click()
    await p.locator('#collection').selectOption(k)
    const chars=await p.locator('.key').evaluateAll(all=>all.map(b=>b.dataset.char))
    assert.deepEqual(chars,variants(k,false,true))
    data.groups.push([k,chars.length])
  }
  console.log(data.checks.length,'layouts',data.groups.length,'sets',data.initial,'initial language')
  console.log(JSON.stringify(data.overflow))
  assert.deepEqual(errors,[])
  assert.equal(data.overflow.length,0)
  data.pass=true
}finally{await report('languages',data);await context.close()}
