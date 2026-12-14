import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import { stageTarget } from "./integration/target.mjs";
import { nativePages } from "./native-beta/pages.mjs";

const staticFiles = [
  "firebase-messaging-sw.js",
  "manifest.json",
  "robots.txt",
  "sitemap.xml",
  "_headers",
  ".htaccess",
];

const staticDirs = [
  "articles",
  "bulletin",
  "collabs",
  "commissions",
  "creators",
  "status-wall",
  "vtubers",
];

function copyDirRecursive(src, dest) {
  mkdirSync(dest, { recursive: true });
  readdirSync(src).forEach((entry) => {
    const srcPath = join(src, entry);
    const destPath = join(dest, entry);
    if (statSync(srcPath).isDirectory()) {
      copyDirRecursive(srcPath, destPath);
      return;
    }
    mkdirSync(dirname(destPath), { recursive: true });
    copyFileSync(srcPath, destPath);
  });
}

function copyStaticPublishFiles() {
  let outDir = "dist";

  return {
    name: "copy-static-publish-files",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const root = resolve(".");
      const dist = resolve(outDir);

      staticFiles.forEach((file) => {
        const src = join(root, file);
        if (!existsSync(src)) return;
        const dest = join(dist, file);
        mkdirSync(dirname(dest), { recursive: true });
        copyFileSync(src, dest);
      });

      staticDirs.forEach((dir) => {
        const src = join(root, dir);
        if (!existsSync(src)) return;
        const dest = join(dist, dir);
        rmSync(dest, { recursive: true, force: true });
        copyDirRecursive(src, dest);
      });
    },
  };
}

import { isolatedPreview } from './sandbox/plugin.mjs';

export default defineConfig(({ mode }) => {
  // This source is a mock-only review branch; never publish it to production.
  if ([process.env.VERCEL_TARGET_ENV, process.env.VERCEL_ENV].includes('production')) {
    throw new Error('V-Nexus mock-only preview must not be deployed to Production.');
  }
  const isolated = true;
  const fullBeta = mode === "full-beta";
  const nativeBeta = ["native-staging","native-emulator"].includes(mode);
  const nativeStage = mode==="native-staging" ? stageTarget(loadEnv(mode,resolve("."),"VITE_VNEXUS_STAGING_")) : null;
  const nativePolicy = nativeStage ? {
    googlePopup:true,
    connect:"https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com",
    frames:"https://"+nativeStage.config.authDomain+" https://accounts.google.com",
  } : nativeBeta ? {connect:"http://127.0.0.1:9099 http://127.0.0.1:8080 http://localhost:9099 http://localhost:8080",frames:"'none'"} : null;
  return {
    appType: nativeBeta ? 'mpa' : 'spa',
    define: isolated ? { 'import.meta.env.MODE': JSON.stringify('sandbox'), __VN_FULL_BETA__:JSON.stringify(fullBeta), __VN_NATIVE_BETA__:JSON.stringify(nativeBeta) } : {},
    envPrefix: 'VNEXUS_NOT_EXPOSED_',
    base: nativeBeta ? '/' : './',
    publicDir: nativeBeta ? false : isolated ? 'sandbox/public' : false,
    build: {
      outDir: nativeBeta ? 'dist-native-beta' : fullBeta ? 'dist-full-beta' : mode === 'sandbox' ? 'dist-demo' : 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
    plugins: [isolated ? isolatedPreview(staticDirs,{fullBeta,nativePolicy}) : copyStaticPublishFiles(),
      nativeBeta && nativePages()],
  };
});
