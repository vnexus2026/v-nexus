// This module is the first dependency of the isolated preview build ONLY.
const allowed = ['guest','newbie','member','admin'];
const sessionRole = () => {try {return sessionStorage.getItem('vn2:role')}catch{return null}};
const href = new URL(location.href);
const oldRoutes = {stories:'status_wall',collab:'bulletin',partners:'grid',teams:'bulletin',wall:'status_wall',market:'commissions',guide:'articles'};
const selected = href.searchParams.get('role');
if (oldRoutes[href.hash.slice(1)]) href.hash=oldRoutes[href.hash.slice(1)];
let role = allowed.includes(selected) ? selected : sessionRole() || 'member';
if (!allowed.includes(role)) role='member';
window.__VN_ROLE__=role;
try {sessionStorage.setItem('vn2:role',role)}catch{}
if(selected) href.searchParams.delete('role');
if (href.href!==location.href) {
    try { history.replaceState(null,'',href); } catch { /* Some local-file viewers restrict history. */ }
}
window.__VN_SWITCH__=(next, route) => {
    if (!allowed.includes(next)) return;
    try {sessionStorage.setItem('vn2:role',next)}catch{}
    const dest=new URL(location.href);
    dest.searchParams.set('role',next);
    dest.hash=route||(next==='admin'?'admin':next==='newbie'?'dashboard':'home');
    location.assign(dest.href);
};
window.__VN_RESET__=()=>{
    if (!confirm('要重設本分頁的預覽嗎？本次試填、審核、收藏和草稿會清除。'))return;
    for(const key of Object.keys(sessionStorage))if(key.startsWith('vn2:')) sessionStorage.removeItem(key);
    window.__VN_SWITCH__(window.__VN_ROLE__, location.hash==='#admin'?'admin':'home');
};
window.__VN_AUTH_CHANGE__=next=>{window.__VN_ROLE__=next;};
document.addEventListener('click',e=>{
    const link=e.target.closest?.('a[href]');
    if(!link)return;
    if(!link.getAttribute('href')||link.origin!==location.origin){
        e.preventDefault();e.stopPropagation();
        window.dispatchEvent(new Event('vn-external'));
    }
},true);
// No browser persistence of production caches, analytics or notification permissions.
function inMemoryCache(){
    const map=new Map();
    return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear()};
}
export const volatileStorage=inMemoryCache();
export const previewWorkers={ready:Promise.resolve({showNotification:async()=>{}})};
export const previewNotification={requestPermission:async()=>'granted',permission:'denied'};
export const previewFetch=async url=>({
    ok:true,
    json:async()=>String(url).includes('noembed')?{title:'示範聯動影片'}:window.__VN_READ__('vtubers')
});
export function previewText(message){
    const txt=String(message??'');
    if(txt.includes('驗證碼已寄出'))return '預覽驗證碼 123456，僅限本頁使用';
    if(txt.includes('試信已寄')||txt.includes('信件任務已')||txt.includes('並寄信至')||txt.includes('全站信件已')) return '已完成寄信模擬，沒有寄出郵件。';
    if(txt.includes('推播')&&txt.includes('成功'))return '推播模擬完成，未啟用裝置通知。';
    return '預覽 · '+txt;
}
