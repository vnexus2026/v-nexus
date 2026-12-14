import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, connectAuthEmulator, inMemoryPersistence, getAuth, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, getDocFromServer, doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore';
import { emulatorTarget } from './target.mjs';
import { mountCards } from './cards.js';
import { mountPartnerDirectory } from './partner-directory.jsx';
import { mountBulletin } from './bulletin.js';
import { mountMessages } from './messages.js';
import { mountBetaNavigation } from './beta-nav.jsx';

const $ = (id) => document.getElementById(id);
const status = (message) => { $('status').textContent = message; };
const stage = __VN_INTEGRATION_STAGE__;
const loopback = new Set(['127.0.0.1','localhost']);
async function start() {
  if (stage ? location.origin !== stage.origin : !loopback.has(location.hostname)) {
    status('位置與設定不符，已停止，不會連線。');
    return;
  }
  const cfg = stage ? stage.config : emulatorTarget;
  const app = initializeApp(cfg,'vnexus-isolated-integration');
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (!stage) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099',{disableWarnings:true});
    connectFirestoreEmulator(db,'127.0.0.1',8080);
  }
  await setPersistence(auth,inMemoryPersistence);
  mountCards(auth,db,mountPartnerDirectory($('partner-root')));
  mountBulletin(auth,db);
  mountMessages(auth,db);
  const beta = mountBetaNavigation();
  $('environment').textContent = stage ? '獨立 Firebase：'+cfg.projectId : '本機模擬器：'+cfg.projectId;
  let busy=false;
  const toggle=()=>{
    const signed=Boolean(auth.currentUser);
    $('login').disabled=signed||busy;
    $('write').disabled=!signed||busy;
    $('logout').disabled=!signed||busy;
  };
  const run=async(op)=>{
    if(busy)return;
    busy=true; toggle();
    try { await op(); }
    catch (error) {
      const code=String(error?.code??'unknown').replace(/[^a-z0-9/-]/gi,'');
      status(code.includes('permission-denied') ? '尚未列入測試名單，或沒有讀寫權限。' : '未完成：'+code);
    } finally { busy=false;toggle(); }
  };
  onAuthStateChanged(auth,(user)=>{
    status(user?'已登入測試帳號。':'尚未登入。');
    beta(Boolean(user));
    toggle();
  });
  $('login').onclick=()=>run(async()=>{
    if(stage) await signInWithPopup(auth,new GoogleAuthProvider());
    else await signInWithEmailAndPassword(auth,'member@example.invalid','local-demo-only-2026');
  });
  $('logout').onclick=()=>run(()=>signOut(auth));
  $('write').onclick=()=>run(async()=>{
    const user=auth.currentUser;
    if(!user) return;
    const nonce=crypto.randomUUID();
    const ref=doc(db,'integrationChecks',user.uid);
    await setDoc(ref,{nonce,updatedAt:serverTimestamp()});
    const read=await getDocFromServer(ref);
    if(!read.exists()||read.get('nonce')!==nonce) throw new Error('invalid-readback');
    status('通過：測試記錄寫入並由伺服器讀回。');
  });
}
start().catch(()=>status('無法初始化測試環境，已停止。'));
