import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';
import {scenes} from '../nexus/Squad.jsx';

export const Session=createContext(null);
export const useSession=()=>useContext(Session);
export const specialties=['繪圖','建模','剪輯','音樂','其他'];
export const categories=['遊戲','聊天','音樂','創作','其他'];
export const schedule=v=>v.schedule ? '可聯動時段 · '+v.schedule : '時段待議';
export const ms=t=>t?.toMillis?.() || 0;
export const time=t=>ms(t)?new Date(ms(t)).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
export const currentReview=(card,r)=>card?.updatedAt && r?.cardUpdatedAt?.isEqual(card.updatedAt) ? r.state : null;

export function profile(card,review,story) {
  const banner=({遊戲:scenes.fps,聊天:scenes.party,音樂:scenes.music}[card.category]||scenes.event).art;
  return {...card,banner,name:card.displayName,description:card.bio,tags:[card.category],
    mainPlatform:card.platform||'未提供',agency:'測試名片',
    creatorRoles:card.specialty?[card.specialty]:[],isVerified:currentReview(card,review)==='approved',
    statusMessage:story?.text,statusMessageUpdatedAt:ms(story?.updatedAt)};
}

// Ignore snapshots from the previous query even for one render (switching conversations).
export function useLive(api,key,fallback,onError,id) {
  const [result,set]=useState(null);
  const handler=useRef(onError);
  handler.current=onError;
  useEffect(()=>{
    if (!api || !key) return;
    let live=true;
    const stop=api.watch(key,value=>{if(live)set({api,key,id,value});},error=>{
      if (!live) return;
      set(null);
      handler.current(error,key);
    },id);
    return ()=>{live=false;stop();};
  },[api,key,id]);
  return result && result.api===api && result.key===key && result.id===id ? result.value : fallback;
}

export function useTask() {
  const [busy,set]=useState(false);
  const lock=useRef(false);
  const {toast}=useSession();
  async function run(task,message) {
    if (lock.current) return false;
    lock.current=true;
    set(true);
    try {
      await task();
      if (message) toast(message);
      return true;
    } catch (e) {
      toast(e.code==='permission-denied'?'操作未獲授權，請確認資料與最新狀態。':'操作未完成，請檢查連線後重試。');
      return false;
    } finally {lock.current=false;set(false);}
  }
  return [busy,run];
}

export function Panel({title,close,children}) {
  const ref=useRef();
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="nb-modal" aria-label={title}
    onCancel={e=>{e.preventDefault();close();}}>
    <div className="nx-head"><h2>{title}</h2><button type="button" aria-label="關閉" onClick={close}><X/></button></div>
    {children}
  </dialog>;
}

export function Choice({label,values,value,change,empty}) {
  return <label>{label}<select value={value} onChange={e=>change(e.target.value)}>
    {empty&&<option value="">{empty}</option>}
    {values.map(v=><option key={v}>{v}</option>)}
  </select></label>;
}

export function Form({submit,children,busy,label}) {
  const [error,setError]=useState('');
  return <form className="nb-form" onSubmit={async e=>{
    e.preventDefault();
    if (busy) return;
    setError('');
    if (await submit()===false) setError('未儲存，請確認權限、欄位與連線。');
  }}>
    <fieldset disabled={busy}>{children}
      {error&&<p role="alert">{error}</p>}
      <button className="nx-btn mint" type="submit">{busy?'處理中…':label}</button>
    </fieldset>
  </form>;
}
