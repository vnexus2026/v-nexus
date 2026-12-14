import React, {useEffect, useRef, useState} from 'react';
import {ArrowRight, CalendarDays, Users, ChevronDown, Check, Clock3, Plus, Trophy, X, ImagePlus, Gamepad2, Mic2, Layers} from 'lucide-react';
import arena from './art/fps.webp';
import blocks from './art/party.webp';
import concert from './art/music.webp';
import night from './art/lobby.webp';
import {PageLink} from './PageLink.jsx';
import mark from './mark.svg';

export const scenes = {
 fps:{name:'FPS 競技',art:arena,icon:Gamepad2},
 party:{name:'派對合作',art:blocks,icon:Users},
 music:{name:'歌回接力',art:concert,icon:Mic2},
 event:{name:'大型企劃',art:night,icon:Layers},
};
export function sceneFor(type='') {
 if(/APEX|FPS|VALORANT|瓦|射擊|競技|鬥陣/i.test(type))return 'fps';
 if(/歌|雜談|音樂|電台|配音|聊/.test(type))return 'music';
 if(/企劃|繪圖|活動|節目/.test(type))return 'event';
 return 'party';
}
export const sceneImage=type=>scenes[sceneFor(type)].art;
export const newRoom=()=>({id:null,content:'',collabType:'FPS 競技',collabTypeOther:'',collabSize:'3人',collabTime:'',recruitEndTime:'',image:arena});
export const seatsOf=b=>Math.max(2,(parseInt(b?.collabSize,10)||3)+1);
export const clockText=(value)=>{
 const d=new Date(value);
 if(!value||Number.isNaN(d.getTime()))return '時段待定';
 const n=i=>String(i).padStart(2,'0');
 return `${n(d.getMonth()+1)}/${n(d.getDate())} ${n(d.getHours())}:${n(d.getMinutes())}`;
};

export function Slots({team,open,apply,limit=5,large=false}) {
 const total=seatsOf(team);
 const joined=[team.vtuber,...(team.applicantsData||[])];
 const count=Math.min(total,1+(team.applicants?.length||0));
 const slots=Math.min(limit,total);
 return <div className={'sq-slots'+(large?' sq-big':'')} aria-label={`報名含團主 ${count} / ${total} 人`}>
  {Array.from({length:slots},(_,i)=>{
   const v=joined[i],filled=i<count;
   const name=filled?(v?.name || (i?'報名者':'團主')):'開放報名';
   const label=filled?(i?'':'HOST'):'OPEN';
   const action=filled?(open && v?.id?()=>open(v):null):apply;
   const Comp=action?'button':'span';
   return <Comp className={'sq-slot '+(filled?(i?'':'host'):'vacant')} key={i} type={action?'button':undefined}
     onClick={action||undefined} aria-label={name} title={name}>
     {filled?<img src={v?.avatar||mark} alt=""/>:<Plus size={large?21:15}/>}
     {label&&<small>{label}</small>}
   </Comp>
  })}
  {total>slots&&<span className="nx-num sq-more">+{total-slots}</span>}
 </div>
}

export function SquadRow({b,home,action,open,applicants,author,applied,expanded,toggle}) {
 const count=1+(b.applicants?.length||0), seats=seatsOf(b);
 const kind=sceneFor(b.collabType), {icon:Icon,art}=scenes[kind];
 const title=b.content?.trim()||b.collabType+' 聯動';
 const headline=title.split(/[！。\n]/)[0] || title;
 const details=title.slice(headline.length).replace(/^[！。\s]+/,'');
 const cover=b.image||art;
 return <article id={"squad-"+b.id} className={`sq-row ${home?'compact':''} ${expanded?'expanded':''}`}>
  <div className="sq-grid">
   <div className="sq-image"><img src={cover} alt="" onError={e=>{if(e.currentTarget.src!==art)e.currentTarget.src=art}}/></div>
   <div className="sq-copy">
    <div className="sq-line"><span className={'sq-kind '+kind}><Icon size={14}/>{b.collabType}</span>
     <span className="nx-num"><Clock3 size={13}/>{clockText(b.collabTime)}</span></div>
    <button className="sq-title" onClick={toggle} aria-expanded={expanded}><strong>{headline}</strong><ChevronDown size={16}/></button>
    {!home&&details&&<p className="sq-details">{details}</p>}
    <div className="sq-host"><button onClick={()=>open(b.vtuber)}><img alt="" src={b.vtuber?.avatar||mark}/>{b.vtuber?.name||'團主'}</button>
    <span>{home?b.postedAt:'截止 '+clockText(b.recruitEndTime)}</span></div>
   </div>
   <div className="sq-roster">
    <button className="sq-roster-link" title="查看報名名單" onClick={applicants}>
     <Users size={14}/>報名席次 <b className="nx-num">{count} <em>/ {seats}</em></b>
    </button>
    <Slots team={b} open={open} apply={applicants} limit={home?4:5}/>
   </div>
   <div className={`sq-action ${applied?'applied':''} ${author?'owned':''}`}>
    {action}
    {!home&&<button onClick={applicants}>查看報名名單 <ArrowRight size={13}/></button>}
   </div>
  </div>
  {expanded&&<div className="sq-reveal">
    <p>{title}</p>
    <p>報名截止 <b className="nx-num">{clockText(b.recruitEndTime)}</b>　{count>=seats?'意願人數已足夠，團主仍可挑選夥伴。':'送出意願後，請等待團主傳送正式聯動邀約。'}</p>
    <button className="nx-link" onClick={applicants}>查看報名名單 <ArrowRight size={14}/></button>
  </div>}
 </article>
}
export function BoardHead({list,filter,update,create,events,ranking,ranked=false}){
 const kind=filter==='All'?null:filter;
 return <>
  <div className="sq-banner" style={{'--scene':`url("${scenes[kind]?.art||arena}")`}}>
    <div className="nx-wide">
      <div className="nx-cap"><i/>SQUAD RECRUITMENT</div>
      <h1>揪團佈告欄</h1>
      <p>送出報名意願後，收到團主的正式邀約再確認聯動。</p>
      <div className="nx-actions"><button className="nx-btn red" onClick={create}><Plus/>發起新組隊</button>
       <PageLink to="collabs" className="nx-btn wire" onClick={events}><CalendarDays/>聯動時間表</PageLink></div>
    </div>
  </div>
  <div className="nx-wide sq-filters">
   <div className="nx-head"><h2>招募中 <span className="nx-num">{list.length}</span></h2>
    <button className="nx-link" onClick={ranking}><Trophy size={17}/>{ranked?'恢復時間排序':'揪團排行榜'}</button>
   </div>
   <div className="nx-tabs">
    <button aria-pressed={filter==='All'} onClick={()=>update('All')}>全部揪團</button>
    {Object.entries(scenes).map(([k,{name,icon:I}])=><button key={k} aria-pressed={filter===k} onClick={()=>update(k)}><I size={16}/>{name}</button>)}
   </div>
  </div>
 </>
}

export function SquadForm({form,patch,upload,close,save,choices,defaults,profile,DatePicker}){
 const modal=useRef(null);
 const [busy,setBusy]=useState(false);
 const total=seatsOf(form);
 const type=form.collabType==='其他'?form.collabTypeOther:form.collabType;
 const setType=collabType=>patch({collabType,image:sceneImage(collabType)});
 const sizes=[3,4,5];
 const known=Object.values(scenes).map(x=>x.name);
 useEffect(()=>{
  const key=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){
    const list=modal.current.querySelectorAll('button:not(:disabled),input,textarea,select');
    if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list[list.length-1].focus()}
    if(!e.shiftKey&&document.activeElement===list[list.length-1]){e.preventDefault();list[0].focus()}
  }};
  document.addEventListener('keydown',key);modal.current?.focus();
  return()=>document.removeEventListener('keydown',key)
 },[]);
 return <div className="sq-scrim" onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div id="create-squad-modal" role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby="sqHeading" ref={modal}>
   <div className="sq-modal-head" style={{'--scene':`url("${sceneImage(type)}")`}}>
    <div><div className="nx-cap"><i/>SQUAD SETUP</div><h2 id="sqHeading">{form.id?'編輯組隊':'發起新組隊'}</h2></div>
    <button onClick={close} aria-label="關閉"><X/></button>
   </div>
   <div id="bulletin-form">
    <div className="sq-formlab">聯動類型
     <select aria-label="其他聯動類型" value={known.includes(form.collabType)?'':form.collabType} onChange={e=>e.target.value&&setType(e.target.value)}>
      <option value="">更多遊戲及類型</option>
      {choices.filter(t=>!known.includes(t)).map(t=><option key={t}>{t}</option>)}<option value="其他">自訂類型</option>
     </select>
    </div>
    <div className="sq-select">{Object.values(scenes).map(({name,art,icon:I})=>
     <button key={name} style={{'--scene':`url("${art}")`}} aria-pressed={form.collabType===name} onClick={()=>setType(name)}><I size={19}/>{name}</button>)}</div>
    {form.collabType==='其他'&&<input required aria-label="自訂類型" placeholder="請填寫聯動類型" value={form.collabTypeOther} onChange={e=>patch({collabTypeOther:e.target.value,image:sceneImage(e.target.value)})}/>}
    <label className="sq-full">招募內容<textarea required value={form.content} placeholder="想一起玩什麼？告訴夥伴這次的主題和需求。" onChange={e=>patch({content:e.target.value})}/></label>
    <div className="sq-formlab">小隊總人數 <small>含團主</small>
     <div className="sq-numbers">{sizes.map(n=><button key={n} aria-pressed={total===n} onClick={()=>patch({collabSize:(n-1)+'人'})}>{n} 人</button>)}
      <select aria-label="其他總人數" value={sizes.includes(total)?'':total} onChange={e=>e.target.value&&patch({collabSize:(Number(e.target.value)-1)+'人'})}>
       <option value="">其他</option>{Array.from({length:20},(_,i)=>i+2).filter(n=>!sizes.includes(n)).map(n=><option key={n} value={n}>{n} 人</option>)}
      </select>
     </div>
    </div>
    <div className="sq-dates">{[['collabTime','聯動時間'],['recruitEndTime','報名截止']].map(([k,t])=>
     <div key={k}>{t}<DatePicker className="sq-date" value={form[k]} onChange={v=>patch({[k]:v})}/></div>)}</div>
    <details className="sq-image-choose">
     <summary><ImagePlus size={17}/>自訂橫幅圖片 <ChevronDown size={16}/></summary>
     <div>{[sceneImage(type),...defaults].map((img,i)=><button key={i} aria-label={'套用圖片 '+(i+1)} aria-pressed={img===form.image} onClick={()=>patch({image:img})}><img src={img} alt=""/></button>)}
      <label>上傳圖片<input type="file" accept="image/png, image/jpeg, image/webp" onChange={upload}/></label></div>
    </details>
    <div className="sq-preview" style={{'--scene':`url("${form.image||sceneImage(type)}")`}}>
      <div><strong>{type||'自訂類型'}</strong><span className="nx-num">{clockText(form.collabTime)}</span></div>
      <Slots team={{vtuber:profile,collabSize:form.collabSize}}/>
    </div>
    <div className="nx-actions"><button className="nx-btn wire" disabled={busy} onClick={close}>取消</button>
     <button className="nx-btn mint" disabled={busy} onClick={async()=>{setBusy(true);try{await save()}finally{setBusy(false)}}}><Check size={18}/>{busy?'處理中…':form.id?'儲存修改':'發布揪團'}</button>
    </div>
   </div>
  </div>
 </div>
}
