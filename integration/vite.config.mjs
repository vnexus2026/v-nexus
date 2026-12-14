import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { stageTarget } from './target.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(({ mode }) => {
  if ([process.env.VERCEL_TARGET_ENV,process.env.VERCEL_ENV].includes('production')) {
    throw new Error('The Firebase integration check is blocked on Vercel Production.');
  }
  if (!['emulator','staging'].includes(mode)) throw new Error('Choose --mode emulator or --mode staging.');
  const stage = mode === 'staging' ? stageTarget(loadEnv(mode, root, 'VITE_VNEXUS_STAGING_')) : null;
  return {
    root, base:'/', publicDir:false, envPrefix:'VNEXUS_NOT_EXPOSED_',
    // Shared navigation uses the standalone test harness's own button handlers.
    define:{ __VN_INTEGRATION_STAGE__:JSON.stringify(stage), __VN_NATIVE_BETA__:'false' },
    build:{outDir:'../dist-integration',emptyOutDir:true,sourcemap:false},
    server:{host:'127.0.0.1',port:4181,strictPort:true},
  };
});
