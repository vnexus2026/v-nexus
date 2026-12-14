import {PageLink} from '../nexus/PageLink.jsx';
import React,{useState} from 'react';
import {BadgeCheck, ArrowLeft, Send} from 'lucide-react';
import {CreatorCard, PartnerHead, PageHeading, cardCode, StoryHeader, Remaining} from '../nexus/Directory.jsx';
import {Choice, Form, Panel, categories, specialties, currentReview, profile, schedule, useSession, useTask, useLive, time} from './shared.jsx';

const periods=['上午','下午','晚間','深夜'];
const platforms=['YouTube','Twitch','其他'];
const stateText={pending:'待審核',approved:'已通過',rejected:'已退回，可修改後重新送審'};

export function Directory({filters,setFilters,creators=false}) {
  const {user,profiles,open,invite,go,toast,login,api}=useSession();
  const {game,period,query,sort,more,platform,seed}=filters;
  const update=patch=>setFilters(prev=>({...prev,...patch}));
  const setter=key=>value=>update({[key]:value});
  const shuffle=()=>update({sort:'random',seed:Math.random()});
  const list=profiles.filter(v=>(!creators || v.specialty)
    && (!game || v.category===categories[game-1])
    && (!period || v.schedule==='皆可' || v.schedule===periods[period-1])
    && (!platform || platform===v.platform)
    && [v.name,cardCode(v.id),v.bio,v.category,v.specialty,v.platform].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  if (sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'zh-TW'));
  if (sort==='random') {
    const weight=v=>Math.sin((Number(cardCode(v.id).slice(-4))+1)*seed*27);
    list.sort((a,b)=>weight(a)-weight(b));
  }
  const match=()=>{
    const others=list.filter(v=>v.id!==user?.uid);
    if (others.length) open(others[Math.floor(Math.random()*others.length)]);
    else toast('篩選範圍內沒有其他夥伴。');
  };
  return <div className="nx-wide nx-partners">
    {creators?<PageHeading en="CREATOR MARKET" title="技術創作者專區">
      <PageLink className="nx-btn mint" to="dashboard" navigate={go}>登錄接案資訊</PageLink>
      <PageLink className="nx-btn wire" to="commission-board" navigate={go}>瀏覽委託需求</PageLink>
    </PageHeading>:<PartnerHead {...{game,period,query,sort,more,shuffle,match}}
      setGame={setter('game')} setPeriod={setter('period')} setQuery={setter('query')}
      setSort={v=>v==='random'?shuffle():update({sort:v})} showMore={setter('more')}
      amount={list.length} clear={()=>setFilters(initialFilters)} categories={['全部類型',...categories]}
      tips={()=>go('guide')}>
      <Choice label="主要平台" values={platforms} value={platform} change={setter('platform')} empty="全部平台"/>
    </PartnerHead>}
    <div className="nx-wall">
      {!api?<article className="nb-box"><h2>測試名片僅限受邀夥伴查看</h2>
        <button className="nx-btn mint" onClick={()=>login()}>登入測試站</button></article>:
      list.map(v=><CreatorCard key={v.id} {...{v,open,invite}} self={user.uid===v.id} schedule={schedule(v)}/>)}
    </div>
    {api&&!list.length&&<p className="nx-empty">目前沒有符合條件的名片。</p>}
  </div>;
}
export const initialFilters={game:0,period:0,query:'',sort:'newest',more:false,platform:'',seed:0.5};

export function PublicCard({id}) {
  const {api,report,byId,chat,invite,go,uid}=useSession();
  const remote=useLive(api,byId.has(id)?null:'person',undefined,report,id);
  const v=byId.get(id) || (remote && profile(remote));
  return <section className="nx-wide">
    <PageHeading en="PUBLIC PROFILE" title={v?.name||'角色名片'}>
      <PageLink className="nx-btn wire" to="grid" onClick={()=>history.state?.fromDirectory?history.back():go('grid')}><ArrowLeft/>返回尋找夥伴</PageLink>
    </PageHeading>
    {v?<div className="nb-split">
      <CreatorCard v={v} schedule={schedule(v)} preview/>
      <article className="nb-box">
        <h2>{cardCode(v.id)} {v.isVerified&&<BadgeCheck aria-label="已認證"/>}</h2>
        <p>{v.bio||'尚未填寫自我介紹'}</p>
        {v.specialty&&<p>接案項目 · {v.specialty}</p>}
        {v.statusMessage&&<p>{v.statusMessage}</p>}
        {v.id===uid?<PageLink className="nx-btn mint" to="dashboard" navigate={go}>編輯我的名片</PageLink>:
          <div className="nx-actions"><PageLink className="nx-btn wire" to={'messages/'+v.id} onClick={()=>chat(v)}>私訊聊聊</PageLink>
            <PageLink className="nx-btn mint" to={'messages/'+v.id+'/invite'} onClick={()=>invite(v)}>邀約聯動</PageLink></div>}
      </article>
    </div>:<p role="status">{remote===null?'找不到這張名片。':'讀取名片中…'}</p>}
  </section>;
}

export function Dashboard() {
  const {own,uid,api,review,toast,go}=useSession();
  const [data,set]=useState(()=>({
    displayName:own?.displayName||'',category:own?.category||'遊戲',bio:own?.bio||'',
    platform:own?.platform||'',schedule:own?.schedule||'',specialty:own?.specialty||''
  }));
  const [busy,run]=useTask();
  const change=k=>value=>set(prev=>({...prev,[k]:value}));
  const status=currentReview(own,review);
  const dirty=Object.keys(data).some(k=>data[k] !== (own?.[k]||''));
  const save=async()=>{
    const fields={...data,displayName:data.displayName.trim(),bio:data.bio.trim()};
    if (!fields.displayName) {toast('請填寫測試暱稱。');return false;}
    if (!dirty) {toast('名片內容沒有變更。');return true;}
    if (await run(()=>api.saveCard(fields),'已儲存測試名片。')) {set(fields);return true;}
    return false;
  };
  const preview=profile({...data,id:uid},dirty?null:review);
  return <section className="nx-wide">
    <PageHeading en="MY PROFILE" title="管理角色名片">
      <PageLink className="nx-btn wire" to="bulletin" navigate={go}>管理揪團</PageLink>
    </PageHeading>
    <div className="nb-split">
      <div className="nb-box">
        <Form label="儲存名片" busy={busy} submit={save}>
          <label>測試暱稱<input required maxLength={40} value={data.displayName} onChange={e=>change('displayName')(e.target.value)}/></label>
          <Choice label="創作類型" values={categories} value={data.category} change={change('category')}/>
          <label>自我介紹<textarea maxLength={200} value={data.bio} onChange={e=>change('bio')(e.target.value)}/></label>
          <Choice label="主要平台" values={platforms} value={data.platform} change={change('platform')} empty="未提供"/>
          <Choice label="可聯動時段" values={[...periods,'皆可']} value={data.schedule} change={change('schedule')} empty="時段待議"/>
          <Choice label="接案項目" values={specialties} value={data.specialty} change={change('specialty')} empty="不開放接案"/>
        </Form>
      </div>
      <aside className="nb-stack">
        <h2>即時名片預覽</h2>
        <CreatorCard v={preview} schedule={schedule(preview)} preview/>
        <div className="nb-box">
          <h2>名片認證 · {stateText[status]||'尚未送審'}</h2>
          <p>測試名片供白名單成員查看。修改後須重新送審，請勿填寫真實個資。</p>
          <button className="nx-btn wire" disabled={busy||!own||dirty||['approved','pending'].includes(status)}
            onClick={()=>run(()=>api.submit(own.updatedAt),'已送交測試站審核。')}><Send/>提交認證</button>
        </div>
      </aside>
    </div>
  </section>;
}

function ReviewItem({request}) {
  const {api,report,uid}=useSession();
  const card=useLive(api,'person',undefined,report,request.id);
  const [busy,run]=useTask();
  const valid=currentReview(card,request);
  return <article className="nb-box">
    <h2>{card?.displayName} · {time(request.updatedAt)}</h2>
    <p>{[card?.category,card?.platform,card?.schedule,card?.specialty].filter(Boolean).join(' · ')}</p>
    <p>{card?.bio}</p>
    {uid===request.id?<p>自己的申請須由其他審核員處理。</p>:valid?
      <div className="nx-actions">{[['approved','通過認證'],['rejected','退回申請']].map(([state,title])=>
        <button key={state} className="nx-btn wire" disabled={busy}
          onClick={()=>run(()=>api.decide(request.id,state,request.cardUpdatedAt),'審核結果已儲存。')}>{title}</button>)}</div>
      :<p>{card===undefined?'讀取中…':'送審後名片已變更，等待重新提交。'}</p>}
  </article>;
}
export function Reviews({pending}) {
  return <section className="nx-wide">
    <PageHeading en="REVIEW QUEUE" title="名片與審核"/>
    <div className="nb-stack">{pending.length?pending.map(r=><ReviewItem key={r.id} request={r}/>):<p>目前沒有待審核的名片。</p>}</div>
  </section>;
}

export function Stories() {
  const {profiles,stories,open,compose,api,story,uid}=useSession();
  const [busy,run]=useTask();
  return <>
    <StoryHeader {...{profiles,stories,open,compose}}/>
    <div className="nx-wide nb-stack">
      {stories.map(v=><article className="nb-box" key={v.id}>
        <div className="nx-head"><button onClick={()=>open(v)}>{v.name}</button><Remaining story={v}/></div>
        <p>{v.statusMessage}</p>
        {uid===v.id&&story&&<button className="nx-link" disabled={busy} onClick={()=>run(()=>api.publishStory(null),'已移除動態。')}>移除動態</button>}
      </article>)}
      {!stories.length&&<p>過去 24 小時尚無動態。</p>}
    </div>
  </>;
}
export function StoryEditor({close}) {
  const {api,story}=useSession();
  const [text,set]=useState(story?.text||'');
  const [busy,run]=useTask();
  return <Panel title="發布即時狀態" close={()=>!busy&&close()}>
    <Form label="發布動態" busy={busy} submit={async()=>{
      if (!text.trim()) return false;
      if (!await run(()=>api.publishStory(text.trim()),'已發布動態。')) return false;
      close();
    }}>
      <p>每人保留一則動態，發布新內容會取代前一則。一般動態顯示 24 小時，含 🔴 的直播動態顯示 3 小時。</p>
      <label>動態內容<textarea required maxLength={200} value={text} onChange={e=>set(e.target.value)}/></label>
    </Form>
  </Panel>;
}
