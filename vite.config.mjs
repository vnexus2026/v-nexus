import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { defineConfig } from "vite";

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
  return {
    appType: 'spa',
    define: isolated ? { 'import.meta.env.MODE': JSON.stringify('sandbox'), __VN_FULL_BETA__:JSON.stringify(fullBeta) } : {},
    base: './',
    publicDir: isolated ? 'sandbox/public' : false,
    build: {
      outDir: fullBeta ? 'dist-full-beta' : mode === 'sandbox' ? 'dist-demo' : 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
    plugins: [isolated ? isolatedPreview(staticDirs,{fullBeta}) : copyStaticPublishFiles()],
  };
});
