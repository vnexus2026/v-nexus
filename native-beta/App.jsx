import React,{useState, useEffect, useLayoutEffect, useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import {Bell, MessageCircle} from 'lucide-react';
import {HeroHome,activity} from '../nexus/Home.jsx';
import {Guide,CardDrawer} from '../nexus/Directory.jsx';
import {Header} from '../nexus/Header.jsx';
import {PageLink} from '../nexus/PageLink.jsx';
import {hrefFor, pageTitle, resolveLocation} from './routes.mjs';
import {setLocalOwner} from '../nexus/favorites.js';
import '../nexus/theme.css';
import {Session, useLive, ms, profile, schedule, currentReview} from './shared.jsx';
import {Dashboard, Directory, initialFilters, PublicCard, Reviews, Stories, StoryEditor} from './Members.jsx';
import {Board,board,market,Listing,squad,PostEditor,Calendar} from './Boards.jsx';
import {Inbox,Messages,useNotices} from './Inbox.jsx';
import './native.css';

const readRoute=()=>({...resolveLocation(location),peek:history.state?.card});
function useNavigation() {
  const [route,set]=useState(readRoute);
  const [editor,edit]=useState(null);
  useLayoutEffect(()=>{
    if (route.path && (route.legacy || route.path!==location.pathname)) {
      history.replaceState(history.state,'',route.path+location.search+(route.legacy?'':location.hash));
    }
    document.title=pageTitle(route.view);
    for (const tag of document.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]')) {
      tag.content=document.title;
    }
  },[route]);
  useEffect(()=>{
    const sync=()=>{set(readRoute());edit(null);};
    window.addEventListener('popstate',sync);
    window.addEventListener('hashchange',sync);
    return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync);};
  },[]);
  function go(key) {
    const url=hrefFor(key,location.search);
    const state={fromDirectory:route.view==='grid'&&key.startsWith('profile/')};
    if (history.state?.card) history.replaceState(state,'',url);
    else if (url!==location.pathname+location.search+location.hash) history.pushState(state,'',url);
    set(readRoute());
    edit(null);
    window.scrollTo(0,0);
  }
  function open(v) {
    if (!v) return;
    history.pushState({card:v.id},'',location.href);
    set(readRoute());
  }
  return {route,go,open,editor,edit};
}

function Site({auth,account,clearSession}) {
  const {uid,api,initialCard}=account;
  const {route:{view,id,invite:inviting,peek},go,open,editor,edit}=useNavigation();
  const [note,toast]=useState('');
  useEffect(()=>toast(''),[view]);
  const [problem,setProblem]=useState('');
  const [filters,setFilters]=useState(initialFilters);
  const [,tick]=useState(0);
  const now=Date.now();
  useEffect(()=>{
    if (!note) return;
    const timer=setTimeout(()=>toast(''),3600);
    return ()=>clearTimeout(timer);
  },[note]);
  const report=useCallback((e,key)=>{
    if (e.code==='permission-denied' && ['own','cards'].includes(key)) {
      clearSession();
      return;
    }
    setProblem('部分測試資料無法讀取，請檢查測試站權限、索引或連線，重新登入後再試。');
  },[clearSession]);
  const own=useLive(api,'own',initialCard,report);
  const cards=useLive(api,'cards',[],report);
  const story=useLive(api,'story',null,report);
  const feed=useLive(api,'stories',[],report);
  const review=useLive(api,'review',null,report);
  const badges=useLive(api,'approved',[],report);
  const role=useLive(api,'role',null,report);
  const admin=role?.enabled===true;
  const pending=useLive(api,admin?'pending':null,[],report);
  const posts=useLive(api,board,[],report);
  const offers=useLive(api,market,[],report);
  const myPosts=useLive(api,board+'Mine',[],report);
  const myOffers=useLive(api,market+'Mine',[],report);
  const threads=useLive(api,'threads',[],report);

  const members=new Map(cards.map(v=>[v.id,v]));
  if (own) members.set(uid,own);
  let nextExpiry=Infinity;
  const profiles=[...members.values()].map(card=>{
    const item=card.id===uid?story:feed.find(s=>s.id===card.id);
    const expiry=item ? ms(item.updatedAt)+(item.text.includes('🔴')?3:24)*3600000 : 0;
    if (expiry>now) nextExpiry=Math.min(nextExpiry,expiry);
    return profile(card,card.id===uid?review:badges.find(b=>b.id===card.id),expiry>now?item:null);
  });
  useEffect(()=>{
    if (!Number.isFinite(nextExpiry)) return;
    const timer=setTimeout(()=>tick(n=>n+1),Math.max(0,nextExpiry-Date.now())+1);
    return ()=>clearTimeout(timer);
  },[nextExpiry]);
  const byId=new Map(profiles.map(v=>[v.id,v]));
  const stories=profiles.filter(v=>activity(v)!=='ready').sort((a,b)=>b.statusMessageUpdatedAt-a.statusMessageUpdatedAt);
  const notices=useNotices({api,uid,threads,review:currentReview(own,review)?review:null,
    posts:{[board]:myPosts,[market]:myOffers},report,byId});
  const unread=notices.filter(n=>n.unread).length;
  const user=uid?{uid,displayName:own?.displayName||'測試帳號',hasCard:Boolean(own)}:null;
  const login=async(change=false)=>{
    if (!auth) {toast('正在連接測試站。');return false;}
    try {await auth.login(change);return true;}
    catch {toast('登入未完成，請允許登入彈窗後重試。');return false;}
  };
  const requestCard=()=>{
    if (!api) {go('dashboard');return false;}
    if (!own) {go('dashboard');toast('請先建立測試名片。');return false;}
    return true;
  };
  const compose=()=>{if(requestCard()) edit({group:'story'});};
  const openEditor=(group,item)=>{if(requestCard()) edit({group,item});};
  const chat=v=>go(v.id===uid?'messages':'messages/'+v.id);
  const invite=v=>go('messages/'+v.id+'/invite');
  const active=byId.get(peek);
  const teams=posts.map(p=>squad(p,byId));
  const tips=()=>go('guide');
  const guard=<section className="nx-wide nb-box nb-guard">
    <h2>{account.error||'請登入獨立測試站'}</h2>
    {auth&&<button className="nx-btn mint" onClick={()=>login(Boolean(uid))}>{uid?'切換帳號':'登入測試站'}</button>}
  </section>;
  function content() {
    if (view==='not-found') return <section className="nx-wide nb-guard nb-stack">
      <h1>找不到這個頁面</h1>
      <PageLink className="nx-btn wire" to="home" navigate={go}>回到大廳</PageLink>
    </section>;
    if (view==='grid') return <Directory {...{filters,setFilters}}/>;
    if (view==='guide'||view==='articles') return <div className="nx-wide"><Guide/></div>;
    if (view==='home') {
      const upcoming=teams.filter(p=>p.collabTime>now).sort((a,b)=>a.collabTime-b.collabTime);
      return <>
        <HeroHome beta {...{profiles,stories,open,compose,teams,user,unread}} partners={profiles}
          creators={profiles.filter(v=>v.specialty).slice(0,3)} navigate={go} formatSchedule={schedule}
          onCreateBulletin={()=>go(board)} requests={offers.slice(0,3)}
          viewApplicants={()=>go(board)} renderTeam={item=><Listing group={board} key={item.id} item={item} home/>}
          events={upcoming.slice(0,3).map(p=>({...p,startTimestamp:p.collabTime}))}
          feedback={()=>go('messages')} updates={()=>go('inbox')} rules={tips} shuffle={()=>{}}
          progress={{percent:own?Math.round([own.displayName,own.bio,own.category,own.schedule,own.platform].filter(Boolean).length*20):0}}
          stats={[['已載入名片',profiles.length],['招募中',posts.length],['委託需求',offers.length]]}/>
        {!api&&guard}
      </>;
    }
    if (!api) return guard;
    switch(view) {
      case 'dashboard':return <Dashboard/>;
      case 'profile':return <PublicCard key={id} id={id}/>;
      case 'status_wall':return <Stories/>;
      case 'commissions':return <Directory creators filters={initialFilters}/>;
      case board:return <Board key={board} group={board} list={posts} mine={myPosts}/>;
      case market:return <Board key={market} group={market} list={offers} mine={myOffers}/>;
      case 'collabs':return <Calendar items={posts}/>;
      case 'inbox':return <Inbox notices={notices}/>;
      case 'messages':return <Messages peer={id} invite={inviting} threads={threads}/>;
      case 'admin':return admin?<Reviews pending={pending}/>:null;
    }
  }
  return <Session.Provider value={{api,uid,own,user,byId,profiles,review,stories,story,open,invite,chat,go,
    login,report,toast,compose,edit:openEditor}}>
    <div className="vnexus-app-shell flex flex-col min-h-screen relative" data-vnexus-current-view={view}>
      <Header {...{user,view,profiles,invite,tips,unread}} isAdmin={admin} isVerifiedUser={byId.get(uid)?.isVerified}
        adminCount={pending.length} openCard={open} navigate={go} chat={()=>go('messages')} clearBell={()=>{}}
        login={()=>login()} other={()=>login(true)} logout={clearSession} showToast={toast}
        notifications={<div><PageLink aria-label="通知" to="inbox" navigate={go}><Bell size={20}/>{unread>0&&<b>{unread}</b>}</PageLink></div>}/>
      {note&&<p className="nb-toast" role="status">{note}</p>}
      {(problem||account.error)&&<p className="nx-wide nb-warning" role="alert">{problem||account.error}</p>}
      <main className={'vnexus-route-main flex-1 vnexus-view-'+view} data-vnexus-view={view}>{content()}</main>
      {active&&<CardDrawer v={active} user={user} schedule={schedule(active)} close={()=>history.back()}
        navigateOnAction open={v=>go('profile/'+v.id)} chat={chat} invite={invite}
        history={teams.filter(t=>t.authorUid===active.id)}/>}
      {editor && (editor.group==='story'?<StoryEditor close={()=>edit(null)}/>:<PostEditor {...editor} close={()=>edit(null)}/>)}
      {api&&view!=='messages'&&<PageLink className="nb-float" aria-label="開啟私訊" to="messages" navigate={go}><MessageCircle/></PageLink>}
      <footer>V-NEXUS · STAGING BETA　僅供受邀帳號測試，請使用虛構資料。</footer>
    </div>
  </Session.Provider>;
}

function App() {
  const [auth,setAuth]=useState(null);
  const [account,setAccount]=useState({loading:true});
  useEffect(()=>{
    let stopped=false,service;
    const entry=new URL('/native-assets/adapter.js',location.origin).href;
    import(/* @vite-ignore */ entry)
      .then(mod=>mod.connect(next=>{
        if (stopped) return;
        setLocalOwner(next.uid?'staging-'+next.uid:null);
        setAccount(next);
      }))
      .then(value=>{if(stopped)value.unsubscribe();else {service=value;setAuth(value);}})
      .catch(()=>setAccount({error:'此網址無法連接獨立測試環境。'}));
    return ()=>{stopped=true;service?.unsubscribe();};
  },[]);
  const clearSession=useCallback(async()=>{
    history.replaceState(null,'',hrefFor('grid',location.search));
    setAccount({loading:true});
    try {await auth.logout();}
    catch {location.reload();}
  },[auth]);
  if ((!auth && !account.error) || account.loading) return <p className="nx-wide nb-guard" role="status">正在連接測試站…</p>;
  return <Site key={account.api?account.uid:account.uid?'checking':'guest'} {...{auth,account,clearSession}}/>;
}

document.getElementById('loading-screen')?.remove();
createRoot(document.getElementById('root')).render(<App/>);
