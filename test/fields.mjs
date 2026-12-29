// Real browser actions on synthetic fields. The release manifest is unchanged.
import {launch,sleep} from './kit.mjs'
import {action} from './action.mjs'
import assert from 'node:assert/strict'
const env=await launch({toolbar:true})
const {context,report,errors}=env
const result={allowed:[],blocked:[],normalUndo:[]}
const markup='<html lang="en"><title>AccentShelf test</title><body>'+
  '<input id="simple" value="Espaol"><input id="replace" value="Espaxol">'+
  '<input id="search" type="search" value="Espaol"><input id="limit" maxlength="6" value="Espaol">'+
  '<input id="secret" type="password" value="Espaol"><input id="code" autocomplete="one-time-code" value="Espaol">'+
  '<input id="locked" readonly value="Espaol"><input id="disabled" disabled value="Espaol">'+
  '<input id="aria" aria-disabled="true" value="Espaol"><input id="numeric" type="number" value="124">'+
  '<textarea id="multi">Espaol</textarea><div contenteditable id="editable">Espaol</div>'+
  '<div id="shadow"></div><iframe src="/child"></iframe><iframe src="https://other.test/child"></iframe></body></html>'
try{
  const sheet=context.pages()[0]
  await context.route(/^https:\/\/(field|other)\.test\//,r=>r.fulfill({contentType:'text/html',
    body:r.request().url().endsWith('/child')?'<input id="sub" value="Espaol">':markup}))
  await sheet.goto('https://field.test/')
  await sheet.evaluate(()=>{
    document.querySelector('#shadow').attachShadow({mode:'open'}).innerHTML='<input id="inside" value="Espaol">'
  })
  const setup=async key=>{
    const loc=key==='frame'||key==='cross'?
      sheet.frameLocator(key==='frame'?'iframe[src="/child"]':'iframe[src^="https:"]').locator('input'):sheet.locator('#'+key)
    const value=()=>loc.evaluate(el=>el.value??el.innerText)
    const before=await value()
    await loc.evaluate(el=>{
      el.focus()
      if(el.isContentEditable){
        const sel=document.getSelection()
        sel.collapse(el.firstChild,4)
      }else if(el.selectionStart!==null)el.setSelectionRange(4,el.id==='replace'?5:4)
    })
    return {loc,before,value}
  }
  for(const key of ['simple','replace','multi','search','editable','inside','frame','cross','limit','secret','code','locked','aria','numeric','disabled']){
    const blocked=['cross','limit','secret','code','locked','aria','numeric','disabled'].includes(key)
    if(key==='disabled')await sheet.evaluate(()=>document.activeElement?.blur())
    const {value,before}=await setup(key)
    console.log('Checking',key)
    const a=await action(env,sheet,'fields')
    if(key==='simple'){
      await a.click('#insert')
      await sleep(220)
    }
    await a.click('#fav-1')
    await sleep(230)
    const notice=await a.run(()=>document.querySelector('#notice').innerText)
    const label=await a.run(()=>document.querySelector('#announce').textContent)
    const after=await value()
    console.log(key,after===before?'unchanged':'edited',notice?'fallback':label)
    if(blocked){
      assert.equal(after,before,key)
      assert.match(notice,/Check the field/,key)
      if(key==='secret'){
        await a.screenshot('-protected')
        await a.click('#fallback')
        await sleep(160)
        assert.equal(await a.run(()=>document.querySelector('#announce').textContent),'Copied · ñ')
        assert.equal(await value(),before)
        result.copyFallback=true
      }
      result.blocked.push(key)
    }else{
      assert.equal(after,'Español',key)
      assert.equal(label,'Inserted · ñ',key)
      result.allowed.push(key)
    }
    await a.close()
    await sleep(300)
    if(!blocked){
      await sheet.keyboard.press('Control+z')
      await sleep(130)
      assert.equal(await value(),before,key+' undo')
      result.normalUndo.push(key)
    }
  }
  assert.deepEqual(errors,[])
  result.pass=true
}finally{await report('fields',result);await context.close()}
