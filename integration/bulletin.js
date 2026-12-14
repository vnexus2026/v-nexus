import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, doc, getDocFromServer, getDocsFromServer, limit, query, serverTimestamp,
  updateDoc, where } from 'firebase/firestore';

const $ = id => document.getElementById(id);
const fields = { title: () => $('bulletin-title'), body: () => $('bulletin-body') };
const length = s => Array.from(s).length;
export function mountBulletin(auth, db) {
  const root = $('bulletin');
  const form = $('bulletin-form');
  const submit = $('bulletin-save');
  const cancel = $('bulletin-cancel');
  const compose = $('bulletin-compose');
  const formHeading = $('bulletin-form-heading');
  const search = $('bulletin-search');
  const publicTab = $('bulletin-public-tab');
  const mineTab = $('bulletin-mine-tab');
  const refresh = $('bulletin-refresh');
  const listing = $('bulletin-list');
  const mine = $('bulletin-mine');
  const posts = collection(db, 'stagingBulletins');
  const status = s => { $('bulletin-status').textContent = s; };
  let epoch = 0, busy = false, editing = null, permitted = false;
  let view = 'public', publishedDocs=[], ownDocs=[];
  function showView(next) {
    view=next;
    publicTab.setAttribute('aria-pressed',String(next==='public'));
    mineTab.setAttribute('aria-pressed',String(next==='mine'));
    $('bulletin-public-panel').hidden=next!=='public';
    $('bulletin-mine-panel').hidden=next!=='mine';
    repaint();
  }
  function showForm(on) {
    form.hidden=!on;
    compose.setAttribute('aria-expanded',String(on));
    cancel.hidden=!on;
  }
  const active = (e, uid) => e === epoch && auth.currentUser?.uid === uid;
  const sync = () => {
    submit.disabled = busy || !permitted;
    compose.disabled = busy || !permitted;
    cancel.disabled = busy;
    refresh.disabled = busy || !auth.currentUser;
  };
  function resetForm() {
    editing = null;
    form.reset();
    submit.textContent = '發布測試貼文';
    formHeading.textContent = '新增測試貼文';
    showForm(false);
  }
  function btn(text, callback, name) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    if (name) b.setAttribute('aria-label',name);
    b.onclick = callback;
    return b;
  }
  function render(list, snapshots, uid, managed) {
    const q = search.value.trim().toLocaleLowerCase('zh-TW');
    const items = snapshots.filter(s => {
      const {title,body}=s.data();
      return [title,body].some(text => typeof text==='string' && text.toLocaleLowerCase('zh-TW').includes(q));
    }).sort((a,b)=> (b.data().updatedAt?.toMillis() ?? 0) - (a.data().updatedAt?.toMillis() ?? 0));
    const rendered = items.map(s => {
      const p = s.data();
      const li = document.createElement('li');
      li.className='board-post';
      const title = document.createElement('h4'), state = document.createElement('small'), body = document.createElement('p');
      title.textContent = p.title;
      state.className = 'bulletin-badge';
      state.textContent = p.state === 'archived' ? '已下架' : (p.authorUid === uid ? '我的貼文' : '測試者貼文');
      body.textContent = p.body;
      const header=document.createElement('div');
      header.className='board-post-head';
      header.append(title,state);
      li.append(header,body);
      if (managed && p.authorUid===uid && p.state==='published') {
        const a=document.createElement('div');a.className='actions';
        a.append(btn('編輯',()=>{
          if (busy) return;
          editing=s.id;
          fields.title().value=p.title;fields.body().value=p.body;
          submit.textContent='儲存編輯';formHeading.textContent='編輯測試貼文';showForm(true);fields.title().focus();
        },'編輯 '+p.title));
        a.append(btn('下架',()=>{
          if (busy || !confirm('下架後，其他帳號就看不到這篇測試貼文。要下架嗎？')) return;
          run(async(e,u)=>{
            if (!active(e,u))return;
            await updateDoc(doc(posts,s.id),{state:'archived',updatedAt:serverTimestamp()});
            if (active(e,u)&&editing===s.id) resetForm();
            await load(e,u);
            if(active(e,u))status('已下架，其他測試帳號不再可見。');
          });
        },'下架 '+p.title));
        li.append(a);
      }
      return li;
    });
    if (!rendered.length) {
      const li=document.createElement('li');li.textContent=q ? '找不到符合的測試貼文。' : (managed ? '尚無自己的測試貼文。' : '目前沒有發布中的測試貼文。');rendered.push(li);
    }
    list.replaceChildren(...rendered);
    return items.length;
  }
  function repaint() {
    const uid=auth.currentUser?.uid;
    if(!uid || !permitted) return;
    const publicCount=render(listing,publishedDocs,uid,false);
    const myCount=render(mine,ownDocs,uid,true);
    $('bulletin-count').textContent=(view==='public'?publicCount:myCount)+' 則測試貼文';
  }
  async function load(e,uid) {
    const [publicPosts, ownPosts]=await Promise.all([
      getDocsFromServer(query(posts,where('state','==','published'),limit(15))),
      getDocsFromServer(query(posts,where('authorUid','==',uid),limit(15))),
    ]);
    if(!active(e,uid)) return;
    permitted=true;
    publishedDocs=publicPosts.docs;
    ownDocs=ownPosts.docs;
    repaint();
  }
  async function run(task) {
    const uid=auth.currentUser?.uid, e=epoch;
    if(!uid || busy)return;
    busy=true;sync();
    try { await task(e,uid); }
    catch(err) {
      if(active(e,uid))status(err?.code==='permission-denied'
        ? '沒有這項權限，或貼文已下架。' : '讀寫未完成，請稍後再試。');
    } finally { if(active(e,uid)){busy=false;sync();} }
  }
  publicTab.onclick=()=>showView('public');
  mineTab.onclick=()=>showView('mine');
  search.addEventListener('input',repaint);
  compose.onclick=()=>{
    if(busy || !permitted) return;
    if(form.hidden){resetForm();showForm(true);fields.title().focus();}
    else {resetForm();compose.focus();}
  };
  cancel.onclick=()=>{resetForm();compose.focus();};
  refresh.onclick=()=>run(async(e,u)=>{await load(e,u);if(active(e,u))status('已重新讀取。');});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!permitted||busy)return;
    const title=fields.title().value.trim(),body=fields.body().value.trim(),id=editing;
    if(!title||length(title)>70||!body||length(body)>600){status('請輸入標題（1–70 字）與內容（1–600 字）。');return;}
    run(async(e,u)=>{
      const ref=id ? doc(posts,id) : await addDoc(posts,{title,body,state:'published',authorUid:u,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      if(id)await updateDoc(ref,{title,body,updatedAt:serverTimestamp()});
      const stored=await getDocFromServer(ref);
      if(!stored.exists())throw Error('readback missing');
      if(active(e,u))resetForm();
      await load(e,u);
      if(active(e,u)){status(id ? '已儲存編輯，並從伺服器讀回。' : '已發布，並從伺服器讀回。');compose.focus({preventScroll:true});}
    });
  });
  onAuthStateChanged(auth,user=>{
    epoch++;
    busy=false;permitted=false;publishedDocs=[];ownDocs=[];
    search.value='';$('bulletin-count').textContent='';
    resetForm();listing.replaceChildren();mine.replaceChildren();showView('public');
    root.hidden=!user;sync();
    if(user){status('正在載入佈告欄…');run(async(e,u)=>{await load(e,u);if(active(e,u))status('已載入測試佈告欄。');});}
  });
}

