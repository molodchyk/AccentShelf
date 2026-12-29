import {launch,shot} from './kit.mjs'
const {open,info,errors,context,report}=await launch({density:2})
try {
  console.log(info)
  const p=await open()
  console.log('Initial keys',await p.locator('.key').count())
  await shot(p,'shelf')
  for(const name of ['accents','symbols','recent']){
    await p.locator('[data-key='+name+']').click()
    await shot(p,name)
  }
  await p.locator('#query').fill('arrow')
  await shot(p,'query')
  await p.locator('#settings').click()
  await shot(p,'preferences')
  await report('preview',{})
}finally{console.log(errors);await context.close()}
