import test from 'node:test'
import assert from 'node:assert/strict'
import {state,reduce,locales,writer,maxStars} from '../src/state.js'
import {indexFor,titleFor,point,lookup,size} from '../src/search.js'
import {languages,symbols,sets,setKeys,variants,validGlyph,initialFavorites} from '../src/sets.js'
import {languageFor,phrases} from '../src/i18n.js'
import names from '../data/names.json' with {type:'json'}
const find=indexFor(phrases('en'))
const command=(key,value,char)=>({key,value,char,id:crypto.randomUUID()})
test('all collections have named single characters, including the capital variants',()=>{
  assert.equal(Object.keys(languages).length,35)
  assert.equal(Object.keys(symbols).length,13)
  assert.equal(size,8921)
  for(const key of setKeys){
    const all=variants(key,false,true)
    for(const c of new Set([...sets[key],...all,...variants(key,true)])){
      assert(validGlyph(c),key+' '+c)
      assert(all.includes(c),key+' '+c)
      assert(names[c],key+' '+c)
      assert.equal(lookup(point(c)),c)
    }
  }
  assert.equal(variants('es',true).join(''),'ÁÉÍÓÚÜÑ¡')
  assert(variants('tr',true).join('').includes('Iİ'))
  assert(variants('de',true).includes('ẞ'))
  assert(variants('vi',true).includes('Ữ'))
  assert(variants('fr',true).includes('Œ'))
  assert(variants('el',true).includes('Ω'))
  assert.equal(titleFor('ñ'),'n with tilde')
  assert.equal(titleFor('Ü'),'U with umlaut')
  assert.equal(point('🍎'),'U+1F34E')
})
test('query recall covers accented letters, case, names, aliases, composition, code points and entities',()=>{
  const examples={'n':'ñ','N':'Ñ','n~':'ñ',"e'":'é','u"':'ü','n\u0303':'ñ','→':'→','u+00f1':'ñ','0x1f680':'🚀',
    '\\u00e9':'é','&#241;':'ñ','&#x1F680;':'🚀','degree':'°','tick':'✓','check':'✓','arrow':'→','arrow right':'→',
    'half':'½','&nbsp;':'\u00a0','1/2':'½','->':'→','+/-':'±','...':'…','---':'—','<3':'♥','^2':'²','(tm)':'™'}
  for(const [q,expected] of Object.entries(examples))assert.equal(find(q)[0],expected,q)
  for(const [q,expected] of [['german','ß'],['pinyin','ǘ'],['Hawaiian','ʻ'],['Greek','Ω'],['e','ế'],['e','ē'],['2','₂'],['tilde','Ñ']]){
    assert(find(q).includes(expected),q+' '+expected)
  }
  assert.equal(find('a',['ả'])[0],'ả')
  assert.deepEqual(find('español'),variants('es',false,true))
  assert.deepEqual(find('Deutsch'),variants('de',false,true))
  assert.deepEqual(find('tiếng Việt'),variants('vi',false,true))
  assert(find('s').includes('ß'))
  assert(find('o').includes('ø'))
  assert(find('l').includes('ł'))
  assert.equal(indexFor(phrases('de'))('Grad')[0],'°')
  assert.equal(indexFor(phrases('tr'))('ok')[0],'→')
  const result=find('arrow')
  assert(result.length>100)
  assert.deepEqual(result,[...new Set(result)])
})
test('malformed, invisible, unknown and dangerous values fail safely',()=>{
  for(const c of ['','  ','👩‍💻','ab','<img>','\u200b','\u0000','\u202e','\uFEFF','\u0301','\udfff',null,[],{}])assert(!validGlyph(c))
  for(const q of ['','U+202e','U+feff','U+200b','U+110000','U+d800','&#12345678;','__proto__','<iframe>','a'.repeat(97)]){
    assert.deepEqual(find(q),[],q)
  }
  assert(Object.keys(names).every(validGlyph))
})
test('UI languages share keys and group names and accept regional defaults',()=>{
  assert.equal(languageFor('auto','pt-PT'),'pt-BR')
  assert.equal(languageFor('auto','de_CH'),'de')
  assert.equal(languageFor('auto','ja'),'en')
  assert.equal(languageFor('uk','en-US'),'uk')
  for(const code of locales){
    const t=phrases(code)
    assert.deepEqual(Object.keys(t),Object.keys(phrases('en')))
    for(const k of setKeys)assert(t.setName(k))
    for(const v of Object.values(t))assert(v)
    const word=t.aliases['°'].split(' ')[0]
    assert(indexFor(t)(word).includes('°'),code+' '+word)
  }
})
test('clean record, sanitization and forward compatibility',()=>{
  assert.deepEqual(state().favorites,initialFavorites)
  assert.deepEqual(state({favorites:['é','é','abcd','\u202e',null],rowA:'constructor'}).favorites,['é'])
  assert.deepEqual(state({favorites:[]}).favorites,[])
  assert.equal(state({rowB:'__proto__'}).rowB,'writing')
  assert.throws(()=>state({schema:2}),/version/)
  for(const arg of [command('constructor','x'),command('theme','sepia'),command('star',true,'text'),command('used',null,' '),{}]){
    assert.throws(()=>reduce(null,arg),/invalid/)
  }
})

test('row and history preferences are local and reversible',()=>{
  let v=reduce(null,command('upperA',true))
  v=reduce(v,command('rowA','de'))
  assert(!v.upperA)
  for(const char of variants('vi'))v=reduce(v,command('used',null,char))
  assert.equal(v.recent.length,40)
  v=reduce(v,command('used',null,'ẽ'))
  assert.equal(v.recent[0],'ẽ')
  assert.equal(v.recent.filter(c=>c==='ẽ').length,1)
  v=reduce(v,command('keepRecent',false))
  v=reduce(v,command('used',null,'ñ'))
  assert.deepEqual(v.recent,[])
  v=reduce(v,command('keepRecent',true))
  v=reduce(v,command('used',null,'á'))
  v=reduce(v,command('clearRecent'))
  assert.deepEqual(v.recent,[])
  assert.equal(v.ids.length,16)
})
test('favorites are bounded, ordered and retry-safe',()=>{
  let v=state({favorites:[]})
  const letters=variants('vi')
  for(const char of letters.slice(0,maxStars))v=reduce(v,command('star',true,char))
  assert.equal(v.favorites.length,maxStars)
  assert.throws(()=>reduce(v,command('star',true,'©')),/full/)
  const move=command('move',1,letters[0])
  v=reduce(v,move)
  assert.deepEqual(v,reduce(v,move))
  assert.equal(v.favorites[1],letters[0])
  v=reduce(v,command('star',false,letters[0]))
  assert(!v.favorites.includes(letters[0]))
  v=reduce(v,command('star',true,'©'))
  assert.equal(v.favorites.at(-1),'©')
})
test('independent edits merge even when acknowledgment is lost',async()=>{
  let data={},attempts=0
  const queue=writer({
    get:async()=>structuredClone(data),
    set:async record=>{
      data=structuredClone(record)
      if(!attempts++)throw Error('port closed after persistence')
    }
  })
  const changes=[command('move',1,'é'),command('mode','insert'),command('theme','dark'),command('star',true,'ß'),command('star',true,'€')]
  const views=await Promise.all(changes.map(queue))
  const v=views.at(-1)
  assert.equal(v.favorites.join(''),'ñéüß—→✓°€')
  assert.equal(v.rev,changes.length)
  assert.equal(v.mode,'insert')
  assert.equal(v.theme,'dark')
  await assert.rejects(queue({}),/invalid/)
  assert.equal((await queue(command('theme','light'))).theme,'light')
})
test('a write without a matching read-back never succeeds',async()=>{
  let count=0
  const queue=writer({get:async()=>({}),set:async()=>{count++}})
  await assert.rejects(queue(command('rowB','de')),/readback/)
  assert.equal(count,3)
})
