import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, GoogleAuthProvider, getAuth, inMemoryPersistence, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { addDoc, arrayRemove, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc,
  getDocFromServer, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc,
  updateDoc, where } from 'firebase/firestore';
import { emulatorTarget } from '../integration/target.mjs';

const stage = __VN_NATIVE_STAGE__;
const boards = {bulletin:'stagingBulletins', 'commission-board':'stagingCommissions'};
const row = d => ({...d.data(), id:d.id});
const validId = id => /^[A-Za-z0-9_-]{1,128}$/.test(id);

export async function connect(publish) {
  if (__VN_NATIVE_EMULATOR__ ? !['127.0.0.1','localhost'].includes(location.hostname) : stage.origin !== location.origin) {
    throw new Error('Native beta origin mismatch');
  }
  const app = initializeApp(__VN_NATIVE_EMULATOR__ ? emulatorTarget : stage.config, 'vnexus-native-beta');
  const auth = getAuth(app), db = getFirestore(app);
  if (__VN_NATIVE_EMULATOR__) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  await setPersistence(auth, inMemoryPersistence);
  let revision = 0;
  const unsubscribe = onAuthStateChanged(auth, async user => {
    const epoch = ++revision;
    const current = () => epoch === revision && auth.currentUser?.uid === user?.uid;
    if (!user) return publish({});
    const uid = user.uid;
    publish({uid, loading:true});
    try {
      // Confirm access with the server before rendering any account data.
      const own = await getDocFromServer(doc(db,'stagingVtuberCards',uid));
      if (current()) publish({uid, api:session(db,uid,current), initialCard:own.exists()?row(own):null});
    } catch (e) {
      if (current()) publish({uid,error:e.code === 'permission-denied'
        ? '此帳號尚未加入測試白名單。' : '無法讀取測試站，請重新登入。'});
    }
  });
  return {
    async login(changeAccount=false) {
      if (__VN_NATIVE_EMULATOR__) {
        const test = new URLSearchParams(location.search).get('tester');
        const name = ['other','third-appointed','unlisted','newcomer'].includes(test) ? test : 'member';
        return signInWithEmailAndPassword(auth, name+'@example.invalid','local-demo-only-2026');
      }
      const provider = new GoogleAuthProvider();
      if (changeAccount) provider.setCustomParameters({prompt:'select_account'});
      return signInWithPopup(auth,provider);
    },
    logout:()=>signOut(auth),
    unsubscribe:()=>{revision++; unsubscribe();}
  };
}

function session(db,uid,current) {
  const card = doc(db,'stagingVtuberCards',uid);
  const story = doc(db,'stagingStories',uid);
  const review = doc(db,'stagingReviews',uid);
  const inbox = doc(db,'stagingInbox',uid);
  const verify = () => { if (!current()) throw new Error('Session changed'); };
  const feed = (group,...filters) => query(collection(db,group), ...filters, limit(20));
  const newest = orderBy('createdAt','desc');
  const messages = id => collection(db,'stagingThreads',id,'messages');
  const sources = {
    cards:feed('stagingVtuberCards',orderBy('updatedAt','desc')),
    own:card, story, review, inbox, role:doc(db,'stagingReviewers',uid),
    approved:feed('stagingReviews',where('state','==','approved')),
    pending:feed('stagingReviews',where('state','==','pending')),
    stories:feed('stagingStories',orderBy('updatedAt','desc')),
    threads:feed('stagingThreads',where('participantIds','array-contains',uid)),
  };
  for (const [key,group] of Object.entries(boards)) {
    sources[key]=feed(group,where('state','==','published'),newest);
    sources[key+'Mine']=feed(group,where('authorUid','==',uid),newest);
  }
  function watch(key, next, fail, id) {
    verify();
    const ref = key==='messages' || key==='latest'
      ? query(messages(id), newest, limit(key==='latest'?1:30))
      : key==='person' ? doc(db,'stagingVtuberCards',id) : sources[key];
    return onSnapshot(ref, {includeMetadataChanges:true}, snap=>{
      if (!current() || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      next(snap.docs ? snap.docs.map(row) : snap.exists()?row(snap):null);
    }, e=>{if (current()) fail(e);});
  }
  async function send(peer,text) {
    verify();
    if (!validId(peer) || peer===uid) throw new Error('Invalid recipient');
    const ids=[uid,peer].sort(), id=ids.join(':');
    const ref=doc(db,'stagingThreads',id);
    let prior;
    try { prior=await getDocFromServer(ref); }
    catch (e) { if (e.code!=='permission-denied') throw e; }
    // Reading a nonexistent thread is denied. A concurrent first message may create it.
    if (!prior?.exists()) {
      verify();
      try { await setDoc(ref,{participantIds:ids,createdAt:serverTimestamp()}); }
      catch (e) { if (e.code!=='permission-denied'||!(await getDocFromServer(ref)).exists()) throw e; }
    }
    verify();
    await addDoc(messages(id),{senderUid:uid,text:text.trim(),createdAt:serverTimestamp()});
  }
  return {
    watch, send,
    saveCard(fields) {
      verify();
      return setDoc(card,{...fields,updatedAt:serverTimestamp()});
    },
    submit(cardUpdatedAt) {
      verify();
      return setDoc(review,{state:'pending',cardUpdatedAt,updatedAt:serverTimestamp()});
    },
    decide(id,state,cardUpdatedAt) {
      verify();
      return setDoc(doc(db,'stagingReviews',id),{state,cardUpdatedAt,updatedAt:serverTimestamp()});
    },
    publishStory(text) {
      verify();
      return text ? setDoc(story,{text,updatedAt:serverTimestamp()}) : deleteDoc(story);
    },
    savePost(key,id,fields) {
      verify();
      const group = collection(db,boards[key]);
      const data = {...fields,updatedAt:serverTimestamp()};
      if (id) return updateDoc(doc(group,id),data);
      return addDoc(group,{...data,state:'published',authorUid:uid,createdAt:serverTimestamp()});
    },
    respond(key,id,joined) {
      verify();
      return updateDoc(doc(db,boards[key],id),{
        applicants:joined?arrayRemove(uid):arrayUnion(uid),respondedAt:serverTimestamp()
      });
    },
    markRead() {
      verify();
      return setDoc(inbox,{readAt:serverTimestamp()});
    }
  };
}
