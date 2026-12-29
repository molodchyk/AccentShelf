import {createElement, Settings, Search, Star, CornerDownLeft, History, ChevronDown, Pencil,
  X, Check, ArrowLeft, ArrowRight, Keyboard, CircleCheck} from 'lucide'
import {languages,symbols,variants} from './sets.js'
import {indexFor,titleFor,point,spaces} from './search.js'
import {state} from './state.js'
import {phrases,languageFor,nativeNames} from './i18n.js'
import {installed,store} from './store.js'
import {insertInTab} from './insert.js'

const $=q=>document.querySelector(q)
function elem(tag,cls='',...children){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  node.append(...children)
  return node
}
function icon(name,size=18,stroke=2){
  return createElement(name,{width:size,height:size,'stroke-width':stroke,'aria-hidden':'true',focusable:'false'})
}
function label(node,text){
  node.setAttribute('aria-label',text)
  node.title=text
}
function pressed(node,value){node.setAttribute('aria-pressed',String(value))}
function button(id,handler,...children){
  const b=elem('button','',...children)
  b.id=id
  b.onclick=handler
  return b
}
const root=document.documentElement, content=$('#content'), prefs=$('#preferences')
const query=$('#query'), star=$('#star'), use=$('#use'), status=$('#announce')
const system=installed?chrome.i18n.getUILanguage():navigator.language
const dark=matchMedia('(prefers-color-scheme: dark)')
let view=state(),t=phrases(languageFor(view.language,system)),find
let tab='shelf', open=false, editing=false, selected='ñ', current, keys=[],pageSize=96
let shelves={accents:'es',symbols:'math'},ready=false,pending=0,failed=[],loadError=false
let hoverTimer, successTimer, saveTimer, success='', saveSlow=false, previewChar=''
const searchText=()=>query.value.trim()|| (Object.hasOwn(spaces,query.value)?query.value:'')
const starOn=c=>view.favorites.includes(c)
const kind=c=>Object.hasOwn(spaces,c)?'space':
  c.codePointAt(0)>0xffff||/\p{Emoji_Presentation}/u.test(c)?'picture':
  /[\u2190-\u22ff\u2300-\u27ff\u2900-\u2bff]/u.test(c)?'symbol':
  c.normalize('NFD').length>=3||/[ÁÉÍÓÚÀÈÌÒÙÂÊÎÔÛÃÑÕẴÜÅÖÄ]/u.test(c)?'tall':''
const format=c=>spaces[c]||c

root.toggleAttribute('data-preview',!installed)
$('#lookup').prepend(icon(Search,21,2.1))
for(const [id,glyph,size] of [['settings',Settings,23],['erase',X,19],['star',Star,20],['left',ArrowLeft,19],['right',ArrowRight,19],['dismiss',X,16]]){
  $('#'+id).append(icon(glyph,size,1.9))
}
function theme(){
  root.dataset.tone=view.theme==='system'?(dark.matches?'dark':'light'):view.theme
}
dark.onchange=theme
function labels(){
  root.lang=t.locale
  theme()
  for (const b of document.querySelectorAll('button[data-key]')){
    const name=b.dataset.key
    b.replaceChildren(...(name==='recent'?[icon(History,18,1.9)]:[]),t[name])
  }
  $('#modes').setAttribute('aria-label',t.action)
  $('#categories').setAttribute('aria-label',t.browse)
  prefs.setAttribute('aria-label',t.settings)
  query.placeholder=t.search
  query.setAttribute('aria-label',t.search)
  for(const [id,text] of [['settings',open?t.close:t.settings],['erase',t.reset],['left',t.left],['right',t.right],['dismiss',t.close]]){
    label($('#'+id),text)
  }
  $('#settings').setAttribute('aria-expanded',String(open))
  for(const key of ['copy','insert'])pressed($('#'+key),view.mode===key)
  $('#sample').hidden=installed||view.mode!=='insert'
  $('#sample span').textContent=t.sample
  $('#sample mark').textContent=previewChar||'▏'
}
function saveReport(){
  const issue=$('#failure')
  issue.hidden=!loadError&&!failed.length&&!saveSlow
  $('#failure span').textContent=loadError?t.readError:failed.length?t.saveError:t.saving
  const retry=$('#failure button')
  retry.hidden=!(loadError||failed.length)
  retry.textContent=t.retry
  retry.disabled=!!pending
}
function apply(next){
  if(ready&&next.rev<=view.rev)return
  const prev=view
  view=next
  const locale=languageFor(view.language,system)
  if(t.locale!==locale){t=phrases(locale);find=null}
  const onlyRecents=ready&&['rowA','rowB','upperA','upperB','mode','language','theme','keepRecent'].every(key=>prev[key]===view[key])&&
    prev.favorites.join('')===view.favorites.join('')
  if(!ready)shelves.accents=Object.hasOwn(languages,next.rowA)?next.rowA:'es'
  ready=true
  loadError=false
  if(onlyRecents&&(tab!=='recent'||searchText()||open))return
  render()
}
async function load(){
  try{apply(await store.read())}
  catch{loadError=true;labels();saveReport()}
}
async function commit(op){
  if(!ready)return
  if(++pending===1)saveTimer=setTimeout(()=>{saveSlow=true;saveReport()},250)
  try{apply(await store.change(op))}
  catch(err){
    if(err.message==='full')notice(t.full)
    else failed.push(op)
    render()
  } finally{
    if(!--pending){clearTimeout(saveTimer);saveSlow=false}
    saveReport()
  }
}
function change(key,value,char){
  if(failed.length){saveReport();render();return}
  return commit({id:crypto.randomUUID(),key,value,char})
}
$('#failure button').onclick=()=>{
  if(loadError)return load()
  for(const op of failed.splice(0))commit(op)
}
function notice(text='',char='',manual=false){
  const bar=$('#notice'),fallback=$('#fallback')
  bar.hidden=!text
  $('#notice span').textContent=text
  fallback.hidden=!char
  if(char){
    fallback.textContent=manual?char:t.copy
    fallback.style.userSelect=manual?'text':''
    fallback.onclick=()=>{
      if(!manual)return activate(char,'copy')
      const range=document.createRange()
      range.selectNodeContents(fallback)
      const selection=getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
    if(manual)fallback.click()
  }
}
$('#dismiss').onclick=()=>notice()
function inspect(){
  if(!selected){
    $('#name').textContent=''
    $('#code').textContent=''
    $('#preview').textContent=''
    use.disabled=star.disabled=true
  }else{
    $('#name').textContent=$('#name').title=titleFor(selected)
    $('#code').textContent=point(selected)
    $('#preview').className='glyph '+kind(selected)
    $('#preview').textContent=format(selected)
    use.disabled=star.disabled=false
  }
  const position=view.favorites.indexOf(selected)
  label(star,position<0?t.pin:t.unpin)
  pressed(star,position>=0)
  $('#reorder').hidden=!editing
  $('#left').disabled=position<=0
  $('#right').disabled=position<0||position>=view.favorites.length-1
  use.hidden=editing
  use.toggleAttribute('data-success',!!success)
  use.replaceChildren(icon(success?CircleCheck:CornerDownLeft,19),success||(view.mode==='copy'?t.enterCopy:t.enterInsert))
}
function choose(key,focus=false){
  clearTimeout(hoverTimer)
  if(current!==key){
    if(current){current.classList.remove('active');current.tabIndex=-1}
    current=key
    selected=key?.dataset.char||''
    if(key){key.classList.add('active');key.tabIndex=0}
    success=''
    inspect()
  }
  if(key&&focus){
    key.focus({preventScroll:true})
    key.scrollIntoView({block:'nearest'})
  }
}
function toggle(char){if(char)change('star',!starOn(char),char)}
function keyFor(char,id,editingKey){
  const key=elem('button','key glyph '+kind(char),format(char))
  key.tabIndex=-1
  key.dataset.char=char
  key.id=id
  const name=titleFor(char)+' · '+point(char)
  label(key,format(char)+' · '+name)
  if(starOn(char)&&!id.startsWith('fav-')&&(tab!=='shelf'||searchText()))key.dataset.pinned=''
  key.onfocus=()=>choose(key)
  key.onpointerenter=event=>{
    if(event.pointerType!=='mouse'||editingKey)return
    clearTimeout(hoverTimer)
    hoverTimer=setTimeout(()=>{if(key.isConnected)choose(key)},105)
  }
  key.onpointerleave=()=>clearTimeout(hoverTimer)
  key.oncontextmenu=e=>{e.preventDefault();choose(key);toggle(char)}
  key.onclick=e=>{
    choose(key)
    if(e.shiftKey)return toggle(char)
    if(!editingKey)activate(char)
  }
  keys.push(key)
  return key
}
function group(id,heading,chars,tools=[],empty=''){
  const title=typeof heading==='string'?elem('h2','',heading):heading
  title.id=id+'-heading'
  const section=elem('section','group '+id,elem('div','row-head',title,...tools))
  section.setAttribute('aria-labelledby',title.id)
  if(chars.length)section.append(elem('div','grid',...chars.map((c,i)=>keyFor(c,(id==='favorites'?'fav':id)+'-'+i,editing&&id==='favorites'))))
  else section.append(elem('p','blank',empty))
  content.append(section)
}
function menu(groups,value,id,description,select){
  const box=elem('select')
  box.id=id
  label(box,description)
  for(const [labelText,values] of groups){
    const target=labelText?elem('optgroup'):box
    if(labelText){target.label=labelText;box.append(target)}
    for(const [k,v] of Object.entries(values))target.append(new Option(v,k))
  }
  box.value=value
  box.onchange=()=>select(box.value)
  return box
}
function options(source){
  return Object.fromEntries(Object.keys(source).map(key=>[key,t.setName(key)]).sort((a,b)=>a[1].localeCompare(b[1],t.locale)))
}
function selector(value,id,onchange,filter=''){
  const groups=[]
  if(filter!=='symbols')groups.push([t.accents,options(languages)])
  if(filter!=='accents')groups.push([t.symbols,options(symbols)])
  return elem('div','chooser',elem('span','',t.setName(value)),icon(ChevronDown,17,2.5),
    menu(groups,value,id,filter?t[filter]:t.row+' '+(id==='rowA'?1:2)+' · '+t.replace,onchange))
}
function pickerRow(slot){
  const id='row'+slot, upper='upper'+slot, code=view[id]
  const choices=[]
  if(Object.hasOwn(languages,code)){
    const cap=button(upper,()=>change(upper,!view[upper]),'Aa')
    cap.className='cap'
    pressed(cap,view[upper])
    label(cap,(view[upper]?t.lower:t.upper)+' · '+t.setName(code))
    choices.push(cap)
  }
  group('line'+slot,selector(code,id,k=>{selected='';change(id,k)}),variants(code,view[upper]),choices)
}

function draw(){
  const q=searchText()
  for(const node of $('#categories').children){
    if(!q&&node.dataset.key===tab)node.setAttribute('aria-current','page')
    else node.removeAttribute('aria-current')
  }
  $('#erase').hidden=!query.value
  $('#lookup kbd').hidden=!!query.value
  keys=[]
  content.replaceChildren()
  if(q){
    editing=false
    find??=indexFor(t)
    const result=find(q,view.favorites)
    group('results',t.results,result.slice(0,pageSize),[elem('span','count',String(result.length))],t.empty)
    if(result.length>pageSize)content.append(button('more',()=>{
      const index=pageSize
      pageSize+=96
      render()
      choose(keys[index],true)
    },t.more))
  }else if(tab==='shelf'){
    const favorites=view.favorites
    if(!favorites.length)editing=false
    const edit=button('edit',()=>{
      editing=!editing
      if(editing&&!starOn(selected))selected=favorites[0]
      render()
    },editing?t.done:t.edit,icon(editing?Check:Pencil,15,2.1))
    edit.disabled=!favorites.length
    group('favorites',elem('h2','',icon(Star,20,1.9),t.favorites),favorites,[edit],t.noStars)
    if(!editing){pickerRow('A');pickerRow('B')}
    else content.append(elem('p','blank',t.editHelp))
  }else if(tab==='recent'){
    const clear=button('clear',()=>change('clearRecent'),t.clear)
    clear.disabled=!view.recent.length
    group('list',t.recent,view.recent,[clear],view.keepRecent?t.noRecent:t.off)
  }else{
    const code=shelves[tab]
    const chars=variants(code,false,true)
    group('library',selector(code,'collection',k=>{shelves[tab]=k;selected='';render(true)},tab),chars,[elem('span','count',String(chars.length))])
  }
}
function settings(){
  const line=(name,field)=>elem('label','pref-line',name,field)
  const keep=elem('input')
  keep.id='keep'
  keep.type='checkbox'
  keep.checked=view.keepRecent
  keep.onchange=()=>change('keepRecent',keep.checked)
  prefs.replaceChildren(
    elem('h2','',t.settings,elem('small','','v'+__VERSION__)),
    line(t.language,menu([['',{auto:t.system,...nativeNames}]],view.language,'language',t.language,lang=>change('language',lang))),
    line(t.theme,menu([['',{system:t.system,light:t.light,dark:t.dark}]],view.theme,'theme',t.theme,theme=>change('theme',theme))),
    line(elem('span','',t.keep,elem('small','',t.keepHint)),keep),
    elem('h2','',icon(Keyboard,19),t.help),elem('p','',t.keys),elem('p','',t.hint)
  )
}
function render(reset=false){
  const active=document.activeElement, focusId=active.id
  const keepFocus=active.dataset.char
  const previous=current?.id
  const scroll=reset?0:content.scrollTop
  labels()
  saveReport()
  prefs.hidden=!open
  $('#picker').hidden=open
  if(open)settings()
  else{
    draw()
    const first=keys.find(k=>k.id===previous&&k.dataset.char===selected)||
      keys.find(k=>k.dataset.char===selected)||keys[0]
    choose(first)
    inspect()
    content.scrollTop=scroll
  }
  if(!active.isConnected){
    const target=keepFocus?current:document.getElementById(focusId)
    if(target&&!target.disabled)target.focus({preventScroll:true})
  }
  root.dataset.ready='true'
}
function clearFeedback(){
  clearTimeout(successTimer)
  success=''
  notice()
}
function switchTab(name){
  clearFeedback()
  tab=name
  editing=false
  query.value=''
  selected=''
  render(true)
}
function configure(){
  clearFeedback()
  open=!open
  render()
  if(open)$('#language').focus()
  else $('#settings').focus()
}
function search(){
  clearFeedback()
  pageSize=96
  selected=''
  render(true)
}
function erase(){
  query.value=''
  search()
  query.focus()
}
async function activate(char,mode=view.mode){
  if(!char||!ready||open)return
  clearFeedback()
  try{
    if(mode==='copy')await navigator.clipboard.writeText(char)
    else if(!installed){
      previewChar=char
      $('#sample mark').textContent=char
    }else if(!(await insertInTab(char)))throw Error('field')
  }catch{
    if(mode==='copy')notice(t.copyError,char,true)
    else notice(t.noField,char)
    inspect()
    return
  }
  const msg=mode==='copy'?t.copied:t.inserted
  status.textContent=msg+' · '+format(char)
  if(selected===char){
    success=msg
    inspect()
    successTimer=setTimeout(()=>{success='';inspect()},1200)
  }
  if(view.keepRecent)change('used',undefined,char)
}
function navigate(key){
  if(!keys.length)return
  const at=Math.max(0,keys.indexOf(current))
  const width=getComputedStyle(keys[at].parentElement).gridTemplateColumns.split(' ').length
  let next=at
  if(key==='ArrowLeft')next--
  if(key==='ArrowRight')next++
  if(key==='ArrowDown'||key==='ArrowUp'){
    // A row may end early. Find the nearest occupied column in the next visual row.
    const delta=key==='ArrowDown'?1:-1
    const top=keys[at].offsetTop
    let i=at
    while(keys[i]&&keys[i].offsetTop===top)i+=delta
    if(keys[i]){
      const target=keys[i].offsetTop, x=keys[at].offsetLeft
      next=i
      for(let j=0;j<width&&keys[i]&&keys[i].offsetTop===target;j++,i+=delta){
        if(Math.abs(x-keys[i].offsetLeft)<Math.abs(x-keys[next].offsetLeft))next=i
      }
    }
  }
  choose(keys[Math.max(0,Math.min(next,keys.length-1))],true)
}
query.oninput=search
$('#erase').onclick=erase
$('#settings').onclick=configure
star.onclick=()=>toggle(selected)
use.onclick=()=>activate(selected)
$('#left').onclick=()=>change('move',-1,selected)
$('#right').onclick=()=>change('move',1,selected)
for(const m of ['copy','insert'])$('#'+m).onclick=()=>{clearFeedback();if(view.mode!==m)change('mode',m);else inspect()}
for(const section of $('#categories').children)section.onclick=()=>switchTab(section.dataset.key)
document.addEventListener('keydown',e=>{
  if(!ready||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
  const key=e.key, from=e.target
  if(key==='Escape'&&(open||query.value||editing||!$('#notice').hidden)){
    e.preventDefault()
    if(open)configure()
    else if(!$('#notice').hidden)notice()
    else if(query.value)erase()
    else{editing=false;render()}
    return
  }
  if(open||from.tagName==='SELECT')return
  const inSearch=from===query
  if(!inSearch&&key==='/'){e.preventDefault();query.focus();query.select();return}
  if(!inSearch&&!editing&&tab==='shelf'&&!query.value&&/^[1-8]$/.test(key)&&view.favorites[+key-1]){
    e.preventDefault()
    choose(keys[+key-1],true)
    activate(selected)
    return
  }
  if(key.startsWith('Arrow')&&!(inSearch&&(key==='ArrowLeft'||key==='ArrowRight'))){
    e.preventDefault()
    if(inSearch&&key==='ArrowDown')choose(current,true)
    else navigate(key)
    return
  }
  if(key==='Enter'&&(inSearch||from===document.body||from===content||from.dataset.char)){
    e.preventDefault()
    if(editing)return
    if(e.shiftKey)toggle(selected)
    else activate(selected)
    return
  }
  if(!inSearch&&!editing&&key.length===1&&key!==' '){
    e.preventDefault()
    query.focus()
    query.value+=key
    search()
  }
})
store.watch(apply)
load()
