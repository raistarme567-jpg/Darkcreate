import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

const PUBLIC_ENV_BRIDGE_MAP: Array<[string, string[]]> = [
  ['VITE_FIREBASE_API_KEY', ['VITE_FIREBASE_API_KEY', 'FIREBASE_API_KEY']],
  ['VITE_FIREBASE_AUTH_DOMAIN', ['VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN']],
  ['VITE_FIREBASE_PROJECT_ID', ['VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID']],
  ['VITE_FIREBASE_STORAGE_BUCKET', ['VITE_FIREBASE_STORAGE_BUCKET', 'FIREBASE_STORAGE_BUCKET']],
  [
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    ['VITE_FIREBASE_MESSAGING_SENDER_ID', 'FIREBASE_MESSAGING_SENDER_ID'],
  ],
  ['VITE_FIREBASE_APP_ID', ['VITE_FIREBASE_APP_ID', 'FIREBASE_APP_ID']],
  ['VITE_FIREBASE_MEASUREMENT_ID', ['VITE_FIREBASE_MEASUREMENT_ID', 'FIREBASE_MEASUREMENT_ID']],
  ['VITE_FIREBASE_DATABASE_URL', ['VITE_FIREBASE_DATABASE_URL', 'FIREBASE_DATABASE_URL']],
  [
    'VITE_FIREBASE_FIRESTORE_DATABASE_ID',
    ['VITE_FIREBASE_FIRESTORE_DATABASE_ID', 'FIREBASE_FIRESTORE_DATABASE_ID'],
  ],
  [
    'VITE_FIREBASE_GENERAL_AUTH_DOMAIN',
    ['VITE_FIREBASE_GENERAL_AUTH_DOMAIN', 'FIREBASE_GENERAL_AUTH_DOMAIN'],
  ],
  [
    'VITE_FIREBASE_GOOGLE_AUTH_DOMAIN',
    ['VITE_FIREBASE_GOOGLE_AUTH_DOMAIN', 'FIREBASE_GOOGLE_AUTH_DOMAIN'],
  ],
  [
    'VITE_FIREBASE_FACEBOOK_AUTH_DOMAIN',
    ['VITE_FIREBASE_FACEBOOK_AUTH_DOMAIN', 'FIREBASE_FACEBOOK_AUTH_DOMAIN'],
  ],
  [
    'VITE_FIREBASE_TWITTER_AUTH_DOMAIN',
    ['VITE_FIREBASE_TWITTER_AUTH_DOMAIN', 'FIREBASE_TWITTER_AUTH_DOMAIN'],
  ],
  [
    'VITE_FIREBASE_GITHUB_AUTH_DOMAIN',
    ['VITE_FIREBASE_GITHUB_AUTH_DOMAIN', 'FIREBASE_GITHUB_AUTH_DOMAIN'],
  ],
  ['https://darkcreate.netlify.app/', ['https://darkcreate.netlify.app/', 'https://darkcreate.netlify.app/']],
  ['https://darkcreate-b.onrender.com', ['https://darkcreate-b.onrender.com']],
  ['https://darkcreate-b.onrender.com', ['https://darkcreate-b.onrender.com']],
];

export default defineConfig(({mode}) => {
  const loaded = loadEnv(mode, process.cwd(), '');
  const definePublicEnv: Record<string, string> = {};

  for (const [viteKey, candidateKeys] of PUBLIC_ENV_BRIDGE_MAP) {
    let resolved = '';
    for (const key of candidateKeys) {
      const val = (process.env[key] || loaded[key] || '').trim();
      if (val) {
        resolved = val;
        break;
      }
    }
    if (!resolved && (viteKey === 'VITE_BACKEND_URL' || viteKey === 'VITE_API_BASE_URL')) {
      resolved = 'https://darkcreate-b.onrender.com';
    }
    if (!resolved && viteKey === 'VITE_FRONTEND_URL') {
      resolved = 'https://darkcreate.netlify.app/';
    }
    if (resolved) {
      definePublicEnv[`import.meta.env.${viteKey}`] = JSON.stringify(resolved);
    }
  }

  return {
    define: definePublicEnv,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
