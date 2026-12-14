import React,{useState,useEffect,useRef} from 'react';
import {Search, ChevronDown, UserRound, UsersRound, House, Megaphone, Palette, MessagesSquare, BookOpen, CalendarDays, TriangleAlert, ArrowUpRight, Eye, Shuffle, LogOut, IdCard, ShieldCheck, Bell, ClipboardList, MessageCircle, Heart, X, RotateCcw, Trash2, LogIn, Shield, PenLine, Inbox, Lightbulb, Menu, SquareUserRound} from 'lucide-react';
import mark from './mark.svg';
import {useFavorites,saveDraft} from './favorites.js';
import './shell.css';

const native=__VN_NATIVE_BETA__;
const demo=!native&&import.meta.env.MODE==='sandbox';
const roles={member:'認證會員',newbie:'新會員',guest:'訪客',admin:'管理員'};
const routes=[
 ['home','大廳總覽',House],['grid','尋找夥伴',UsersRound],['status_wall','24H 動態牆',MessagesSquare],
 ['bulletin','揪團佈告欄',Megaphone],['commission-board','委託佈告欄',ClipboardList],['articles','VTuber 寶典',BookOpen],
];
const moreLinks=[['commissions','技術創作者專區',Palette],['collabs','聯動時間表',CalendarDays]];
if(!native) moreLinks.push(['match','隨機與星座配對',Shuffle],['blacklist','黑名單說明',TriangleAlert]);
export function Favorite({profile}) {
 const {saved,toggle}=useFavorites();
 return <button type="button" className="ns-heart" aria-label={(saved.has(profile.id)?'取消收藏':'收藏')+profile.name}
  aria-pressed={saved.has(profile.id)} onClick={e=>{e.stopPropagation();toggle(profile.id)}}><Heart size={18} fill={saved.has(profile.id)?'currentColor':'none'}/></button>
}
function Sheet({title,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{const d=ref.current;d.showModal();return()=>d.close()},[]);
 return <dialog className="ns-sheet" ref={ref} aria-label={title} onCancel={onClose}
  onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div><div className="ns-head"><h2>{title}</h2><button onClick={onClose} aria-label="關閉"><X size={20}/></button></div>{children}</div>
  </dialog>
}
export function Header({user,isAdmin,isVerifiedUser,view,navigate,login,other,logout,showToast,notifications,updates,rules,tips,
 profiles,openCard,chat,invite,adminCount,clearBell,bolts,unread}) {
 const [panel,setPanel]=useState(''),[term,setTerm]=useState('');
 const {saved,drafts}=useFavorites();
 const root=useRef(null);
 const admin=view==='admin'&&isAdmin;
 const close=()=>setPanel('');
 const switchTo=(key)=>{clearBell();setPanel(x=>x===key?'':key);setTerm('')};
 useEffect(()=>{
  const outside=e=>{if(!root.current?.contains(e.target))close()};
  const keys=e=>{if(e.key==='Escape')close();if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')&&!e.target.closest('input,textarea,select')){e.preventDefault();switchTo('search')}};
  const ext=()=>showToast('外部連結僅供示範，沒有離開預覽。');
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',keys);
  window.addEventListener('vn-external',ext);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',keys);window.removeEventListener('vn-external',ext)};
 },[]);
 useEffect(close,[view,user?.uid]);
 const go=(key)=>{
   close();clearBell();
   if(!native&&key==='articles'&&!isVerifiedUser){
     showToast('請先認證名片解鎖寶典');navigate('dashboard');return
   }
   if((key==='inbox'||key==='dashboard')&&!user){if(native){navigate(key);login();return;}login().then(ok=>{if(ok)navigate(key)});return}
   navigate(key);
 };
 const menuBtn=(label,Icon,fn,count,cls='')=><button type="button" className={cls} key={label} onClick={()=>{close();clearBell();fn()}}>
   <Icon size={18}/>{label}{count>0&&<b>{count}</b>}</button>;
 const menuRoutes=items=>items.map(([k,t,I])=>menuBtn(t,I,()=>go(k)));
 const helpLinks=<>{!native&&<>{menuBtn('最新消息',Bell,updates)}{menuBtn('聯動規範',Shield,rules)}</>}{menuBtn('聯動小技巧',Lightbulb,tips)}</>;
 const navRows=routes.map(([k,t,I])=><button key={k} type="button" data-route={k} aria-current={view===k||view==='commissions'&&k==='commission-board'||view==='profile'&&k==='grid'?'page':undefined}
   onClick={()=>go(k)}><I size={21}/><span>{t}</span></button>);
 const role=demo?window.__VN_ROLE__:null;
 const choices=panel==='drafts'||panel==='saved'||panel==='search'?profiles.filter(v=> panel==='saved'?saved.has(v.id):panel==='drafts'?drafts[v.id]:
  [v.name,v.agency,v.description,v.mainPlatform,...(v.collabTypes||[]),...(v.creatorRoles||[]),...(v.tags||[])].join(' ').toLowerCase().includes(term.trim().toLowerCase())):[];
 const list=panel==='drafts'||panel==='saved'||panel==='search';
 return <>
 <header ref={root} className={'ns-top'+(admin?' ns-staff':'')}>
 <div className="ns-wrap">
  <button className="ns-brand" onClick={()=>go('home')} aria-label="V-Nexus 首頁"><img src={mark} alt=""/>V-NEXUS</button>
  {admin?<><span className="ns-title">管理後台</span><button className="ns-front" onClick={()=>go('home')}>回到前台<ArrowUpRight size={16}/></button></>:
    <nav className="ns-desktop" aria-label="網站導覽">{navRows}

    </nav>}
  <div className="ns-buttons">
   {demo&&<button className="ns-mode" aria-label="預覽身分與設定" onClick={()=>switchTo('roles')}><Eye size={14}/>預覽</button>}
   {!admin&&<button aria-label="搜尋名片" className="ns-ico" onClick={()=>switchTo('search')}><Search size={21}/></button>}
   {user?<div className="ns-bell" onClick={close}>{notifications}</div>:<button className="ns-login" title="Google 登入" onClick={login}><span>Google</span> 登入</button>}
   {!admin&&<button className="nx-btn red ns-create" onClick={()=>go('dashboard')}><SquareUserRound size={17}/>{(native?user?.hasCard:isVerifiedUser)?'管理名片':'建立角色名片'}</button>}
   {!admin&&<button type="button" aria-label="網站導覽" aria-expanded={panel==='more'} className="ns-hamb" onClick={()=>switchTo('more')}>{panel==='more'?<X/>:<Menu/>}</button>}
   <button type="button" className="ns-account" aria-label="個人選單" onClick={()=>switchTo('user')} aria-expanded={panel==='user'}>
     <span className="ns-avatar">{admin?<ShieldCheck size={21}/>:user?.photoURL?<img src={user.photoURL} alt=""/>:<UserRound size={19}/>}</span>
     {admin&&<span className="ns-admin-name">管理員</span>}<ChevronDown size={15}/>
   </button>
  </div>
  {(panel==='more'||panel==='user')&&<div className={'ns-menu ns-menu-'+panel}>
    {panel==='user'&&<>
     <div className="ns-name">{user?.displayName||'訪客'}<small>{native?'Staging 測試站':demo?'本機模擬':isVerifiedUser?'已認證':''}</small></div>
     {user?<>{menuBtn('管理名片與招募',IdCard,()=>go('dashboard'))}
      {menuBtn('我的信箱',Inbox,()=>go('inbox'),unread)}{menuBtn('私訊列表',MessageCircle,chat,bolts?1:0)}</>:menuBtn('Google 登入',LogIn,login)}
     {menuBtn('我的收藏',Heart,()=>switchTo('saved'),saved.size)}
     {!native&&user&&menuBtn('邀約草稿',PenLine,()=>switchTo('drafts'),Object.keys(drafts).length)}
     {isAdmin&&menuBtn('管理後台',ShieldCheck,()=>go('admin'),adminCount)}
     {demo&&!isAdmin&&menuBtn('後台預覽',ShieldCheck,()=>window.__VN_SWITCH__('admin'))}
     <div className="ns-mobile-links"><hr/>{menuRoutes(moreLinks)}
       {helpLinks}</div>
     <hr/>{menuBtn('切換帳號',UsersRound,other)}
     {user&&menuBtn('登出',LogOut,logout)}
    </>}
    {panel==='more'&&<><nav className="ns-short">{menuRoutes(routes)}{menuBtn(user?'管理名片':'建立角色名片',IdCard,()=>go('dashboard'))}<hr/></nav>{menuRoutes(moreLinks)}<hr/>{helpLinks}</>}
  </div>}
  {demo&&panel==='roles'&&<div className="ns-menu ns-menu-roles">
    <div className="ns-name">切換預覽身分</div><p>公開名片搭配模擬活動。所有操作只在這個分頁生效，不會寄信或通知會員。請勿填入真實個資。</p>
    {Object.entries(roles).map(([id,title],i)=>menuBtn(title,[IdCard,UserRound,Eye,ShieldCheck][i],()=>window.__VN_SWITCH__(id),0,id===role?'ns-chosen':''))}
    <hr/>{menuBtn('重設預覽',RotateCcw,window.__VN_RESET__)}
  </div>}
  {list&&<Sheet title={{saved:'我的收藏',search:'搜尋名片',drafts:'邀約草稿'}[panel]} onClose={close}>
    {panel==='search'&&<label><Search size={18}/><input autoFocus type="search" aria-label="輸入搜尋內容" placeholder="輸入名字、標籤或創作類型" value={term} onChange={e=>setTerm(e.target.value)}/></label>}
    <div className="ns-results">
    {(panel==='search'?choices.slice(0,80):choices).map(v=><div key={v.id}>
     <button onClick={()=>{close();panel==='drafts'?invite(v):openCard(v)}}><img src={v.avatar||mark} alt=""/><span><strong>{v.name}</strong><small>{panel==='drafts'?drafts[v.id]:[v.mainPlatform,v.agency].filter(Boolean).join(' · ')}</small></span></button>
     {panel==='drafts'?<button aria-label="刪除草稿" onClick={()=>saveDraft(v.id,'')}><Trash2 size={17}/></button>:<Favorite profile={v}/>}
    </div>)}
    {!choices.length&&<p>{{saved:'還沒有收藏名片',drafts:'沒有邀約草稿',search:'找不到相符的名片'}[panel]}</p>}
    {panel==='search'&&choices.length>80&&<p>請輸入更多關鍵字縮小範圍。</p>}
    </div></Sheet>}
  </div>
 </header>

 {(view==='admin'&&!isAdmin&&(!native||user)||view==='inbox'&&!user&&!native)&&<div className="ns-locked"><Shield size={30}/><h2>{view==='admin'?'需要管理員權限':'請先登入以查看信箱'}</h2><button onClick={user?()=>go('home'):login}>{user?'回首頁':'登入'}</button></div>}
 </>;
}
