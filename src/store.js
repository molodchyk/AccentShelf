import {record,retry,state,serial,reduce} from './state.js'
export const installed=location.protocol==='chrome-extension:'
function demoStore(){
  // File preview only. Read, merge, write and verify in one IDB transaction.
  let connection
  function database(){
    if(!connection)connection=new Promise((resolve,reject)=>{
      const r=indexedDB.open('AccentShelf offline',1)
      r.onupgradeneeded=()=>r.result.createObjectStore('picker')
      r.onerror=()=>reject(r.error)
      r.onsuccess=()=>{
        r.result.onversionchange=()=>{r.result.close();connection=null}
        r.result.onclose=()=>{connection=null}
        resolve(r.result)
      }
    }).catch(e=>{connection=null;throw e})
    return connection
  }
  async function commit(op){
    const db=await database()
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('picker',op?'readwrite':'readonly')
      const store=tx.objectStore('picker'),before=store.get(record)
      let view,error
      tx.onabort=()=>reject(error||tx.error||Error('aborted'))
      tx.oncomplete=()=>resolve(view)
      before.onsuccess=()=>{
        try{
          view=op?reduce(before.result,op):state(before.result)
          if(!op)return
          store.put(view,record)
          const after=store.get(record)
          after.onsuccess=()=>{
            if(JSON.stringify(view)!==JSON.stringify(after.result))tx.abort()
          }
        }catch(e){error=e;tx.abort()}
      }
    })
  }
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('accentshelf.preview.changes'):null
  return {read:()=>retry(()=>commit()),change:serial(async op=>{
    const view=await retry(()=>commit(op))
    channel?.postMessage(view.rev)
    return view
  }),watch(fn){
    const refresh=()=>commit().then(fn,()=>{})
    if(channel)channel.onmessage=refresh
    window.addEventListener('focus',refresh)
  }}
}
function extensionStore(){
  return {
    read:()=>retry(async()=>state((await chrome.storage.local.get(record))[record])),
    change:serial(op=>retry(async()=>{
      const reply=await chrome.runtime.sendMessage({kind:'change',op})
      if(!reply?.view)throw Error(reply?.error||'write')
      return state(reply.view)
    })),
    watch(fn){
      chrome.storage.onChanged.addListener((delta,area)=>{
        if(area==='local'&&delta[record]?.newValue)fn(state(delta[record].newValue))
      })
    }
  }
}
export const store=installed?extensionStore():demoStore()
