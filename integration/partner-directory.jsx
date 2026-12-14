import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CreatorCard, PageHeading } from '../nexus/Directory.jsx';

function PartnerDirectory({ rows, uid }) {
  const embedded=window.parent!==window && new URLSearchParams(location.search).get('embed')==='1';
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  const trigger = useRef(null);
  const wasOpen = useRef(false);
  const entry = useRef(null);
  const [session] = useState(() => crypto.randomUUID());
  const historyCards = useRef(new Map());
  const card = rows.find(row => row.id === selected);
  const normalized = search.trim().toLocaleLowerCase('zh-TW');
  const visible = rows.filter(({ displayName, category, bio }) =>
    [displayName, category, bio].some(value => value.toLocaleLowerCase('zh-TW').includes(normalized)));

  useEffect(() => {
    const onPop = () => {
      const marker = window.history.state?.vnStagingPartner;
      const id = marker?.session === session ? historyCards.current.get(marker.card) || null : null;
      entry.current = id;
      setSelected(id);
    };
    const reset = () => { entry.current=null;setSelected(null); };
    const onMessage = event => {
      if (embedded && event.origin===location.origin && event.source===window.parent &&
          event.data?.type==='vn-beta-card-clear') reset();
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('vn-beta-route-away', reset);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('vn-beta-route-away',reset);
      window.removeEventListener('message',onMessage);
    };
  }, [session,embedded]);
  useEffect(() => {
    const el = dialog.current;
    if (!el || !card) {
      if (!wasOpen.current) return;
      wasOpen.current = false;
      const restore = requestAnimationFrame(() => {
        const button = trigger.current;
        if (button?.isConnected && button.getClientRects().length) button.focus({preventScroll:true});
      });
      return () => cancelAnimationFrame(restore);
    }
    wasOpen.current = true;
    el.showModal();
    return () => el.close();
  }, [card?.id]);

  const open = (event, row) => {
    if (!uid || entry.current) return;
    trigger.current = event.currentTarget;
    entry.current = row.id;
    if(embedded) {
      window.parent.postMessage({type:'vn-beta-card-open'},location.origin);
    } else {
      const token = crypto.randomUUID();
      historyCards.current.set(token,row.id);
      window.history.pushState({ vnStagingPartner:{ session, card:token } }, '', window.location.href);
    }
    setSelected(row.id);
  };
  const close = () => {
    if(embedded){
      entry.current=null;
      setSelected(null);
      window.parent.postMessage({type:'vn-beta-card-close'},location.origin);
      return;
    }
    const marker = window.history.state?.vnStagingPartner;
    if (entry.current && marker?.session === session && historyCards.current.get(marker.card) === selected) {
      entry.current = null;
      setSelected(null);
      window.history.back();
    } else {
      entry.current = null;
      setSelected(null);
    }
  };

  return <>
    <PageHeading en="PARTNER DIRECTORY · STAGING" title="尋找夥伴"/>
    <p>只顯示獨立測試資料庫的名片，沒有正式會員資料。</p>
    <label className="partner-search">搜尋夥伴
      <input type="search" value={search} onChange={event => setSearch(event.target.value)}
        placeholder="搜尋暱稱、類型或介紹"/>
    </label>
    <p className="partner-count" role="status">{visible.length} 張測試名片</p>
    <ul className="nx-wall" id="card-list">
      {visible.map(row => <li key={row.id}>
        <CreatorCard v={{ id:row.id, name:row.displayName, mainPlatform:'未提供', agency:'測試名片',
          description:row.bio, tags:[row.category] }} preview schedule="未提供時段"/>
        <p className="partner-summary">{row.displayName}・{row.category}{row.id === uid ? '（我的名片）' : ''}</p>
        <button type="button" onClick={event => open(event,row)}>查看 {row.displayName} 的名片</button>
      </li>)}
      {!visible.length && <li>{rows.length ? '找不到符合的測試名片。' : '目前沒有測試名片。'}</li>}
    </ul>
    {card && <dialog ref={dialog} className="nx-drawer partner-detail" aria-labelledby="partner-active-name"
      onCancel={event => {event.preventDefault();close();}}>
      <button type="button" onClick={close}>返回尋找夥伴</button>
      <h2 id="partner-active-name">{card.displayName}</h2>
      <p>{card.category}</p>
      <p>{card.bio || '尚未填寫介紹。'}</p>
    </dialog>}
  </>;
}
export function mountPartnerDirectory(node) {
  const root = createRoot(node);
  return (rows, uid) => root.render(<PartnerDirectory key={uid || 'signed-out'} rows={rows} uid={uid}/>);
}
