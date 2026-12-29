import {initialFavorites,validGlyph,sets} from './sets.js'
export const record='shelf.v1'
export const maxStars=48
export const locales=['en','de','es','fr','it','pt-BR','uk','vi','pl','tr']
const fields={theme:['system','light','dark'],mode:['copy','insert'],language:['auto',...locales],
  keepRecent:[true,false],upperA:[true,false],upperB:[true,false],rowA:Object.keys(sets),rowB:Object.keys(sets)}
const defaults={mode:'copy',theme:'system',rowA:'es',rowB:'writing',upperA:false,upperB:false,keepRecent:true,language:'auto'}
const list=(s,n)=>Array.isArray(s)?[...new Set(s.filter(validGlyph))].slice(0,n):[]
export function state(raw) {
  const view={...defaults}
  if(raw && raw.schema!==undefined && raw.schema!==1)throw Error('version')
  for(const [k,allowed] of Object.entries(fields))if(allowed.includes(raw?.[k]))view[k]=raw[k]
  view.favorites=Array.isArray(raw?.favorites)?list(raw.favorites,maxStars):[...initialFavorites]
  view.recent=view.keepRecent?list(raw?.recent,40):[]
  view.rev=Number.isSafeInteger(raw?.rev)&&raw.rev>=0?raw.rev:0
  view.ids=Array.isArray(raw?.ids)?raw.ids.filter(isId).slice(-16):[]
  view.schema=1
  return view
}
function isId(id){return typeof id==='string' && /^[a-z0-9-]{8,48}$/i.test(id)}
export function reduce(raw,op) {
  const next=state(raw)
  if(!op || !isId(op.id))throw Error('invalid')
  if(next.ids.includes(op.id))return next
  const {key,value,char}=op
  if(Object.hasOwn(fields,key)){
    if(!fields[key].includes(value))throw Error('invalid')
    if(key==='rowA'||key==='rowB'){
      if(next[key]!==value)next[key==='rowA'?'upperA':'upperB']=false
    }
    next[key]=value
    if(!next.keepRecent)next.recent=[]
  }else if(key==='clearRecent'){
    next.recent=[]
  }else if(key==='star'&&validGlyph(char)&&typeof value==='boolean'){
    const found=next.favorites.indexOf(char)
    if(!value && found>=0)next.favorites.splice(found,1)
    if(value && found<0){
      if(next.favorites.length>=maxStars)throw Error('full')
      next.favorites.push(char)
    }
  }else if(key==='move'&&validGlyph(char)&&[-1,1].includes(value)){
    const index=next.favorites.indexOf(char),other=index+value
    if(index>=0&&other>=0&&other<next.favorites.length){
      next.favorites.splice(index,1)
      next.favorites.splice(other,0,char)
    }
  }else if(key==='used'&&validGlyph(char)){
    if(!next.keepRecent)return next
    next.recent=[char,...next.recent.filter(s=>s!==char)].slice(0,40)
  }else throw Error('invalid')
  next.ids=[...next.ids.slice(-15),op.id]
  next.rev++
  return next
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export async function retry(work){
  for(let i=0;;i++)try{return await work()}catch(error){
    if(i===2||['invalid','full','version'].includes(error.message))throw error
    await sleep([90,250][i])
  }
}
export const serial=fn=>{
  let tail=Promise.resolve()
  return arg=>{
    const current=tail.then(()=>fn(arg))
    tail=current.catch(()=>{})
    return current
  }
}
// Only the worker writes the extension record. Always start with the latest record,
// apply a single intent, and verify the whole value before acknowledging the change.
export function writer(storage) {
  return serial(op=>retry(async()=>{
    const raw=(await storage.get(record))[record]
    const before=state(raw)
    const next=reduce(before,op)
    if(next.rev===before.rev)return before
    await storage.set({[record]:next})
    const after=(await storage.get(record))[record]
    if(!after || JSON.stringify(state(after))!==JSON.stringify(next))throw Error('readback')
    return next
  }))
}
