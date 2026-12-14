import React,{useEffect,useRef,useState} from 'react';
import './full-beta.css';

const connected={grid:'cards',dashboard:'cards',bulletin:'bulletin',inbox:'dm'};
export function fullBetaRoute(view){return Object.hasOwn(connected,view)?connected[view]:null;}
export function FullBetaStatus({view,navigate}){
 return <div className="vn-full-beta-status nx-wide" aria-label="Beta 測試狀態">
  <p>{fullBetaRoute(view)?'測試資料已接通：本頁只使用獨立 Staging。':'Beta 預覽：這頁仍是示範；請從導覽進入已接通的功能。'}</p>
  <button type="button" onClick={()=>navigate("inbox")}>私訊測試</button>
 </div>;
}
export function FullBetaFrame({view}){
 const route=fullBetaRoute(view);
 const [initial,setInitial]=useState(null);
 const iframe=useRef(null);
 useEffect(()=>{if(route&&!initial)setInitial(route);},[route,initial]);
 const sync=()=>{if(route)iframe.current?.contentWindow?.postMessage({type:'vn-beta-route',route},window.location.origin);};
 useEffect(sync,[route]);
 useEffect(()=>{
  const sendClear=()=>iframe.current?.contentWindow?.postMessage({type:'vn-beta-card-clear'},window.location.origin);
  const onPop=()=>{if(!history.state?.vnFullBetaCard)sendClear();};
  const onMessage=event=>{
   if(event.source!==iframe.current?.contentWindow||event.origin!==window.location.origin||route!=='cards')return;
   if(event.data?.type==='vn-beta-card-open'&&!history.state?.vnFullBetaCard){
    history.pushState({vnFullBetaCard:true},'',location.href);
   } else if(event.data?.type==='vn-beta-card-close'&&history.state?.vnFullBetaCard){
    history.back();
   }
  };
  window.addEventListener('popstate',onPop);
  window.addEventListener('message',onMessage);
  return ()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('message',onMessage);};
 },[route]);
 return initial?<div className="vn-stage-frame nx-wide" hidden={!route}>
  <iframe ref={iframe} title="V-Nexus 獨立測試功能" src={'/integrated/?embed=1#'+initial} onLoad={sync}/>
 </div>:null;
}
