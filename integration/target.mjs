const prefix = /^vnexus-staging-[a-z0-9][a-z0-9-]{0,13}[a-z0-9]$/;
export const emulatorTarget = Object.freeze({
  projectId: 'demo-vnexus', apiKey: 'demo-local-only', authDomain: 'localhost',
});
export function stageTarget(env) {
  const projectId = env.VITE_VNEXUS_STAGING_PROJECT_ID ?? '';
  if (!prefix.test(projectId) || projectId.length > 30) {
    throw new Error('Staging requires an independent vnexus-staging-* Firebase project.');
  }
  const expectedAuthDomain = projectId + '.firebaseapp.com';
  if (env.VITE_VNEXUS_STAGING_AUTH_DOMAIN !== expectedAuthDomain) {
    throw new Error('Firebase auth domain does not match the staging project.');
  }
  const apiKey = env.VITE_VNEXUS_STAGING_WEB_API_KEY ?? '';
  const appId = env.VITE_VNEXUS_STAGING_APP_ID ?? '';
  if (!/^AIza[0-9A-Za-z_-]{35}$/.test(apiKey) || !/^1:[0-9]+:web:[0-9a-f]+$/.test(appId)) {
    throw new Error('Missing or invalid Staging Web App config.');
  }
  const origin = env.VITE_VNEXUS_STAGING_ORIGIN ?? '';
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin) ||
      origin === 'https://v-nexus-two.vercel.app' ||
      !new URL(origin).hostname.includes('staging')) {
    throw new Error('Provide the exact staging-only Vercel origin.');
  }
  return {origin, config:{projectId, authDomain:expectedAuthDomain, apiKey, appId}};
}
