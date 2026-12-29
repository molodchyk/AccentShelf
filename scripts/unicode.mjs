// Optional, for maintaining the checked-in search data. Builds do not download data.
// node scripts/unicode.mjs <path to https://www.unicode.org/Public/17.0.0/ucd/UnicodeData.txt>
import {readFile, writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const input=await readFile(process.argv[2])
assert.equal(createHash('sha256').update(input).digest('hex'),'2e1efc1dcb59c575eedf5ccae60f95229f706ee6d031835247d843c11d96470c')
const blocks=[[0x21,0x2ff],[0x370,0x52f],[0xe3f,0xe3f],[0x1d00,0x1dff],[0x1e00,0x1fff],[0x2c7c,0x2c7c],
  [0x2000,0x27ff],[0x2900,0x2bff],[0x2e00,0x2e7f],[0x3001,0x30ff],
  [0x3200,0x32ff],[0xa720,0xa7ff],[0xfb00,0xfb06],[0xff01,0xff60],
  [0x1d100,0x1d1ff],[0x1d400,0x1d7ff],[0x1f000,0x1faff]]
const names=[]
for(const line of input.toString('utf8').split('\n')){
  const [hex,name,cat]=line.split(';')
  const cp=parseInt(hex,16)
  if(!blocks.some(([a,b])=>cp>=a&&cp<=b) || !name || name.startsWith('<'))continue
  if(!/^[LNSP]/.test(cat)&&![0xA0,0x2009,0x202F].includes(cp))continue
  if(cp>=0x1F1E6 && cp<=0x1F1FF || cp>=0x1F3FB && cp<=0x1F3FF)continue
  names.push(JSON.stringify(String.fromCodePoint(cp))+':'+JSON.stringify(name.toLowerCase()))
}
await writeFile('data/names.json','{\n'+names.join(',\n')+'\n}\n')
console.log(names.length+' named Unicode characters')
