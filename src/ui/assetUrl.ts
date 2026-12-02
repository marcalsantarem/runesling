import { ASSET_VERSIONS, versionedAsset } from '../core/assetManifest';

/**
 * URL absoluta de um arquivo em `public/assets/` (T-062). O WebKit resolve `url()` relativo dentro de
 * variável CSS pela folha onde o `var()` é usado (`/assets/index-*.css`), não pelo documento; por isso
 * toda URL que vai para `url()` montado por JS sai absoluta. Sem `document` (testes em node), cai na raiz.
 * Leva `?v=<hash do conteúdo>` (T-120) para não usar uma cópia antiga do cache com o mesmo nome.
 */
export function assetUrl(rel: string, versions: Readonly<Record<string, string>> = ASSET_VERSIONS): string {
  const path = `${import.meta.env.BASE_URL}assets/${versionedAsset(rel, versions)}`;
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL(path, document.baseURI).href;
    } catch {
      /* segue para o fallback */
    }
  }
  const url = new URL(path, 'http://x/');
  return url.pathname + url.search;
}
