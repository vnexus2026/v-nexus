import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, GoogleAuthProvider, getAuth, inMemoryPersistence, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer,
  getFirestore, limit, query } from 'firebase/firestore';
import { emulatorTarget } from '../integration/target.mjs';

export async function connectDirectory(publish) {
  const stage=__VN_NATIVE_STAGE__;
  if (stage ? stage.origin!==location.origin : !['127.0.0.1','localhost'].includes(location.hostname)){
    throw new Error('Native beta origin mismatch');
  }
  const app=initializeApp(stage?.config??emulatorTarget,'vnexus-native-beta');
  const auth=getAuth(app), db=getFirestore(app);
  if(!stage){
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
    connectFirestoreEmulator(db,'127.0.0.1',8080);
  }
  await setPersistence(auth,inMemoryPersistence);
  let revision=0;
  const unsubscribe=onAuthStateChanged(auth,async user=>{
    const epoch=++revision;
    if(!user){publish({who:null,cards:null,error:null});return;}
    publish({who:{uid:'staging-'+user.uid,displayName:'測試帳號'},cards:[],error:null});
    try{
      const allowed=await getDocFromServer(doc(db,'integrationTesters',user.uid));
      if(!allowed.exists())throw Object.assign(new Error('not allowlisted'),{code:'permission-denied'});
      const response=await getDocsFromServer(query(collection(db,'stagingVtuberCards'),limit(20)));
      if(epoch!==revision||auth.currentUser?.uid!==user.uid)return;
      const cards=response.docs.flatMap(s=>{
        const {displayName,category,bio}=s.data();
        if(typeof displayName!=='string'||typeof category!=='string'||typeof bio!=='string')return [];
        return [{id:'staging-'+s.id,name:displayName,description:bio,tags:[category],
          mainPlatform:'未提供',agency:'測試名片',__stagingDirectory:true}];
      });
      publish({who:{uid:'staging-'+user.uid,displayName:'測試帳號'},cards,error:null});
    } catch(err){
      if(epoch===revision&&auth.currentUser?.uid===user.uid)publish({
        who:{uid:'staging-'+user.uid,displayName:'測試帳號'},cards:[],
        error:err?.code==='permission-denied'?'此帳號尚未加入測試白名單。':'無法讀取測試名片。'
      });
    }
  });
  return {
    async login(changeAccount=false) {
      if(!stage){await signInWithEmailAndPassword(auth,'member@example.invalid','local-demo-only-2026');return true;}
      const provider=new GoogleAuthProvider();
      if(changeAccount)provider.setCustomParameters({prompt:'select_account'});
      await signInWithPopup(auth,provider);
      return true;
    },
    logout:()=>signOut(auth),
    unsubscribe:()=>{revision++;unsubscribe();}
  };
}
