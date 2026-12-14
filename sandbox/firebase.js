/**
 * Preview build only. A tab-sized data set for exercising the actual React
 * components. No SDK instances, remote requests, credentials, or mail jobs.
 */
import { initialData, accounts } from './fixtures.js';

const BASE = 'artifacts/v-nexus-official/public/data/';
const STORE = 'vn2:changes';
const ROLE = 'vn2:role';
const read = key => {
    try { return sessionStorage.getItem(key); } catch { return null; }
};
const write = (key, value) => {
    try { sessionStorage.setItem(key, value); }
    catch {
        // Browsers with session storage disabled can still run the preview.
        if (!window.__VN_STORAGE_WARNING__) {
            window.__VN_STORAGE_WARNING__ = true;
            console.warn('預覽儲存空間不足，重新載入時可能遺失本次修改。');
        }
    }
};
const copy = source => source == null ? source : JSON.parse(JSON.stringify(source));
const noop = () => {};
const emptyService = () => ({});
export const initializeApp = emptyService;
export const initializeAppCheck = () => null;
export const initializeFirestore = emptyService;
export const persistentLocalCache = emptyService;
export const persistentMultipleTabManager = emptyService;
export const getFunctions = emptyService;
export const getAnalytics = () => null;
export const logEvent = noop;
export const getMessaging = emptyService;
export const onMessage = () => noop;
export const getToken = async () => 'preview-only';
export class ReCaptchaV3Provider {}

// The auth object contains only one of the fictional accounts, or null.
export class GoogleAuthProvider {
    setCustomParameters(options) { this.options = options; }
}
function asUser(role) {
    return Object.hasOwn(accounts, role) && accounts[role]
        ? { ...accounts[role], getIdToken: async () => 'preview-only' }
        : null;
}
const auth = {currentUser: asUser(window.__VN_ROLE__ || read(ROLE) || 'guest')};
const observers = new Set();
export const getAuth = () => auth;
export function onAuthStateChanged(_, callback) {
    observers.add(callback);
    queueMicrotask(() => { if (observers.has(callback)) callback(auth.currentUser); });
    return () => observers.delete(callback);
}
function switchRole(role) {
    window.__VN_ROLE__ = role;
    write(ROLE, role);
    auth.currentUser = asUser(role);
    for (const listener of observers) listener(auth.currentUser);
    window.__VN_AUTH_CHANGE__?.(role);
}
export async function signInWithPopup(_, provider) {
    const alternate = provider?.options?.prompt === 'select_account' &&
        auth.currentUser?.uid === accounts.member.uid;
    switchRole(alternate ? 'newbie' : 'member');
    return {user: auth.currentUser};
}
export async function signOut() { switchRole('guest'); }

// Preserve only changed documents and tombstones. Fixture data and compressed
// images are never copied wholesale into browser storage.
const docs = new Map(Object.entries(initialData));
let changes;
try { changes = new Map(JSON.parse(read(STORE) || '[]')); }
catch { changes = new Map(); }
for (const [path, row] of changes) {
    if (row === null) docs.delete(path);
    else docs.set(path, row);
}
function reference(type, parent, parts) {
    const path = [parent?.path, ...parts].filter(Boolean).join('/').replace(/^\/+|\/+$/g, '');
    return {type, path, id: path.slice(path.lastIndexOf('/') + 1)};
}
export const collection = (db, ...parts) => reference('collection', db, parts);
export const doc = (db, ...parts) => reference('doc', db, parts);
export const where = (field, operator, value) => ({type:'where', field, operator, value});
export const orderBy = (field, direction='asc') => ({type:'orderBy', field, direction});
export const limit = size => ({type:'limit', size});
export const query = (parent, ...constraints) =>
    ({...parent, constraints: [...(parent.constraints || []), ...constraints]});

function documentSnapshot(ref) {
    const row = docs.get(ref.path);
    return {id:ref.id, ref, exists:() => row !== undefined, data:() => copy(row)};
}
function matches(actual, operator, expected) {
    switch (operator) {
        case '==': return actual === expected;
        case 'array-contains': return Array.isArray(actual) && actual.includes(expected);
        case '>': return actual > expected;
        case '<': return actual < expected;
        case '>=': return actual >= expected;
        case '<=': return actual <= expected;
        default: throw new Error('預覽不支援此查詢條件');
    }
}
function snapshot(ref) {
    if (ref.type === 'doc') return documentSnapshot(ref);
    const prefix = ref.path + '/';
    let paths = [...docs.keys()].filter(key =>
        key.startsWith(prefix) && !key.slice(prefix.length).includes('/'));
    for (const condition of ref.constraints || []) {
        const {type, field, operator, value, direction, size} = condition;
        if (type === 'where') {
            paths = paths.filter(key => matches(docs.get(key)[field], operator, value));
        } else if (type === 'orderBy') {
            paths = paths.filter(key => docs.get(key)[field] !== undefined)
                .sort((x, y) => {
                    const a = docs.get(x)[field], b = docs.get(y)[field];
                    return (direction === 'desc' ? -1 : 1) *
                        (a === b ? 0 : a < b ? -1 : 1);
                });
        } else if (type === 'limit') paths = paths.slice(0, size);
    }
    const result = paths.map(path => documentSnapshot(doc(null, path)));
    return {docs: result, empty: !result.length, size: result.length,
        forEach: callback => result.forEach(callback)};
}
export const getDoc = async ref => documentSnapshot(ref);
export const getDocs = async ref => snapshot(ref);
window.__VN_READ__ = path => snapshot(collection(null, path.startsWith(BASE) ? path : BASE + path))
    .docs.map(row => ({...row.data(), id:row.id}));

// Notify only listeners on the document or direct parent collection. In
// particular, updating room read receipts must never replay message events.
const listeners = new Set();
function schedule(entry) {
    if (entry.pending) return;
    entry.pending = true;
    queueMicrotask(async () => {
        entry.pending = false;
        if (!listeners.has(entry)) return;
        try { await entry.callback(snapshot(entry.ref)); }
        catch (error) { entry.report(error); }
    });
}
export function onSnapshot(ref, callback, report = console.error) {
    const entry = {ref, callback, report, pending:false};
    listeners.add(entry);
    schedule(entry);
    return () => listeners.delete(entry);
}

const op = Symbol('preview-field-operation');
export const increment = value => ({[op]:'increment', value});
export const arrayUnion = (...items) => ({[op]:'union', items});
export const arrayRemove = (...items) => ({[op]:'remove', items});
export const deleteField = () => ({[op]:'delete'});
function assign(row, path, update) {
    const keys = path.split('.');
    if (keys.some(part => ['__proto__', 'prototype', 'constructor'].includes(part)))
        throw new Error('欄位名稱無效');
    const key = keys.pop();
    for (const part of keys) {
        if (!row[part] || typeof row[part] !== 'object') row[part] = {};
        row = row[part];
    }
    const previous = row[key];
    const items = Array.isArray(previous) ? previous : [];
    switch (update?.[op]) {
        case 'delete': delete row[key]; break;
        case 'increment': row[key] = (typeof previous === 'number' ? previous : 0) + update.value; break;
        case 'union': row[key] = [...new Set([...items, ...update.items])]; break;
        case 'remove': row[key] = items.filter(id => !update.items.includes(id)); break;
        default: row[key] = copy(update);
    }
}
function commit(operations) {
    const staged = new Map();
    for (const {ref, kind, fields, merge} of operations) {
        const path = ref.path;
        const previous = staged.has(path) ? staged.get(path) : docs.get(path);
        if (kind === 'delete') {
            if (previous) staged.set(path, null);
            continue;
        }
        if (kind === 'update' && !previous) {
            // Opening a first conversation clears read receipts before the
            // first message has created the room.
            if (path.startsWith(BASE+'chat_rooms/') && fields.unreadBy?.[op] === 'remove') continue;
            throw new Error('找不到這筆預覽資料');
        }
        const row = merge && previous ? copy(previous) : {};
        for (const [key, update] of Object.entries(fields)) assign(row, key, update);
        if (JSON.stringify(row) !== JSON.stringify(previous)) staged.set(path, row);
    }
    if (!staged.size) return;
    const changed = new Set();
    for (const [path, row] of staged) {
        if (row === null) docs.delete(path);
        else docs.set(path, row);
        changes.set(path, row);
        changed.add(path);
        changed.add(path.slice(0, path.lastIndexOf('/')));
    }
    write(STORE, JSON.stringify([...changes]));
    for (const entry of listeners) if (changed.has(entry.ref.path)) schedule(entry);
}
export const setDoc = async (ref, fields, options={}) =>
    commit([{ref, kind:'set', fields, merge:options.merge}]);
export const updateDoc = async (ref, fields) => commit([{ref, kind:'update', fields, merge:true}]);
export const deleteDoc = async ref => commit([{ref, kind:'delete'}]);
function newDoc(parent) {
    const id = 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10);
    return doc(parent, id);
}
export async function addDoc(parent, fields) {
    const ref = newDoc(parent);
    await setDoc(ref, fields);
    return ref;
}
export function writeBatch() {
    const ops = [];
    return {
        set(ref, fields, options={}) { ops.push({ref, kind:'set', fields, merge:options.merge}); return this; },
        update(ref, fields) { ops.push({ref, kind:'update', fields, merge:true}); return this; },
        delete(ref) { ops.push({ref, kind:'delete'}); return this; },
        async commit() { commit(ops); ops.length = 0; }
    };
}

// Local image previews use the compressed representation already prepared
// by the app's cropper. No files or signed URLs are sent anywhere.
export const getStorage = emptyService;
export const ref = (_, path) => ({path});
export async function uploadString(target, image) {
    if (!/^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,/i.test(image))
        throw new Error('請選擇可預覽的圖片格式');
    target.preview = image;
    return {ref:target};
}
export const getDownloadURL = async target => target.preview;

// Cloud Function contracts used by V-Nexus. No calls leave the page.
const record = (name, id) => doc(null, BASE + name, id);
const rows = name => collection(null, BASE + name);
const ok = (payload = {}) => ({data: {success:true, ...payload}});
const profile = uid => docs.get(BASE + 'vtubers/' + uid);
function requireAdmin() {
    if (auth.currentUser?.uid !== accounts.admin.uid) throw new Error('請先切換到管理員預覽');
}
function requireVerified(user) {
    const v = profile(user.uid);
    if (user.uid !== accounts.admin.uid && (!v?.isVerified || v.isBlacklisted ||
        ['graduated','sleep'].includes(v.activityStatus))) {
        throw new Error('請先完成名片審核');
    }
}
function reviewCard({uid, action, reason}) {
    requireAdmin();
    const v = profile(uid);
    if (!v) throw new Error('找不到這張名片');
    if (!['approve','reject'].includes(action)) throw new Error('不支援的審核動作');
    const approved = action === 'approve';
    if (!approved && !reason?.trim()) throw new Error('請填寫退回原因');
    const status = approved ? 'approved' : 'rejected';
    const updates = {
        isVerified:approved, verificationStatus:status, showVerificationModal:status,
        verificationNote:approved ? '' : reason.trim(), updatedAt:Date.now(),
        rejectionCount:approved ? 0 : Number(v.rejectionCount || 0) + 1,
        lastRejectedAt:approved ? 0 : Date.now()
    };
    const batch = writeBatch();
    batch.update(record('vtubers', uid), updates);
    batch.set(newDoc(rows('notifications')), {
        userId:uid, fromUserId:accounts.admin.uid, fromUserName:'管理員（預覽）',
        type:'card_review', createdAt:Date.now(), read:false,
        message:approved ? '你的名片已通過審核。' : '請修改名片後再送審。' + reason.trim()
    });
    return batch.commit().then(() => ok({updates, emailWarning:'已更新預覽通知，未寄信'}));
}
async function updateApplication({requestId, action}, user) {
    const ref = record('commission_requests', requestId);
    const request = docs.get(ref.path);
    if (!request || request.status === 'closed') throw new Error('此委託已關閉');
    if (request.userId === user.uid) throw new Error('不能申請自己的委託');
    if (!['apply','cancel'].includes(action)) throw new Error('不支援的委託操作');
    const joining = action === 'apply';
    const list = request.applicants || [];
    if (joining && !list.includes(user.uid) && list.length >= 5)
        throw new Error('這則委託已達 5 名提案人上限');
    await updateDoc(ref, {applicants:joining ? arrayUnion(user.uid) : arrayRemove(user.uid)});
    return ok({message:joining ? '已在預覽中送出接案意願' : '已取消接案意願'});
}
async function submitComment({storyOwnerId, statusMessageUpdatedAt, text}, user) {
    requireVerified(user);
    const story = profile(storyOwnerId);
    if (!text?.trim() || text.trim().length > 200) throw new Error('留言需為 1 到 200 字');
    if (!story?.statusMessage || Number(story.statusMessageUpdatedAt) !== Number(statusMessageUpdatedAt)
        || (story.statusMessageExpiresAt && story.statusMessageExpiresAt < Date.now())) {
        throw new Error('動態已更新或到期');
    }
    const author = profile(user.uid);
    const ref = newDoc(rows('vtubers/' + storyOwnerId + '/status_comments'));
    const comment = {
        commenterId:user.uid, commenterName:author?.name || user.displayName,
        commenterAvatar:author?.avatar || user.photoURL || '',
        statusMessageUpdatedAt, text:text.trim(), createdAt:Date.now()
    };
    const batch = writeBatch().set(ref, comment);
    if (storyOwnerId !== user.uid) {
        batch.set(newDoc(rows('notifications')), {
            userId:storyOwnerId, fromUserId:user.uid, fromUserName:comment.commenterName,
            fromUserAvatar:comment.commenterAvatar, type:'status_comment',
            message:'回覆了你的動態「' + comment.text + '」', read:false, createdAt:comment.createdAt
        });
    }
    await batch.commit();
    return ok({id:ref.id});
}
async function removeComment({storyOwnerId, commentId}, user) {
    const ref = record('vtubers/' + storyOwnerId + '/status_comments', commentId);
    const comment = docs.get(ref.path);
    if (!comment) throw new Error('找不到這則留言');
    if (![storyOwnerId, comment.commenterId, accounts.admin.uid].includes(user.uid))
        throw new Error('無法刪除別人的留言');
    await deleteDoc(ref);
    return ok();
}
async function sendFeedback({message, pagePath}, user) {
    requireVerified(user);
    if (!message?.trim()) throw new Error('請先輸入回饋內容');
    const author = profile(user.uid);
    const report = {
        message:message.trim(), pagePath, status:'open', userId:user.uid,
        userName:author?.name || user.displayName, userEmail:user.email,
        userAvatar:author?.avatar || user.photoURL || '',
        createdAt:Date.now(), updatedAt:Date.now()
    };
    const ref = await addDoc(rows('feedback_reports'), report);
    return ok({id:ref.id, report});
}

let challenge;
function verifyMailbox(name, {email, code}, user) {
    if (!email?.includes('@')) throw new Error('請輸入正確的電子信箱');
    if (name === 'sendVerificationCode') {
        challenge = {uid:user.uid, email, expires:Date.now()+600000};
        return ok({message:'預覽驗證碼為 123456，不會寄信'});
    }
    if (challenge?.uid !== user.uid || challenge.email !== email ||
        challenge.expires < Date.now() || String(code) !== '123456')
        throw new Error('預覽驗證碼錯誤或已失效，請重新取得');
    challenge = null;
    return ok();
}
export function httpsCallable(_, name) {
    return async (params = {}) => {
        const user = auth.currentUser;
        if (!user) throw new Error('請先登入預覽帳號');
        switch (name) {
            case 'reviewVtuberCard': return reviewCard(params);
            case 'applyCommissionRequest': return updateApplication(params, user);
            case 'submitFeedbackReport': return sendFeedback(params, user);
            case 'addStatusComment': return submitComment(params, user);
            case 'deleteStatusComment': return removeComment(params, user);
            case 'fetchYouTubeStats': return ok({subscriberCount:1230, simulated:true});
            case 'fetchTwitchStats': return ok({followerCount:680, simulated:true});
            case 'sendVerificationCode':
            case 'verifyCode': return verifyMailbox(name, params, user);
            case 'sendMassEmail':
            case 'sendSystemEmail':
                requireAdmin();
                return ok({message:'此為模擬寄送，未寄出任何信件。', simulated:true});
            default: throw new Error('這項服務未在預覽中啟用');
        }
    };
}
