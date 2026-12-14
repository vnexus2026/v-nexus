import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, serverTimestamp, setDoc } from 'firebase/firestore';
const $ = (id) => document.getElementById(id);
const categoryChoices = new Set(['遊戲', '聊天', '音樂', '創作', '其他']);
const group = 'stagingVtuberCards';
function fieldLimit(value, length) { return Array.from(value).length <= length; }

export function mountCards(auth, db) {
  const form = $('card-form');
  const save = $('card-save');
  const status = (s) => { $('cards-status').textContent = s; };
  let revision = 0;
  let writableUid = '';
  const active = (epoch, uid) => epoch === revision && auth.currentUser?.uid === uid;
  function listCards(docs, uid) {
    const rows = docs.map((snap) => {
      const card = snap.data();
      const row = document.createElement('li');
      const title = document.createElement('strong');
      const bio = document.createElement('p');
      title.textContent = `${card.displayName}・${card.category}${snap.id === uid ? '（我的名片）' : ''}`;
      bio.textContent = card.bio;
      row.append(title,bio);
      return row;
    });
    if (!rows.length) {
      const empty = document.createElement('li');
      empty.textContent = '還沒有測試名片。先建立一張吧。';
      rows.push(empty);
    }
    $('card-list').replaceChildren(...rows);
  }
  async function load(uid, epoch, populate) {
    const own = await getDocFromServer(doc(db, group, uid));
    const cards = await getDocsFromServer(query(collection(db, group), limit(12)));
    if (!active(epoch,uid)) return;
    if (populate && own.exists()) {
      const card=own.data();
      $('card-name').value=card.displayName;
      $('card-category').value=card.category;
      $('card-bio').value=card.bio;
    }
    const visible = cards.docs.filter(x=>x.id!==uid);
    if(own.exists()) visible.unshift(own);
    listCards(visible,uid);
    writableUid=uid;
  }
  function detail(error) {
    return error?.code === 'permission-denied'
      ? '此帳號沒有名片權限，請確認是否已加入 Staging 測試白名單。'
      : '無法連上測試資料庫。請稍後再試。';
  }
  onAuthStateChanged(auth, (user) => {
    const epoch = ++revision;
    writableUid = '';
    form.reset();
    $('card-list').replaceChildren();
    $('cards').hidden = !user;
    save.disabled = true;
    if(!user) return;
    status('正在載入…');
    load(user.uid,epoch,true)
      .then(()=>{if (active(epoch,user.uid))status('已讀取測試名片。');})
      .catch(error=>{if (active(epoch,user.uid))status(detail(error));})
      .finally(()=>{if (active(epoch,user.uid))save.disabled=writableUid!==user.uid;});
  });
  form.addEventListener('submit',async (event) => {
    event.preventDefault();
    const uid=auth.currentUser?.uid;
    const epoch=revision;
    if(!uid || uid!==writableUid || save.disabled) return;
    const displayName=$('card-name').value.trim();
    const category=$('card-category').value;
    const bio=$('card-bio').value.trim();
    if(!displayName || !fieldLimit(displayName,40) || !categoryChoices.has(category) || !fieldLimit(bio,200)) {
      status('請檢查暱稱（1–40 字）與介紹（最多 200 字）。');
      return;
    }
    save.disabled=true;
    status('正在儲存…');
    try {
      await setDoc(doc(db,group,uid),{displayName,category,bio,updatedAt:serverTimestamp()});
      await load(uid,epoch,false);
      if(active(epoch,uid))status('已儲存，並從測試伺服器重新讀取。');
    } catch(error) {
      if(active(epoch,uid))status(detail(error));
    } finally {
      if(active(epoch,uid))save.disabled=false;
    }
  });
}
