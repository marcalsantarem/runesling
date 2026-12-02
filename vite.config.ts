import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';

/** Web App Manifest (decisão 7). Ícones gerados de `art-source/app/app_icon.png` (fora do build, T-042) por `npm run icons:pwa` (provisórios sem ele). */
export const pwaManifest: Partial<ManifestOptions> = {
  name: 'RuneSling',
  short_name: 'RuneSling',
  description: 'Roguelite de estilingue com uma mão.',
  lang: 'pt-BR',
  start_url: './',
  scope: './',
  display: 'fullscreen',
  display_override: ['fullscreen', 'standalone'],
  orientation: 'portrait',
  theme_color: '#0D1020',
  background_color: '#0D1020',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/** Arquivos em `public/assets/` (relativos, com `/`); vira `__RS_ASSETS__` para a Boot (T-029). */
export function listPublicAssets(dir = join(import.meta.dirname, 'public/assets')): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (!e.name.startsWith('.')) out.push(relative(dir, p).split('\\').join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Versão (hash curto do conteúdo) de cada arquivo de `public/assets/` (T-120). Esses arquivos não têm
 * hash no nome; a versão vai na URL (`?v=`) para o navegador e o service worker trocarem de arquivo
 * quando o conteúdo muda, mesmo com uma cópia antiga no cache HTTP.
 */
export function hashPublicAssets(dir = join(import.meta.dirname, 'public/assets')): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rel of listPublicAssets(dir)) {
    out[rel] = createHash('sha256').update(readFileSync(join(dir, rel))).digest('hex').slice(0, 10);
  }
  return out;
}

/** Precache do SW: entradas de `assets/<arquivo público>` passam a usar a URL com `?v=` (a mesma que o jogo pede). */
export function versionPrecacheEntries<T extends { url: string; revision: string | null }>(
  entries: T[],
  versions: Record<string, string>,
): T[] {
  return entries.map((e) => {
    const rel = e.url.startsWith('assets/') ? e.url.slice('assets/'.length) : undefined;
    const v = rel !== undefined ? versions[rel] : undefined;
    return v ? { ...e, url: `${e.url}?v=${v}`, revision: null } : e;
  });
}

/**
 * `index.html`: toda URL `/assets/<arquivo público>` (ex.: `ui_map_bg.webp` no fundo de fora do palco)
 * ganha `?v=<hash>`, como os assets pedidos pelo jogo (T-121/T-135). URL que já tem `?` fica igual.
 */
export function versionIndexHtml(html: string, versions: Record<string, string>): string {
  return html.replace(/(\/assets\/)([\w./-]+?\.[a-z0-9]+)(?![\w.?/-])/gi, (m, pre: string, rel: string) => {
    const v = versions[rel];
    return v ? `${pre}${rel}?v=${v}` : m;
  });
}

const publicAssetVersions = hashPublicAssets();

const versionIndexHtmlPlugin: Plugin = {
  name: 'rs-version-index-html',
  transformIndexHtml: { order: 'pre', handler: (html) => versionIndexHtml(html, publicAssetVersions) },
};

export default defineConfig({
  base: './',
  define: {
    __RS_ASSETS__: JSON.stringify(Object.keys(publicAssetVersions)),
    __RS_ASSET_VERSIONS__: JSON.stringify(publicAssetVersions),
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // Arquivos com hash no nome (JS, CSS, fontes) ficam em `build/` (cache imutável no netlify.toml);
    // `assets/` fica só para `public/assets/`, sem hash no nome, que revalida (T-120).
    assetsDir: 'build',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
  },
  plugins: [
    versionIndexHtmlPlugin,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registro em main.ts via virtual:pwa-register (T-034)
      manifest: pwaManifest,
      manifestFilename: 'manifest.webmanifest',
      filename: 'sw.js',
      devOptions: { enabled: false }, // sem SW no `npm run dev`
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,json,mp3,ogg,m4a,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        manifestTransforms: [
          (entries) => ({ manifest: versionPrecacheEntries(entries, publicAssetVersions), warnings: [] }),
        ],
      },
    }),
  ],
});
