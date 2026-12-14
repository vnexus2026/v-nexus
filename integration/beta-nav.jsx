import React from 'react';
import { createRoot } from 'react-dom/client';
import { LobbyHero } from '../nexus/Home.jsx';
import '../nexus/shell.css';

const routes = new Set(['home','cards','bulletin','dm']);
const readRoute = () => {
  const key=location.hash.slice(1);
  return routes.has(key) ? key : 'home';
};
function go(key) {
  if (routes.has(key)) location.hash=key;
}
export function mountBetaNavigation() {
  const pages=[...document.querySelectorAll('[data-beta-page]')];
  const links=[...document.querySelectorAll('[data-beta-link]')];
  const gate=document.getElementById('beta-needs-login');
  const embedded=window.parent!==window && new URLSearchParams(location.search).get('embed')==='1';
  if(embedded)document.documentElement.classList.add('embedded-beta');
  let signed=false, previous=null;
  function paint() {
    const route=readRoute();
    pages.forEach(page=>{page.hidden=page.dataset.betaPage!==route;});
    links.forEach(link=>{
      if(link.dataset.betaLink===route)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    });
    gate.hidden=route==='home'||signed;
    if(previous!==null&&previous!==route) window.scrollTo({top:0,behavior:'instant'});
    previous=route;
  }
  createRoot(document.getElementById('beta-lobby')).render(<>
    <LobbyHero beta onCreateBulletin={()=>go('bulletin')} navigate={key=>go(key==='grid'?'cards':key)}/>
    <section className="nx-wide beta-lobby-links" aria-label="本次可驗收功能">
      <h2>從這裡測試整段流程</h2>
      <p>登入一次就能在尋找夥伴、佈告欄和私訊之間切換。動態牆、委託、後台及通知還沒接到這一版。</p>
      <div className="nx-actions"><a className="nx-btn wire" href="#dm">開啟私訊</a></div>
    </section>
  </>);
  window.addEventListener('hashchange',paint);
  if(embedded) window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==window.parent||
       event.data?.type!=='vn-beta-route'||!routes.has(event.data.route))return;
    if(readRoute()===event.data.route) return;
    window.dispatchEvent(new Event('vn-beta-route-away'));
    history.replaceState(null,'','#'+event.data.route);
    paint();
  });
  paint();
  return value=>{signed=value;paint();};
}
