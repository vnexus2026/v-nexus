import React,{useRef,useState} from 'react';
import {ArrowRight, ArrowUpRight, ChevronRight, Clock, Heart, IdCard, Plus, Radar as RadarIcon, Signal, Layers, Shuffle, CalendarDays, ShieldCheck, BadgeCheck, Bell, MessageSquareText, UserRoundSearch, PenLine, ChevronLeft} from 'lucide-react';
import {Slots,clockText,seatsOf} from './Squad.jsx';
import {useFavorites} from './favorites.js';
import {PageLink} from './PageLink.jsx';
import mark from './mark.svg';
import './home.css';

export function activity(v){
 const age=Date.now()-Number(v.statusMessageUpdatedAt);
 if(v.statusMessage && v.statusMessage.includes('🔴') && age<10800000)return 'live';
 if(v.statusMessage && !v.statusMessage.includes('🔴') && age<86400000)return 'story';
 return 'ready';
}
export function Radar({stories,profiles,open,compose,navigate,wall=false,seen=()=>false}){
 const track=useRef(null);
 const bag=new Map();
 [...stories,...profiles.filter(v=>!v.isBlacklisted && (v.isScheduleAnytime||v.scheduleSlots?.length||v.isScheduleCustom))].forEach(v=>{if(!bag.has(v.id))bag.set(v.id,v)});
 const feed=[...bag.values()].slice(0,32);
 const step=dir=>track.current?.scrollBy({left:dir*track.current.clientWidth*.8,behavior:'smooth'});
 return <section className="nx-radar">
  <div className="nx-wide nx-radarline">
   <div className="nx-rlabel"><h2><RadarIcon size={22}/>24H 動態</h2>
    {wall?<small>動態雷達</small>:<PageLink to="status_wall" navigate={navigate}>查看全部 <ArrowRight size={14}/></PageLink>}
   </div>
   <div className="nx-rtrack" ref={track}>
    <button className="nx-face post" onClick={compose}><span><Plus size={23}/></span><strong>發佈動態</strong></button>
    {feed.map(v=>{
     const status=activity(v);
     return <button key={v.id} className={'nx-face '+status+(seen(v)?' seen':'')} title={status==='ready'?v.name+' · 可約聯動':v.statusMessage}
       aria-label={'查看 '+v.name+' 的名片'} onClick={()=>open(v)}>
      <span><img alt="" src={v.avatar||mark}/>{status==='live'&&<b>LIVE</b>}</span>
      <strong>{v.name}</strong>
     </button>
    })}
   </div>
   <div className="nx-rnav"><button aria-label="上一批動態" onClick={()=>step(-1)}><ChevronLeft size={17}/></button>
   <button aria-label="下一批動態" onClick={()=>step(1)}><ChevronRight size={17}/></button></div>
  </div>
 </section>
}

function Heading({Icon,title,link,to,navigate,other}){
 return <div className="nx-head"><h2><Icon/>{title}</h2>{other}<PageLink className="nx-link" to={to} navigate={navigate}>{link}<ArrowRight size={15}/></PageLink></div>
}
export function HeroHome({profiles,partners,creators,navigate,open,onCreateBulletin,formatSchedule,stories,compose,
 teams,renderTeam,onlineCount,requests,events,stats,user,feedback,updates,rules,unread,progress,seen,shuffle,viewApplicants,beta=false}) {
 const {saved,toggle}=useFavorites();
 const [batch,setBatch]=useState(0);
 const team=teams.find(t=>seatsOf(t)===4 && t.applicants?.length<3) || teams.find(t=>seatsOf(t)===4) || teams[0];
 const count=team?1+(team.applicants?.length||0):0;
 const visible=partners.length?[...partners,...partners].slice((batch*4)%partners.length,(batch*4)%partners.length+Math.min(4,partners.length)):[];
 return <>
  <LobbyHero beta={beta} {...{team,count,onlineCount,profiles,viewApplicants,open,onCreateBulletin,navigate}}/>
  <Radar {...{profiles,stories,open,compose,navigate,seen}}/>
  <div className="nx-wide nx-lobby">
   <section className="nx-queue"><Heading Icon={Layers} title="組隊列隊" link="全部揪團" to="bulletin" navigate={navigate}/>
    <div className="sq-list">{teams.length?teams.slice(0,3).map(renderTeam):<PageLink className="nx-empty" to="bulletin" onClick={onCreateBulletin}>還沒有招募，發起第一個組隊 <Plus/></PageLink>}</div>
   </section>
   <section className="nx-book"><Heading Icon={IdCard} title="創作者名片簿" link="查看全部" to="grid" navigate={navigate}
    other={<button className="nx-cycle" title="換一批夥伴" aria-label="換一批夥伴" onClick={()=>{setBatch(b=>b+1);shuffle()}}><Shuffle size={16}/></button>}/>
    <div className="nx-directory">{visible.map(v=>
     <div key={v.id} className="nx-compact">
      <button onClick={()=>open(v)} className="nx-identity">
       <img className="clip-cut" src={v.avatar||mark} alt=""/>
       <span><strong>{v.name}{v.isVerified&&<BadgeCheck size={15}/>}</strong>
        <small>{(v.collabTypes?.length?v.collabTypes:v.tags)?.slice(0,3).join('　')||v.mainPlatform}</small>
        <small><Clock size={12}/>{formatSchedule(v).replace('~','–')}</small>
       </span>
      </button>
      <button className="nx-bookmark" aria-label={(saved.has(v.id)?'取消收藏':'收藏')+v.name} aria-pressed={saved.has(v.id)} onClick={()=>toggle(v.id)}><Heart size={18} fill={saved.has(v.id)?'currentColor':'none'}/></button>
     </div>
    )}</div>
   </section>
  </div>
  <div className="nx-wide nx-lobby-more">
   <PageLink className="nx-bounty clip-cut" to="commission-board" navigate={navigate}>
    <span><span className="nx-cap"><i/>COMMISSION BOARD</span><strong>委託懸賞</strong></span>
    <span>{requests.length?requests.map(r=><b key={r.id}>{r.title}</b>):'尋找繪師、建模師和剪輯師'}</span>
    <span>前往佈告欄 <ArrowRight size={18}/></span>
   </PageLink>
   <div className="nx-lobby lower">
    <section><Heading Icon={CalendarDays} title="即將聯動" link="聯動時間表" to="collabs" navigate={navigate}/>
     {events.length?events.map(e=><PageLink key={e.id} className="nx-event" to="collabs" navigate={navigate}>
      <b className="nx-num">{clockText(e.startTimestamp)}</b><span>{e.title}</span><ArrowUpRight size={18}/></PageLink>):<p className="nx-empty">目前沒有公開行程</p>}
    </section>
    <section><Heading Icon={PenLine} title="技術創作者" link="前往專區" to="commissions" navigate={navigate}/>
     {creators.map(v=><button className="nx-artist" key={v.id} onClick={()=>open(v)}><img alt="" src={v.avatar||mark}/>{v.name}<b>{v.recommendedRole||v.creatorRoles?.[0]}</b></button>)}
    </section>
   </div>
   <div className="nx-quick">
    <PageLink to="dashboard" navigate={navigate}><IdCard/>{user?.hasCard===false?'立即建立名片':user?'名片完成度 '+progress.percent+'%':'立即建立名片'}</PageLink>
    <PageLink to="inbox" onClick={updates}><Bell/>{beta?'站內通知':'最新消息'}{unread?' •':''}</PageLink>
    <PageLink to="guide" onClick={rules}><ShieldCheck/>{beta?'聯動小技巧':'聯動規範'}</PageLink>
    <PageLink to="messages" onClick={feedback}><MessageSquareText/>{beta?'一對一私訊':'功能回饋及問題回報'}</PageLink>
   </div>
   <div className="nx-stats">{stats.map(([k,n])=><span key={k}>{k} <b className="nx-num">{n??'–'}</b></span>)}</div>
  </div>
 </>
}

export function LobbyHero({team,count,onlineCount,profiles=[],viewApplicants,open,onCreateBulletin,navigate,beta=false}) {
 return (<section className="nx-hero"><div className="nx-wide nx-stage">
   <div className="nx-hero-copy">
    <div className="nx-cap"><i/>SQUAD LOBBY{beta?<b>STAGING BETA</b>:<><span className="nx-live-dot"/><b>{onlineCount===null?profiles.length:onlineCount}{onlineCount>=100?'+':''}</b>{onlineCount===null?'公開名片':'人在線'}</>}</div>
    <h1>戰術小隊<span>大廳</span></h1>
    <p>找夥伴、揪團開台，展開你的下一場聯動。</p>
    <div className="nx-actions"><PageLink className="nx-btn red" to="bulletin" onClick={onCreateBulletin}><Plus/>{beta?"到佈告欄揪團":"發起新組隊"}</PageLink>
     <PageLink className="nx-btn wire" to="grid" navigate={navigate}><UserRoundSearch/>尋找夥伴</PageLink></div>
   </div>
   {team&&<aside className="nx-squad">
    <PageLink to="bulletin" onClick={()=>viewApplicants(team)} className="nx-join-label">
     <span><Signal size={15}/>即時補位 <ChevronRight size={14}/></span>
     <strong className="nx-num">{String(count).padStart(2,'0')} <em>/ {String(seatsOf(team)).padStart(2,'0')}</em></strong>
    </PageLink>
    <Slots large team={team} open={open} limit={4} apply={()=>viewApplicants(team)}/>
   </aside>}
  </div></section>);
}
