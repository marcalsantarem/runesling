// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGameData } from '../../src/data/types';
import { emptyItems, addItems as addItemsPure } from '../../src/meta/items';
import { setAvailableAssets } from '../../src/ui/dom';
import { fuseAllPlan, gainedItems } from '../../src/ui/equipment';
import { REVEAL_AUTO_MS } from '../../src/ui/itemReveal';
import { isBetter, itemBonus, itemLines, itemShortBonus } from '../../src/ui/items';
import { ended, flush, runState, setup, type Harness } from './helpers';

let h: Harness;
afterEach(() => {
  h?.ui.destroy();
  setAvailableAssets();
  vi.useRealTimers();
});

const game = loadGameData();
const price = game.items.rules.chest.priceGold;
const many = (itemId: string, rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', n: number) =>
  Array.from({ length: n }, () => ({ itemId, rarity }));

async function openItems(): Promise<void> {
  h.bus.emit('app:ready', {});
  h.click('nav-items');
  await flush();
}

describe('Tela de Equipamentos (T-088, direção C)', () => {
  it('abre pelo menu, mostra 6 espaços em cartões, abas e volta', async () => {
    h = await setup();
    await openItems();
    expect(h.visible('tab-items')).toBe(true);
    expect(h.visible('tab-play')).toBe(false);
    for (const s of ['staff', 'orb', 'ring', 'amulet', 'cloak', 'boots']) {
      expect(h.visible(`items-slot-${s}`)).toBe(true);
      expect(h.visible(`items-tab-${s}`)).toBe(true);
    }
    expect(h.q('items-slot-staff').textContent).toContain('Vazio');
    expect(h.q('items-bonus').textContent).toContain('Nada equipado');
    expect(h.visible('items-empty')).toBe(true);
    expect(h.q<HTMLButtonElement>('items-fuse-all').disabled).toBe(true);
    h.click('items-back');
    expect(h.visible('tab-play')).toBe(true);
  });

  it('célula: ×N, cor da raridade, seta de melhora e pips de fusão', async () => {
    h = await setup();
    await h.profile.addItems([...many('staff_fire', 'common', 2), { itemId: 'ring_lightning', rarity: 'legendary' }, ...many('orb_fire', 'rare', 3)]);
    await openItems();
    const cell = h.q('items-cell-staff_fire-common');
    expect(cell.textContent).toContain('×2');
    expect(cell.textContent).toContain('Comum');
    expect(cell.style.getPropertyValue('--rs-rarity')).toBe('#8B95B5');
    expect(cell.querySelector('.rs-icell .rs-item-art')).not.toBeNull();
    expect(cell.querySelector('.rs-eq-up')).not.toBeNull(); // espaço vazio: melhora
    expect(cell.querySelectorAll('.rs-pips s.on')).toHaveLength(2);
    expect(cell.classList.contains('is-ready')).toBe(false);
    expect(h.q('items-cell-orb_fire-rare').classList.contains('is-ready')).toBe(true);
    expect(h.q('items-tab-orb').classList.contains('has-dot')).toBe(true);
    expect(h.q('items-tab-staff').classList.contains('has-dot')).toBe(false);
    const leg = h.q('items-cell-ring_lightning-legendary');
    expect(leg.style.getPropertyValue('--rs-rarity')).toBe('#FF4D4D');
    expect(leg.querySelector('.rs-pips')).toBeNull(); // Lendário não funde
    expect(h.q('items-slot-orb').textContent).toContain('1 serve');
  });

  it('gaveta comparar: equipado × novo, linhas com diferença, prévia da fusão, Equipar', async () => {
    h = await setup();
    await h.profile.addItems([{ itemId: 'staff_spectral', rarity: 'rare' }, ...many('staff_lightning', 'epic', 3)]);
    await h.profile.equipItem('staff_spectral', 'rare');
    await openItems();
    expect(h.q('items-slot-staff').textContent).toContain('+3 ATK');
    expect(h.q('items-slot-staff').textContent).toContain('Raro');
    h.click('items-cell-staff_lightning-epic');
    expect(h.visible('items-sheet')).toBe(true);
    const sheet = h.q('items-sheet');
    expect(sheet.textContent).toContain('CAJADO · COMPARAR');
    expect(sheet.textContent).toContain('Cajado Espectral');
    expect(sheet.textContent).toContain('Cajado Tempestuoso');
    expect(sheet.textContent).toContain('NOVO · ×3');
    const diff = h.q('items-sheet-diff').textContent ?? '';
    expect(diff).toContain('Raio em Cadeia');
    expect(diff).toContain('▲');
    const runeRow = [...h.q('items-sheet-diff').querySelectorAll('.rs-diff-row')].find((r) => r.textContent?.startsWith('Runa inicial'));
    expect(runeRow?.querySelector('u')?.textContent).toBe('▲'); // novo traz runa, equipado não (T-089)
    const fuse = h.q('items-sheet-fuse-preview');
    expect(fuse.textContent).toContain('PRONTO');
    expect(fuse.textContent).toContain('Cajado de Vessa');
    expect(fuse.textContent).toContain(game.items.items.staff_lightning!.legendary.desc);
    expect(h.q<HTMLButtonElement>('items-sheet-fuse').disabled).toBe(false);
    expect(sheet.textContent).toContain('Ao equipar, Cajado Espectral volta ao inventário.');

    h.click('items-sheet-equip');
    await flush();
    expect(h.profile.data().items.equipped.staff).toEqual({ itemId: 'staff_lightning', rarity: 'epic' });
    expect(h.visible('items-sheet')).toBe(false);
    expect(h.q('items-bonus').textContent).toContain('Raio em Cadeia');
    expect(h.q('items-cell-staff_lightning-epic').textContent).toContain('×2');
  });

  it('espaço equipado abre o detalhe com Tirar; espaço vazio filtra o inventário', async () => {
    h = await setup();
    await h.profile.addItems([{ itemId: 'boots_spectral', rarity: 'legendary' }, { itemId: 'ring_fire', rarity: 'common' }]);
    await h.profile.equipItem('boots_spectral', 'legendary');
    await openItems();
    expect(h.q('items-bonus').textContent).toContain('Botas de Sileas');
    h.click('items-slot-boots');
    expect(h.q('items-sheet').textContent).toContain('BOTAS · EQUIPADO');
    expect(h.q('items-sheet-legend').textContent).toContain(game.items.items.boots_spectral!.legendary.desc);
    h.click('items-sheet-unequip');
    await flush();
    expect(h.profile.data().items.equipped.boots).toBeNull();
    expect(h.visible('items-sheet')).toBe(false);

    h.click('items-slot-staff'); // vazio: filtra por Cajado
    expect(h.q('items-tab-staff').getAttribute('aria-pressed')).toBe('true');
    expect(h.visible('items-empty')).toBe(true);
    h.click('items-tab-all');
    expect(h.visible('items-cell-ring_fire-common')).toBe(true);
  });

  it('Fundir na gaveta mostra a revelação do resultado', async () => {
    h = await setup();
    await h.profile.addItems(many('orb_fire', 'epic', 3));
    await openItems();
    h.click('items-cell-orb_fire-epic');
    h.click('items-sheet-fuse');
    await flush();
    expect(h.profile.data().items.inventory).toEqual([{ itemId: 'orb_fire', rarity: 'legendary', count: 1 }]);
    expect(h.visible('items-sheet')).toBe(false);
    expect(h.visible('items-reveal')).toBe(true);
    const reveal = h.q('items-reveal');
    expect(reveal.textContent).toContain('Item Lendário');
    expect(reveal.textContent).toContain('Orbe de Ignara');
    expect(reveal.textContent).toContain(game.items.items.orb_fire!.legendary.desc);
    expect(reveal.style.getPropertyValue('--rs-rarity')).toBe('#FF4D4D');
    expect(reveal.querySelector('[data-ui="items-reveal-fuse"]')).toBeNull(); // Lendário não funde
    h.click('items-reveal-next');
    expect(h.visible('items-reveal')).toBe(false);
  });

  it('Fundir tudo: confirma quantas fusões, funde em laço e revela o líquido', async () => {
    h = await setup();
    // 9 comuns viram 3 incomuns que viram 1 raro (4 fusões); + 3 anéis raros viram 1 épico (1 fusão).
    await h.profile.addItems([...many('staff_fire', 'common', 9), ...many('ring_fire', 'rare', 3), { itemId: 'cloak_fire', rarity: 'common' }]);
    await openItems();
    const btn = h.q<HTMLButtonElement>('items-fuse-all');
    expect(btn.disabled).toBe(false);
    expect(h.q('items-fuse-all-count').textContent).toBe('5');
    btn.click();
    expect(h.visible('modal-fuse-all')).toBe(true);
    expect(h.q('fuse-all-text').textContent).toContain('5 fusões');
    expect(h.q('fuse-all-preview').children).toHaveLength(2);
    h.click('fuse-all-cancel');
    expect(h.visible('modal-fuse-all')).toBe(false);
    expect(h.profile.data().items.inventory).toHaveLength(3);

    btn.click();
    h.click('fuse-all-confirm');
    for (let i = 0; i < 8; i++) await flush();
    const inv = h.profile.data().items.inventory;
    expect(inv).toContainEqual({ itemId: 'staff_fire', rarity: 'rare', count: 1 });
    expect(inv).toContainEqual({ itemId: 'ring_fire', rarity: 'epic', count: 1 });
    expect(inv).toContainEqual({ itemId: 'cloak_fire', rarity: 'common', count: 1 });
    expect(h.visible('modal-fuse-all')).toBe(false);
    expect(h.visible('items-reveal')).toBe(true);
    expect(h.q('items-reveal').textContent).toContain('1/2');
    expect(h.q('items-reveal-name').textContent).toBe('Anel de Cinzas'); // o mais raro primeiro
    expect(h.q<HTMLButtonElement>('items-fuse-all').disabled).toBe(true);
  });

  it('plano do Fundir tudo e itens ganhos (funções puras)', () => {
    const items = addItemsPure(emptyItems(), [...many('amulet_fire', 'common', 7), ...many('boots_fire', 'uncommon', 2)], game);
    const plan = fuseAllPlan(items, game);
    expect(plan).toEqual(many('amulet_fire', 'common', 2));
    expect(fuseAllPlan(emptyItems(), game)).toEqual([]);
    const after = addItemsPure(items, [{ itemId: 'boots_fire', rarity: 'rare' }], game);
    expect(gainedItems(items, after)).toEqual([{ itemId: 'boots_fire', rarity: 'rare' }]);
  });

  it('Baú: desativado sem ouro; ao abrir revela o item na cor da raridade', async () => {
    h = await setup();
    await openItems();
    const chest = h.q<HTMLButtonElement>('items-chest');
    expect(chest.textContent).toContain(String(price));
    expect(chest.textContent).toContain('BAÚ');
    expect(chest.disabled).toBe(true); // 40 de ouro inicial < preço
    await h.profile.recordRun({ wave: 1, won: false, goldEarned: price });
    await flush();
    expect(h.q<HTMLButtonElement>('items-chest').disabled).toBe(false);
    h.click('items-chest');
    await flush();
    expect(h.visible('items-reveal')).toBe(true);
    expect(h.q('items-reveal').textContent).toContain('BAÚ ABERTO');
    expect(h.q('items-reveal').style.getPropertyValue('--rs-rarity')).toMatch(/^#/);
    expect(h.profile.data().items.inventory).toHaveLength(1);
    expect(h.q('items-gold').textContent).toBe('40');
  });

  it('ícone: imagem só se existir em AVAILABLE_ASSETS; senão, ícone do espaço tingido', async () => {
    setAvailableAssets([]);
    h = await setup();
    await h.profile.addItems([{ itemId: 'boots_spectral', rarity: 'common' }]);
    await openItems();
    const art = h.q('items-cell-boots_spectral-common').querySelector('.rs-item-art')!;
    expect(art.classList.contains('rs-school-spectral')).toBe(true);
    expect(art.querySelector('img')).toBeNull();
    expect(art.querySelector('.rs-item-glyph svg')).not.toBeNull();
    h.ui.destroy();
    setAvailableAssets(['icons/item_boots_spectral.webp']);
    h = await setup();
    await h.profile.addItems([{ itemId: 'boots_spectral', rarity: 'common' }]);
    await openItems();
    const img = h.q('items-cell-boots_spectral-common').querySelector('img');
    expect(img?.getAttribute('src')).toContain('icons/item_boots_spectral.webp');
  });

  it('textos de bônus por stat e melhora por raridade', () => {
    const it = game.items.items;
    expect(itemBonus(it.ring_fire!, 'uncommon')).toBe('+8% CRIT');
    expect(itemBonus(it.orb_lightning!, 'epic')).toBe('+20% dano elétrico');
    expect(itemShortBonus(it.orb_fire!, 'common')).toBe('+10% ígneo');
    expect(itemBonus(it.cloak_fire!, 'common')).toBe('15% de anular tiros');
    expect(itemBonus(it.amulet_fire!, 'rare')).toBe('+7 HP');
    expect(itemLines(it.staff_fire!, 'common')).toHaveLength(1);
    expect(itemLines(it.staff_fire!, 'legendary')).toHaveLength(3);
    expect(isBetter({ itemId: 'ring_fire', rarity: 'rare' }, null)).toBe(true);
    expect(isBetter({ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'ring_lightning', rarity: 'uncommon' })).toBe(true);
    expect(isBetter({ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'ring_lightning', rarity: 'rare' })).toBe(false);
  });
});

describe('Itens na partida (T-088)', () => {
  it('run:itemDrop revela o item, segue no toque ou sozinha; Fim de run lista as células', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState());
    vi.useFakeTimers();
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'staff_fire', rarity: 'uncommon' }], source: 'miniboss' });
    expect(h.visible('run-reveal')).toBe(true);
    const reveal = h.q('run-reveal');
    expect(reveal.textContent).toContain('MINI-CHEFE DERROTADO');
    expect(reveal.textContent).toContain('Cajado de Brasa');
    expect(reveal.textContent).toContain('+2 ATK');
    expect(reveal.textContent).toContain('Incomum');
    expect(reveal.querySelector('.rs-reveal-beam')).not.toBeNull();
    expect(reveal.querySelector('.rs-icell-lg')).not.toBeNull();
    expect(h.visible('run-reveal-better')).toBe(true); // cajado vazio
    expect(h.q<HTMLButtonElement>('hud-pause').disabled).toBe(false);
    vi.advanceTimersByTime(REVEAL_AUTO_MS + 10);
    expect(h.visible('run-reveal')).toBe(false);

    // Chefe: 2 itens em fila; o toque segue um a um.
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'orb_spectral', rarity: 'common' }], source: 'boss' });
    expect(h.q('run-reveal').textContent).toContain('CHEFE DERROTADO');
    expect(h.q('run-reveal').textContent).toContain('1/2');
    h.q('run-reveal').click();
    expect(h.q('run-reveal-name').textContent).toBe('Orbe do Além');
    h.q('run-reveal').click();
    expect(h.visible('run-reveal')).toBe(false);
    // T-142: vitória em fase sem chefe.
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }], source: 'stage' });
    expect(h.q('run-reveal').textContent).toContain('FASE CONCLUÍDA');
    expect(h.q('run-reveal').textContent).not.toContain('CHEFE');
    h.q('run-reveal').click();
    expect(h.visible('run-reveal')).toBe(false);
    vi.useRealTimers();

    h.bus.emit('run:ended', ended({ won: true, wave: 15, goldEarned: 10, items: [{ itemId: 'ring_fire', rarity: 'rare' }] }));
    expect(h.visible('end-items')).toBe(true);
    expect(h.q('end-items').textContent).toContain('Anel de Cinzas');
    expect(h.q('end-items').querySelector('.rs-icell[data-rarity="rare"]')).not.toBeNull();

    h.click('end-again');
    h.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 1, items: [] }));
    expect(h.visible('end-items')).toBe(false);
  });

  it('a revelação fica acima das Runas e some ao sair da partida', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState());
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'boots_fire', rarity: 'common' }], source: 'miniboss' });
    h.bus.emit('draft:open', { choices: ['chain_lightning', 'fire_splash', 'ghost_ball'] });
    const root = h.q('root');
    const order = [...root.children];
    expect(order.indexOf(h.q('run-reveal'))).toBeGreaterThan(order.indexOf(h.q('modal-draft')));
    expect(h.visible('run-reveal')).toBe(true);
    expect(h.visible('modal-draft')).toBe(false); // T-113: o Draft espera a revelação fechar
    h.q('run-reveal').click();
    expect(h.visible('modal-draft')).toBe(true);
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'boots_fire', rarity: 'common' }], source: 'miniboss' });
    h.ui.destroy();
    h = await setup();
    expect(h.visible('run-reveal')).toBe(false);
  });

  it('Draft na fila da revelação não vaza para a run seguinte (T-113)', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState());
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'boots_fire', rarity: 'common' }], source: 'miniboss' });
    h.bus.emit('draft:open', { choices: ['chain_lightning', 'fire_splash', 'ghost_ball'] });
    h.bus.emit('run:ended', ended({ won: false, wave: 2, goldEarned: 1, items: [] }));
    h.q('run-reveal').click();
    expect(h.visible('modal-draft')).toBe(false);
    h.click('end-again');
    expect(h.visible('modal-draft')).toBe(false);
  });

  it('revelação: linha "Fusão n/3" conta o item que acabou de chegar (T-089)', async () => {
    h = await setup();
    await h.profile.addItems([{ itemId: 'ring_fire', rarity: 'rare' }]);
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState());
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }], source: 'miniboss' });
    let fuse = h.q('run-reveal-fuse');
    expect(fuse.textContent).toBe('Fusão2/3');
    expect(fuse.querySelectorAll('.rs-pips s.on')).toHaveLength(2);
    expect(fuse.classList.contains('is-ready')).toBe(false);
    h.q('run-reveal').click();
    // Os drops da run só vão ao save no fim, mas contam: 3º e 4º iguais.
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'ring_fire', rarity: 'rare' }], source: 'boss' });
    fuse = h.q('run-reveal-fuse');
    expect(fuse.textContent).toBe('Fusão3/3');
    expect(fuse.classList.contains('is-ready')).toBe(true);
    h.q('run-reveal').click();
    expect(h.q('run-reveal-fuse').textContent).toBe('Fusão3/3');
    h.q('run-reveal').click();
    // Nova run zera a contagem da run anterior (o save do teste ainda tem só 1).
    h.bus.emit('run:ended', ended({ won: true, wave: 15, goldEarned: 0, items: [] }));
    h.click('end-again');
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }], source: 'miniboss' });
    expect(h.q('run-reveal-fuse').textContent).toBe('Fusão2/3');
  });

  it('Fundir: a revelação mostra quantos do resultado já existem', async () => {
    h = await setup();
    await h.profile.addItems([...many('orb_fire', 'rare', 3), { itemId: 'orb_fire', rarity: 'epic' }]);
    await openItems();
    h.click('items-cell-orb_fire-rare');
    h.click('items-sheet-fuse');
    await flush();
    expect(h.q('items-reveal-fuse').textContent).toBe('Fusão2/3');
  });

  it('drop do chefe: Fim de run só abre depois que a revelação fecha (T-089)', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    h.click('menu-play');
    h.bus.emit('run:state', runState());
    vi.useFakeTimers();
    h.bus.emit('run:itemDrop', { items: [{ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'orb_spectral', rarity: 'common' }], source: 'boss' });
    h.bus.emit('run:ended', ended({ won: true, wave: 15, goldEarned: 10, items: [{ itemId: 'ring_fire', rarity: 'rare' }, { itemId: 'orb_spectral', rarity: 'common' }] }));
    expect(h.visible('run-reveal')).toBe(true);
    expect(h.visible('end-items')).toBe(false);
    expect(h.q<HTMLButtonElement>('hud-pause').disabled).toBe(true);
    h.q('run-reveal').click();
    expect(h.visible('end-items')).toBe(false);
    vi.advanceTimersByTime(REVEAL_AUTO_MS + 10); // o 2º segue sozinho
    expect(h.visible('run-reveal')).toBe(false);
    expect(h.visible('end-items')).toBe(true);
    expect(h.q('end-items').textContent).toContain('Anel de Cinzas');
    vi.useRealTimers();
  });
});
