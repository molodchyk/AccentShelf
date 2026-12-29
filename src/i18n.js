import strings from './locale-data.json' with {type:'json'}
import {locales} from './state.js'
const displays=new Map()
function native(code,locale){
  if(!displays.has(locale))displays.set(locale,new Intl.DisplayNames(locale,{type:'language',fallback:'none'}))
  const name=displays.get(locale).of(code)||code
  return name[0].toLocaleUpperCase(locale)+name.slice(1)
}
export const nativeNames=Object.fromEntries(locales.map(c=>[c,native(c,c)]))
export function languageFor(choice,system){
  if(locales.includes(choice))return choice
  const base=(system||'en').split(/[-_]/)[0].toLowerCase()
  return locales.find(c=>c.split('-')[0]===base)||'en'
}
export function phrases(locale){
  return {...strings[locale],locale,setName(code,lang=locale){
    if(code==='pinyin')return 'Pinyin'
    if(strings[lang]&&Object.hasOwn(strings[lang],code))return strings[lang][code]
    return native(code,lang)
  }}
}
