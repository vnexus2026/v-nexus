import {PageLink} from '../nexus/PageLink.jsx';
import React,{useState} from 'react';
import {BoardHead, SquadRow, sceneFor, scenes} from '../nexus/Squad.jsx';
import {Bounty, CommissionHead, PageHeading} from '../nexus/Directory.jsx';
import {Choice, Form, Panel, specialties, time, ms, useSession, useTask} from './shared.jsx';

export const board='bulletin', market='commission-board';
const kinds=Object.values(scenes).map(s=>s.name);
const localDate=t=>{
  if (!ms(t)) return '';
  const d=new Date(ms(t));
  return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};

export function squad(p,byId) {
  return {...p,content:p.title+'\n'+p.body,collabType:p.kind||'揪團',
    collabTime:ms(p.startsAt),collabSize:String((p.seats||4)-1),
    postedAt:time(p.createdAt),vtuber:byId.get(p.authorUid),
    applicantsData:(p.applicants||[]).map(id=>byId.get(id))};
}

export function PostEditor({group,item,close}) {
  const {api}=useSession();
  const [busy,run]=useTask();
  const offer=group===market;
  const [kind,setKind]=useState(item?.kind||(offer?'繪圖':kinds[0]));
  const [title,setTitle]=useState(item?.title||'');
  const [body,setBody]=useState(item?.body||'');
  const [when,setWhen]=useState(localDate(item?.startsAt));
  const [seats,setSeats]=useState(item?.seats||4);
  const [budget,setBudget]=useState(item?.budget||'');
  const submit=async()=>{
    if (!title.trim()||!body.trim()) return false;
    const fields={title:title.trim(),body:body.trim(),kind,...(offer
      ? {budget:budget.trim()} : {seats:Number(seats),startsAt:when?new Date(when):null})};
    if (!await run(()=>api.savePost(group,item?.id,fields),item?'修改已儲存。':'已發布到測試站。')) return false;
    close();
  };
  return <Panel title={(item?'編輯':'發布')+(offer?'委託需求':'揪團')} close={()=>!busy&&close()}>
    <Form label={item?'儲存修改':offer?'發布委託':'發布揪團'} {...{busy,submit}}>
      <label>標題<input required maxLength={70} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <Choice label={offer?'委託類型':'聯動類型'} values={offer?specialties:kinds} value={kind} change={setKind}/>
      <label>內容<textarea required maxLength={600} value={body} onChange={e=>setBody(e.target.value)}/></label>
      {offer?<label>預算範圍<input maxLength={40} placeholder="例：3000 至 5000" value={budget} onChange={e=>setBudget(e.target.value)}/></label>:<>
        <label>總人數（含團主）<input type="number" min={Math.max(2,(item?.applicants?.length||0)+1)} max={20} required value={seats} onChange={e=>setSeats(e.target.value)}/></label>
        <label>聯動時間（選填）<input type="datetime-local" value={when} onChange={e=>setWhen(e.target.value)}/></label>
      </>}
    </Form>
  </Panel>;
}

export function Listing({group,item,home=false}) {
  const {uid,api,byId,open,edit,chat,go,own,toast}=useSession();
  const [busy,run]=useTask();
  const [expanded,toggle]=useState(false);
  const [roster,show]=useState(false);
  const offer=group===market, owner=item.authorUid===uid;
  const applicants=item.applicants||[], joined=applicants.includes(uid);
  const full=applicants.length>=(offer?5:(item.seats||4)-1);
  const person=id=>byId.get(id)||{id,name:'測試夥伴'};
  const inspect=v=>v&&byId.has(v.id)?open(v):go('profile/'+(v?.id||item.authorUid));
  const respond=()=>{
    if (!own&&!joined) {toast('請先建立名片。');go('dashboard');return;}
    run(()=>api.respond(group,item.id,joined),joined?'已取消。':offer?'已登記提案意願，請私訊作者。':'已送出報名意願。');
  };
  const archive=()=>{
    if (window.confirm('下架後只在我的貼文中保留，無法重新上架。確定下架？'))
      run(()=>api.savePost(group,item.id,{state:'archived'}),'已下架。');
  };
  if (item.state==='archived') return <article className="nb-box"><h3>{item.title} · 已下架</h3><p>{item.body}</p></article>;
  const actions=owner?<><button disabled={busy} className="nx-btn wire" onClick={()=>edit(group,item)}>編輯</button>
    {!home&&<button className="nx-btn wire" disabled={busy} onClick={archive}>下架</button>}</>:<>
    <button disabled={busy||(!joined&&full)} className="nx-btn mint" onClick={respond}>
      {joined?(offer?'撤回提案':'取消報名'):full?'已額滿':offer?'我要提案':'報名揪團'}</button>
    {!home&&<PageLink className="nx-btn wire" to={'messages/'+item.authorUid} onClick={()=>chat(person(item.authorUid))}>私訊作者</PageLink>}
  </>;
  return <div className="nb-listing">
    {offer?<Bounty r={{...item,description:item.body,requestType:item.kind,budgetRange:item.budget}}
      author={person(item.authorUid)} applicants={applicants.map(person)} styles={[]} open={inspect}
      actions={<>{actions}<button className="nx-link" onClick={()=>show(!roster)}>提案名單</button></>}/>:
      <SquadRow b={squad(item,byId)} home={home} action={actions} open={inspect} applicants={()=>show(!roster)}
        author={owner} applied={joined} expanded={expanded} toggle={()=>toggle(!expanded)}/>}
    {roster&&<div className="nb-box"><h3>{offer?'提案名單':'報名名單'}</h3>
      {applicants.map(id=><div className="nx-actions" key={id}><button onClick={()=>inspect(person(id))}>{person(id).name}</button>
        {id!==uid&&<PageLink className="nx-link" to={'messages/'+id} onClick={()=>chat(person(id))}>私訊</PageLink>}</div>)}
      {!applicants.length&&<p>尚未有人登記。</p>}
      <button className="nx-link" onClick={()=>show(false)}>收合名單</button></div>}
  </div>;
}

export function Board({group,list,mine}) {
  const {edit,go}=useSession();
  const [personal,set]=useState(false);
  const [filter,update]=useState('All');
  const [term,search]=useState('');
  const [ranking,toggle]=useState(false);
  const offer=group===market;
  const posts=(personal?mine:list).filter(p=>(filter==='All'||sceneFor(p.kind)===filter)
    && (p.title+' '+p.body).toLowerCase().includes(term.trim().toLowerCase()));
  if (ranking) posts.sort((a,b)=>(b.applicants?.length||0)-(a.applicants?.length||0));
  const create=()=>{search('');update('All');edit(group);};
  return <>
    {offer?<div className="nx-wide nx-market"><CommissionHead board go={()=>go('commissions')} add={create}/></div>:
      <BoardHead list={list} filter={filter} update={update} create={create} events={()=>go('collabs')} ranking={()=>toggle(!ranking)} ranked={ranking}/>}
    <section className="nx-wide nb-stack">
      <div className="nx-tabs">{['發布中','我的貼文'].map((label,i)=><button key={label} aria-pressed={personal===Boolean(i)} onClick={()=>set(Boolean(i))}>{label}</button>)}</div>
      <input type="search" aria-label="搜尋貼文" placeholder="搜尋最近 20 筆貼文的標題或內容" value={term} onChange={e=>search(e.target.value)}/>
      {posts.map(item=><Listing key={item.id} {...{group,item}}/>)}
      {!posts.length&&<p className="nx-empty">目前沒有符合條件的貼文。</p>}
    </section>
  </>;
}

export function Calendar({items}) {
  const upcoming=items.filter(p=>ms(p.startsAt)>Date.now()).sort((a,b)=>ms(a.startsAt)-ms(b.startsAt));
  return <div className="nx-wide nb-stack">
    <PageHeading en="CALENDAR" title="聯動時間表"/>
    {upcoming.map(item=><Listing key={item.id} group={board} item={item}/>)}
    {!upcoming.length&&<p>目前沒有已排定的揪團。</p>}
  </div>;
}
