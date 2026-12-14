import {PageLink} from '../nexus/PageLink.jsx';
import React,{useState,useEffect,useRef} from 'react';
import {PageHeading} from '../nexus/Directory.jsx';
import {useSession,useTask,useLive,ms,time} from './shared.jsx';

export function useNotices({api,uid,threads,review,posts,report,byId}) {
  const inbox=useLive(api,'inbox',null,report);
  const [latest,set]=useState({});
  const threadIds=threads.map(t=>t.id).sort().join(',');
  useEffect(()=>{
    if (!api || !threadIds) return;
    const stops=threadIds.split(',').map(id=>api.watch('latest',rows=>{
      set(prev=>({...prev,[id]:rows[0]}));
    },e=>report(e,'latest'),id));
    return ()=>stops.forEach(stop=>stop());
  },[api,threadIds,report]);
  const notices=[];
  for (const t of threads) {
    const last=latest[t.id];
    if (last && last.senderUid!==uid) notices.push({
      id:t.id,route:'messages/'+last.senderUid,at:last.createdAt,
      text:(byId.get(last.senderUid)?.name||'測試夥伴')+' 傳來私訊'
    });
  }
  if (review && review.state!=='pending') notices.push({id:'review',at:review.updatedAt,
    text:review.state==='approved'?'名片認證已通過':'名片認證已退回',route:'dashboard'});
  for (const [route,items] of Object.entries(posts)) {
    for (const p of items) if (p.respondedAt && p.state==='published') notices.push({
      id:p.id,route,at:p.respondedAt,text:'「'+p.title+'」的'+(route==='bulletin'?'報名':'提案')+'名單有更新'
    });
  }
  notices.sort((a,b)=>ms(b.at)-ms(a.at));
  return notices.map(n=>({...n,unread:ms(n.at)>ms(inbox?.readAt)}));
}

export function Inbox({notices}) {
  const {api,go}=useSession();
  const [busy,run]=useTask();
  return <section className="nx-wide nb-stack">
    <PageHeading en="NOTIFICATIONS" title="站內通知">
      <PageLink className="nx-btn wire" to="messages" navigate={go}>私訊列表</PageLink>
      <button className="nx-btn mint" disabled={busy||!notices.some(n=>n.unread)}
        onClick={()=>run(()=>api.markRead(),'已全部標為已讀。')}>全部標為已讀</button>
    </PageHeading>
    {notices.map(n=><PageLink key={n.id} className="nb-box nb-notice" to={n.route} navigate={go}>
      <strong>{n.unread?'未讀 · ':''}{n.text}</strong><time>{time(n.at)}</time>
    </PageLink>)}
    {!notices.length&&<p>目前沒有新通知。</p>}
  </section>;
}

function Conversation({peer,invite,thread}) {
  const {uid,api,report,byId}=useSession();
  const [text,set]=useState(invite?'嗨！想邀請你一起聯動，方便聊聊主題和時間嗎？':'');
  const [busy,run]=useTask();
  const messages=useLive(api,thread?'messages':null,[],report,thread?.id);
  const list=useRef();
  useEffect(()=>{list.current.scrollTop=list.current.scrollHeight;},[messages[0]?.id]);
  const submit=async e=>{
    e.preventDefault();
    if (!busy && text.trim() && await run(()=>api.send(peer,text),'私訊已送出。')) set('');
  };
  return <section className="nb-box">
    <h2>與 {byId.get(peer)?.name||'測試夥伴'} 的對話</h2>
    <ul ref={list} className="nb-log" aria-label="最近 30 則私訊" aria-live="polite">
      {[...messages].reverse().map(m=><li key={m.id} className={m.senderUid===uid?'nb-self':''}>
        <small>{m.senderUid===uid?'我':'對方'} · {time(m.createdAt)}</small><p>{m.text}</p>
      </li>)}
      {!messages.length&&<li>還沒有訊息。只可使用虛構內容，請勿填入真實個資。</li>}
    </ul>
    <form className="nb-form" onSubmit={submit}>
      <label>私訊內容<textarea required maxLength={500} disabled={busy} value={text} onChange={e=>set(e.target.value)}/></label>
      <button className="nx-btn mint" disabled={busy||!text.trim()}>送出私訊</button>
    </form>
  </section>;
}

export function Messages({peer,invite,threads}) {
  const {profiles,uid,go}=useSession();
  const people=new Map(profiles.filter(v=>v.id!==uid).map(v=>[v.id,v.name]));
  const conversations=new Map(threads.map(t=>[t.participantIds.find(id=>id!==uid),t]));
  for (const id of conversations.keys()) if (!people.has(id)) people.set(id,'測試夥伴');
  return <section className="nx-wide">
    <PageHeading en="DIRECT MESSAGES" title="一對一私訊">
      <PageLink className="nx-btn wire" to="inbox" navigate={go}>站內通知</PageLink>
    </PageHeading>
    <div className="nb-chat">
      <div className="nb-stack">
        <label>選擇收件人<select value={people.has(peer)?peer:''} onChange={e=>go('messages/'+e.target.value)}>
          <option value="">選擇夥伴</option>
          {[...people].map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <h3>我的對話</h3>
        {[...conversations.keys()].map(id=><PageLink className="nx-link" key={id} aria-current={id===peer?'page':undefined}
          to={'messages/'+id} navigate={go}>{people.get(id)}</PageLink>)}
        {!threads.length&&<p>還沒有對話。</p>}
      </div>
      {people.has(peer)?<Conversation key={peer+invite} peer={peer} invite={invite} thread={conversations.get(peer)}/>:
      <p>從夥伴名片或選單選擇對話對象。</p>}
    </div>
  </section>;
}
