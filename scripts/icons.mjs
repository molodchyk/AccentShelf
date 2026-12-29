// Sample the opaque mark inside the rounded key at the toolbar sizes.
// Work with premultiplied samples so edges stay smooth on light and dark themes.
import {PNG} from 'pngjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const source=PNG.sync.read(await readFile('icon-source.png'))
assert.equal(source.width,source.height)
await mkdir('assets',{recursive:true})
const w=source.width
for(const size of [16,24,32,48,64,128,256]){
  const pic=new PNG({width:size,height:size}), n=12
  const side=size===128?.81:size===256?.98:.95
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let count=0
    const sum=[0,0,0]
    for(let b=0;b<n;b++)for(let a=0;a<n;a++){
      const u=((x+(a+.5)/n)/size-.5)/side
      const v=((y+(b+.5)/n)/size-.5)/side
      const dx=Math.max(0,Math.abs(u)-.275), dy=Math.max(0,Math.abs(v)-.275)
      if(Math.hypot(dx,dy)>.225)continue
      const width=size<=32?.90:1
      const offset=4*(Math.floor((.5+v*width)*w)*w+Math.floor((.5+u*width)*w))
      const alpha=source.data[offset+3]/255
      for(let k=0;k<3;k++)sum[k]+=source.data[offset+k]*alpha+[87,32,68][k]*(1-alpha)
      count++
    }
    const p=4*(y*size+x)
    for(let k=0;k<3;k++)pic.data[p+k]=Math.round(sum[k]/(count||1))
    pic.data[p+3]=Math.round(count*255/(n*n))
  }
  await writeFile('assets/icon-'+size+'.png',PNG.sync.write(pic))
}
