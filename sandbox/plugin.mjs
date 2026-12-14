import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';

// The preview has a separate dependency graph. Never serve the release build in a sandbox.
export function isolatedPreview(staticDirs,{fullBeta=false,nativePolicy=null}={}) {
    return {
        name:'vnexus-isolated-preview',
        enforce:'pre',
        resolveId(id){
            if (id.startsWith('firebase/')) return resolve('sandbox/firebase.js');
        },
        transformIndexHtml: {
            order:'pre',
            handler(html){
                if (nativePolicy) {
                    if (!html.includes('src="script.js"')) this.error('Missing Beta entry');
                    html=html.replace('src="script.js"', 'src="native-beta/App.jsx"')
                        .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'')
                        .replace(/<(?:link|meta) [^>]*(?:vnexus2026.com|duk.tw)[^>]*>/g,'');
                }
                return html.replace(/<link [^>]*rel="manifest".*?>/g,'')
                    .replace('<meta name="robots" content="index, follow">','')
                    .replace('<head>',`<head>
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'${nativePolicy?.googlePopup ? ' https://apis.google.com' : ''}; connect-src ${nativePolicy ? nativePolicy.connect : "'none'"}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; form-action 'none'; base-uri 'none'; frame-src ${nativePolicy ? nativePolicy.frames : (fullBeta?"'self'":"'none'")}; object-src 'none'; worker-src 'none'">`);
            }
        },
        transform(code,id){
            if (id.split('?')[0]!==resolve('script.js')) return;
            const safe=code.replace(/const firebaseConfig = \{[\s\S]+?const auth = getAuth\(app\);/,
                'const app=initializeApp({}); const auth=getAuth(app);')
                .replace(/const isAdmin = user && user\.email === "[^"]*";/,'const isAdmin=user && user.email==="admin@example.invalid";')
                .replace(/vapidKey: "[^"]+"/g,'vapidKey: "preview"')
                .replace(/const jsonUrl = "[^"]+";/g, 'const jsonUrl = "cards";')
                .replace('if ("serviceWorker" in navigator) {','if (false) {')
                .replaceAll('navigator.serviceWorker','previewWorkers')
                .replace('if (!("Notification" in window))','if (false)')
                .replace('if (!("serviceWorker" in navigator))','if (false)')
                .replaceAll('Notification.requestPermission()', 'previewNotification.requestPermission()')
                .replaceAll('Notification.permission', 'previewNotification.permission')
                .replace(/\b(window\.)?localStorage\b/g,'volatileStorage')
                .replace(/\bfetch\(/g,'previewFetch(')
                .replace('setToastMsg(msg);','setToastMsg(previewText(msg));')
                .replace('const VTUBER_EXPECTED_MIN_PAGE_COUNT = 24;', 'const VTUBER_EXPECTED_MIN_PAGE_COUNT = 1;')
                .replaceAll('window.open(', 'blockLink(')
                .replace(/`https:\/\/api\.dicebear\.com[^`]*`/g, '"/mark.svg"')
                .replace(/https:\/\/(?:api\.dicebear\.com|images\.unsplash\.com|img\.youtube\.com|duk\.tw)\/[^\x22\x27\x60\s)]+/g, '/mark.svg');
            return `import {volatileStorage,previewFetch,previewText,previewWorkers,previewNotification} from './sandbox/bootstrap.js';
const alert=text=>window.alert(previewText(text));
const confirm=text=>window.confirm('僅模擬操作，不會影響正式站。\\n\\n'+text);
const blockLink=()=>window.dispatchEvent(new Event('vn-external'));
${safe}`;
        },
        generateBundle(_,files){
            for (const directory of nativePolicy ? [] : staticDirs) {
                const fileName = (directory === 'commissions' ? 'commissions/about' : directory) + '/index.html';
                const source = readFileSync(resolve(directory,'index.html'),'utf8')
                    .replace('content="index, follow"', 'content="noindex,nofollow"')
                    .replaceAll('https://duk.tw/u1jpPE.png', '/mark.svg')
                    .replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`);
                this.emitFile({type:'asset',fileName,source});
            }
            const routes = {partners:'grid', stories:'status_wall', collab:'bulletin', commissions:'commission-board', profile:'dashboard'};
            if (nativePolicy) {
                Object.assign(routes,{admin:'admin',bulletin:'bulletin','status-wall':'status_wall',vtubers:'grid',creators:'commissions',collabs:'collabs',articles:'articles'});
                this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /\n'});
            }
            for (const [slug,hash] of Object.entries(routes)) {
                this.emitFile({type:'asset',fileName:slug+'/index.html',source:`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>V-NEXUS</title><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=../#${hash}"></head><body><a href="../#${hash}">前往 V-NEXUS</a></body></html>`});
            }
            for(const name in files){
                const item=files[name];
                if(item.type!=='chunk')continue;
                if(nativePolicy && Object.keys(item.modules).some(p=>p.includes('/sandbox/')||p===resolve('script.js'))){
                    this.error('Native build includes mock data or services: '+name);
                }
                if(Object.keys(item.modules).some(p=>/node_modules\/(?:@firebase|firebase)\//.test(p))||
                   /firebaseapp\.com|firebaseio\.com|firebaseappcheck\.googleapis\.com|AIzaSy|firebasestorage\.googleapis\.com|@gmail\.com/.test(item.code)){
                    this.error('Preview contains a production dependency: '+name)
                }
            }
        }
    };
}
