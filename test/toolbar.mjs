import {launch,sleep} from './kit.mjs'
import {action} from './action.mjs'
import assert from 'node:assert/strict'
const env=await launch({toolbar:true})
const {context,report,errors}=env
const result={}
try{
  const sheet=context.pages()[0]
  await context.route('https://field.test/**',r=>r.fulfill({contentType:'text/html',body:'<input aria-label="Example" value="Espaol">'}))
  await sheet.goto('https://field.test/')
  await sheet.focus('input')
  await sheet.locator('input').evaluate(el=>el.setSelectionRange(4,4))
  const a=await action(env,sheet)
  result.geometry=await a.metrics()
  console.log(result.geometry)
  await a.screenshot()
  await a.click('#fav-0')
  await sleep(230)
  result.copied=await a.run(()=>document.querySelector('#announce').textContent)
  await a.screenshot('-copy')
  await a.click('#insert')
  await sleep(220)
  result.mode=await a.run(()=>document.querySelector('#insert').getAttribute('aria-pressed'))
  await a.click('#fav-1')
  await sleep(360)
  result.insert=await sheet.locator('input').inputValue()
  result.notice=await a.run(()=>document.querySelector('#notice').innerText)
  result.feedback=await a.run(()=>document.querySelector('#announce').textContent)
  await a.screenshot('-insert')
  console.log(result)
  assert.equal(result.geometry.ready,'true')
  assert.equal(result.geometry.width,442)
  assert.equal(result.geometry.height,500)
  assert.equal(result.copied,'Copied · é')
  assert.equal(result.mode,'true')
  assert.equal(result.insert,'Español')
  assert.equal(result.feedback,'Inserted · ñ')
  assert.equal(result.notice,'')
  result.granted=true
  assert.deepEqual(errors,[])
  result.pass=true
}finally{await report('toolbar',result);await context.close()}
