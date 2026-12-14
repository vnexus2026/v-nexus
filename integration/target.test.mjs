import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emulatorTarget, stageTarget } from './target.mjs';
const good={
  VITE_VNEXUS_STAGING_PROJECT_ID:'vnexus-staging-example',
  VITE_VNEXUS_STAGING_AUTH_DOMAIN:'vnexus-staging-example.firebaseapp.com',
  VITE_VNEXUS_STAGING_WEB_API_KEY:'AIza'+'x'.repeat(35),
  VITE_VNEXUS_STAGING_APP_ID:'1:123:web:abc',
  VITE_VNEXUS_STAGING_ORIGIN:'https://vnexus-staging-example.vercel.app',
};
test('emulator uses a demo-only project',()=>assert.equal(emulatorTarget.projectId,'demo-vnexus'));
test('only allow an independent project with matching auth and dedicated origin',()=>{
  assert.equal(stageTarget(good).config.projectId,good.VITE_VNEXUS_STAGING_PROJECT_ID);
  for(const bad of [
    {}, {...good,VITE_VNEXUS_STAGING_PROJECT_ID:'v-nexus'},
    {...good,VITE_VNEXUS_STAGING_AUTH_DOMAIN:'v-nexus.firebaseapp.com'},
    {...good,VITE_VNEXUS_STAGING_ORIGIN:'https://www.vnexus2026.com'},
    {...good,VITE_VNEXUS_STAGING_ORIGIN:'https://v-nexus-two.vercel.app'},
    {...good,VITE_VNEXUS_STAGING_ORIGIN:'https://vnexus-staging-example.vercel.app/'},
  ]) assert.throws(()=>stageTarget(bad));
});
