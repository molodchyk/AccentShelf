// Real toolbar edits on synthetic pages with form-specific input handling.
import assert from 'node:assert/strict'
import {launch,sleep} from './kit.mjs'
import {action} from './action.mjs'
const env=await launch({toolbar:true})
const {context,report,worker,errors}=env
const result={cancelled:[],untouched:[],accepted:[]}
const forms=['cancel','cancelRich','refocus','rerender','newCaret','newSelection','lockedNow',
  'limitedNow','appHandled','card','token','aria','accept','acceptRich']
try{
  const sheet=context.pages()[0]
  await context.route('https://editor.test/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',
    body:'<!doctype html><meta charset="utf-8"><title>Editor</title><textarea id="other">other</textarea>'+
      forms.map(key=>key.endsWith('Rich')||key==='newSelection'?
        '<div id="'+key+'" contenteditable>Espaol</div>':
        '<input id="'+key+'" value="Espaol">').join('')}))
  await sheet.goto('https://editor.test/')
  await sheet.evaluate(()=>{
    const get=key=>document.getElementById(key)
    get('card').autocomplete='cc-number'
    get('token').autocomplete='webauthn'
    get('aria').setAttribute('aria-readonly','true')
    window.events=[]
    document.addEventListener('beforeinput',e=>{
      const node=e.target
      if(e.inputType!=='insertText')return
      window.events.push(['beforeinput',node.id,e.data,e.cancelable])
      switch(node.id){
        case 'cancel':case 'cancelRich':e.preventDefault();break
        case 'refocus':get('other').focus();break
        case 'newCaret':node.setSelectionRange(1,2);break
        case 'newSelection':document.getSelection().collapse(node.firstChild,1);break
        case 'rerender':{
          const other=node.cloneNode(true)
          node.replaceWith(other)
          other.focus()
          break
        }
        case 'lockedNow':node.readOnly=true;break
        case 'limitedNow':node.maxLength=6;break
        case 'appHandled':
          node.setRangeText(e.data,node.selectionStart,node.selectionEnd,'end')
          node.dispatchEvent(new InputEvent('input',{bubbles:true,data:e.data,inputType:'insertText'}))
          break
      }
    })
    document.addEventListener('input',e=>window.events.push(['input',e.target.id,e.data]))
  })
  for(const key of forms){
    const box=sheet.locator('#'+key)
    const value=()=>box.evaluate(el=>el.value??el.textContent)
    await box.evaluate(el=>{
      window.events=[]
      el.focus()
      if(el.isContentEditable)document.getSelection().collapse(el.firstChild,4)
      else el.setSelectionRange(4,4)
    })
    const popup=await action(env,sheet,'editor')
    if(key===forms[0]){
      await popup.click('#insert')
      await sleep(220)
    }
    await popup.click('#fav-1')
    for(let i=0;i<80;i++){
      if(await popup.run(()=>document.querySelector('#announce').textContent||!document.querySelector('#notice').hidden))break
      await sleep(50)
    }
    const label=await popup.run(()=>document.querySelector('#announce').textContent)
    const notice=await popup.run(()=>document.querySelector('#notice').innerText)
    const events=await sheet.evaluate(()=>window.events)
    const protectedField=['card','token','aria'].includes(key)
    const accepted=key.startsWith('accept')
    const expected=accepted||key==='appHandled'?'Español':'Espaol'
    assert.equal(await value(),expected,key)
    assert.equal(await sheet.locator('#other').inputValue(),'other',key)
    if(protectedField)assert.deepEqual(events,[],key)
    else{
      assert.deepEqual(events[0],['beforeinput',key,'ñ',true],key)
      assert.equal(events.filter(e=>e[0]==='input').length,expected==='Español'?1:0,key)
    }
    await popup.close()
    if(accepted){
      assert.equal(label,'Inserted · ñ',key)
      assert.equal(notice,'',key)
      await sheet.keyboard.press('Control+z')
      assert.equal(await value(),'Espaol',key+' undo')
      result.accepted.push(key)
    }else{
      assert.match(notice,/Check the field/,key)
      assert.equal(label,'',key)
      const recent=await worker.evaluate(async()=>(await chrome.storage.local.get('shelf.v1'))['shelf.v1']?.recent)
      assert.deepEqual(recent,[],key)
      if(protectedField)result.untouched.push(key)
      else result.cancelled.push(key)
    }
    console.log('PASS',key)
  }
  assert.deepEqual(errors,[])
  result.pass=true
}finally{await report('editor-events',result);await context.close()}
