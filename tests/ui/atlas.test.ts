// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { atlasBackground, atlasFrame, setAvailableAssets } from '../../src/ui/dom';

afterEach(() => {
  vi.unstubAllGlobals();
  setAvailableAssets();
});

describe('Quadro do atlas sem calc() (T-119)', () => {
  it('tamanho e posição em % a partir do quadro e do atlas', () => {
    // atlas 1024×512, quadro 256×256 em (512, 256): 4×2 quadros, coluna 2 de 0..3, linha 1 de 0..1.
    expect(atlasBackground({ x: 512, y: 256, w: 256, h: 256 }, 1024, 512)).toEqual({ size: '400% 200%', position: '66.6667% 100%' });
    expect(atlasBackground({ x: 0, y: 0, w: 256, h: 256 }, 1024, 512).position).toBe('0% 0%');
  });

  it('quadro do tamanho do atlas não divide por zero', () => {
    expect(atlasBackground({ x: 0, y: 0, w: 64, h: 64 }, 64, 64)).toEqual({ size: '100% 100%', position: '0% 0%' });
  });

  it('grava os valores prontos no style, com URL absoluta e sem variáveis CSS', async () => {
    setAvailableAssets(['atlases/enemies.webp', 'atlases/enemies.json']);
    const json = { frames: { goblin: { frame: { x: 392, y: 2, w: 384, h: 384 } } }, meta: { size: { w: 778, h: 388 } } };
    const fetchMock = vi.fn(async (_url: string) => ({ ok: true, json: async () => json }));
    vi.stubGlobal('fetch', fetchMock);
    const node = document.createElement('span');
    atlasFrame(node, 'enemies', 'goblin');
    await vi.waitFor(() => expect(node.classList.contains('has-art')).toBe(true));
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/^https?:\/\/.+\/assets\/atlases\/enemies\.json$/);
    expect(node.style.backgroundImage).toMatch(/url\("?https?:\/\/.+\/assets\/atlases\/enemies\.webp"?\)/);
    expect(node.style.backgroundSize).toBe('202.6042% 101.0417%');
    expect(node.style.backgroundPosition).toBe('99.4924% 50%');
    expect(node.getAttribute('style') ?? '').not.toMatch(/calc|var\(/);
  });
});
