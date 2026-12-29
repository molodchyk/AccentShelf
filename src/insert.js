// Standalone function serialized by chrome.scripting. It returns a status only.
// Never export page text, URLs, selections or field contents. No resident hooks.
export function insertAtCaret(char){
  if(typeof char!=='string'||Array.from(char).length!==1)return false
  let doc=document, el=doc.activeElement
  try{
    for(let depth=0;depth<10&&el;depth++){
      if(el.localName==='iframe'||el.localName==='frame'){
        doc=el.contentDocument
        if(!doc)return false
        el=doc.activeElement
      }else if(el.shadowRoot?.activeElement)el=el.shadowRoot.activeElement
      else break
    }
    if(!el||!el.isConnected||el.closest('[inert], [aria-disabled="true"], [aria-readonly="true"]'))return false
    const input=el.localName==='textarea'||(el.localName==='input'&&['text','search','url','tel'].includes(el.type))
    if(!input&&!el.isContentEditable)return false
    if(el.matches(':disabled')||el.readOnly||el.closest('[role="textbox"][aria-disabled="true"]'))return false
    if(/(?:password|one-time-code|credit-card|cc-|webauthn)/i.test(el.getAttribute('autocomplete')||''))return false
    if(input){
      if(el.selectionStart===null||el.selectionEnd===null)return false
      if(el.maxLength>=0&&el.textLength-el.selectionEnd+el.selectionStart+char.length>el.maxLength)return false
    }else{
      const s=el.getRootNode().getSelection?.()||doc.getSelection()
      if(!s||s.rangeCount!==1||!el.contains(s.anchorNode)||!el.contains(s.focusNode))return false
      for(const node of [s.anchorNode,s.focusNode]){
        if(!(node.nodeType===1?node:node.parentElement)?.isContentEditable)return false
      }
    }
    // Chromium's native editing command preserves undo. A page may cancel or
    // transform input. Never retry by changing .value, or insert a second time.
    let delivered=false
    const check=e=>{if(e.inputType==='insertText'&&e.data===char)delivered=true}
    el.addEventListener('input',check,true)
    try{
      doc.execCommand('insertText',false,char)
      return delivered
    }finally{el.removeEventListener('input',check,true)}
  }catch{return false}
}
export async function insertInTab(char){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  if(!Number.isInteger(tab?.id))return false
  const [reply]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:insertAtCaret,args:[char]})
  return reply?.result===true
}
