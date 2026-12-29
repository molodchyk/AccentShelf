import {chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'

export const dir = resolve(process.env.ACCENTSHELF_EXTENSION || 'build/chrome')
export const out = resolve(process.env.ACCENTSHELF_OUTPUT || 'output/browser')
export const sleep = ms => new Promise(resolve => setTimeout(resolve,ms))
export const write = async (name,obj) => writeFile(join(out,name+'.json'),JSON.stringify(obj,null,2)+'\n')
export async function launch({locale='en-US',profile='',dark=false,density=1,
    viewport={width:1440,height:900},live=false,toolbar=false,scaleChrome=false}={}) {
  // The Chromium extension test API is pipe-only and used solely within a
  // disposable Playwright process, on synthetic documents, with no user profile.
  if(toolbar)assert(!profile&&!live)
  await mkdir(out,{recursive:true})
  const context = await chromium.launchPersistentContext(profile,{
    headless:true,channel:'chromium',locale,viewport,deviceScaleFactor:density,colorScheme:dark?'dark':'light',
    args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--lang='+locale,'--disable-lcd-text',
      '--window-size='+viewport.width+','+viewport.height,...(toolbar?['--enable-unsafe-extension-debugging']:[]),
      ...(scaleChrome?['--force-device-scale-factor='+density,'--screen-info={2880x1800}']:[])]
  })
  context.setDefaultTimeout(7500)
  if(toolbar)await context.route(/^https?:/,r=>r.abort())
  const errors = []
  const attach = page => {
    page.on('pageerror',err=>{
      if(!live || err.stack?.includes('chrome-extension://')) errors.push(err.message.slice(0,200))
    })
    page.on('console',message=>{
      const text=message.text()
      if (text.startsWith('AccentShelf') || ['error','warning'].includes(message.type()) &&
        message.location().url?.startsWith('chrome-extension:')) errors.push(text.slice(0,180))
    })
  }
  context.pages().forEach(attach)
  context.on('page',attach)
  try {
    const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker',{timeout:15000})
    const root=worker.url().replace(/worker\.js$/,'')
    assert.match(root,/^chrome-extension:\/\/[a-p]{32}\/$/)
    const info=await worker.evaluate(()=>({
      version:chrome.runtime.getManifest().version,language:chrome.i18n.getUILanguage(),
      name:chrome.runtime.getManifest().name,browser:navigator.userAgent.match(/Chrome\/[0-9.]+/)?.[0]
    }))
    async function open(target=null, width=442,height=500) {
      // Use the packaged popup as an extension page with the target tab active.
      const p=await context.newPage()
      await p.setViewportSize({width,height})
      if(target) await target.bringToFront()
      await p.goto(root+'popup.html')
      await p.locator('[data-ready=true]').waitFor()
      await p.evaluate(()=>document.fonts.ready)
      return p
    }
    const report=async (name,data)=>write(name,{info,errors,...data})
    return {context,worker,root,info,open,errors,report}
  } catch(e) { await context.close();throw e }
}
export async function frames(page) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
}
export async function shot(page,name,opts={}) {
  const bytes=await page.screenshot({path:join(out,name+'.png'),animations:'disabled',...opts})
  return PNG.sync.read(bytes)
}
