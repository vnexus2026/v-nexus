import {onAuthStateChanged} from 'firebase/auth';
import {addDoc,collection,doc,getDocFromServer,getDocsFromServer,limit,orderBy,query,
  serverTimestamp,setDoc,where} from 'firebase/firestore';
const $=id=>document.getElementById(id);
const validUid=uid=>typeof uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(uid);
export function mountMessages(auth,db) {
  const root=$('dm'), peer=$('dm-peer'), threads=$('dm-threads'), threadBox=$('dm-conversation'),
    inbox=$('dm-messages'), start=$('dm-start'), send=$('dm-send'), refresh=$('dm-refresh'), text=$('dm-text');
  const threadCol=collection(db,'stagingThreads');
  let epoch=0,busy=false,selected=null,people=new Map();
  let testReady=false;
  const show=s=>{$('dm-status').textContent=s};
  const live=(e,uid)=>e===epoch&&auth.currentUser?.uid===uid;
  const messages=(id)=>collection(doc(threadCol,id),'messages');
  function sync() {
    start.disabled=busy||!testReady||!peer.value;
    send.disabled=busy||!selected;
    refresh.disabled=busy||!testReady;
    peer.disabled=busy||!testReady;
  }
  function titleFor(ids,uid) {
    const other=ids.find(x=>x!==uid);
    return people.get(other)??'測試成員';
  }
  function makeText(tag,s) {const el=document.createElement(tag);el.textContent=s;return el;}
  async function viewThread(id,ids,e,uid) {
    const data=await getDocsFromServer(query(messages(id),orderBy('createdAt','desc'),limit(30)));
    if(!live(e,uid))return;
    if(selected?.id!==id)text.value='';
    selected={id,ids};
    $('dm-thread-title').textContent='與 '+titleFor(ids,uid)+' 的測試私訊';
    threadBox.hidden=false;
    inbox.replaceChildren(...(data.docs.length? [...data.docs].reverse().map(s=>{
      const m=s.data();
      const li=makeText('li',m.senderUid===uid?'我':'對方');
      li.append(makeText('p',m.text));
      return li;
    }):[makeText('li','還沒有測試訊息。')]));
  }
  async function loadList(e,uid) {
    const [cards,snaps]=await Promise.all([
      getDocsFromServer(query(collection(db,'stagingVtuberCards'),limit(20))),
      getDocsFromServer(query(threadCol,where('participantIds','array-contains',uid),limit(20))),
    ]);
    if(!live(e,uid))return;
    people=new Map(cards.docs.filter(s=>s.id!==uid&&validUid(s.id)).map(s=>[s.id,s.get('displayName')]));
    const oldChoice=peer.value;
    const noChoice=makeText('option',people.size?'選擇測試收件人':'目前沒有其他測試名片');
    noChoice.value='';
    peer.replaceChildren(noChoice,...[...people].map(([id,name])=>{
      const opt=makeText('option',name);opt.value=id;return opt;
    }));
    if(people.has(oldChoice))peer.value=oldChoice;
    threads.replaceChildren(...(snaps.docs.length?snaps.docs.map(s=>{
      const ids=s.get('participantIds');
      const li=document.createElement('li'),button=makeText('button','開啟與 '+titleFor(ids,uid)+' 的對話');
      button.type='button';
      button.onclick=()=>run((e,u)=>viewThread(s.id,ids,e,u));
      li.append(button);return li;
    }):[makeText('li','還沒有私訊對話。')]));
    testReady=true;
  }
  async function run(task) {
    const e=epoch,uid=auth.currentUser?.uid;
    if(busy||!uid)return;
    busy=true;sync();
    try {await task(e,uid);}
    catch(err) {
      if(live(e,uid))show(err?.code==='permission-denied'?'沒有此測試私訊的權限。':'操作未完成，請再試一次。');
    } finally {if(live(e,uid)){busy=false;sync();}}
  }
  peer.onchange=sync;
  refresh.onclick=()=>run(async(e,u)=>{
    await loadList(e,u);if(live(e,u)&&selected)await viewThread(selected.id,selected.ids,e,u);
    if(live(e,u))show('已重新讀取私訊。');
  });
  start.onclick=()=>run(async(e,u)=>{
    const to=peer.value;
    if(!validUid(to)||to===u||!people.has(to))return;
    const ids=[u,to].sort(),id=ids.join(':'),ref=doc(threadCol,id);
    let prior;
    try {prior=await getDocFromServer(ref);}
    catch(err) {if(err?.code!=='permission-denied')throw err;}
    if(!prior?.exists()){
      try{await setDoc(ref,{participantIds:ids,createdAt:serverTimestamp()});}
      catch(err){if(err?.code!=='permission-denied'||!(await getDocFromServer(ref)).exists())throw err;}
    }
    if(!live(e,u))return;
    await loadList(e,u);await viewThread(id,ids,e,u);
    if(live(e,u))show('已開啟測試對話。');
  });
  $('dm-form').onsubmit=event=>{
    event.preventDefault();
    const value=text.value.trim(),target=selected;
    if(!target||!value||Array.from(value).length>500)return;
    run(async(e,u)=>{
      await addDoc(messages(target.id),{senderUid:u,text:value,createdAt:serverTimestamp()});
      if(!live(e,u))return;
      text.value='';
      await viewThread(target.id,target.ids,e,u);
      if(live(e,u))show('已送出，並從測試伺服器讀回。');
    });
  };
  onAuthStateChanged(auth,user=>{
    epoch++;busy=false;selected=null;testReady=false;people.clear();
    peer.replaceChildren();threads.replaceChildren();inbox.replaceChildren();text.value='';
    threadBox.hidden=true;root.hidden=!user;sync();
    if(user)run(async(e,u)=>{
      show('正在載入測試私訊…');await loadList(e,u);
      if(live(e,u))show('只可使用虛構文字和 Staging 測試名片。');
    });
  });
}

