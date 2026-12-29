// Each shelf can combine any two rows. The library adds the less common forms.
export const languages={
  es:'áéíóúüñ¿',de:'äöüß„“‚‘',fr:'éèêëàâîïôùûüÿçœæ«»',it:'àèéìòóù«»',pt:'ãõáàâéêíóôúüçªº«»',
  vi:'ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ',
  pl:'ąćęłńóśźż',tr:'çğıiöşüâîû',nl:'áàäéèëïíóöúüĳ',sv:'åäöéüæø«»',da:'æøåéü«»',no:'æøåéèêóòô«»',
  fi:'äöåšžéü',is:'áðéíóúýþæö',fo:'áíóúýæøð',ga:'áéíóúÁÉÍÓÚ',cy:'âêîôûŵŷáéíóúẃýàèìòùẁỳäëïöüẅÿ',
  cs:'áčďéěíňóřšťúůýž',sk:'áäčďéíĺľňóôŕšťúýž',hu:'áéíóöőúüű',ro:'ăâîșț„”',ca:'àáèéíïòóúüç·',
  hr:'čćđšž',sl:'čšž',sq:'çë',lt:'ąčęėįšųūž',lv:'āčēģīķļņšūž',et:'äöõüšž',mt:'ċġħż',
  uk:'ґєіїйь’«»₴',el:'αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ',
  mi:'āēīōū',haw:'āēīōūʻ',eo:'ĉĝĥĵŝŭ',pinyin:'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿ'
}
export const symbols={
  writing:'“”‘’–—…•',math:'±×÷≈≠≤≥∞√∑∫∏∆πµ°−∂∇∈∉∩∪⊂⊃⊆⊇∀∃∅∝≡⊕∠⊥∧∨∴∵',
  arrows:'←↑→↓↔↕↗↘↖↙↩↪↵➜➝➤⇐⇑⇒⇓⇔⇧⇥↻↺⟶⟵⟷',
  marks:'✓✔✕✗☐☑☒✎★☆♥♡♦♣♠✦✧○●◎□■△▲▽▼◆◇☀☁☂☃☾☺☻☕♪♫♭♯♮',
  currency:'€£¥$¢₹₩₽₴₫₪₺₱₦฿₿₡₲₭₵₸₼₾₨₮₠ƒ',
  fractions:'½¼¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚⅐⅑⅒',
  raised:'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱᵃᵇᶜᵈᵉᶠᵍʰʲᵏˡᵐᵒᵖʳˢᵗᵘᵛʷˣʸᶻ',
  lowered:'₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ',
  signs:'©®™℠§¶‡†№‰‱°℃℉ℓ℮℞℗Ω℧Å℅⌘⌥⌃⎋⌫⏎',
  brackets:'«»‹›“”‘’„‚‟❛❜❝❞〈〉《》「」『』【】〔〕⟨⟩',
  ipa:'əɐɑɒæɛɜɞɘɤɪʊɔœøɵɶʌʏɚɝʃʒθðŋɡɣɲɳʁɹɾʔʧʤɫçʲʰˈˌːˑ',
  spaces:'\u00a0\u202f\u2009',
  emoji:'😀😃😄😁😅😂🙂😉😊😍🥳😎🤔🙃😴😢😭😮😬🙏👏👍👎👌👋🤝💪💡📌📚🎉🎵✨🌍🔥🌿🌻💜❤💙🚀✅❌⚡'
}
export const extras={es:'¡«»ªº',de:'ẞ»«›‹',uk:'абвгдежзиклмнопрстуфхцчшщюя',
  writing:'«»‹›„‚‐‑―·‧‣†‡′″‰¿¡‽§¶©®™'}
export const sets={...languages,...symbols}
export const setKeys=Object.keys(sets)
export const upper=(s,key)=>Array.from(s,c=>{
  if(c==='ß')return 'ẞ'
  if(c==='ı')return 'I'
  if(key==='tr'&&c==='i')return 'İ'
  if(c==='¿')return '¡'
  const up=c.toUpperCase()
  return Array.from(up).length===1?up:c
}).join('')
export const variants=(key,cap=false,all=false)=>{
  const raw=sets[key]+(all?(extras[key]||''):'')
  const result=!Object.hasOwn(languages,key)?raw:all?raw+upper(raw,key):cap?upper(raw,key):raw
  return [...new Set(result)]
}
export const validGlyph=value=>typeof value==='string' && Array.from(value).length===1 &&
  (/^[\p{Letter}\p{Number}\p{Punctuation}\p{Symbol}]$/u.test(value)||symbols.spaces.includes(value)) &&
  !/[\u115f\u1160\u3164\uffa0\ufffc\ufffd]/u.test(value)
export const initialFavorites=[...'éñüß—→✓°']
