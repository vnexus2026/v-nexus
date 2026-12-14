import {useState,useEffect} from 'react';

const sandbox=import.meta.env.MODE==='sandbox';
let owner='guest';
export function setLocalOwner(id){owner=id||'guest'}
function key(kind){return (sandbox?'vn2:':'vn-ui:')+kind+':'+owner}
function read(kind,fallback){
  try {return JSON.parse(sessionStorage.getItem(key(kind)))??fallback}catch{return fallback}
}
function write(kind,value){
  try{sessionStorage.setItem(key(kind),JSON.stringify(value));window.dispatchEvent(new Event('vn-personal'));return true}catch{return false}
}
export function useFavorites(){
  const [,refresh]=useState(0);
  useEffect(()=>{
    const update=()=>refresh(n=>n+1);
    window.addEventListener('vn-personal',update);
    return ()=>window.removeEventListener('vn-personal',update)
  },[]);
  const saved=new Set(read('hearts',[]));
  return {saved,toggle(id){
    const ids=new Set(read('hearts',[]));
    if(ids.has(id))ids.delete(id);else ids.add(id);
    write('hearts',[...ids])
  },drafts:read('drafts',{})}
}
export function draftFor(id){return read('drafts',{})[id]||''}
export function saveDraft(id,text){
  const all=read('drafts',{});
  if(text.trim())all[id]=text;else delete all[id];
  return write('drafts',all);
}
