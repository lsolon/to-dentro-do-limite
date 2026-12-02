import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {execSync} from 'child_process';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

// Marcador de versão (rodapé): versão do package.json · commit · data da publicação
function readBuildInfo() {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));
  let commit = (process.env.GITHUB_SHA ?? '').slice(0, 7);
  if (!commit) {
    try {
      commit = execSync('git rev-parse --short=7 HEAD', {stdio: ['ignore', 'pipe', 'ignore']})
        .toString()
        .trim();
    } catch {
      commit = ''; // sem git (ex.: preview do AI Studio)
    }
  }
  const buildDate = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
  return {version: String(pkg.version ?? ''), commit, buildDate};
}

export default defineConfig(({command}) => {
  const buildInfo = readBuildInfo();
  // Produção: https://approutinetech.com.br/todentrodolimite/
  // Desenvolvimento (inclusive o preview do AI Studio): raiz '/'
  const BASE = command === 'build' ? '/todentrodolimite/' : '/';
  return {
    base: BASE,
    define: {
      __APP_VERSION__: JSON.stringify(buildInfo.version),
      __APP_COMMIT__: JSON.stringify(buildInfo.commit),
      __APP_BUILD_DATE__: JSON.stringify(buildInfo.buildDate),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [],
        manifest: {
          id: BASE,
          name: 'Tô Dentro do Limite',
          short_name: 'Tô No Limite',
          description:
            'Controle simples de recebimentos anuais para autônomos e nanoempreendedores acompanharem o limite da Reforma Tributária.',
          theme_color: '#6D28D9',
          background_color: '#FAF9FC',
          display: 'standalone',
          lang: 'pt-BR',
          start_url: BASE,
          scope: BASE,
          prefer_related_applications: false,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: 'index.html',
          globIgnores: ['assets/aistudio/**'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'classic',
        },
      }),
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
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
