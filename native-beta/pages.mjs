import {pageTitle,paths} from './routes.mjs';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

// Vite produces the final, policy-protected HTML first. All page entries can share its hashed assets.
export function nativePages() {
  return {
    name:'vnexus-native-pages',
    enforce:'post',
    generateBundle(_,files) {
      const index=files['index.html'];
      if (!index || typeof index.source!=='string') this.error('Missing native HTML entry');
      const template=index.source;
      const html=view=>template.replace(/<title>.*?<\/title>/,'<title>'+pageTitle(view)+'</title>')
        .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g,'$1'+pageTitle(view));
      index.source=html('home');
      for (const [path,view] of paths) {
        if (path!=='/') this.emitFile({type:'asset',fileName:path.slice(1)+'index.html',source:html(view)});
      }
      this.emitFile({type:'asset',fileName:'profile/card.html',source:html('profile')});
      this.emitFile({type:'asset',fileName:'404.html',source:html('not-found')});
      this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /\n'});
    },
    configurePreviewServer(server) {
      // These Vercel sources use only literal prefixes and unnamed regexp groups.
      const {rewrites}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
      const rules=rewrites.map(({source,destination})=>[new RegExp('^'+source+'$'),destination]);
      const notFound=readFileSync(resolve(server.config.root,server.config.build.outDir,'404.html'));
      server.middlewares.use((req,res,next)=>{
        const [pathname]=req.url.split('?');
        const match=rules.find(([pattern])=>pattern.test(pathname));
        if (match) req.url=match[1]+req.url.slice(pathname.length);
        else if (paths.has(pathname+'/')) req.url=pathname+'/'+req.url.slice(pathname.length);
        next();
      });
      // After Vite maps existing directory indexes, serve the same 404 page as Vercel.
      return ()=>server.middlewares.use((req,res,next)=>{
        if (req.method==='GET' && req.headers.accept?.includes('text/html') && !req.url.endsWith('.html')) {
          res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});
          return res.end(notFound);
        }
        next();
      });
    }
  };
}
