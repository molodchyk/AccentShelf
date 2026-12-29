import names from '../data/names.json' with {type:'json'}
import {initialFavorites,variants,sets,languages,setKeys,symbols,validGlyph} from './sets.js'
export const point=c=>'U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')
export const spaces={'\u00a0':'NBSP','\u2009':'THIN','\u202f':'NNB'}
const alias={
  '✓':'check tick done yes right correct checkmark','✔':'check heavy tick checkmark','✗':'cross x wrong cancel',
  '☐':'checkbox box empty','☑':'checkbox tick done','✕':'x cross close','•':'bullet dot list',
  '→':'arrow right next forward','←':'arrow left back','↑':'arrow up','↓':'arrow down',
  '—':'dash em long dash','–':'dash en short dash range','‑':'nonbreaking hyphen','−':'minus subtract',
  '…':'ellipsis dots three','“':'quote curly double open','”':'quote curly double close','’':'apostrophe curly',
  '«':'quotes guillemet open','»':'quotes guillemet close','¡':'spanish inverted exclamation','¿':'spanish question',
  'ß':'eszett ss sharp s german','ẞ':'eszett ss sharp s german','ñ':'spanish n tilde enye','Ñ':'enye',
  'ç':'c cedilla cedille','œ':'oe ligature','æ':'ae ash ligature','å':'a ring',
  '°':'degree temperature degrees angle','℃':'celsius temperature','℉':'fahrenheit temperature',
  'ℓ':'liter litre','µ':'micro mu','²':'squared square power 2','³':'cubed cube power 3',
  '±':'plus minus plusminus','÷':'divide division','×':'times multiply x','≈':'approximate almost equal',
  '≠':'not equal unequal different','≤':'less equal','≥':'greater equal','∞':'infinity infinite',
  '½':'half fraction one two','¼':'quarter fraction','¾':'three quarters fraction',
  '©':'copyright','™':'trademark trade mark','®':'registered trademark','§':'section paragraph',
  '€':'euro eur','£':'pound gbp','¥':'yen yuan jpy cny','₹':'rupee inr','$':'dollar usd',
  '♥':'heart love','♡':'heart love outline','★':'star favorite','☆':'star outline',
  'π':'pi','Ω':'ohm omega','α':'alpha','β':'beta','√':'root square','∑':'sum sigma','\u00a0':'nbsp nonbreaking space',
  '\u202f':'narrow nbsp nonbreaking space','\u2009':'thin space'
}
const tokens={
  '->':'→','<-':'←','=>':'⇒','<=>':'⇔','<->':'↔','>=':'≥','<=':'≤','!=':'≠','<>':'≠',
  '+-':'±','+/-':'±','...':'…','--':'–','---':'—','~=':'≈','(c)':'©','(r)':'®','(tm)':'™',
  '1/2':'½','1/4':'¼','3/4':'¾','1/3':'⅓','2/3':'⅔','^2':'²','^3':'³','^0':'⁰','_2':'₂','<3':'♥',
  '&nbsp;':'\u00a0','&copy;':'©','&reg;':'®','&euro;':'€','&mdash;':'—','&ndash;':'–','&deg;':'°','&amp;':'&'
}
const marks={"'":'\u0301','´':'\u0301','~':'\u0303','^':'\u0302','"':'\u0308',':':'\u0308',
  ',':'\u0327','\x60':'\u0300','-':'\u0304','o':'\u030a'}
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-_]+/g,' ')
const named=c=>names[c]||''
export const titleFor=c=>{
  const raw=named(c)
  let m=raw.match(/^latin (small|capital) letter [a-z] with (.+)$/)
  if(m)return c.normalize('NFD')[0]+' with '+m[2].replace('diaeresis','umlaut')
  return raw.replace(/^latin (small|capital) letter /,'').replace(/^greek (small|capital) letter /,'Greek ').replace(/^cyrillic (small|capital) letter /,'Cyrillic ')||point(c)
}
export function lookup(query) {
  const match=query.match(/^(?:u\+|0x|&#x|\\u)([0-9a-f]{2,6});?$/i)
  const dec=query.match(/^&#(\d{1,7});?$/)
  if(match||dec){
    const value=match?parseInt(match[1],16):Number(dec[1])
    if(value>0x10ffff)return null
    const char=String.fromCodePoint(value)
    return validGlyph(char)&&Object.hasOwn(names,char)?char:null
  }
  if(Object.hasOwn(tokens,query.toLowerCase()))return tokens[query.toLowerCase()]
  if(query.length===2 && /[a-z]/i.test(query[0]) && Object.hasOwn(marks,query[1])){
    const composed=(query[0]+marks[query[1]]).normalize('NFC')
    if(validGlyph(composed)&&Object.hasOwn(names,composed))return composed
  }
  return null
}

const rank=[...new Set([...initialFavorites,...Object.keys(alias),...setKeys.flatMap(k=>variants(k,false,true)),...Object.keys(names)])]
// A few familiar relatives have no Unicode decomposition to a base letter.
const related={a:'æ',d:'đð',e:'ə',h:'ħ',i:'ıĳ',l:'ł',n:'ŋ',o:'øœ',s:'ß',t:'þ'}
const family=Object.fromEntries(Object.entries(related).flatMap(([base,s])=>
  [[base,s],[base.toUpperCase(),s==='ß'?'ẞ':s.toUpperCase()]]))
export const size=Object.keys(names).length
export function indexFor(t){
  const packed=new Map(),localized=new Map(),collections=new Map()
  for(const key of setKeys){
    const language=Object.hasOwn(languages,key)
    const tags=language?[t.setName(key),t.setName(key,'en'),t.setName(key,key)]:[key,t[key],t.setName(key,'en')]
    const chars=variants(key,false,true)
    for(const tag of tags)collections.set(fold(tag),chars)
    if(!language)tags.push(t.symbols)
    for(const c of chars)packed.set(c,(packed.get(c)||'')+' '+tags.join(' '))
  }
  for(const [chars,word] of Object.entries(t.aliases))for(const c of chars){
    localized.set(c,((localized.get(c)||'')+' '+word).trim())
  }
  const index=rank.filter(c=>validGlyph(c)&&Object.hasOwn(names,c)).map(c=>{
    const alt=((alias[c]||'')+' '+(localized.get(c)||'')).trim()
    const raw=fold(named(c).replace('diaeresis','diaeresis umlaut'))
    return {c,raw,alt:fold(alt),hay:raw+' '+fold(alt+(packed.get(c)||''))}
  })
  return (text, favorites=[])=>{
    const q=(Object.hasOwn(spaces,text)?text:text.trim()).normalize('NFC')
    if(!q||q.length>96)return []
    const direct=lookup(q)
    if(direct)return [direct]
    if(/^(?:u\+|0x|&#)/i.test(q))return []
    const term=fold(q).trim()
    const result=new Set()
    const one=Array.from(q).length===1
    if(one){
      if(!/^[a-zA-Z]$/.test(q) && Object.hasOwn(names,q)&&validGlyph(q))result.add(q)
      if(/^\p{L}$/u.test(q)){
        const plain=q.normalize('NFD')[0]
        const base=c=>c!==plain&&c.normalize('NFD')[0]===plain
        const relatives=family[plain]||''
        for(const c of favorites)if(base(c)||relatives.includes(c))result.add(c)
        for(const {c} of index)if(base(c)&&result.size<6)result.add(c)
        for(const c of relatives)result.add(c)
        for(const {c} of index)if(base(c))result.add(c)
        if(Object.hasOwn(names,plain)&&validGlyph(plain))result.add(plain)
        const opposite=plain===plain.toUpperCase()?plain.toLowerCase():plain.toUpperCase()
        for(const {c} of index)if(c!==opposite&&c.normalize('NFD')[0]===opposite)result.add(c)
      } else if(/^[0-9]$/.test(q)){
        const i=Number(q)
        result.add(Array.from(symbols.raised)[i])
        result.add(Array.from(symbols.lowered)[i])
      }
      return [...result]
    }
    if(!term)return []
    if(collections.has(term))return [...collections.get(term)]
    const terms=term.split(/\s+/)
    const groups=[[],[],[],[],[]]
    for(const {c,raw,alt,hay} of index){
      if(!terms.every(w=>hay.includes(w)))continue
      const group=alt===term||alt.split(' ').includes(term)?0:raw===term?1:
        raw.startsWith(term)||alt.startsWith(term)?2:terms.every(w=>(' '+hay+' ').includes(' '+w+' '))?3:4
      groups[group].push(c)
    }
    return groups.flat()
  }
}
