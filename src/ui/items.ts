/**
 * Peças de item compartilhadas (T-088, decisões 71–75): textos de bônus, ícone e a célula de item com a
 * moldura grossa de ferro e a faixa na cor da raridade (direção A de `docs/mockups/itens-direcoes.html`).
 * Usadas pela tela de Equipamentos, pela revelação de drop/fusão e pelo Fim de run.
 */
import { ITEM_RARITIES, type GameData, type ItemDef, type ItemRarity, type ItemSlot } from '../data/types';
import { itemValue, rarityColor, type ItemRef } from '../meta/items';
import { artIcon, el, icon } from './dom';
import { itemLegendaryDesc, perkName, t } from './strings';

/** Ícone provisório de cada espaço (SVG 24×24, tingido pela escola via `currentColor`). */
const SLOT_GLYPHS: Record<ItemSlot, string> = {
  staff:
    '<path d="M5 20.5 15.2 10.3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="17.2" cy="7.2" r="3.8" fill="currentColor"/><circle cx="16.2" cy="6.2" r="1.2" fill="#fff" opacity=".7"/>',
  orb: '<circle cx="12" cy="10.5" r="7" fill="currentColor"/><circle cx="9.5" cy="8" r="2" fill="#fff" opacity=".55"/><path d="M6.5 21h11l-2.2-3.2H8.7z" fill="currentColor" opacity=".7"/>',
  ring: '<circle cx="12" cy="14.5" r="6" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M12 2.5 15.2 6.5 12 10 8.8 6.5z" fill="currentColor"/>',
  amulet:
    '<path d="M5.5 2.5c0 6 3 8.6 6.5 9.5 3.5-.9 6.5-3.5 6.5-9.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11 17 16 12 22 7 16z" fill="currentColor"/>',
  cloak: '<path d="M8.5 2.5h7l1.2 3.2L21 21.5H3L7.3 5.7z" fill="currentColor"/><path d="M12 5.5V21" stroke="#000" stroke-width="1.2" opacity=".35"/>',
  boots: '<path d="M6.5 2.5h6.5v10.2l6.8 3.8v5H5.5z" fill="currentColor"/><path d="M5.5 18.5h14.3" stroke="#000" stroke-width="1.2" opacity=".35"/>',
};

const pct = (v: number): number => Math.round(v * 100);

export function itemDef(game: GameData, itemId: string): ItemDef | undefined {
  return Object.prototype.hasOwnProperty.call(game.items.items, itemId) ? game.items.items[itemId] : undefined;
}

export function rarityName(rarity: ItemRarity): string {
  return t(`items.rarity.${rarity}`);
}

/** Posição da raridade (Comum 0 … Lendário 4): maior é melhor (decisão 66, efeitos cumulativos). */
export function rarityRank(rarity: ItemRarity): number {
  return ITEM_RARITIES.indexOf(rarity);
}

/** Item melhor que o equipado no espaço: espaço vazio ou raridade maior (o espaço tem um só atributo). */
export function isBetter(ref: ItemRef, equipped: ItemRef | null | undefined): boolean {
  return !equipped || rarityRank(ref.rarity) > rarityRank(equipped.rarity);
}

/** Bônus numérico do item na raridade (`itemValue`). */
export function itemBonus(it: ItemDef, rarity: ItemRarity): string {
  const v = itemValue(it, rarity);
  switch (it.stat) {
    case 'atk':
    case 'maxHp':
      return t(`items.stat.${it.stat}`, { v });
    case 'schoolDamage':
      return t(`items.stat.schoolDamage.${it.school}`, { v: pct(v) });
    default:
      return t(`items.stat.${it.stat}`, { v: pct(v) });
  }
}

/** Bônus curto para cartões estreitos ("+20% ígneo"). */
export function itemShortBonus(it: ItemDef, rarity: ItemRarity): string {
  const v = itemValue(it, rarity);
  if (it.stat === 'schoolDamage') return t(`items.short.schoolDamage.${it.school}`, { v: pct(v) });
  if (it.stat === 'shotBlockChance') return t('items.short.shotBlockChance', { v: pct(v) });
  return itemBonus(it, rarity);
}

/** Linhas de efeito: número, runa do Épico (e do Lendário) e o efeito do Lendário (decisão 66). */
export function itemLines(it: ItemDef, rarity: ItemRarity): string[] {
  const lines = [itemBonus(it, rarity)];
  if (rarity === 'epic' || rarity === 'legendary') lines.push(t('items.epicRune', { name: perkName(it.epicRune) }));
  if (rarity === 'legendary') lines.push(itemLegendaryDesc(it.id));
  return lines;
}

export function slotGlyph(slot: ItemSlot, size = 24): HTMLElement {
  const g = icon(SLOT_GLYPHS[slot], size);
  g.classList.add('rs-item-glyph');
  return g;
}

/**
 * Ícone do item: a imagem `item_<id>` só quando existe em `AVAILABLE_ASSETS` (artIcon); por baixo, o
 * ícone do espaço tingido pela escola, que some quando a imagem carrega.
 */
export function itemArt(game: GameData, itemId: string, className = ''): HTMLElement {
  const it = itemDef(game, itemId);
  const frame = artIcon(it?.iconKey ?? '', `rs-item-art rs-art rs-school-${it?.school ?? 'core'} ${className}`.trim());
  if (it) frame.prepend(slotGlyph(it.slot));
  return frame;
}

/** Pinta o nó com a cor da raridade (`--rs-rarity`, decisão 70) e marca `data-rarity`. */
export function tint<T extends HTMLElement>(node: T, rarity: ItemRarity, game: GameData): T {
  node.style.setProperty('--rs-rarity', rarityColor(rarity, game));
  node.setAttribute('data-rarity', rarity);
  return node;
}

/** `fill`: ocupa a largura do pai (grade do inventário). */
export type CellSize = 'xs' | 'sm' | 'md' | 'lg' | 'fill';

/**
 * Célula de item da direção A: moldura grossa de ferro, faixa na cor da raridade, poço escuro e o ícone.
 * `ref` nulo desenha o espaço vazio (ícone do espaço apagado). Rebites de ouro só a partir de `md`.
 */
export function itemCell(game: GameData, ref: ItemRef | null, size: CellSize, opts: { slot?: ItemSlot; className?: string } = {}): HTMLElement {
  const node = el('span', { className: `rs-icell rs-icell-${size}${ref ? '' : ' is-empty'} ${opts.className ?? ''}`.trim(), attrs: { 'aria-hidden': 'true' } }, [
    el('span', { className: 'rs-icell-band' }),
    el('span', { className: 'rs-icell-well' }),
    ref ? itemArt(game, ref.itemId, 'rs-icell-art') : opts.slot ? el('span', { className: 'rs-icell-art rs-icell-ghost' }, [slotGlyph(opts.slot)]) : null,
    ...(size === 'md' || size === 'lg' ? ['tl', 'tr', 'bl', 'br'].map((p) => el('i', { className: `rs-icell-rv rs-icell-rv-${p}` })) : []),
  ]);
  if (ref) {
    tint(node, ref.rarity, game);
    node.setAttribute('data-item', ref.itemId);
  }
  return node;
}
