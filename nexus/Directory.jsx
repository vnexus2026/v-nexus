import React,{useState,useEffect,useRef} from 'react';
import {Search, SlidersHorizontal, Check, Clock3, X, ArrowRight, Plus, Heart, MessageCircle, BadgeCheck, CalendarDays, Shuffle, Dices, Lightbulb, ShieldAlert, MonitorPlay, Headphones, BookOpen, Radio, Send, Timer, Users, IdCard, ChevronDown, FileText, Copy, Presentation} from 'lucide-react';
import {activity,Radar} from './Home.jsx';
import {sceneFor,clockText} from './Squad.jsx';
import {useFavorites} from './favorites.js';
import {PageLink} from './PageLink.jsx';
import mark from './mark.svg';
import './directory.css';

export const cardCode=id=>{
 if(!id)return '#VN-0000';
 const num=String(id).match(/^card-(\d+)$/);
 const hash=Array.from(String(id)).reduce((h,c)=>(Math.imul(h,31)+c.codePointAt(0))>>>0,7);
 return '#VN-'+String(num?1+Number(num[1]):100+(hash%9900)).padStart(4,'0');
};
const tagsFor=v=>[...new Set([...(v.collabTypes||[]),...(v.tags||[]),...(v.creatorRoles||[])])].filter(Boolean);
const games=['全部類型','FPS 競技','Minecraft','派對合作','歌回','雜談','企劃'];
const periods=['全部時段','上午','下午','晚間','深夜'];
export function byGame(v,key){
 if(!key)return true;
 return tagsFor(v).some(tag=>key===1?sceneFor(tag)==='fps':key===3?/派對|合作|雙人|桌遊|恐怖|解謎|多人|Steam|共鬥/.test(tag):tag.includes(games[key]));
}
export function byPeriod(v,key){
 if(!key || v.isScheduleAnytime)return true;
 const [l,r]=[[],[6,12],[12,18],[18,24],[0,6]][key];
 const hour=str=>{const [h,m]=String(str).split(':').map(Number);return h+(m||0)/60};
 const matches=(v.scheduleSlots||[]).some(slot=>{
  const a=hour(slot.start),b=hour(slot.end);
  if(v.isScheduleExcept)return a<=l&&b>=r;
  return a>=b ? a<r||b>l : a<r&&b>l;
 });
 return v.isScheduleExcept?!matches:matches;
}
export function PageHeading({en,title,children}){
 return <div className="nx-pagehead"><div><div className="nx-cap"><i/>{en}</div><h1>{title}</h1></div>
 <div className="nx-actions">{children}</div></div>
}
function Tags({v}){return <div className="nx-tags">{tagsFor(v).slice(0,4).map(t=><span key={t}>{t}</span>)}</div>}
export function CreatorCard({v,open,invite,schedule,self=false,preview=false,online=false,reason}){
 const {saved,toggle}=useFavorites();
 const status=activity(v);
 const color=status==='live'?'live':status==='story'?'story':'ready';
 const id=cardCode(v.id);
 const name=v.name||'你的頻道名稱';
 return <article className={'nx-creator '+color+(preview?' preview':'')}>
   <div className="nx-portrait">
    <img src={v.banner||v.avatar||mark} alt="" loading="lazy"/>
    <span className="nx-num">{id}</span>
    {preview?<span className="nx-portrait-main"><img src={v.avatar||mark} alt=""/></span>
     :<button className="nx-portrait-main" aria-label={'查看 '+name+' 的名片'} onClick={()=>open(v)}><img src={v.avatar||mark} alt=""/></button>}
    <small>{v.mainPlatform||'YouTube'}</small>
   </div>
   <div className="nx-fields">
    <div className="nx-idline">{status==='live'?<span className="nx-onair"><Radio size={12}/>直播中</span>:<span><i/>{status==='story'?'24H 動態':online?'在線':v.agency||'個人勢'}</span>}
      {!preview&&<button aria-pressed={saved.has(v.id)} onClick={()=>toggle(v.id)} aria-label={'收藏'+name}><Heart size={18} fill={saved.has(v.id)?'currentColor':'none'}/></button>}
    </div>
    <h2>{name}{v.isVerified&&<BadgeCheck size={17}/>}</h2>
    <p>{status!=='ready'?v.statusMessage.replace(/^🔴\s*/,''):v.description||'尚未填寫自我介紹'}</p>
    <Tags v={v}/>
    <div className="nx-time"><Clock3 size={14}/><span title={schedule}>{schedule}</span></div>
    {v.compatibilityScore!=null && !self && <small title={reason}>契合度 {v.compatibilityScore}% {reason}</small>}
    {!preview&&<div className="nx-actions">
     <button onClick={()=>open(v)} className="nx-btn wire"><IdCard/>{self?'查看名片':'交換名片'}</button>
     {!self&&<PageLink className="nx-btn mint" to={'messages/'+v.id+'/invite'} onClick={()=>invite(v)}><Send/>邀約聯動</PageLink>}
    </div>}
   </div>
 </article>
}
export function PartnerHead({game,setGame,period,setPeriod,query,setQuery,sort,setSort,match,shuffle,tips,blocked,more,showMore,amount,clear,user,categories,children}){
 const tabs=(items,current,setter)=><div className="nx-tabs">{items.map((name,i)=><button key={name} aria-pressed={current===i} onClick={()=>setter(i)}>{name}</button>)}</div>;
 return <>
 <PageHeading en="PARTNER DIRECTORY" title="尋找夥伴">
   <button className="nx-btn wire" onClick={shuffle}><Shuffle/>重新洗牌</button>
   <button className="nx-btn mint" onClick={match}><Dices/>隨機配對</button>
 </PageHeading>
 <div className="nx-searchline">
  <label><Search size={20}/><input type="search" aria-label="搜尋夥伴" placeholder={categories?"搜尋名稱、編號、簡介或標籤":"搜尋名稱、編號、遊戲或標籤"} value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <button className="nx-btn wire" aria-expanded={more} onClick={()=>showMore(!more)}><SlidersHorizontal/>進階篩選</button>
  <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="名片排序">
   {categories?<><option value="newest">最近更新</option><option value="random">隨機排列</option><option value="name">依名稱</option></>:<>{user&&<option value="compatibility">最契合夥伴</option>}<option value="newest">最近動態</option><option value="random">隨機排列</option><option value="likes">最多推薦</option><option value="subscribers">最多訂閱</option></>}
  </select>
 </div>
 <div className="nx-gameline">{tabs(categories||games,game,setGame)}{tabs(periods,period,setPeriod)}</div>
 {more&&<aside className="nx-advanced">{children}</aside>}
 <div className="nx-resultline"><p><b>{amount}</b> 張名片</p><button onClick={clear}>清除篩選</button>
 <PageLink to="guide" onClick={tips}><Lightbulb/>邀約小技巧</PageLink>{blocked&&<button onClick={blocked}><ShieldAlert/>黑名單</button>}</div>
 </>
}

export function CardDrawer({v,close,open,invite,chat,history,schedule,user,online,navigateOnAction=false}){
 const modal=useRef(null);
 const {saved,toggle}=useFavorites();
 useEffect(()=>{
  const dialog=modal.current;dialog.showModal();
  return()=>dialog.close()
 },[]);
 const choose=fn=>()=>{if(!navigateOnAction)close();fn(v)};
 const self=user?.uid===v.id;
 const status=activity(v);
 return <dialog className="nx-drawer" ref={modal} onCancel={close} onClick={e=>{if(e.target===modal.current)close()}} aria-label={v.name+' 的角色名片'}>
 <section>
  <div className="nx-dcover"><img src={v.banner||v.avatar||mark} alt=""/><button aria-label="關閉名片" onClick={close}><X/></button></div>
  <div className="nx-dbody">
   <div className="nx-dface"><img src={v.avatar||mark} alt="" className="clip-cut"/><b className="nx-num">{cardCode(v.id)}</b>
    <button onClick={()=>toggle(v.id)} aria-pressed={saved.has(v.id)}><Heart size={18} fill={saved.has(v.id)?'currentColor':'none'}/>{saved.has(v.id)?'已收藏':'收藏'}</button>
   </div>
   <h2>{v.name}{v.isVerified&&<BadgeCheck size={20}/>}</h2>
   <p>{[v.agency,v.mainPlatform,v.zodiacSign,online?'在線':''].filter(Boolean).join('　·　')}</p>
   {status!=='ready'&&<div className={'nx-quote '+status}>{v.statusMessage}</div>}
   <Tags v={v}/><p className="nx-desc">{v.description}</p>
   <div className="nx-time"><Clock3 size={16}/>{schedule}</div>
   {!self&&<div className="nx-actions"><PageLink to={'messages/'+v.id} className="nx-btn wire" onClick={choose(chat)}><MessageCircle/>私訊聊聊</PageLink>
    <PageLink to={'messages/'+v.id+'/invite'} className="nx-btn mint" onClick={choose(invite)}><Send/>邀約聯動</PageLink></div>}
   <h3><CalendarDays size={18}/>近期開團紀錄</h3>
   {history.length?history.map(t=><div className="nx-record" key={t.id}><small className="nx-num">{clockText(t.collabTime||t.startTimestamp)}</small><p>{t.content||t.title}</p></div>):<p>目前沒有公開的招募或聯動行程。</p>}
   <PageLink to={'profile/'+v.id} className="nx-link" onClick={()=>open(v)}>前往完整公開名片 <ArrowRight size={16}/></PageLink>
  </div>
 </section>
 </dialog>
}

export function StoryHeader({profiles,open,compose,stories,seen}){
 return <>
 <div className="nx-wide"><PageHeading en="LIVE RADAR" title="24H 動態牆"><button className="nx-btn red" onClick={compose}><Plus/>發布即時狀態</button></PageHeading></div>
 <Radar {...{profiles,open,compose,stories,seen}} wall/>
 <div className="nx-legend"><span>直播中</span><span>24H 限動</span><span>可約聯動</span></div>
 </>
}
export function Remaining({story}){
 const end=Number(story.statusMessageUpdatedAt)+(String(story.statusMessage||'').includes('🔴')?3:24)*3600000;
 const [now,tick]=useState(Date.now);
 useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),1000);return()=>clearInterval(timer)},[]);
 const left=Math.max(0,Math.floor((end-now)/1000));
 return <time className="nx-left nx-num" title="距動態到期時間"><Timer size={13}/>{[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(s=>String(s).padStart(2,'0')).join(':')}</time>
}

const equipment=['錄一段 30 秒測試，回放人聲與遊戲音量。','檢查各台語音與監聽，避免收音重複。','測試 OBS 場景切換，關閉私人訊息通知。','確認直播延遲、封面與待機室連結。'];
const template='你好，我是［頻道名稱］，想委託［作品類型］，預計用於［用途／平台］。希望在［日期］前交件，預算約 NT$［金額］。想請你確認檔期、可修改次數、交付格式與商用授權範圍，謝謝！';
export function Guide({all}){
 const [copied,setCopied]=useState(false);
 const text=useRef(null);
 async function copy(){
  try{await navigator.clipboard.writeText(template);setCopied(true)}
  catch{const r=document.createRange();r.selectNodeContents(text.current);window.getSelection().removeAllRanges();window.getSelection().addRange(r);setCopied(document.execCommand('copy'))}
 }
 return <section className="nx-guide">
  <div className="nx-head"><h2><BookOpen/>VTuber 實況聯動寶典</h2>{all&&<button className="nx-link" onClick={all}>文章列表 <ArrowRight size={14}/></button>}</div>
  <div className="nx-guides">
    <details><summary><Headphones/>設備測試清單<ChevronDown/></summary>{equipment.map(t=><label key={t}><input type="checkbox"/>{t}</label>)}</details>
    <details><summary><Users/>跨台禮儀<ChevronDown/></summary>
     <p>邀請前先說明主題、預計時長與參與者。各台一起確認哪些內容能剪輯，約好是否開放觀眾加入。</p>
     <p>直播時依各台規範管理聊天室。結束後整理夥伴連結，發布精華前再確認一次授權。</p></details>
    <details><summary><FileText/>委託溝通範本<ChevronDown/></summary><p ref={text}>{template}</p>
     <button className="nx-link" onClick={copy}>{copied?<Check/>:<Copy/>}{copied?'已複製':'複製範本'}</button></details>
  </div>
 </section>
}
export function ProfilePreview({profile,v,format}){
 const card={...v,...profile,id:v?.id||profile.id,isVerified:!!v?.isVerified};
 return <aside className="nx-preview">
  <div className="nx-head"><h2><IdCard/>即時名片預覽</h2></div>
  <CreatorCard preview v={card} schedule={format(card)} self/>
  <div className="nx-pcheck"><h3>送審前確認</h3>
   {[[card.name&&card.avatar,'顯示名稱與角色頭像'],[card.youtubeUrl||card.twitchUrl||card.creatorPortfolioUrl,'頻道或作品集連結'],[card.isScheduleAnytime||card.scheduleSlots?.length||card.isScheduleCustom,'可聯動時段'],[card.publicEmailVerified,'信箱驗證']].map(([ok,t])=><p key={t}>{ok?<Check size={16}/>:<span/>}{t}</p>)}
  </div>
 </aside>
}

export function Bounty({r,author,applicants,styles,open,actions,deadline}){
 const price=String(r.budgetRange||'歡迎私訊報價');
 const Icon=r.requestType==='建模'?Presentation:r.requestType==='剪輯'?MonitorPlay:FileText;
 return <article className="nx-offer">
  <div className="nx-offer-info">
   <div className="nx-line"><span><Icon size={15}/>{r.requestType}</span>
    <button onClick={()=>author&&open(author)}>{author&&<img src={author.avatar||mark} alt=""/>}{author?.name||'匿名創作者'}</button></div>
   <h3>{r.title}</h3><p>{r.description}</p>
   <div className="nx-tags">{styles.map(t=><span key={t}>{t}</span>)}</div>
  </div>
  <div className="nx-price"><b className="nx-num">{/^\d/.test(price)?'NT$ ':''}{price}</b><span>希望完成　{deadline||'可討論'}</span>
   <div>{applicants.map(a=><button key={a.id} onClick={()=>open(a)} title={a.name}><img src={a.avatar||mark} alt={a.name}/></button>)}{r.applicants?.length||0} / 5 人提案</div></div>
  <div className="nx-offer-actions">{actions}</div>
 </article>
}
export function CommissionHead({board,go,add}){
 return <PageHeading en={board?'COMMISSION BOARD':'CREATOR MARKET'} title={board?'委託佈告欄':'技術創作者專區'}>
  <PageLink to={board?'commissions':'commission-board'} className="nx-btn wire" onClick={go}>{board?'瀏覽技術專區':'瀏覽委託需求'}<ChevronDown/></PageLink>
  <button className="nx-btn red" onClick={add}><Plus/>{board?'發布委託需求':'登錄接案資訊'}</button>
 </PageHeading>
}
export function EditorHeader({completion,steps,setStep,active}){
 return <div className="nx-stepper">
  <div><b>名片認證</b><small>完成度 <strong className="nx-num">{completion}%</strong></small></div>
  <div className="nx-completion"><i style={{width:completion+'%'}}/></div>
  <div className="nx-stepgrid">{steps.map(({label,id},i)=><button key={id} type="button" aria-current={i===active?'step':undefined} onClick={()=>setStep(i)}>
   <b className="nx-num">0{i+1}</b>{label}</button>)}</div>
 </div>
}
