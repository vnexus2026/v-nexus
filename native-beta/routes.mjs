// View keys are also the old hash names. Public paths can differ (notably "commissions").
export const pages = {
  home: {path:'/', title:'大廳總覽', aliases:['home']},
  grid: {path:'/partners/', title:'尋找夥伴', aliases:['grid','vtubers']},
  status_wall: {path:'/stories/', title:'24H 動態牆', aliases:['status-wall','status_wall','wall']},
  bulletin: {path:'/bulletin/', title:'揪團佈告欄', aliases:['collab','teams']},
  'commission-board': {path:'/commissions/', title:'委託佈告欄', aliases:['commission-board']},
  commissions: {path:'/creators/', title:'技術創作者專區', aliases:['market']},
  collabs: {path:'/collabs/', title:'聯動時間表'},
  articles: {path:'/articles/', title:'VTuber 寶典'},
  guide: {path:'/guide/', title:'聯動小技巧'},
  dashboard: {path:'/profile/', title:'管理名片', aliases:['dashboard']},
  inbox: {path:'/inbox/', title:'站內通知'},
  messages: {path:'/messages/', title:'一對一私訊'},
  admin: {path:'/admin/', title:'管理後台'},
};

export const paths = new Map();
for (const [view,{path,aliases=[]}] of Object.entries(pages)) {
  paths.set(path,view);
  for (const slug of aliases) paths.set('/'+slug+'/',view);
}

export function pageTitle(view) {
  const title = view==='profile' ? '角色名片' : pages[view]?.title || '找不到頁面';
  return title+'｜V-Nexus';
}

function route(view,id=null,invite=false) {
  const base = view==='profile' ? pages.dashboard : pages[view];
  const path = base.path + (id ? id+'/' : '') + (invite ? 'invite/' : '');
  return {view,id,invite,path};
}

function detail(key) {
  const match = /^(profile|messages)\/([a-zA-Z0-9_-]{1,128})(\/invite)?$/.exec(key);
  if (!match || (match[3] && match[1]!=='messages')) return null;
  return route(match[1],match[2],Boolean(match[3]));
}

function fromKey(value) {
  const key = value.replace(/\/$/,'');
  if (Object.hasOwn(pages,key)) return route(key);
  const view = paths.get('/'+key+'/');
  return view ? route(view) : detail(key);
}

export function resolveLocation({pathname,hash}) {
  // Only consume recognized legacy links. Ordinary anchors and auth fragments stay intact.
  const legacy = hash && fromKey(hash.slice(1).replace(/^\//,''));
  if (legacy) return {...legacy,legacy:true};
  const path = pathname.replace(/\/index\.html$/,'/').replace(/\/?$/,'/');
  const view = paths.get(path);
  return view ? route(view) : detail(path.slice(1,-1)) || {view:'not-found'};
}

export function hrefFor(key,search='') {
  const target=fromKey(key);
  if (!target) return '/404.html';
  // Retain the local emulator identity without copying arbitrary query strings into links.
  const tester=new URLSearchParams(search).get('tester');
  return target.path + (tester ? '?tester='+encodeURIComponent(tester) : '');
}
