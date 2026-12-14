import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth,
  signInWithEmailAndPassword } from 'firebase/auth';
import { addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer,
  getDocsFromServer, getFirestore, limit, orderBy, query, serverTimestamp, setDoc, terminate, updateDoc, where } from 'firebase/firestore';
import { emulatorTarget } from './target.mjs';
const contexts=[];
const password='local-demo-only-2026';
function pair(name) {
  const app=initializeApp(emulatorTarget,name);
  const auth=getAuth(app);
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  const db=getFirestore(app);
  connectFirestoreEmulator(db,'127.0.0.1',8080);
  contexts.push({app,db});
  return {auth,db};
}
async function createTester(name) {
  const ctx=pair(name);
  const email=name+'@example.invalid';
  let user;
  try {({user}=await createUserWithEmailAndPassword(ctx.auth,email,password));}
  catch(e) {
    if(e.code!=='auth/email-already-in-use') throw e;
    ({user}=await signInWithEmailAndPassword(ctx.auth,email,password));
  }
  return {...ctx,uid:user.uid};
}
const ref=(ctx,uid)=>doc(ctx.db,'integrationChecks',uid);
let denialCount=0;
async function denied(op) {
  await assert.rejects(op, {code:'permission-denied'});
  denialCount++;
}
try {
  // Seed the allowlist as the local emulator admin, never against a hosted project.
  const a=await createTester('member');
  const b=await createTester('other');
  const c=await createTester('third-appointed');
  const outsider=await createTester('unlisted');
  const anon=pair('anonymous');
  const newcomer=await createTester('newcomer');
  const disabled=await createTester('disabled');
  for(const who of [a,b,c,newcomer,disabled]){
    const p='http://127.0.0.1:8080/v1/projects/demo-vnexus/databases/(default)/documents/integrationTesters/'+encodeURIComponent(who.uid);
    const r=await fetch(p,{method:'PATCH',headers:{'Content-Type':'application/json','Authorization':'Bearer owner'},body:JSON.stringify({fields:{enabled:{booleanValue:who!==disabled}}})});
    if(!r.ok) throw new Error('Local allowlist seeding failed: HTTP '+r.status);
  }
  const val=()=>({nonce:randomUUID(),updatedAt:serverTimestamp()});
  const saved=val();
  await setDoc(ref(a,a.uid),saved);
  assert.equal((await getDocFromServer(ref(a,a.uid))).get('nonce'),saved.nonce);
  await setDoc(ref(b,b.uid),val());
  await denied(()=>getDocFromServer(ref(b,a.uid)));
  await denied(()=>setDoc(ref(b,a.uid),val()));
  await denied(()=>getDocFromServer(ref(anon,a.uid)));
  await denied(()=>setDoc(ref(outsider,outsider.uid),val()));
  await denied(()=>setDoc(doc(outsider.db,'integrationTesters',outsider.uid),{enabled:true}));
  await denied(()=>setDoc(ref(a,a.uid),{...val(),extra:'blocked'}));
  await denied(()=>setDoc(doc(a.db,'members',a.uid),val()));
  await denied(()=>getDocsFromServer(collection(a.db,'integrationChecks')));
  await denied(()=>deleteDoc(ref(a,a.uid)));
  console.log('PASS: one server readback, two allowed accounts, nine expected denials.');
  const cards='stagingVtuberCards';
  const card=(ctx,owner)=>doc(ctx.db,cards,owner);
  const cardData=(displayName)=>({displayName,category:'遊戲',bio:'Staging 假資料',updatedAt:serverTimestamp()});
  await setDoc(card(a,a.uid),cardData('測試星貓'));
  assert.equal((await getDocFromServer(card(b,a.uid))).get('displayName'),'測試星貓');
  assert.equal((await getDocsFromServer(query(collection(b.db,cards),limit(12)))).size,1);
  await setDoc(card(a,a.uid),cardData('測試星貓改名'));
  await setDoc(card(b,b.uid),cardData('測試兔'));
  await denied(()=>setDoc(card(b,a.uid),cardData('不該能改')));
  await denied(()=>getDocFromServer(card(anon,a.uid)));
  await denied(()=>getDocFromServer(card(outsider,a.uid)));
  await denied(()=>setDoc(card(outsider,outsider.uid),cardData('未核准測試者')));
  await denied(()=>getDocsFromServer(collection(b.db,cards)));
  await denied(()=>getDocsFromServer(query(collection(b.db,cards),limit(21))));
  await denied(()=>setDoc(card(a,a.uid),{...cardData('隨意欄位'),role:'admin'}));
  await denied(()=>setDoc(card(a,a.uid),{...cardData('過長介紹'),bio:'x'.repeat(201)}));
  await denied(()=>setDoc(card(a,a.uid),{...cardData('不合法類型'),category:'not-allowed'}));
  await denied(()=>deleteDoc(card(a,a.uid)));
  assert.equal((await getDocFromServer(card(a,a.uid))).get('displayName'),'測試星貓改名');
  console.log('PASS: own card create/update; approved peer can read/list; ten expected card denials.');
  const board='stagingBulletins';
  const postData=(uid)=>({authorUid:uid,title:'測試貼文',body:'假資料',state:'published',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  const post=await addDoc(collection(a.db,board),postData(a.uid));
  const bPost=doc(b.db,board,post.id);
  const publicForB=query(collection(b.db,board),where('state','==','published'),limit(15));
  assert.equal((await getDocFromServer(bPost)).get('title'),'測試貼文');
  assert.equal((await getDocsFromServer(publicForB)).size,1);
  await updateDoc(post,{title:'測試貼文已編輯',updatedAt:serverTimestamp()});
  assert.equal((await getDocFromServer(bPost)).get('title'),'測試貼文已編輯');
  await denied(()=>updateDoc(bPost,{title:'其他人不能改',updatedAt:serverTimestamp()}));
  await denied(()=>updateDoc(bPost,{state:'archived',updatedAt:serverTimestamp()}));
  await denied(()=>addDoc(collection(b.db,board),postData(a.uid)));
  await denied(()=>getDocFromServer(doc(anon.db,board,post.id)));
  await denied(()=>addDoc(collection(outsider.db,board),postData(outsider.uid)));
  await denied(()=>getDocsFromServer(query(collection(b.db,board),limit(15))));
  await denied(()=>updateDoc(post,{createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  await denied(()=>updateDoc(post,{state:'archived',title:'下架不能混改內容',updatedAt:serverTimestamp()}));
  await updateDoc(post,{state:'archived',updatedAt:serverTimestamp()});
  assert.equal((await getDocFromServer(post)).get('state'),'archived');
  assert.equal((await getDocsFromServer(query(collection(a.db,board),where('authorUid','==',a.uid),limit(15)))).size,1);
  assert.equal((await getDocsFromServer(publicForB)).size,0);
  await denied(()=>getDocFromServer(bPost));
  await denied(()=>getDocsFromServer(query(collection(b.db,board),where('authorUid','==',a.uid),limit(15))));
  await denied(()=>updateDoc(post,{state:'published',updatedAt:serverTimestamp()}));
  await denied(()=>deleteDoc(post));
  console.log('PASS: create/edit/archive, peer list filters, and twelve expected bulletin denials.');
  const threadsCol='stagingThreads';
  const ids=[a.uid,b.uid].sort();
  const threadId=ids.join(':');
  const thread=(ctx,id=threadId)=>doc(ctx.db,threadsCol,id);
  const messageSet=(ctx,id=threadId)=>collection(thread(ctx,id),'messages');
  const message=(ctx,id)=>doc(messageSet(ctx),id);
  const threadData=(p)=>({participantIds:p,createdAt:serverTimestamp()});
  const msg=(senderUid,text)=>({senderUid,text,createdAt:serverTimestamp()});
  const queryThreads=(ctx)=>query(collection(ctx.db,threadsCol),where('participantIds','array-contains',ctx.uid),limit(20));
  const queryMessages=(ctx)=>query(messageSet(ctx),orderBy('createdAt','desc'),limit(30));
  await setDoc(thread(a),threadData(ids));
  assert.deepEqual((await getDocFromServer(thread(b))).get('participantIds'),ids);
  assert.equal((await getDocsFromServer(queryThreads(b))).size,1);
  assert.equal((await getDocsFromServer(queryThreads(c))).size,0);
  const fromA=await addDoc(messageSet(a),msg(a.uid,'測試 A → B'));
  const fromB=await addDoc(messageSet(b),msg(b.uid,'測試 B → A'));
  assert.equal((await getDocFromServer(message(b,fromA.id))).get('text'),'測試 A → B');
  assert.equal((await getDocFromServer(message(a,fromB.id))).get('text'),'測試 B → A');
  assert.equal((await getDocsFromServer(queryMessages(b))).size,2);
  await denied(()=>getDocFromServer(thread(c)));
  await denied(()=>getDocFromServer(message(c,fromA.id)));
  await denied(()=>getDocsFromServer(queryMessages(c)));
  await denied(()=>getDocFromServer(message(anon,fromA.id)));
  await denied(()=>addDoc(messageSet(c),msg(c.uid,'第三人不可送出')));
  await denied(()=>addDoc(messageSet(b),msg(a.uid,'成員也不能冒名')));
  await denied(()=>setDoc(thread(c,[c.uid,a.uid].sort().join(':')),threadData(ids)));
  await denied(()=>updateDoc(thread(a),{participantIds:[a.uid,c.uid].sort()}));
  await denied(()=>addDoc(messageSet(a),{...msg(a.uid,'額外不受支援欄位'),attachment:'no'}));
  await denied(()=>addDoc(messageSet(a),msg(a.uid,'x'.repeat(501))));
  await denied(()=>deleteDoc(message(a,fromA.id)));
  await denied(()=>updateDoc(message(a,fromA.id),{text:'事後不可改寫'}));
  await denied(()=>getDocsFromServer(query(collection(b.db,threadsCol),limit(20))));
  await denied(()=>getDocsFromServer(query(messageSet(b),limit(31))));
  await denied(()=>getDocsFromServer(queryThreads(outsider)));
  const blockedPair=[a.uid,outsider.uid].sort();
  await denied(()=>setDoc(thread(a,blockedPair.join(':')),threadData(blockedPair)));
  console.log('PASS: A and B exchanged messages; enrolled C saw no thread; sixteen expected DM denials.');

  await denied(()=>getDocFromServer(card(disabled,a.uid)));
  const disabledPair=[a.uid,disabled.uid].sort();
  await denied(()=>setDoc(thread(a,disabledPair.join(':')),threadData(disabledPair)));
  // Only the emulator owner can seed the review role.
  const grant='http://127.0.0.1:8080/v1/projects/demo-vnexus/databases/(default)/documents/stagingReviewers/'+c.uid;
  const role=await fetch(grant,{method:'PATCH',headers:{'Content-Type':'application/json','Authorization':'Bearer owner'},
    body:JSON.stringify({fields:{enabled:{booleanValue:true}}})});
  assert.equal(role.ok,true);
  const review=(ctx,id=a.uid)=>doc(ctx.db,'stagingReviews',id);
  const version=async()=> (await getDocFromServer(card(a,a.uid))).get('updatedAt');
  const decision=(state,cardUpdatedAt)=>({state,cardUpdatedAt,updatedAt:serverTimestamp()});
  const v1=await version();
  await denied(()=>setDoc(doc(a.db,'stagingReviewers',a.uid),{enabled:true}));
  await denied(()=>setDoc(review(a),decision('approved',v1)));
  await setDoc(review(a),decision('pending',v1));
  await denied(()=>getDocFromServer(review(b)));
  await denied(()=>setDoc(review(b),decision('approved',v1)));
  await denied(()=>setDoc(review(a),decision('approved',v1)));
  await setDoc(card(a,a.uid),{...cardData('測試星貓'),specialty:'繪圖',schedule:'皆可',platform:'Twitch'});
  await denied(()=>setDoc(review(c),decision('approved',v1)));
  const v2=await version();
  await setDoc(review(a),decision('pending',v2));
  await setDoc(review(c),decision('rejected',v2));
  await setDoc(review(a),decision('pending',v2));
  await setDoc(review(c),decision('approved',v2));
  assert.equal((await getDocFromServer(review(b))).get('state'),'approved');
  await denied(()=>setDoc(card(a,a.uid),{...cardData('無效類型'),specialty:'系統'}));
  await setDoc(card(a,a.uid),cardData('測試星貓改名'));
  assert.ok(!v2.isEqual(await version()));
  console.log('PASS: reviewer grants, private submissions, stale reviews, rejection and resubmission.');

  const story=ctx=>doc(ctx.db,'stagingStories',a.uid);
  const textData=text=>({text,updatedAt:serverTimestamp()});
  await setDoc(story(a),textData('短文'));
  assert.equal((await getDocFromServer(story(b))).get('text'),'短文');
  await denied(()=>setDoc(story(b),textData('不可代發')));
  await denied(()=>setDoc(story(a),textData('x'.repeat(201))));
  await denied(()=>getDocFromServer(story(outsider)));
  await denied(()=>deleteDoc(story(b)));
  await deleteDoc(story(a));
  const inbox=ctx=>doc(ctx.db,'stagingInbox',a.uid);
  await setDoc(inbox(a),{readAt:serverTimestamp()});
  await denied(()=>setDoc(inbox(b),{readAt:serverTimestamp()}));
  await denied(()=>getDocFromServer(inbox(b)));
  await denied(()=>setDoc(inbox(a),{readAt:new Date(0)}));
  console.log('PASS: story ownership, length limit and private read markers.');

  await setDoc(card(c,c.uid),cardData('測試鹿'));
  for (const [group,fields] of [
    ['stagingBulletins',{kind:'派對合作',seats:2,startsAt:null}],
    ['stagingCommissions',{kind:'剪輯',budget:'依報價'}],
  ]) {
    const create=data=>addDoc(collection(a.db,group),{...postData(a.uid),...fields,...data});
    await denied(()=>create({applicants:[b.uid]}));
    await denied(()=>create({kind:'無效'}));
    const item=await create({});
    const itemFor=ctx=>doc(ctx.db,group,item.id);
    const respond=(ctx,applicants)=>updateDoc(itemFor(ctx),{applicants,respondedAt:serverTimestamp()});
    await denied(()=>respond(b,[c.uid]));
    await denied(()=>respond(a,[a.uid]));
    await respond(b,[b.uid]);
    await denied(()=>respond(b,[b.uid,b.uid]));
    await denied(()=>respond(c,[]));
    await denied(()=>respond(a,[]));
    await denied(()=>updateDoc(itemFor(b),{title:'非作者不可編輯',updatedAt:serverTimestamp()}));
    if (group==='stagingBulletins') await denied(()=>respond(c,[b.uid,c.uid]));
    await respond(b,[]);
    await updateDoc(item,{title:'作者更新',updatedAt:serverTimestamp()});
    await updateDoc(item,{state:'archived',updatedAt:serverTimestamp()});
    await denied(()=>respond(b,[b.uid]));
    await denied(()=>getDocFromServer(itemFor(b)));
    await denied(()=>getDocFromServer(itemFor(outsider)));
    console.log('PASS: '+group+' owner lifecycle and self-only responses.');
  }
  console.log('PASS: '+denialCount+' expected permission denials, including disabled accounts.');
} finally {
  await Promise.all(contexts.map(async({app,db})=>{await terminate(db);await deleteApp(app);}));
}
