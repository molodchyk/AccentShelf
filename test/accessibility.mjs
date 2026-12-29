import assert from 'node:assert/strict'
import {launch,shot} from './kit.mjs'
import {createRequire} from 'node:module'
const {open,context,errors,report}=await launch()
const data={checks:[]}
try{
  const p=await open()
  // The audit script is a dev dependency and is never part of the package.
  const source=createRequire(import.meta.url)('axe-core').source
  await p.evaluate(source)
  async function check(view){
    const result=await p.evaluate(async()=>{
      const output=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
      return {pass:output.passes.length,manual:output.incomplete.map(i=>i.id),violations:output.violations.map(v=>({
        id:v.id,nodes:v.nodes.map(n=>[n.target,n.failureSummary])}))}
    })
    console.log(view,result.pass,'passed',result.violations.map(v=>v.id))
    for(const v of result.violations)console.log(v.nodes[0])
    data.checks.push({view,...result})
  }
  await check('shelf')
  await p.locator('#edit').click()
  await check('editing')
  await p.locator('#edit').click()
  await p.locator('#query').fill('U+00F1')
  await check('search')
  await p.locator('[data-key=symbols]').click()
  await check('symbols')
  await p.locator('#settings').click()
  await check('preferences')
  await p.locator('#theme').selectOption('dark')
  await p.waitForSelector('html[data-tone=dark]')
  await check('dark preferences')
  await p.locator('#settings').click()
  await p.locator('[data-key=shelf]').click()
  await check('dark shelf')
  await p.emulateMedia({forcedColors:'active'})
  await shot(p,'contrast')
  await check('forced colors')
  assert.deepEqual(errors,[])
  assert.equal(data.checks.flatMap(c=>c.violations).length,0)
  data.pass=true
}finally{await report('accessibility',data);await context.close()}
