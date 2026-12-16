/* IELTS Reading Studio · On-page English dictionary.
 * Look up a single selected word; never upload passage text or students' answers.
 * Lookup source: dictionaryapi.dev (English entries). Requires internet access.
 */
(() => {
  'use strict';
  if (window.__readingDictionaryLoaded) return;
  window.__readingDictionaryLoaded = true;
  const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
  const cache = new Map();
  let activeLookup = 0;
  const $ = (id) => document.getElementById(id);
  const dialog = document.createElement('section');
  dialog.id = 'readingDictionaryPopup';
  dialog.className = 'rd-popup';
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-label','English word meaning');
  dialog.setAttribute('aria-live','polite');
  dialog.hidden = true;
  const mobileButton = document.createElement('button');
  mobileButton.type = 'button';
  mobileButton.className = 'rd-lookup';
  mobileButton.textContent = '📖 Meaning in English';
  mobileButton.hidden = true;
  document.body.append(dialog, mobileButton);
  const allowed = /[\p{L}]/u;
  let selectedWord = '';
  let anchorRect = null;

  function selected() {
    const s = window.getSelection?.();
    if (!s || !s.rangeCount || s.isCollapsed) return null;
    const text = s.toString().trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu,'');
    if (!text || text.length > 48 || !/^[\p{L}]+(?:['’-][\p{L}]+)*$/u.test(text)) return null;
    const node = s.anchorNode?.parentElement;
    if (!node || node.closest('input,textarea,select,button,a,[contenteditable],#readingDictionaryPopup,.rd-lookup,header,nav')) return null;
    // Limit lookups to reading material, directions and question text, not result scores.
    if (node.closest('#results,#result,.feedback,.review,.result,#dashboard,.modal')) return null;
    const rect = s.getRangeAt(0).getBoundingClientRect();
    return {word:text,rect};
  }

  function place(el,rect) {
    const width = Math.min(345,window.innerWidth-24);
    el.style.width = width + 'px';
    const left = Math.max(12,Math.min(window.innerWidth-width-12,rect?.left ?? 12));
    const proposedTop = (rect?.bottom ?? 90)+8;
    const height = el.offsetHeight || 220;
    const top = proposedTop + height < window.innerHeight-12 ?
      proposedTop : Math.max(12,(rect?.top ?? 90)-height-12);
    el.style.left = left+'px';
    el.style.top = Math.max(12,top)+'px';
  }
  function hideButton() { mobileButton.hidden=true; }
  function close() { dialog.hidden=true; hideButton(); activeLookup++; }
  function el(tag,text,cls) {
    const n=document.createElement(tag);
    if (cls) n.className=cls;
    n.textContent=text;
    return n;
  }
  function renderShell(word) {
    dialog.replaceChildren();
    const head=el('div','','rd-head');
    const title=el('strong',word,'rd-title');
    const closeButton=el('button','×','rd-close');
    closeButton.type='button';
    closeButton.setAttribute('aria-label','Close dictionary');
    closeButton.onclick=close;
    head.append(title,closeButton);
    dialog.append(head);
    dialog.hidden=false;
    place(dialog,anchorRect);
  }
  function entries(word,data) {
    const output=[];
    const first=Array.isArray(data)?data:[];
    for (const record of first) {
      for (const meaning of record.meanings || []) {
        for (const def of (meaning.definitions || []).slice(0,2)) {
          if (!def.definition) continue;
          const sig = meaning.partOfSpeech+'|'+def.definition;
          if (output.some(x=>x.sig===sig)) continue;
          output.push({
            sig,
            pos: meaning.partOfSpeech||'',
            definition: def.definition,
            example: def.example||'',
            synonyms: [...new Set([...(def.synonyms||[]),...(meaning.synonyms||[])])].slice(0,4),
            antonyms: [...new Set([...(def.antonyms||[]),...(meaning.antonyms||[])])].slice(0,3)
          });
          if(output.length>=3) return output;
        }
      }
    }
    return output;
  }
  async function lookup(word,rect) {
    if(!allowed.test(word)) return;
    hideButton();
    anchorRect = rect||anchorRect;
    const token=++activeLookup;
    renderShell(word);
    dialog.append(el('p','Looking up English definitions…','rd-note'));
    place(dialog,anchorRect);
    let result=cache.get(word.toLowerCase());
    if(!result) {
      try {
        const response=await fetch(API+encodeURIComponent(word.toLowerCase()),{method:'GET',headers:{Accept:'application/json'}});
        if(!response.ok) {
          result={error:response.status===404?'No dictionary entry was found for this word.':'The dictionary is temporarily unavailable.'};
        } else {
          const data=await response.json();
          result={definitions:entries(word,data)};
        }
      } catch(e) {
        result={error:'Unable to connect to the English dictionary. Please check your internet connection.'};
      }
      cache.set(word.toLowerCase(),result);
    }
    if(token!==activeLookup) return;
    renderShell(word);
    if(result.error || !result.definitions?.length) {
      dialog.append(el('p',result.error||'No English definition found.','rd-note'));
    } else {
      for(const def of result.definitions) {
        const block=el('div','','rd-entry');
        if(def.pos) block.append(el('span',def.pos,'rd-pos'));
        block.append(el('p',def.definition,'rd-definition'));
        if(def.example) block.append(el('p','Example: '+def.example,'rd-example'));
        if(def.synonyms.length) block.append(el('p','Synonyms: '+def.synonyms.join(', '),'rd-syn'));
        if(def.antonyms.length) block.append(el('p','Antonyms: '+def.antonyms.join(', '),'rd-ant'));
        dialog.append(block);
      }
    }
    dialog.append(el('small','English definitions · Free Dictionary API · Context may affect meaning.','rd-credit'));
    place(dialog,anchorRect);
  }

  document.addEventListener('dblclick',event=>{
    if(event.target.closest('#readingDictionaryPopup,.rd-lookup')) return;
    const info=selected();
    if(info){selectedWord=info.word;lookup(info.word,info.rect)}
  });

  // Native selection works on Android/iPad. After selecting a word, offer a
  // dedicated lookup button rather than interfering with copy/select controls.
  function showSelectionButton(){
    if(!matchMedia('(pointer: coarse)').matches) return;
    if(!dialog.hidden) return;
    const info=selected();
    if(!info){hideButton();return}
    selectedWord=info.word;anchorRect=info.rect;
    mobileButton.hidden=false;
    mobileButton.textContent='📖 Define “'+info.word+'”';
    place(mobileButton,info.rect);
  }
  document.addEventListener('selectionchange',()=>{
    if(!matchMedia('(pointer: coarse)').matches)return;
    setTimeout(showSelectionButton,350);
  });
  mobileButton.addEventListener('pointerdown',event=>event.preventDefault());
  mobileButton.onclick=()=>{if(selectedWord)lookup(selectedWord,anchorRect)};
  document.addEventListener('pointerdown',event=>{
    if(event.target.closest('#readingDictionaryPopup,.rd-lookup'))return;
    if(!dialog.hidden) close();
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')close()});
  window.addEventListener('resize',()=>{if(!dialog.hidden)place(dialog,anchorRect);else if(!mobileButton.hidden)place(mobileButton,anchorRect)});
})();
