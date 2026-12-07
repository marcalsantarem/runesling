import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  ASSET_VERSIONS,
  AVAILABLE_ASSETS,
  buildOptionalAssets,
  OPTIONAL_ASSETS,
  planAssetLoads,
  queueOptionalAssets,
  stageFloorKeys,
  versionedAsset,
} from '../../src/core/assetManifest';
import stagesJson from '../../src/data/stages.json';
import { iconPath } from '../../src/ui/dom';
import { assetUrl } from '../../src/ui/assetUrl';
import { hashPublicAssets, listPublicAssets, versionIndexHtml, versionPrecacheEntries } from '../../vite.config';

const ALL = [
  'atlases/enemies.webp',
  'atlases/enemies.json',
  'atlases/icons.webp',
  'atlases/icons.json',
  'tiles/floor_crypt.webp',
  'tiles/wall_trim_crypt.webp',
];

function fakeLoader() {
  return { atlas: vi.fn(), image: vi.fn() };
}

describe('carregamento condicional de assets (T-029)', () => {
  it('cataloga as texturas do contrato do M4', () => {
    expect(OPTIONAL_ASSETS.map((a) => a.key)).toEqual(['enemies', 'icons', 'floor_crypt', 'floor_training', 'floor_forest', 'wall_trim_crypt', 'floor_slime_field', 'floor_darkwood']);
  });

  it('sem nenhum arquivo, não enfileira nada', () => {
    const loader = fakeLoader();
    expect(queueOptionalAssets(loader, [])).toEqual([]);
    expect(loader.atlas).not.toHaveBeenCalled();
    expect(loader.image).not.toHaveBeenCalled();
  });

  it('fora do Vite a lista disponível é vazia', () => {
    expect(AVAILABLE_ASSETS).toEqual([]);
  });

  it('com tudo presente, enfileira atlases e imagens com caminho em assets/', () => {
    const loader = fakeLoader();
    expect(queueOptionalAssets(loader, ALL)).toEqual(['enemies', 'icons', 'floor_crypt', 'wall_trim_crypt']);
    expect(loader.atlas).toHaveBeenCalledWith('enemies', 'assets/atlases/enemies.webp', 'assets/atlases/enemies.json');
    expect(loader.atlas).toHaveBeenCalledWith('icons', 'assets/atlases/icons.webp', 'assets/atlases/icons.json');
    expect(loader.image).toHaveBeenCalledWith('floor_crypt', 'assets/tiles/floor_crypt.webp');
    expect(loader.image).toHaveBeenCalledWith('wall_trim_crypt', 'assets/tiles/wall_trim_crypt.webp');
  });

  it('atlas sem o JSON (ou sem a imagem) não é carregado', () => {
    expect(planAssetLoads(['atlases/enemies.webp', 'atlases/icons.json']).map((a) => a.key)).toEqual([]);
    expect(planAssetLoads(['atlases/icons.webp', 'atlases/icons.json', 'tiles/floor_crypt.webp']).map((a) => a.key))
      .toEqual(['icons', 'floor_crypt']);
  });

  it('listPublicAssets lista arquivos recursivamente, ignora ocultos e pasta ausente', () => {
    const dir = mkdtempSync(join(tmpdir(), 'rs-assets-'));
    mkdirSync(join(dir, 'atlases'));
    writeFileSync(join(dir, 'atlases/.gitkeep'), '');
    writeFileSync(join(dir, 'atlases/enemies.webp'), '');
    writeFileSync(join(dir, 'atlases/enemies.json'), '{}');
    expect(listPublicAssets(dir)).toEqual(['atlases/enemies.json', 'atlases/enemies.webp']);
    expect(listPublicAssets(join(dir, 'nada'))).toEqual([]);
  });
});

describe('versão dos assets na URL (T-120)', () => {
  const V = { 'atlases/enemies.webp': 'aaaa111111', 'atlases/enemies.json': 'bbbb222222', 'tiles/floor_crypt.webp': 'cccc333333' };

  it('versionedAsset acrescenta ?v=<hash> e mantém o caminho sem versão conhecida', () => {
    expect(versionedAsset('atlases/enemies.webp', V)).toBe('atlases/enemies.webp?v=aaaa111111');
    expect(versionedAsset('ui/x.webp', V)).toBe('ui/x.webp');
    expect(ASSET_VERSIONS).toEqual({});
  });

  it('o loader do Phaser recebe as URLs com versão', () => {
    const loader = fakeLoader();
    queueOptionalAssets(loader, ALL, V);
    expect(loader.atlas).toHaveBeenCalledWith(
      'enemies',
      'assets/atlases/enemies.webp?v=aaaa111111',
      'assets/atlases/enemies.json?v=bbbb222222',
    );
    expect(loader.image).toHaveBeenCalledWith('floor_crypt', 'assets/tiles/floor_crypt.webp?v=cccc333333');
    expect(loader.atlas).toHaveBeenCalledWith('icons', 'assets/atlases/icons.webp', 'assets/atlases/icons.json');
  });

  it('assetUrl leva a versão (inclusive no fallback sem document)', () => {
    expect(assetUrl('atlases/enemies.json', V)).toMatch(/\/assets\/atlases\/enemies\.json\?v=bbbb222222$/);
    expect(assetUrl('ui/x.webp', V)).toMatch(/\/assets\/ui\/x\.webp$/);
  });

  it('hashPublicAssets muda o hash quando o conteúdo muda (mesmo nome)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'rs-hash-'));
    mkdirSync(join(dir, 'atlases'));
    writeFileSync(join(dir, 'atlases/enemies.json'), '{"a":1}');
    const a = hashPublicAssets(dir)['atlases/enemies.json'];
    writeFileSync(join(dir, 'atlases/enemies.json'), '{"a":2}');
    const b = hashPublicAssets(dir)['atlases/enemies.json'];
    expect(a).toMatch(/^[0-9a-f]{10}$/);
    expect(b).toMatch(/^[0-9a-f]{10}$/);
    expect(a).not.toBe(b);
  });

  it('precache do SW usa a mesma URL com versão para os arquivos públicos', () => {
    const out = versionPrecacheEntries(
      [
        { url: 'assets/atlases/enemies.webp', revision: 'r1' },
        { url: 'build/index-abc.js', revision: null },
        { url: 'index.html', revision: 'r2' },
      ],
      V,
    );
    expect(out).toEqual([
      { url: 'assets/atlases/enemies.webp?v=aaaa111111', revision: null },
      { url: 'build/index-abc.js', revision: null },
      { url: 'index.html', revision: 'r2' },
    ]);
  });

  it('netlify.toml: só build/ (hash no nome) é imutável; assets/ revalida', () => {
    const toml = readFileSync(join(import.meta.dirname, '../../netlify.toml'), 'utf8');
    const rule = (p: string) => new RegExp(`for = "${p.replace(/[/*]/g, '\\$&')}"\\s*\\[headers\\.values\\]\\s*Cache-Control = "([^"]+)"`).exec(toml)?.[1];
    expect(rule('/build/*')).toBe('public, max-age=31536000, immutable');
    expect(rule('/assets/*')).toBe('public, max-age=0, must-revalidate');
    expect(toml.match(/immutable/g)).toHaveLength(1);
  });
});

describe('chão de cada fase entra no manifesto (T-135)', () => {
  const publicAssets = listPublicAssets();

  it('todo `theme.floorTile` de stages.json está no catálogo e tem arquivo em public/assets/tiles', () => {
    const floors = stageFloorKeys();
    expect(floors).toContain('floor_slime_field');
    for (const key of floors) {
      const a = OPTIONAL_ASSETS.find((x) => x.key === key);
      expect(a, key).toEqual({ kind: 'image', key, texture: `tiles/${key}.webp` });
      expect(publicAssets, key).toContain(`tiles/${key}.webp`);
    }
    expect(planAssetLoads(publicAssets).map((a) => a.key)).toEqual(expect.arrayContaining(floors));
  });

  it('chão novo vira imagem em tiles/ sem duplicar os fixos', () => {
    const cat = buildOptionalAssets(['floor_crypt', 'floor_x', 'floor_x']);
    expect(cat.filter((a) => a.key === 'floor_crypt')).toHaveLength(1);
    expect(cat.filter((a) => a.key === 'floor_x')).toEqual([{ kind: 'image', key: 'floor_x', texture: 'tiles/floor_x.webp' }]);
    expect(stageFloorKeys([{ theme: { floorTile: 'a' } }, {}, { theme: { floorTile: 'a' } }])).toEqual(['a']);
    expect(Object.keys(stagesJson).length).toBeGreaterThan(0);
  });
});

describe('ícones avulsos e index.html com ?v= (T-135, T-121)', () => {
  it('iconPath leva a versão do conteúdo', () => {
    expect(iconPath('item_x', { 'icons/item_x.webp': 'abc123' })).toMatch(/assets\/icons\/item_x\.webp\?v=abc123$/);
    expect(iconPath('item_x', {})).toMatch(/assets\/icons\/item_x\.webp$/);
  });

  it('versionIndexHtml versiona /assets/<arquivo> conhecido e deixa o resto igual', () => {
    const v = { 'ui/ui_map_bg.webp': 'h1' };
    expect(versionIndexHtml("url('/assets/ui/ui_map_bg.webp') center", v)).toBe("url('/assets/ui/ui_map_bg.webp?v=h1') center");
    expect(versionIndexHtml("url('/assets/ui/outro.webp')", v)).toBe("url('/assets/ui/outro.webp')");
    expect(versionIndexHtml("url('/assets/ui/ui_map_bg.webp?v=x')", v)).toBe("url('/assets/ui/ui_map_bg.webp?v=x')");
  });

  it('o index.html real tem o ui_map_bg versionado no build', () => {
    const html = readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8');
    const out = versionIndexHtml(html, hashPublicAssets());
    expect(out).toMatch(/\/assets\/ui\/ui_map_bg\.webp\?v=[0-9a-f]{10}/);
  });
});
