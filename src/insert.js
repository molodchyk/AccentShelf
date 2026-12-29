// Standalone function serialized by chrome.scripting. It returns a status only.
// Never export page text, URLs, selections or field contents. No resident hooks.
export function insertAtCaret(char){
  if(typeof char!=='string'||Array.from(char).length!==1)return false

  // Keep the edit attached to the original caret even if a page moves focus,
  // changes a selection or replaces an editor in its beforeinput handler.
  function caret(){
    let doc=document, el=doc.activeElement
    for(let depth=0;depth<10&&el;depth++){
      if(el.closest('[inert], [aria-disabled="true"], [aria-readonly="true"]'))return
      if(el.localName==='iframe'||el.localName==='frame'){
        doc=el.contentDocument
        if(!doc)return
        el=doc.activeElement
      }else if(el.shadowRoot?.activeElement)el=el.shadowRoot.activeElement
      else break
    }
    if(!el?.isConnected||el.matches(':disabled')||el.readOnly)return
    if(/(?:password|one-time-code|credit-card|cc-|webauthn)/i.test(el.getAttribute('autocomplete')||''))return
    if(el.localName==='textarea'||el.localName==='input'){
      if(el.localName==='input'&&!['text','search','url','tel'].includes(el.type))return
      const start=el.selectionStart,end=el.selectionEnd
      if(start===null||end===null)return
      if(el.maxLength>=0&&el.textLength-end+start+char.length>el.maxLength)return
      return {doc,el,anchor:[el.type,start,end,el.textLength]}
    }
    if(!el.isContentEditable)return
    const s=el.getRootNode().getSelection?.()||doc.getSelection()
    if(!s||s.rangeCount!==1||!el.contains(s.anchorNode)||!el.contains(s.focusNode))return
    for(const node of [s.anchorNode,s.focusNode]){
      if(!(node.nodeType===1?node:node.parentElement)?.isContentEditable)return
    }
    return {doc,el,anchor:[s.anchorNode,s.anchorOffset,s.focusNode,s.focusOffset]}
  }

  try{
    const original=caret()
    if(!original)return false
    const {el,doc,anchor}=original
    let inserting=false,handled=false,delivered=false
    const check=e=>{
      if(!inserting)handled=true
      else if(e.inputType==='insertText'&&e.data===char)delivered=true
    }
    el.addEventListener('input',check,true)
    try{
      // Chromium can run insertText without giving the site a chance to veto.
      // Let the editor cancel or handle the proposed edit before changing text.
      const proposal=new doc.defaultView.InputEvent('beforeinput',{
        inputType:'insertText',data:char,bubbles:true,composed:true,cancelable:true
      })
      if(!el.dispatchEvent(proposal)||handled)return false
      const now=caret()
      if(now?.el!==el||now.doc!==doc||anchor.some((v,i)=>now.anchor[i]!==v))return false
      // The native editing command preserves undo. Never retry by changing .value.
      inserting=true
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
