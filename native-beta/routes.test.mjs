import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {hrefFor,pages,paths,resolveLocation} from './routes.mjs';

const read=url=>resolveLocation(new URL(url,'https://example.invalid'));
const {rewrites}=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
const entry=path=>rewrites.find(({source})=>new RegExp('^'+source+'$').test(path))?.destination;

test('all native pages round-trip and existing bookmarks resolve to canonical paths',()=>{
  for (const [view,{path}] of Object.entries(pages)) {
    assert.equal(hrefFor(view),path);
    assert.equal(read(path).view,view);
    assert.equal(read('/#'+view).path,path);
    assert.equal(read(path+'index.html').path,path);
    if (path!=='/') assert.equal(read(path.slice(0,-1)).path,path);
  }
  for (const [path,view] of paths) assert.equal(read(path).path,pages[view].path);
  assert.equal(read('/#home').path,'/');
  assert.equal(read('/#grid').path,'/partners/');
  assert.equal(read('/#commission-board').path,'/commissions/');
  assert.equal(read('/#commissions').path,'/creators/');
  assert.equal(read('/status-wall/').path,'/stories/');
  assert.equal(read('/collab/').path,'/bulletin/');
  assert.equal(read('/#profile').view,'dashboard');
  assert.equal(read('/#dashboard').path,'/profile/');
});

test('links to cards, conversations and invites can be reloaded without a hash',()=>{
  for (const id of ['A-b_012','x'.repeat(128)]) {
    for (const key of ['profile/'+id,'messages/'+id,'messages/'+id+'/invite']) {
      const path='/'+key+'/';
      assert.equal(hrefFor(key),path);
      assert.equal(read('/#'+key).path,path);
      assert.equal(read(path).id,id);
      assert.equal(read(path).invite,key.endsWith('/invite'));
      for (const url of [path,path.slice(0,-1)]) {
        assert.equal(entry(url),key.startsWith('profile/')?'/profile/card.html':'/messages/index.html');
      }
    }
  }
});

test('invalid paths, missing assets and unrelated fragments stay outside route conversion',()=>{
  for (const path of ['/unknown/','/profile/a/b/','/profile/a/invite/','/profile/a%2Fb/',
    '/profile/%FF/','/messages/abc/other/','/messages/'+ 'x'.repeat(129) +'/',
    '/messages/missing.js','/assets/missing.css','/__/auth/handler','/constructor/']) {
    assert.equal(entry(path),undefined,path);
    assert.equal(read(path).view,'not-found',path);
  }
  for (const hash of ['#section','#access_token=test','#//other.invalid','#profile/%2F','#constructor']) {
    assert.equal(read('/partners/'+hash).legacy,undefined);
    assert.equal(read('/partners/'+hash).view,'grid');
  }
  assert.equal(hrefFor('profile/../../bad'),'/404.html');
  assert.equal(hrefFor('grid','?tester=other&code=private'),'/partners/?tester=other');
  assert.equal(hrefFor('home','?code=private'),'/');
});
