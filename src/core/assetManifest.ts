/**
 * Assets opcionais do M4 (contrato `_contrato-m4-assets.md`, T-029).
 * O Vite grava em `__RS_ASSETS__` a lista dos arquivos que existem em `public/assets/`
 * (caminhos relativos a essa pasta); a Boot só carrega o que existe, sem 404 no console.
 */
import stagesJson from '../data/stages.json';

declare const __RS_ASSETS__: readonly string[] | undefined;
declare const __RS_ASSET_VERSIONS__: Readonly<Record<string, string>> | undefined;

export interface AtlasAsset {
  kind: 'atlas';
  key: string;
  texture: string;
  data: string;
}

export interface ImageAsset {
  kind: 'image';
  key: string;
  texture: string;
}

export type OptionalAsset = AtlasAsset | ImageAsset;

/** Pasta pública dos assets (relativa a `base: './'`). */
export const ASSET_BASE = 'assets/';

const BASE_ASSETS: readonly OptionalAsset[] = [
  { kind: 'atlas', key: 'enemies', texture: 'atlases/enemies.webp', data: 'atlases/enemies.json' },
  { kind: 'atlas', key: 'icons', texture: 'atlases/icons.webp', data: 'atlases/icons.json' },
  { kind: 'image', key: 'floor_crypt', texture: 'tiles/floor_crypt.webp' },
  { kind: 'image', key: 'floor_training', texture: 'tiles/floor_training.webp' },
  { kind: 'image', key: 'floor_forest', texture: 'tiles/floor_forest.webp' },
  { kind: 'image', key: 'wall_trim_crypt', texture: 'tiles/wall_trim_crypt.webp' },
];

/** Chãos pedidos pelas fases (`theme.floorTile` em `stages.json`), sem repetição (T-135). */
export function stageFloorKeys(stages: readonly { theme?: { floorTile?: string } }[] = Object.values(stagesJson)): string[] {
  const keys: string[] = [];
  for (const s of stages) {
    const k = s.theme?.floorTile;
    if (k && !keys.includes(k)) keys.push(k);
  }
  return keys;
}

/**
 * Catálogo: os fixos e, depois, todo chão de fase que ainda não está nele (`tiles/<floorTile>.webp`).
 * Assim um chão novo em `stages.json` carrega sem mexer aqui (T-135); sem o arquivo, a arena usa o da Cripta.
 */
export function buildOptionalAssets(
  floorKeys: readonly string[] = stageFloorKeys(),
  base: readonly OptionalAsset[] = BASE_ASSETS,
): OptionalAsset[] {
  const out = [...base];
  for (const key of floorKeys) {
    if (!out.some((a) => a.key === key)) out.push({ kind: 'image', key, texture: `tiles/${key}.webp` });
  }
  return out;
}

export const OPTIONAL_ASSETS: readonly OptionalAsset[] = buildOptionalAssets();

/** Arquivos presentes em `public/assets/` no momento do build/dev (vazio fora do Vite). */
export const AVAILABLE_ASSETS: readonly string[] =
  typeof __RS_ASSETS__ !== 'undefined' ? __RS_ASSETS__ : [];

/** Hash curto do conteúdo de cada arquivo de `public/assets/` (T-120; vazio fora do Vite). */
export const ASSET_VERSIONS: Readonly<Record<string, string>> =
  typeof __RS_ASSET_VERSIONS__ !== 'undefined' ? __RS_ASSET_VERSIONS__ : {};

/**
 * Caminho relativo a `public/assets/` com a versão do conteúdo (`?v=<hash>`), para o cache HTTP e o
 * service worker não servirem um arquivo antigo com o mesmo nome (T-120). Sem versão conhecida, sai igual.
 */
export function versionedAsset(rel: string, versions: Readonly<Record<string, string>> = ASSET_VERSIONS): string {
  const v = versions[rel];
  return v ? `${rel}?v=${v}` : rel;
}

/** Assets cujos arquivos (textura e, no atlas, o JSON) existem todos. */
export function planAssetLoads(
  available: readonly string[] = AVAILABLE_ASSETS,
  catalog: readonly OptionalAsset[] = OPTIONAL_ASSETS,
): OptionalAsset[] {
  const has = new Set(available);
  return catalog.filter((a) => has.has(a.texture) && (a.kind === 'image' || has.has(a.data)));
}

/** Subconjunto do LoaderPlugin usado pela Boot (facilita teste sem Phaser). */
export interface AssetLoader {
  atlas(key: string, textureURL: string, atlasURL: string): unknown;
  image(key: string, url: string): unknown;
}

/** Enfileira no loader só os assets existentes. Retorna as chaves enfileiradas. */
export function queueOptionalAssets(
  loader: AssetLoader,
  available: readonly string[] = AVAILABLE_ASSETS,
  versions: Readonly<Record<string, string>> = ASSET_VERSIONS,
): string[] {
  const plan = planAssetLoads(available);
  const url = (rel: string): string => ASSET_BASE + versionedAsset(rel, versions);
  for (const a of plan) {
    if (a.kind === 'atlas') loader.atlas(a.key, url(a.texture), url(a.data));
    else loader.image(a.key, url(a.texture));
  }
  return plan.map((a) => a.key);
}
