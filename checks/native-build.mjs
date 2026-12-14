// Build the protected staging variant in memory with synthetic settings only.
import assert from 'node:assert/strict';
import {build} from 'vite';

const configFile='native-beta/vite.config.mjs';
const compile=async (mode,configFile)=> {
  const result=await build({mode,configFile,logLevel:'silent',build:{write:false}});
  return [result].flat().flatMap(bundle=>bundle.output);
};
const env=process.env;
env.VERCEL_ENV='production';
await assert.rejects(()=>compile('native-emulator'), /Production/);
await assert.rejects(()=>compile('native-emulator',configFile), /Production/);
env.VERCEL_ENV='preview';
env.VERCEL_TARGET_ENV='staging';
env.VITE_VNEXUS_STAGING_PROJECT_ID='';
await assert.rejects(()=>compile('native-staging'),/independent vnexus-staging/);

Object.assign(env,{
  VITE_VNEXUS_STAGING_PROJECT_ID:'vnexus-staging-example',
  VITE_VNEXUS_STAGING_AUTH_DOMAIN:'vnexus-staging-example.firebaseapp.com',
  VITE_VNEXUS_STAGING_WEB_API_KEY:'AIza'+'x'.repeat(35),
  VITE_VNEXUS_STAGING_APP_ID:'1:123:web:abc',
  VITE_VNEXUS_STAGING_ORIGIN:'https://vnexus-staging-example.vercel.app',
});
const ui=await compile('native-staging');
const adapter=await compile('native-staging',configFile);
const index=ui.find(f=>f.fileName==='index.html').source;
assert.match(index,/frame-src https:\/\/vnexus-staging-example\.firebaseapp\.com/);
assert.doesNotMatch(index,/127\.0\.0\.1|localhost/);
assert.match(adapter.find(f=>f.fileName==='adapter.js').code,/https:\/\/vnexus-staging-example\.vercel\.app/);
for (const file of [...ui,...adapter]) {
  if (file.type==='chunk') {
    assert.doesNotMatch(file.code,/demo-vnexus|@example\.invalid|local-demo-only|third-appointed|__VN_SWITCH__/);
  }
}
console.log('PASS: production and incomplete settings rejected, staging built without mock roles or test accounts.');
