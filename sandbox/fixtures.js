import {sceneImage} from '../nexus/Squad.jsx';
// The public test build uses only invented creators and original illustrations.
const names = [
 '雨月','曉楓','雪乃','夜歌','星澄','白璃','燈野','夏墨',
 '幻夜','月和','晴海','音羽','流光','森雨','霧野','詩音',
 '空澤','北川','莓花','春羽','七海','水澄','葵月','霜夜'
];
const genres = ['Minecraft', 'FPS 競技', '歌回', '大型企劃', '派對合作', '雜談'];
const roles = ['繪師', '建模師', '剪輯師'];
const styles = ['日系', 'Live2D', '短影音'];
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
// Persist the epoch so a reloaded tab still has the status timestamp for its comments.
function demoEpoch() {
  const now = Date.now();
  try {
    const cached = Number(sessionStorage.getItem('vn2:fixtureNow'));
    if (cached > 0 && Number.isFinite(cached)) return cached;
    sessionStorage.setItem('vn2:fixtureNow', String(now));
  } catch { /* session storage may be disabled */ }
  return now;
}
const now = demoEpoch();
const two = n => String(n).padStart(2, '0');
function dateOnly(date) {
  return `${date.getFullYear()}-${two(date.getMonth()+1)}-${two(date.getDate())}`;
}
function at(offset, h, m = 0) {
  const date = new Date(now);
  date.setDate(date.getDate()+offset);
  date.setHours(h, m, 0, 0);
  return date;
}
const hhmm = d => `${two(d.getHours())}:${two(d.getMinutes())}`;
const dateInput = d => `${dateOnly(d)}T${hhmm(d)}`;
const demoImage = n => sceneImage(genres[n % genres.length]);
const member = 'demo-member';
const admin = 'demo-admin';
const beni = 'demo-guest-1';
const ciel = 'demo-guest-2';
export const accounts = {
  admin: {uid:admin, displayName:'預覽管理員', email:'admin@example.invalid', photoURL:'/mark.svg'},
  member: {uid:member, displayName:'白羽 Aoi', email:'member@example.invalid', photoURL:'/assets/demo/agent-0.webp'},
  newbie: {uid:'demo-newbie', displayName:'新會員', email:'newbie@example.invalid', photoURL:'/mark.svg'}
};

const base = 'artifacts/v-nexus-official/public/data/';
export const initialData = {};
function put(collection, id, fields) {
  initialData[`${base}${collection}/${id}`] = fields;
}
const profile = id => initialData[base + 'vtubers/' + id];
const emptyReactions = () => ({plus_one:[], watching:[], fire:[]});
const slot = (day, start, end) => [{day, start, end}];
function card(id, fields) {
  put('vtubers', id, {
    agency:'個人勢', mainPlatform:'YouTube', activityStatus:'active',
    nationalities:[], languages:['國'], collabTypes:[], tags:[], colorSchemes:[],
    creatorRoles:[], creatorStyles:[], creatorStatus:'', creatorBudgetRange:'',
    scheduleSlots:[], isScheduleAnytime:false, isScheduleCustom:false, isScheduleExcept:false,
    isVerified:true, verificationStatus:'approved', isBlacklisted:false,
    statusMessage:'', statusMessageUpdatedAt:0, statusMessageExpiresAt:0,
    statusReactions:emptyReactions(), likes:0, likedBy:[], dislikes:0, dislikedBy:[],
    ...fields
  });
}
names.forEach((name, i) => {
  const genre = genres[i % genres.length];
  const role = i % 3;
  card(`card-${i}`, {
    name: `示範 · ${name}`,
    description: `喜歡${genre}，歡迎一起規劃雙人直播。`,
    collabTypes: [genre, '合作遊戲'], tags: [genre], languages: ['國'],
    mainPlatform: i % 2 ? 'Twitch' : 'YouTube', nationalities:['台灣'],
    avatar: `/assets/demo/agent-${(i+3) % 6}.webp`,
    banner: sceneImage(genre), createdAt:now-(i+2)*day, updatedAt:now-(i+1)*hour,
    scheduleSlots:slot(i % 2 ? '週末' : '平日', ...[
      ['19:00','23:00'],['08:00','12:00'],['14:00','17:00'],['00:00','02:00']
    ][i % 4]),
    ...(i < 12 ? {creatorRoles:[roles[role]], creatorStyles:[styles[role]],
      creatorStatus:'可接案',creatorBudgetRange:'依需求報價'} : {})
  });
});

function demoCard(id, fields, verificationNote = '驗證文字已放在頻道簡介。（示範）') {
  card(id, {
    createdAt:now-21*day, updatedAt:now-2*day,
    nationalities:['台灣'], streamingStyle:'一般型態', personalityType:'看心情',
    ...fields
  });
  put('vtubers_private', id, {verificationNote, publicEmail:'', publicEmailVerified:false, updatedAt:now-day});
}
demoCard(member, {
  name:accounts.member.displayName, avatar:accounts.member.photoURL, banner:sceneImage("企劃"),
  slug:'demo-aoi', description:'這是可以自由編輯的預覽名片。平日喜歡聊天和唱歌，週末會約朋友一起開遊戲台。',
  tags:['歌回','遊戲','雜談'], collabTypes:['合作遊戲','Minecraft','歌回'],
  languages:['國','日'], zodiacSign:'雙魚座', personalityType:'時I時E', colorSchemes:['紫','白'],
  scheduleSlots:slot('週末','19:00','23:00'), likes:1, likedBy:[beni], successCount:2,
  statusMessage:'週末想找人挑戰雙人解謎，歡迎推薦適合新手的遊戲！',
  statusMessageUpdatedAt:now-3*hour, statusMessageExpiresAt:now+21*hour,
  statusReactions:{plus_one:[ciel], watching:[], fire:[]}
});
demoCard(admin, {
  name:accounts.admin.displayName, avatar:accounts.admin.photoURL, banner:demoImage(6),
  description:'管理員示範帳號。可在預覽後台處理模擬投稿與回饋。',
  tags:['教學','社群'], collabTypes:['企劃'], isScheduleAnytime:true,
  createdAt:now-60*day, updatedAt:now-30*day
});
demoCard(beni, {
  name:'微光 Beni', avatar:'/assets/demo/agent-1.webp', banner:sceneImage("Minecraft"), slug:'demo-beni',
  description:'示範角色。遊戲裡最喜歡替大家蓋房子，想找人一起挑戰用半小時蓋完一座小鎮。',
  mainPlatform:'Twitch', tags:['遊戲','建築','插畫'], collabTypes:['Minecraft','合作遊戲'],
  personalityType:'我是I人', colorSchemes:['綠','白'], zodiacSign:'天蠍座',
  scheduleSlots:slot('週末','14:00','21:00'), lastOnlineAt:now-minute,
  statusMessage:'這週想在 Minecraft 蓋一間咖啡館，有人想一起畫設計圖嗎？',
  statusMessageUpdatedAt:now-38*minute, statusMessageExpiresAt:now+day-38*minute,
  statusReactions:{plus_one:[],watching:[ciel],fire:[]}
});
demoCard(ciel, {
  name:'夜沫 Ciel', avatar:'/assets/demo/agent-2.webp', banner:sceneImage("歌回"), slug:'demo-ciel',
  description:'示範角色。每週開一次讀信台，也會和朋友即興演出廣播劇。',
  tags:['配音','雜談','歌回'], collabTypes:['雜談','歌回','企劃'],
  languages:['國','英'], nationalities:['香港'], colorSchemes:['靛','藍'], zodiacSign:'天秤座',
  scheduleSlots:slot('平日','20:00','23:00'), lastOnlineAt:now-2*minute,
  statusMessage:'🔴 示範直播中｜夜間電台開放點歌，一起聊聊今年印象最深的一首歌。',
  statusMessageUpdatedAt:now-12*minute, statusMessageExpiresAt:now+3*hour-12*minute
});

const kiri = 'demo-kiri', hime = 'demo-hime', aqua = 'demo-aqua';
[
 [kiri,'桐夜 Kiri','FPS','🔴 排位練習中，今晚九點組隊！',3],
 [hime,'花音 Hime','歌回','大家最想在歌回聽到哪首動畫主題曲？',4],
 [aqua,'水瀨 Mio','企劃','週末想找三個人一起畫圖接龍，歡迎私訊！',5]
].forEach(([id,name,type,statusMessage,i])=>demoCard(id,{
 name,avatar:`/assets/demo/agent-${i}.webp`,banner:sceneImage(type),description:'測試用角色。喜歡'+type+'，歡迎認識一起開台的夥伴。',
 collabTypes:[type,'合作遊戲'],tags:[type],isScheduleAnytime:true,
 lastOnlineAt:now-2*minute,statusMessage,statusMessageUpdatedAt:now-(i+1)*16*minute
}));

// These eight profiles match the illustrated review queue from the first prototype.
const reviewQueue = [
  ['桃羽 Momo','每週五晚上開歌回，偶爾也會搬出烏克麗麗，跟大家一起亂改歌詞！',['歌回','雜談','翻唱'],'已在 YouTube 頻道簡介第一行放上驗證文字。'],
  ['蒼夜 Ren','喜歡戰術射擊，想找新手一起回看比賽片段。',['FPS','瓦羅蘭','遊戲'],'已在 Twitch 關於頁面補上指定文字。'],
  ['月瀨 Luna','想蒐集下雨天的街聲，替聽眾的故事配樂。',['ASMR','雜談','配音'],'已在 X 的置頂貼文附上驗證文字。'],
  ['小楓 Kaede','喜歡挑戰合作遊戲，也歡迎臨時開企劃。',['合作遊戲','企劃'],'請查看 Twitch 簡介最後一行。'],
  ['薄荷 Minto','平常畫插圖，想試著把朋友的直播間蓋進遊戲裡。',['Minecraft','繪圖','雜談'],'已將驗證文字加到 YouTube 頻道簡介。'],
  ['赤羽 Akira','最近在準備頻道週年祭，一起挑戰雙人恐怖解謎吧。',['APEX','FPS'],'驗證文字已放在 X 個人檔案中。'],
  ['雪川 Yuki','喜歡把搖滾樂改編成適合睡前聽的鋼琴曲。',['音樂','歌回'],'請在頻道簡介補上指定的驗證文字。'],
  ['茶茶 Chacha','角色建模與創作訪談。此虛構角色供測試限制名單。',['企劃','雜談'],'此為虛構的限制帳號。']
];
reviewQueue.forEach(([name,description,tags,note],i) => {
  const createdAt = now - (i<6 ? 12-i*2 : 48+i) * hour;
  const rejected = i===6, blocked = i===7;
  demoCard(`demo-${i}`, {
    name, description, tags, collabTypes:tags.slice(0,2), mainPlatform:i%2?'Twitch':'YouTube',
    avatar:`/assets/demo/agent-${i % 6}.webp`, banner:demoImage(i), isVerified:false, isBlacklisted:blocked,
    verificationStatus:rejected?'rejected':'pending', rejectionCount:rejected?1:0,
    lastRejectedAt:rejected?now-day:0, createdAt, updatedAt:createdAt,
    scheduleSlots:slot(i%2?'週末':'平日','20:00','23:00')
  }, note);
});


// All timestamps use the same local date conventions as DateTimePicker.
put('settings','stats',{pageViews:328, totalCompletedCollabs:12});
put('settings','rules',{content:'邀約前先了解對方的聯動偏好，並說明時間、分工與直播平台。\n聯動前請確認素材授權及錄影方式。未經同意，請勿公開私訊或夥伴的個人資訊。'});
put('settings','tips',{content:'嗨，我是［頻道名稱］，想邀請你一起玩［遊戲名稱］。\n預計［日期、時間］開台，約兩小時。可以先約十分鐘討論分工、試音和確認畫面嗎？'});
put('settings','bulletinImages',{images:[1,2,4,6].map(demoImage)});
[
  ['用聯動時段篩選夥伴','到「找夥伴」選擇方便的時段，看看有哪些人可以一起開台。'],
  ['名片送審前的小提醒','請確認顯示名稱和公開頻道一致，並在驗證說明填寫驗證文字的位置。']
].forEach(([title,content],i)=>{
  const createdAt = now - (2+5*i)*day;
  put('updates','notice-'+i,{title,content,createdAt,date:new Date(createdAt).toLocaleDateString('zh-TW')});
});

const bulletinRows = [
  [beni, 'Minecraft', '一起蓋一座海上小鎮！每人認領一間店，兩小時後輪流帶大家參觀。', 3, [ciel,aqua], 4, 4],
  [kiri, 'FPS 競技', 'VALORANT 五排歡樂場！不限牌位，歡迎新手主播一起打積分。', 4, [hime,beni,ciel], 2, 2],
  [ciel, '歌回', '動畫主題曲歌回接力。想找兩位夥伴，每人二十分鐘，開台前會先一起確認曲目與伴奏。', 3, [kiri], 5, 0],
  [member, '合作遊戲', '默契考驗！挑戰兩人解謎遊戲，一人讀圖，一人操作。中場交換角色，看看誰更會帶路。', 1, [beni], 3, 3],
  [aqua, '大型企劃', '四人插畫接龍挑戰！接續前一個人留下的線稿，最後一起揭曉成品。', 3, [hime], 3, 6],
  [beni, '企劃', '交換角色設定，限時畫出夢想中的直播間。', 1, [ciel], -2, 5],
  [ciel, '雜談', '深夜電台，陪你讀一封信。', 2, [beni], -1, 2]
];
bulletinRows.forEach(([userId,collabType,content,size,applicants,days,art],i) => {
  put('bulletins','team-'+i,{
    userId, content, collabType, collabSize:`${size}人`, applicants, image:sceneImage(collabType),
    collabTime:dateInput(at(days,20)), recruitEndTime:at(days-1,18).getTime(),
    createdAt:now-(i<5?(i+1)*hour:(i+2)*day)
  });
});
const collabRows = [
  [beni,'遊戲','雙人合作挑戰！默契大考驗',at(0,18),1,[member]],
  [member,'雜談歌回','冬日限定・動畫歌回接力',at(0,20,30),0,[ciel,beni]],
  [ciel,'雜談歌回','深夜電台，讀一封來信',at(0,22),2,[member]],
  [beni,'特別企劃','交換繪製彼此的直播間',at(1,19,30),4,[member]],
  [member,'遊戲','雙人恐怖之夜',at(2,20),5,[ciel]],
  [ciel,'遊戲','一起經營太空餐廳',at(3,19,30),3,[member,beni]],
  [admin,'特別企劃','第一次聯動的準備清單',at(5,20),6,[beni]]
];
collabRows.forEach(([userId,category,title,d,art,participants],i) => {
  put('collabs','event-'+i, {
    userId, title, category, participants,
    date:`${d.getMonth()+1}/${d.getDate()} (${'日一二三四五六'[d.getDay()]})`,
    time:hhmm(d), dateTime:dateInput(d), startTimestamp:d.getTime(), createdAt:now-(i+1)*day,
    reminderSent:false, streamUrl:'', coverUrl:demoImage(art)
  });
});
[
  [beni,'繪圖','新衣裝立繪拆件','已有角色全身立繪，希望依照眼睛、嘴型、髮束及衣裝進行 Live2D 分層拆件。','3,000～5,000',['插圖','女生角色']],
  [ciel,'剪輯','深夜電台 Shorts 精華剪輯','從一小時的訪談中選出三段精彩片段，加直式字幕和簡單的音效。','1,000～3,000',['短影音']],
  [member,'建模','Q 版角色 Live2D 建模','角色立繪已分層，希望加入眨眼、嘴型和簡單的手部動作。','8,000～12,000',['Live2D','Q版']]
].forEach(([userId,requestType,title,description,budgetRange,styles],i)=>{
  const due=at(20+i*4,23,59);
  put('commission_requests','request-'+i,{
    userId, requestType, title, description, budgetRange, styles, styleOtherText:'', referenceUrl:'',
    deadline:due.getTime(), deadlineDate:dateOnly(due), status:'open', applicants:userId===member?[beni]:[],
    createdAt:now-(i+3)*hour, updatedAt:now-(i+3)*hour
  });
});

const guides = [
  [member,'新手教學','第一次聯動，開台前該確認的五件事','和夥伴約好時間後，記得確認直播平台、分工、收音、素材授權和臨時聯絡方式。\n## 試音方式\n開台前半小時先進語音，輪流說一段話並錄下來。聽過回放，再調整每個人的音量。',4],
  [ciel,'設備推薦','在家錄歌，怎麼找到適合的收音位置？','先把麥克風移開牆角，用同一段旋律試三種距離。用耳機比較房間的回音、齒音和呼吸聲。',2],
  [beni,'企劃分享','把一場遊戲直播整理成精華','## 先找故事，再精簡片段\n- 記下有趣的時間點，找出改變局勢的一刻。\n- 為每個笑點保留前因，第一次看的觀眾才接得上。\n- 匯出前，請沒看過直播的朋友看一次。',1],
  [member,'新手教學','如何寫一封讓夥伴容易回覆的邀約','## 讓對方知道要準備什麼\n除了主題與時間，也寫清楚遊戲版本、需要的設備和預計直播長度。\n## 留個選項\n提供兩個不同日期。如果對方最近忙碌，可以等下一次企劃再邀約。',0],
  [ciel,'心路歷程','第一次開台，我只準備了三張小抄','第一張寫開場，第二張寫最想分享的故事，最後一張提醒自己和觀眾說再見。讀完三張小抄，我居然已經聊了四十分鐘。',6]
];
guides.forEach(([userId,category,title,content,art],i) => {
  put('articles','guide-'+i,{
    title,category,content,userId,coverUrl:demoImage(art),createdAt:now-(i+1)*day,
    status:i<2?'pending':'published',views:[0,0,15,24,8][i]
  });
});
[
  [beni,'grid','希望找夥伴時可以同時選平日晚上與週末下午，方便比較兩個時段。'],
  [ciel,'profile','手機直向閱讀名片時，較長的標籤偶爾會超出畫面。'],
  [member,'bulletin','想收藏幾個有興趣的揪團，再一次確認時間。'],
  [beni,'collabs','希望能直接按星期切換當天的聯動清單。']
].forEach(([userId,page,message],i)=>{
  const user=profile(userId), createdAt=now-(5+i)*hour;
  put('feedback_reports','feedback-'+i,{
    userId, userName:user.name, userAvatar:user.avatar, userEmail:'', message,
    status:i===3?'resolved':'open', pagePath:'/#'+page, createdAt, updatedAt:createdAt
  });
});


function messageThread(otherId, messages) {
  const participants=[member, otherId].sort();
  const room=participants.join('_');
  const latest=messages[messages.length-1];
  // No unreadBy on first load, so the page doesn't open a modal over the home screen.
  put('chat_rooms',room,{
    participants, unreadBy:[], lastMessage:latest[1], lastTimestamp:now-latest[2]*minute
  });
  messages.forEach(([senderId,text,minutesAgo],i)=>{
    put(`chat_rooms/${room}/messages`,'msg-'+i,{senderId,text,createdAt:now-minutesAgo*minute});
  });
}
messageThread(beni,[
  [member,'上次蓋的咖啡店完成了，謝謝你！',8*24*60],
  [beni,'這週的雙人解謎還有空位嗎？',95],
  [member,'有！可以先花十分鐘測一下收音嗎？',84],
  [beni,'好，我會提早進語音。',15]
]);
messageThread(ciel,[
  [member,'歌回接力的最後一棒交給你，好嗎？',120],
  [ciel,'沒問題，我來準備合唱的伴奏。',75]
]);
[
  [beni,member,'可以試試看一個人看說明書、另一個人拆機關的玩法。',49],
  [ciel,member,'我也想玩，下一場可以排我嗎？',45],
  [ciel,beni,'我要認領窗邊的座位！',25],
  [beni,ciel,'想聽上次你翻唱的動畫主題曲。',7]
].forEach(([commenterId,ownerId,text,minutesAgo],i)=>{
  const user=profile(commenterId);
  put(`vtubers/${ownerId}/status_comments`,'comment-'+i,{
    commenterId, commenterName:user.name, commenterAvatar:user.avatar, text,
    statusMessageUpdatedAt:profile(ownerId).statusMessageUpdatedAt, createdAt:now-minutesAgo*minute
  });
});
[
  [ciel,'brave_invite','向你送出了勇敢邀請！願意一起開台嗎？',10],
  [beni,'chat_notification','傳來一則私訊，討論雙人解謎的開台時間。',15],
  [ciel,'status_comment','在你的解謎遊戲動態下留言。',45],
  [beni,'bulletin_apply','想參加你的雙人解謎企劃。',95],
  [ciel,'collab_added','邀請你參與「深夜電台，讀一封來信」。',120],
  [beni,'commission_apply','對你發布的 Q 版角色建模委託表示興趣。',130],
  [admin,'system_notice','歡迎試用會員預覽。這裡的互動只保留在目前的預覽分頁。',180]
].forEach(([fromUserId,type,message,minutesAgo],i)=>{
  const sender=profile(fromUserId);
  put('notifications','inbox-'+i,{
    userId:member, fromUserId, fromUserName:sender.name, fromUserAvatar:sender.avatar,
    type, message, createdAt:now-minutesAgo*minute, read:i>=2, handled:false
  });
});
