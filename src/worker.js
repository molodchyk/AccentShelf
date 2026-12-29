import {writer} from './state.js'
const write=writer(chrome.storage.local)
const popup=chrome.runtime.getURL('popup.html')
function feedback(){
  const url=new URL('https://molodchyk.com/extensions/uninstall/')
  url.hash=new URLSearchParams({product:'accentshelf',source:'chrome',version:chrome.runtime.getManifest().version,
    lang:chrome.i18n.getUILanguage()}).toString()
  chrome.runtime.setUninstallURL(url.href).catch(()=>console.warn('AccentShelf could not register feedback.'))
}
chrome.runtime.onInstalled.addListener(feedback)
chrome.runtime.onStartup.addListener(feedback)
chrome.runtime.onMessage.addListener((message,sender,send)=>{
  if(sender.id!==chrome.runtime.id||sender.url!==popup||message?.kind!=='change')return
  write(message.op).then(view=>send({view}),error=>send({error:error.message==='full'?'full':'write'}))
  return true
})
