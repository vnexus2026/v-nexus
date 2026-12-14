import { defineConfig,loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { stageTarget } from '../integration/target.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export default defineConfig(({mode})=>{
  if([process.env.VERCEL_ENV,process.env.VERCEL_TARGET_ENV].includes('production'))throw new Error('Native Beta adapter cannot build on Production.');
  if(!['native-staging','native-emulator'].includes(mode))throw new Error('Choose native-staging or native-emulator.');
  const cfg=mode==='native-staging'?stageTarget(loadEnv(mode,root,'VITE_VNEXUS_STAGING_')):null;
  return {publicDir:false,envPrefix:'VNEXUS_NOT_EXPOSED_',define:{__VN_NATIVE_STAGE__:JSON.stringify(cfg)},build:{
    outDir:'dist-native-beta/native-assets',emptyOutDir:true,sourcemap:false,
    lib:{entry:fileURLToPath(new URL('./adapter.mjs',import.meta.url)),formats:['es'],fileName:()=>'adapter.js'}
  }};
});
