import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, IdCard, Megaphone, CalendarDays, Send, BookOpen, MessageSquareText,
  Settings, History, ListChecks, ChevronRight, ChevronLeft, Plus, Menu, ArrowDown, ArrowUp,
  X, Check, Pencil, Undo2, Inbox, UserRound, Clock3, Trash2,
} from 'lucide-react';
import './admin.css';

const menu = {
  overview: ['管理總覽', LayoutDashboard],
  vtubers: ['名片與審核', IdCard],
  bulletins: ['招募管理', Megaphone],
  collabs: ['聯動時間表', CalendarDays],
  articles: ['寶典審核', BookOpen],
  feedback: ['功能回饋', MessageSquareText],
  updates: ['發布消息', Send],
  settings: ['設定規範', Settings],
  history: ['操作紀錄', History],
};
const groups = [
  ['工作區', ['overview','vtubers','bulletins','collabs']],
  ['社群管理', ['articles','feedback','updates']],
  ['系統', ['settings','history']],
];
const taskNames = { vtubers:'名片審核', articles:'寶典審核', feedback:'功能回饋' };
const shortcuts = {overview:'總覽', vtubers:'名片', collabs:'時間表', feedback:'回饋'};
const num = n => n ? <span className="num">{n}</span> : null;
const dayKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const asTime = d => d.toTimeString().slice(0,5);
const shortDay = d => dayKey(d).slice(5).replace('-','/');
const stamp = ms => ms ? shortDay(new Date(ms))+' '+asTime(new Date(ms)) : '未記錄';
const weekday = d => '日一二三四五六'[d.getDay()];
function moveDay(d, delta) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()+delta);
}
const eventDate = e => new Date(e.startTimestamp?.toMillis?.() || e.startTimestamp || e.dateTime);
const find = (arr,id) => arr?.find(row => row.id === id);
const tones = { '遊戲':'blue', '雜談歌回':'pink', '特別企劃':'green', '歌回':'pink', '雜談':'green' };
const Pill = ({children}) => <span className={'pill '+(tones[children]||'')}>{children}</span>;
const Blank = ({children}) => <div className="blank"><Inbox size={30}/>{children}</div>;
function Pic({src,cls='avatar'}){
  const [broken, setBroken] = useState(null);
  if(!src || src===broken) return <span className={'image placeholder '+cls}><UserRound size={20}/></span>;
  return <img className={'image '+cls} src={src} alt="" loading="lazy" onError={()=>setBroken(src)}/>;
}
function Dialog({title, onClose, children, actions, drawer=false}){
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  },[]);
  return <dialog aria-label={title} ref={ref} className={drawer?'drawer':''} onCancel={onClose}
    onClick={e => { if(e.target===e.currentTarget) onClose() }}>
    <div className="modal-top"><h2>{title}</h2><button type="button" aria-label="關閉" className="ib" onClick={onClose}><X size={19}/></button></div>
    <div className="details">{children}</div>
    {actions && <div className="end">{actions}</div>}
  </dialog>;
}
function Details({state, go}) {
  const {detail,setDetail,vtubers,articles,reports,collabs,onEdit,onOpenArticle,onVerifyArticle,onDeleteArticle,
    onVerifyVtuber,onRejectVtuber,onUpdateFeedbackReport,onDeleteCollab,privateDocs,sanitizeUrl,formatSchedule} = state;
  const [rejecting,setRejecting]=useState(!!detail.reject);
  const [reason,setReason]=useState('');
  const close = () => setDetail(null);
  const then = fn => () => {close();fn()};
  const {type,id}=detail;
  if(type==='draft') return <Dialog title="預覽內容" onClose={close} actions={<button className="btn plain" onClick={close}>返回編輯</button>}>
    <h3 className="headline">{detail.title || '尚未輸入標題'}</h3><p>{detail.content || '尚未輸入內文'}</p>
  </Dialog>;
  const item=find(({vtubers,articles,feedback:reports,collabs})[type],id);
  if(!item)return <Dialog title="清單已更新" onClose={close}>此項目已移除。</Dialog>;
  const author=find(vtubers,item.userId);
  if(type==='vtubers'){
    const pending=!item.isVerified && !item.isBlacklisted;
    const returned=item.verificationStatus==='rejected';
    const note=privateDocs?.[id]?.verificationNote||'';
    if(rejecting && pending)return <Dialog title="退回名片" onClose={close} actions={<>
      <button className="btn plain" onClick={()=>setRejecting(false)}>返回</button>
      <button className="btn danger" disabled={!reason.trim()} onClick={then(()=>onRejectVtuber(id,reason.trim()))}>確認退回</button>
    </>}><strong>{item.name}</strong><label className="reason">退回原因<textarea required rows="5" maxLength="1600" value={reason} placeholder="請說明需要補充或修改的地方" onChange={e=>setReason(e.target.value)}/></label></Dialog>;
    return <Dialog title={pending?'名片審核':'名片詳情'} onClose={close} actions={<>
      <button className="btn plain" onClick={then(()=>onEdit(item))}><Pencil size={16}/>編輯</button>
      {pending && !returned && <button className="btn negative" onClick={()=>setRejecting(true)}><Undo2 size={16}/>退回</button>}
      {pending && <button className="btn primary" onClick={then(()=>onVerifyVtuber(id))}><Check size={16}/>通過</button>}
    </>}>
      {item.banner && <Pic cls="banner" src={sanitizeUrl(item.banner)}/>}
      <div className="idline"><Pic src={sanitizeUrl(item.avatar)}/><div><h3>{item.name || '空白名片'}</h3><small>{[item.agency,item.mainPlatform].filter(Boolean).join(' · ')}</small></div></div>
      <div className="chips">{[['YouTube',item.youtubeUrl||item.channelUrl],['Twitch',item.twitchUrl],['X',item.xUrl]].filter(([,url])=>/^https?:\/\//i.test(url)).map(([label,url])=><a className="pill" key={label} href={sanitizeUrl(url)} target="_blank" rel="noopener noreferrer">{label} ↗</a>)}</div>
      {returned && <div className="sub warning"><h3>退回原因</h3><p>{item.verificationNote||note||'未提供'}</p></div>}
      {pending && !returned && <div className="sub check-block"><h3>身分驗證說明</h3><p>{note||item.verificationNote||'未填寫'}</p></div>}
      <div className="sub"><h3>自我介紹</h3><p>{item.description||'未填寫'}</p></div>
      <div className="sub"><h3>可約時段</h3><p>{formatSchedule(item)}</p></div>
    </Dialog>;
  }
  if(type==='articles')return <Dialog title="寶典文章審核" onClose={close} actions={<>
    <button className="btn plain" onClick={then(()=>{go('articles');onOpenArticle(item)})}>編輯</button>
    <button className="btn negative" onClick={then(()=>onDeleteArticle(id))}>拒絕並刪除</button>
    {item.status==='pending' && <button className="btn primary" onClick={then(()=>onVerifyArticle(id))}>核准張貼</button>}
  </>}><Pill>{item.category}</Pill><h3 className="headline">{item.title}</h3><small>{author?.name}</small>
    {item.coverUrl && <Pic cls="banner" src={sanitizeUrl(item.coverUrl)}/>}<p className="copy">{item.content}</p></Dialog>;
  if(type==='feedback')return <Dialog title="功能回饋" onClose={close} actions={<>
    <button className="btn plain" onClick={close}>關閉</button>
    <button className="btn primary" onClick={then(()=>onUpdateFeedbackReport(id,{status:'resolved'}))}>標記已處理</button></>}>
    <strong>{item.userName || author?.name || '使用者'}</strong><p className="copy">{item.message}</p>
    <div className="sub"><h3>回報位置</h3><p>{item.pagePath || '未提供'}</p></div></Dialog>;
  return <Dialog title="聯動詳情" onClose={close} actions={<>
    <button className="btn negative" onClick={then(()=>onDeleteCollab(id))}><Trash2 size={16}/>刪除</button>
    <button className="btn primary" onClick={()=>go('collabs')}>管理時間表</button></>}>
    <Pic cls="banner" src={sanitizeUrl(item.coverUrl || author?.banner || author?.avatar)}/><h3 className="headline">{item.title}</h3>
    <p>{stamp(+eventDate(item))} · {item.category}</p><p>{author?.name}</p>
    {/^https?:\/\//i.test(item.streamUrl) && <a className="pill" href={sanitizeUrl(item.streamUrl)} rel="noopener noreferrer" target="_blank">直播連結 ↗</a>}
  </Dialog>;
}
function Queue({state, queues, go}){
  const {setDetail,vtubers,sanitizeUrl,getAdminSortTime}=state;
  const [key,setKey]=useState('vtubers');
  const [reversed,reverse]=useState(false);
  const rows=queues[key];
  const members=key==='vtubers';
  return <section className="box todo">
    <div className="box-title"><h2><ListChecks size={21}/>待辦清單</h2><button className="jump" onClick={()=>go(key)}>查看全部<ChevronRight size={16}/></button></div>
    <div className="tabs task-tabs">{Object.entries(taskNames).map(([k,label])=><button type="button" key={k} className={key===k?'selected':''} onClick={()=>setKey(k)}>{label}{num(queues[k].length)}</button>)}</div>
    {rows.length===0 ? <Blank>這一區的待辦都完成了</Blank> : members ? <>
      <div className="line linehead"><span>申請人</span><span>主要平台</span>
        <button className="sort" onClick={()=>reverse(!reversed)}>送出時間{reversed?<ArrowDown size={14}/>:<ArrowUp size={14}/>}</button><span>操作</span></div>
      {(reversed ? rows.slice(-5).reverse() : rows.slice(0,5)).map(row=>
        <button key={row.id} className="line member" onClick={()=>setDetail({type:key,id:row.id})}>
          <span className="person"><Pic src={sanitizeUrl(row.avatar)}/><span><strong>{row.name||'空白名片'}</strong></span></span>
          <span className="chan">{row.mainPlatform==='Twitch'?<i className="fa-brands fa-twitch"/>:<i className="fa-brands fa-youtube"/>}{row.mainPlatform||'YouTube'}</span>
          <span className="sent">{stamp(getAdminSortTime(row))}</span><span className="act">審核<ChevronRight size={14}/></span>
        </button>)}</> : rows.slice(0,5).map(row=>{
      const author=find(vtubers,row.userId);
      return <button key={row.id} className="row" onClick={()=>setDetail({type:key,id:row.id})}><Pic src={sanitizeUrl(author?.avatar)}/>
        <span className="subject"><strong>{row.title||row.message}</strong><small>{row.userName || author?.name || '使用者'} · {stamp(getAdminSortTime(row))}</small></span>
        <span className="act">查看<ChevronRight size={14}/></span></button>
    })}
  </section>
}
function Calendar({state,go,chosen,setChosen,add}){
  const {collabs,vtubers,sanitizeUrl,setDetail,activeTab}=state;
  const dates=Array.from({length:7},(_,i)=>moveDay(chosen,i-3));
  const events=collabs.map(item=>({...item,at:eventDate(item)})).filter(e=>!Number.isNaN(+e.at));
  const today=new Date();
  const selected=events.filter(e=>dayKey(e.at)===dayKey(chosen)).sort((a,b)=>a.at-b.at);
  const isToday=dayKey(chosen)===dayKey(today);
  const next=activeTab==='overview' && isToday && selected.length<3
    ? events.filter(e=>dayKey(e.at)>dayKey(chosen)).sort((a,b)=>a.at-b.at).slice(0,3-selected.length)
    : [];
  const visible=selected.concat(next);
  return <section className="box calendar">
    <div className="box-title"><h2><CalendarDays size={21}/>聯動時間表</h2>
      {activeTab==='overview'?<button className="jump" onClick={()=>go('collabs')}>查看全部<ChevronRight size={16}/></button>:<button className="jump" onClick={()=>setChosen(today)}>回到今天</button>}
    </div>
    <div className="cal-wrap">
      <div className="month"><b>{chosen.getFullYear()} 年 {chosen.getMonth()+1} 月</b>
        <div><button className="ib" aria-label="前一天" onClick={()=>setChosen(moveDay(chosen,-1))}><ChevronLeft size={17}/></button>
             <button className="ib" aria-label="後一天" onClick={()=>setChosen(moveDay(chosen,1))}><ChevronRight size={17}/></button></div>
      </div>
      <div className="week">{dates.map(day=>{
        const k=dayKey(day);
        return <button key={k} aria-label={k} aria-pressed={k===dayKey(chosen)} onClick={()=>setChosen(day)} className={(k===dayKey(chosen)?'selected ':'')+(events.some(e=>dayKey(e.at)===k)?'has-event':'')}>
          <small>{weekday(day)}</small><b>{day.getDate()}</b><i/></button>
      })}</div>
      <div className="cal-div"><b>{next.length?'近期':isToday?'今日':shortDay(chosen)+' '}聯動</b>{num(visible.length)}
        <button className="ib" aria-label="新增聯動" onClick={add}><Plus size={18}/></button></div>
      <div className="events">{visible.length===0 ? <Blank>當天沒有安排聯動</Blank> : visible.map(e=>{
        const author=find(vtubers,e.userId);
        return <button className="event-row" key={e.id} onClick={()=>setDetail({type:'collabs',id:e.id})}>
          <time>{next.length>0 && <small>{dayKey(e.at)===dayKey(today)?'今天':shortDay(e.at)}</small>}{asTime(e.at)}</time><Pic cls="thumb" src={sanitizeUrl(e.coverUrl||author?.banner||author?.avatar)}/>
          <span className="event-info"><Pill>{e.category}</Pill><strong>{e.title}</strong></span><ChevronRight size={16}/></button>
      })}</div>
    </div>
  </section>;
}


// This journal is deliberately ephemeral. It describes observed changes, not a server audit trail.
function useJournal(state) {
  const [rows,setRows]=useState([]);
  const previous=useRef(null);
  const {vtubers,articles,reports,collabs,updates,bulletins,rules,tips,defaultBulletinImages}=state;
  useEffect(()=>{
    const now={
      名片:vtubers,寶典文章:articles,功能回饋:reports,聯動時間表:collabs,公告:updates,招募:bulletins,
    };
    const old=previous.current;
    previous.current={now,rules,tips,defaultBulletinImages};
    if(!old)return;
    const changes=[];
    for(const [key,items] of Object.entries(now)){
      const prior=old.now[key];
      if(!prior?.length || !items || items===prior)continue;
      const byId=new Map(prior.map(r=>[r.id,r]));
      for(const r of items){
        const before=byId.get(r.id);
        byId.delete(r.id);
        if(!before)changes.push(key+'已新增');
        else if(before.isVerified!==r.isVerified && r.isVerified)changes.push('名片已通過審核');
        else if(before.verificationStatus!==r.verificationStatus && r.verificationStatus==='rejected')changes.push('名片已退回');
        else if(before.status!==r.status && r.status==='published')changes.push('寶典文章已發布');
        else if(before.status!==r.status && r.status==='resolved')changes.push('回饋已處理');
        else if(before!==r && ['status','name','title','description','updatedAt','isBlacklisted','content'].some(k=>before[k]!==r[k]))changes.push(key+'已更新');
      }
      if(byId.size)changes.push(key+'已移除 '+byId.size+' 筆');
    }
    if(old.rules && rules!==old.rules)changes.push('規範已更新');
    if(old.tips && tips!==old.tips)changes.push('小技巧已更新');
    if(old.defaultBulletinImages?.length && old.defaultBulletinImages.length!==defaultBulletinImages?.length)changes.push('預設圖片庫已更新');
    if(changes.length) setRows(before=>[{title:[...new Set(changes)].join('、'),time:asTime(new Date())},...before].slice(0,100));
  },[vtubers,articles,reports,collabs,updates,bulletins,rules,tips,defaultBulletinImages]);
  return rows;
}

export function AdminShell(state){
  const {activeTab,setActiveTab,memberTab,setMemberTab,setIsRejectedExpanded,
    pendingVtubers,verifiedVtubers,rejectedVtubers,blacklistedVtubers,
    articles,reports,sanitizeUrl,isVisible,detail,setDetail,onChooseDate,children}=state;
  const [drawer,setDrawer]=useState(false);
  const [chosen,setChosen]=useState(()=>new Date());
  const log=useJournal(state);
  const native=useRef(null);
  const today=new Date();
  const queues={vtubers:pendingVtubers,articles:(articles||[]).filter(r=>r.status==='pending'),feedback:reports.filter(r=>r.status!=='resolved')};
  const members={pending:['待審核',pendingVtubers],approved:['已上架',verifiedVtubers],returned:['已退回',rejectedVtubers],blocked:['黑名單',blacklistedVtubers]};
  const stats=[
    ['已上架名片',verifiedVtubers.length,'vtubers','approved'],
    ['待審核名片',pendingVtubers.length,'vtubers','pending'],
    ['待審核文章',queues.articles.length,'articles'],
    ['待處理回饋',queues.feedback.length,'feedback'],
  ];
  function go(tab,group='pending'){
    setDrawer(false);
    setDetail(null);
    if(tab==='vtubers'){setMemberTab(group);setIsRejectedExpanded(true)}
    setActiveTab(tab);
    window.scrollTo(0,0);
  }
  function add(){
    go('collabs');
    const start=moveDay(chosen,0);
    start.setHours(20,0,0,0);
    const upcoming=start>today ? start : new Date((Math.floor(+today/1800000)+1)*1800000);
    setChosen(upcoming);
    onChooseDate(dayKey(upcoming)+'T'+asTime(upcoming));
    requestAnimationFrame(()=>{
      const date=native.current?.querySelector('input[type=date]');
      date?.focus({preventScroll:true});
      date?.scrollIntoView({block:'center'});
    });
  }
  const navigation=<nav className="nav" aria-label="管理後台">
    {groups.map(([title,targets])=><section key={title}>
      <h3>{title}</h3>
      {targets.map(key=>{
        const [label,Icon]=menu[key];
        return <button type="button" onClick={()=>go(key)} key={key} className={activeTab===key?'active':''}><Icon size={19}/>{label}{num(queues[key]?.length)}</button>
      })}
    </section>)}
  </nav>;
  const calendar=<Calendar {...{state,go,chosen,setChosen,add}}/>;
  const overview=activeTab==='overview';
  const spotlight=verifiedVtubers.filter(row=>isVisible(row,null)).slice(0,5);
  return <div className="nx-admin">
    <div className="ax">
      <aside className="ax-rail">{navigation}</aside>
      <nav className="ax-quick" aria-label="後台常用功能">
        {Object.entries(shortcuts).map(([key,label])=>{
          const Icon=menu[key][1];
          return <button key={key} onClick={()=>go(key)} className={activeTab===key?'active':''}><Icon size={21}/>{label}</button>;
        })}
        <button onClick={()=>setDrawer(true)} className={!shortcuts[activeTab]?'active':''}><Menu size={21}/>更多</button>
      </nav>
      {drawer && <Dialog title="管理後台" drawer onClose={()=>setDrawer(false)}>{navigation}</Dialog>}
      {detail && <Details key={detail.type+detail.id} state={state} go={go}/>}
    </div>
    <div className="ax-body">
      <div className="ax">
        <div className="heading">
          <div><button className="ib ax-open" aria-label="開啟後台選單" onClick={()=>setDrawer(true)}><Menu size={22}/></button>
          <div className="ax-label"><h1>{menu[activeTab][0]}</h1>{overview && <span className="date">
            <CalendarDays size={16}/>{today.getFullYear()} 年 {today.getMonth()+1} 月 {today.getDate()} 日 <span>星期{weekday(today)}</span>
          </span>}</div></div>
          {overview && <button className="btn primary" onClick={()=>go('updates')}><Plus size={17}/>發布消息</button>}
          {!overview && <button className="jump" onClick={()=>go('overview')}><LayoutDashboard size={16}/>回到總覽</button>}
        </div>
        {overview && <>
          <div className="metrics">{stats.map(([label,n,k,group],i)=>
            <button key={label} className={'metric m'+i} onClick={()=>go(k,group)}>
              <span>{label}</span><strong>{n}</strong>
              <div aria-hidden="true" dangerouslySetInnerHTML={{__html:artwork(i)}}/>
            </button>)}</div>
          <div className="panels"><Queue state={state} queues={queues} go={go}/>{calendar}</div>
          {spotlight.length>0 && <section className="box public">
            <div className="box-title"><h2><IdCard size={21}/>公開名片</h2>
              <button className="jump" onClick={()=>go('vtubers','approved')}>查看全部<ChevronRight size={16}/></button>
            </div>
            <div className="strip">{spotlight.map(p=><button key={p.id} className="mini" onClick={()=>setDetail({type:'vtubers',id:p.id})}>
              <Pic src={sanitizeUrl(p.banner||p.avatar)} cls="banner"/>
              <span className="pubname"><Pic src={sanitizeUrl(p.avatar)}/><strong>{p.name}</strong></span>
            </button>)}</div>
          </section>}
        </>}
        {activeTab==='vtubers' && <div className="box tabs task-tabs ax-groups">{Object.entries(members).map(([key,[label,items]])=>
          <button key={key} onClick={()=>go('vtubers',key)} className={memberTab===key?'selected':''}>{label}{num(items.length)}</button>)}</div>}
        {activeTab==='history' && <section className="box"><div className="box-title"><h2><History size={20}/>本次後台的資料變動</h2>{num(log.length)}</div>
          <p className="intro">僅顯示這次進入後台後觀察到的清單變動。離開後台即清除。</p>
          {log.length ? log.map((r,i)=><div className="row log" key={i}><Clock3 size={17}/><strong>{r.title}</strong><time>{r.time}</time></div>):<Blank>還沒有變動紀錄</Blank>}
        </section>}
      </div>
      {!overview && activeTab!=='history' && <div ref={native} className={'ax-modules ax-'+activeTab}>
        {activeTab==='collabs' && <div className="ax">{calendar}</div>}
        {children}
      </div>}
    </div>
  </div>
}

// Vector artwork for the four clickable summary tiles.
function artwork(n){
 const [hi,mid,dark,pale] = [
  ['#d8c6ff','#9969fb','#5931b9','#fff1ff'],
  ['#ffda9a','#ff9d4d','#a74820','#fff9ea'],
  ['#a7d9ff','#579cff','#3444bd','#edf6ff'],
  ['#a1fff1','#28cebc','#127c91','#effffb']
 ][n];
 const grad=(id,a,b,c)=>`<linearGradient id="${id}${n}" x1="0" y1="0" x2=".66" y2="1"><stop stop-color="${a}"/><stop offset=".57" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
 const fill='url(#face'+n+')', edge='url(#edge'+n+')', paper='url(#paper'+n+')';
 const star=(x,y,s)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q.9 -1 6 0Q.9 1 0 7Q-.9 1 -6 0Q-.9 -1 0 -7Z" fill="${hi}"/>`;
 const shapes=[
  `<g transform="rotate(12 64 45)"><rect x="37" y="21" width="66" height="48" rx="8" fill="${edge}" stroke="${mid}"/><rect x="38" y="23" width="63" height="43" rx="7" fill="${dark}" opacity=".45"/></g>
   <g transform="translate(23 32) rotate(-11 34 23)"><rect y="3" width="68" height="46" rx="8" fill="${edge}"/><rect width="68" height="46" rx="8" stroke="${hi}" fill="${fill}"/>
   <circle cx="19" cy="17" r="7" fill="${paper}"/><path d="M8 34a11 9 0 0 1 22 0Q30 37 27 37H11Q8 37 8 34" fill="${paper}"/><path d="M37 17h21M37 25h13" stroke="${pale}" stroke-width="4" stroke-linecap="round"/><path fill="#fff" opacity=".14" d="M0 31 48 0H8Q0 0 0 8Z"/></g>`,
  `<g transform="rotate(-12 62 50)"><rect x="31" y="18" width="51" height="64" rx="8" fill="${edge}"/><rect x="29" y="16" width="50" height="63" rx="8" fill="${fill}" stroke="${hi}"/><rect x="35" y="22" width="38" height="51" fill="${paper}" rx="5"/><path d="M43 37h20M43 46h14M43 55h19" stroke="${mid}" stroke-width="3.8" stroke-linecap="round"/><rect x="42" y="13" width="24" height="12" rx="5" fill="${edge}" stroke="${hi}"/><path d="M48 18h12" stroke="${hi}" stroke-width="3" stroke-linecap="round"/></g>
   <circle cx="80" cy="64" r="19" fill="${edge}"/><circle cx="79" cy="61" r="18.5" stroke="${hi}" stroke-width="2" fill="${fill}"/><path d="M79 51v10l6 4" stroke="white" stroke-linecap="round" stroke-width="4" fill="none"/>`,
  `<g transform="rotate(11 63 53) skewY(-6) translate(0 7)"><path d="M36 21L72 13Q79 12 83 18L99 63Q101 69 94 72L52 84Q42 85 39 76L26 32Z" fill="${edge}"/>
   <path d="M35 24L76 15 92 65 51 78Q45 80 43 73Z" fill="${paper}"/><path d="M50 71 90 60" stroke="${hi}" stroke-width="2"/>
   <path d="M34 22 76 12Q80 11 82 16L96 54Q98 58 93 60L48 72Q41 73 43 80L25 36Q22 26 34 22Z" fill="${fill}" stroke="${hi}"/>
   <path d="M33 24 49 71 46 72 29 26Z" fill="${dark}" opacity=".36"/><path d="M45 32 73 25M49 40l17-4" stroke="${paper}" stroke-width="4" stroke-linecap="round"/>
   <path d="M70 65L82 62 87 78 80 76 76 81Z" fill="${pale}"/></g>`,
  `<g transform="rotate(8 76 60)"><path d="M46 49Q46 37 60 37H87Q101 37 101 52V63Q101 73 91 75L92 85 77 76H59Q46 76 46 62Z" fill="${edge}" stroke="${mid}"/></g>
   <g transform="rotate(-8 57 44)"><path d="M22 38Q22 22 39 22H70Q88 22 88 39V51Q88 68 70 68H51L34 79 35 66Q22 63 22 50Z" fill="${edge}"/>
   <path d="M21 35Q21 19 38 19H69Q86 19 86 36V47Q86 64 69 64H50L33 75 34 62Q21 59 21 46Z" stroke="${hi}" fill="${fill}"/>
   <g fill="${pale}"><circle cx="39" cy="42" r="4.4"/><circle cx="53.5" cy="42" r="4.4"/><circle cx="68" cy="42" r="4.4"/></g></g>`][n];
 return `<svg class="art" viewBox="0 0 122 100" aria-hidden="true"><defs>${grad('face',hi,mid,mid)}${grad('edge',mid,dark,dark)}${grad('paper','#fff',pale,hi)}</defs>
 <g fill="${mid}"><circle cx="107" cy="52" r="2.4"/><circle cx="28" cy="83" r="1.8"/><circle cx="11" cy="40" r="1.5"/></g>
 ${star(22,21,.85)}${star(96,18,.53)}${star(105,76,.66)}${star(14,67,.45)}${shapes}</svg>`
}
