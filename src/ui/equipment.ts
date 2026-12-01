/**
 * Tela de Equipamentos (T-088; decisões 62–75; contrato `docs/briefings/_contrato-m8-itens.md`): direção C
 * de `docs/mockups/itens-direcoes.html` (usabilidade) com as células de ferro da direção A.
 * Resumo de bônus no topo, 6 espaços em cartões, abas por espaço, inventário em grade (×N, seta de melhora,
 * pips de fusão), gaveta "comparar" (equipado × novo), Fundir tudo e baú.
 * Equipar, fundir e abrir baú são chamadas diretas do `PlayerProfile` (sem evento); a tela redesenha pelo
 * `onChange` do perfil (menu.render). Fundir tudo chama `profile.fuseItem` em laço (decisão 75).
 */
import { ITEM_RARITIES, ITEM_SLOTS, type GameData, type ItemDef, type ItemRarity, type ItemSlot, type PerkId } from '../data/types';
import type { PlayerData, PlayerProfile } from '../meta/profile';
import { canFuse, countOf, fuse, itemValue, nextRarity, type ItemRef, type ItemsState, type ItemStack } from '../meta/items';
import { artIcon, el, icon, iconButton, ICONS, plate, ribbon, RUNES, show } from './dom';
import { createItemReveal } from './itemReveal';
import { isBetter, itemArt, itemBonus, itemCell, itemDef, itemShortBonus, rarityName, rarityRank, tint } from './items';
import { itemLegendaryDesc, itemName, perkName, synergyName, t, type StringKey } from './strings';

export { itemBonus, itemLines, rarityName } from './items';

const CLOSE_SVG = '<path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>';
const UP_SVG = '<path d="M12 4 20 13h-5v7H9v-7H4z" fill="currentColor"/>';
const ARROW_SVG = '<path d="M5 12h12m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';

const pct = (v: number): number => Math.round(v * 100);
const refKey = (r: ItemRef): string => `${r.itemId}-${r.rarity}`;

/** Ordem dos números do resumo (mockup C: ATK, HP, CRIT, OURO, escola). */
const SUM_ORDER = [
  'atk',
  'maxHp',
  'critChance',
  'goldMult',
  'schoolDamage.fire',
  'schoolDamage.lightning',
  'schoolDamage.spectral',
  'shotBlockChance',
  'cdr',
] as const;
type SumKey = (typeof SUM_ORDER)[number];

function sumKey(it: ItemDef): SumKey {
  return it.stat === 'schoolDamage' ? `schoolDamage.${it.school}` : it.stat;
}

/** Valor curto da linha de atributo ("+3", "+8%", "+20% ígneo"). */
function statValue(it: ItemDef, rarity: ItemRarity): string {
  const v = itemValue(it, rarity);
  if (it.stat === 'schoolDamage') return itemShortBonus(it, rarity);
  if (it.stat === 'cdr') return t('items.sumCdr', { v: pct(v) });
  return it.stat === 'atk' || it.stat === 'maxHp' ? t('items.sumValue', { v }) : t('items.sumPct', { v: pct(v) });
}

/**
 * Plano do Fundir tudo: funde da raridade mais baixa para a mais alta, então o que sai de uma fusão já
 * entra nas seguintes. Só usa a API pura (`canFuse`/`fuse`); devolve os passos na ordem.
 */
export function fuseAllPlan(items: ItemsState, game: GameData): ItemRef[] {
  let state = items;
  const steps: ItemRef[] = [];
  for (const rarity of ITEM_RARITIES) {
    for (const s of state.inventory.filter((x) => x.rarity === rarity)) {
      while (canFuse(state, s.itemId, rarity, game)) {
        const next = fuse(state, s.itemId, rarity, game);
        if (!next) break;
        state = next;
        steps.push({ itemId: s.itemId, rarity });
      }
    }
  }
  return steps;
}

/** Unidades que entraram no inventário entre `before` e `after` (resultado líquido das fusões). */
export function gainedItems(before: ItemsState, after: ItemsState): ItemRef[] {
  const out: ItemRef[] = [];
  for (const s of after.inventory) {
    const had = before.inventory.find((b) => b.itemId === s.itemId && b.rarity === s.rarity)?.count ?? 0;
    for (let i = had; i < s.count; i++) out.push({ itemId: s.itemId, rarity: s.rarity });
  }
  return out.sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity));
}

export interface EquipmentView {
  readonly root: HTMLElement;
  /** Gaveta, confirmação e revelação, que vão na raiz da tela do menu. */
  readonly overlays: readonly HTMLElement[];
  render(data: Readonly<PlayerData> | null, profile: PlayerProfile | null): void;
  /** Fecha gaveta e modais, volta a aba Todos e a grade ao topo. */
  reset(): void;
}

type SlotFilter = 'all' | ItemSlot;
type SheetMode = { kind: 'compare'; stack: ItemStack } | { kind: 'equipped'; slot: ItemSlot };

export function createEquipment(game: GameData, onBack: () => void): EquipmentView {
  let profile: PlayerProfile | null = null;
  let data: Readonly<PlayerData> | null = null;
  let busy = false;
  let filter: SlotFilter = 'all';
  const price = game.items.rules.chest.priceGold;
  const fuseCount = game.items.rules.fuseCount;

  /** Uma ação por vez (toque duplo não equipa/abre duas vezes). */
  const act = (fn: (p: PlayerProfile) => Promise<unknown>): void => {
    if (busy || !profile) return;
    busy = true;
    void fn(profile).finally(() => {
      busy = false;
    });
  };

  const goldValue = el('span', { attrs: { 'data-ui': 'items-gold' } });
  const gold = el('div', { className: 'rs-gold-pill', attrs: { 'aria-label': t('gold.label') } }, [icon(ICONS.coin, 30, 'ui_icon_coin'), goldValue]);

  // ---------- Resumo de bônus: números + runas do Épico + efeito do Lendário ----------
  const sum = el('div', { className: 'rs-eq-sum', attrs: { 'data-ui': 'items-bonus', 'aria-label': t('items.bonusTitle') } });

  // ---------- 6 espaços em cartões com o bônus escrito ----------
  const equippedCount = el('b');
  const slotBtns = {} as Record<ItemSlot, HTMLButtonElement>;
  const slots = el(
    'div',
    { className: 'rs-eq-slots', attrs: { 'data-ui': 'items-slots' } },
    ITEM_SLOTS.map((slot) => {
      const btn = el('button', {
        className: 'rs-btn rs-eq-slot',
        attrs: { type: 'button', 'data-ui': `items-slot-${slot}` },
        onClick: () => {
          if (data?.items.equipped[slot]) openSheet({ kind: 'equipped', slot });
          else setFilter(slot);
        },
      });
      slotBtns[slot] = btn;
      return btn;
    }),
  );

  // ---------- Abas de filtro por espaço ----------
  const tabBtns = new Map<SlotFilter, HTMLButtonElement>();
  const tab = (f: SlotFilter): HTMLButtonElement => {
    const btn = el(
      'button',
      {
        className: `rs-btn rs-eq-tab${f === 'all' ? ' rs-eq-tab-all' : ''}`,
        attrs: {
          type: 'button',
          'data-ui': `items-tab-${f}`,
          'aria-label': f === 'all' ? t('items.tabAllLabel') : t('items.tabLabel', { slot: t(`items.slot.${f}`) }),
        },
        onClick: () => setFilter(f),
      },
      [f === 'all' ? el('span', { text: t('items.tab.all') }) : itemArt(game, `${f}_lightning`, 'rs-eq-tab-art')],
    );
    tabBtns.set(f, btn);
    return btn;
  };
  const tabs = el('div', { className: 'rs-eq-tabs', attrs: { 'data-ui': 'items-tabs' } }, [tab('all'), ...ITEM_SLOTS.map(tab)]);

  const grid = el('div', { className: 'rs-menu-body rs-eq-grid', attrs: { 'data-ui': 'items-grid' } });

  // ---------- Fundir tudo e Baú, no polegar ----------
  const fuseBadge = el('span', { className: 'rs-eq-badge', attrs: { 'data-ui': 'items-fuse-all-count' } });
  const fuseAllBtn = plate('cyan', t('items.fuseAll'), () => openFuseAll(), {
    size: 'mini',
    className: 'rs-eq-fuse-all',
    icon: icon(RUNES.algiz, 20),
    attrs: { 'data-ui': 'items-fuse-all' },
  });
  fuseAllBtn.querySelector('.rs-plate-lbl')?.appendChild(fuseBadge);
  const chestBtn = plate('gold', t('items.chestName'), () => buyChest(), {
    size: 'mini',
    className: 'rs-eq-chest',
    attrs: { 'data-ui': 'items-chest', 'aria-label': t('items.chestLabel', { price }) },
  });
  chestBtn.querySelector('.rs-plate-lbl')?.append(icon(ICONS.coin, 20, 'ui_icon_coin'), el('span', { className: 'rs-eq-price', text: String(price) }));

  const root = el('div', { className: 'rs-panel rs-panel-items', attrs: { 'data-ui': 'tab-items' } }, [
    el('div', { className: 'rs-menu-top' }, [
      iconButton(ICONS.back, t('items.back'), onBack, { attrs: { 'data-ui': 'items-back', 'data-sfx': 'ui_back' }, piece: 'ui_icon_back', square: true }),
      el('div', { className: 'rs-spacer' }),
      gold,
    ]),
    el('div', { className: 'rs-talents-head rs-eq-head' }, [ribbon(t('items.title'), 'rs-ribbon-big').node]),
    sum,
    el('div', { className: 'rs-eq-sechead' }, [
      el('span', {}, [document.createTextNode(`${t('items.equippedHead')} `), equippedCount]),
      el('em', { text: t('items.tapCompare') }),
    ]),
    slots,
    tabs,
    grid,
    el('div', { className: 'rs-eq-actions' }, [fuseAllBtn, chestBtn]),
  ]);

  // ---------- Gaveta "comparar" (direção C) ----------
  const sheetBody = el('div', { className: 'rs-sheet-body' });
  const sheetTitle = el('small', { className: 'rs-sheet-title' });
  const sheet = el('div', { className: 'rs-sheet', attrs: { 'data-ui': 'items-sheet-panel' } }, [
    el('span', { className: 'rs-sheet-grab', attrs: { 'aria-hidden': 'true' } }),
    el('div', { className: 'rs-sheet-head' }, [
      sheetTitle,
      iconButton(CLOSE_SVG, t('items.close'), () => closeSheet(), { attrs: { 'data-ui': 'items-sheet-close', 'data-sfx': 'ui_back' }, square: true, size: 18, className: 'rs-sheet-x' }),
    ]),
    sheetBody,
  ]);
  const sheetWrap = el('section', { className: 'rs-modal rs-sheet-wrap', attrs: { 'data-ui': 'items-sheet', role: 'dialog', 'aria-modal': 'true' } }, [sheet]);
  sheetWrap.addEventListener('click', (e) => {
    if (e.target === sheetWrap) closeSheet();
  });
  show(sheetWrap, false);

  // ---------- Confirmação do Fundir tudo ----------
  const fuseAllText = el('p', { className: 'rs-modal-sub rs-fuse-all-text', attrs: { 'data-ui': 'fuse-all-text' } });
  const fuseAllPreview = el('div', { className: 'rs-fuse-all-preview', attrs: { 'data-ui': 'fuse-all-preview' } });
  const fuseAllModal = el(
    'section',
    { className: 'rs-modal rs-modal-center', attrs: { 'data-ui': 'modal-fuse-all', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('items.fuseAllTitle') } },
    [
      el('div', { className: 'rs-modal-body rs-modal-panel rs-fuse-all-body' }, [
        ribbon(t('items.fuseAllTitle'), 'rs-ribbon-big rs-modal-ribbon').node,
        fuseAllText,
        fuseAllPreview,
        el('p', { className: 'rs-fuse-all-rule', text: t('items.fuseAllRule', { n: fuseCount }) }),
        el('div', { className: 'rs-fuse-all-actions' }, [
          plate('cyan', t('items.fuse'), () => runFuseAll(), { className: 'rs-fuse-all-go', attrs: { 'data-ui': 'fuse-all-confirm' } }),
          plate('iron', t('items.cancel'), () => show(fuseAllModal, false), { size: 'mini', className: 'rs-fuse-all-cancel', attrs: { 'data-ui': 'fuse-all-cancel', 'data-sfx': 'ui_back' } }),
        ]),
      ]),
    ],
  );
  show(fuseAllModal, false);

  // ---------- Revelação do resultado (Fundir e baú) ----------
  const reveal = createItemReveal(game, 'items-reveal');

  function equippedNow(): ItemsState['equipped'] | null {
    return profile ? profile.data().items.equipped : null;
  }

  /** Iguais no inventário (o item já foi gravado): linha "Fusão n/3" da revelação. */
  function ownedNow(ref: ItemRef): number {
    return profile ? countOf(profile.data().items, ref.itemId, ref.rarity) : 1;
  }

  function setFilter(f: SlotFilter): void {
    filter = f;
    if (data && profile) renderGrid(data, profile);
    grid.scrollTop = 0;
  }

  // ---------- Gaveta ----------
  function closeSheet(): void {
    show(sheetWrap, false);
    sheetBody.replaceChildren();
  }

  function cmpCard(label: string, ref: ItemRef | null, slot: ItemSlot, isNew: boolean): HTMLElement {
    const card = el('div', { className: `rs-cmp-card${isNew ? ' is-new' : ''}${ref ? '' : ' is-empty'}` }, [
      el('small', { text: label }),
      itemCell(game, ref, 'md', { slot }),
      el('b', { text: ref ? itemName(ref.itemId, ref.rarity) : t('items.slotEmptyShort') }),
      ref ? el('em', { text: rarityName(ref.rarity) }) : null,
    ]);
    if (ref) tint(card, ref.rarity, game);
    return card;
  }

  type Dir = 'up' | 'down' | 'same' | 'none';
  const DIR_MARK: Record<Dir, string> = { up: '▲', down: '▼', same: '=', none: '·' };
  const DIR_LABEL: Record<Exclude<Dir, 'none'>, StringKey> = { up: 'items.diffUp', down: 'items.diffDown', same: 'items.diffSame' };
  function diffRow(label: string, from: string | null, to: string, dir: Dir, toClass = ''): HTMLElement {
    const mark = el('u', { className: `rs-diff-${dir}`, text: from === null ? '' : DIR_MARK[dir] });
    if (from !== null && dir !== 'none') mark.setAttribute('aria-label', t(DIR_LABEL[dir]));
    return el('p', { className: `rs-diff-row${from === null ? ' is-single' : ''}` }, [
      el('span', { text: label }),
      from === null ? null : el('i', { text: from }),
      from === null ? null : el('s', { text: '→', attrs: { 'aria-hidden': 'true' } }),
      el('i', { className: toClass, text: to }),
      mark,
    ]);
  }

  function diffRows(eq: ItemRef | null, nw: ItemRef, single: boolean): HTMLElement {
    const a = eq ? itemDef(game, eq.itemId) : undefined;
    const b = itemDef(game, nw.itemId);
    const rows: HTMLElement[] = [];
    if (!b) return el('div', { className: 'rs-diff' });
    const none = t('items.none');
    const cmp = (x: number, y: number): Dir => (y > x ? 'up' : y < x ? 'down' : 'same');
    // Atributo do espaço.
    const sameStat = !!a && sumKey(a) === sumKey(b);
    const statDir: Dir = !a || !eq ? 'up' : sameStat ? cmp(itemValue(a, eq.rarity), itemValue(b, nw.rarity)) : 'none';
    rows.push(diffRow(t(`items.row.${b.stat}`), single ? null : a && eq ? statValue(a, eq.rarity) : none, statValue(b, nw.rarity), statDir));
    // Runa inicial (Épico e Lendário).
    const runeOf = (it: ItemDef | undefined, r: ItemRef | null): PerkId | null => (it && r && rarityRank(r.rarity) >= rarityRank('epic') ? it.epicRune : null);
    const ra = runeOf(a, eq);
    const rb = runeOf(b, nw);
    const runeDir: Dir = rb && !ra ? 'up' : ra && !rb ? 'down' : ra === rb ? 'same' : 'none';
    rows.push(diffRow(t('items.row.rune'), single ? null : ra ? perkName(ra) : none, rb ? perkName(rb) : none, runeDir, rb ? 'is-epic' : ''));
    // Efeito do Lendário, só quando um dos dois é Lendário.
    const la = eq?.rarity === 'legendary';
    const lb = nw.rarity === 'legendary';
    if (la || lb) {
      const legDir: Dir = lb && !la ? 'up' : la && !lb ? 'down' : 'none';
      rows.push(diffRow(t('items.row.legend'), single ? null : la ? rarityName('legendary') : none, lb ? rarityName('legendary') : none, legDir, lb ? 'is-legend' : ''));
    }
    // Escola.
    rows.push(diffRow(t('items.row.school'), single ? null : a ? synergyName(a.school) : none, synergyName(b.school), a && a.school === b.school ? 'same' : 'none'));
    return el('div', { className: 'rs-diff', attrs: { 'data-ui': 'items-sheet-diff' } }, rows);
  }

  /** Prévia da fusão 3→1 (com o que sai) ou o efeito do Lendário. */
  function fuseBox(ref: ItemRef, have: number, ready: boolean): HTMLElement {
    const it = itemDef(game, ref.itemId);
    if (ref.rarity === 'legendary' || !it) {
      return el('div', { className: 'rs-fusebox is-legend', attrs: { 'data-ui': 'items-sheet-legend' } }, [
        el('small', { text: t('items.legendHead') }),
        el('b', { className: 'rs-fusebox-name', text: itemName(ref.itemId, ref.rarity) }),
        el('p', { text: itemLegendaryDesc(ref.itemId) }),
      ]);
    }
    const to = nextRarity(ref.rarity) as ItemRarity;
    const result: ItemRef = { itemId: ref.itemId, rarity: to };
    const line = to === 'legendary' ? itemLegendaryDesc(ref.itemId) : to === 'epic' ? t('items.startRune', { name: perkName(it.epicRune) }) : itemBonus(it, to);
    const box = el('div', { className: `rs-fusebox${ready ? ' is-ready' : ''}`, attrs: { 'data-ui': 'items-sheet-fuse-preview' } }, [
      el('small', { text: `${t('items.fuseHead', { n: fuseCount })} · ${ready ? t('items.fuseReady') : t('items.fuseHave', { have: Math.min(have, fuseCount), n: fuseCount })}` }),
      el('div', { className: 'rs-fusebox-row', attrs: { 'aria-hidden': 'true' } }, [
        ...Array.from({ length: fuseCount }, (_, i) => itemCell(game, ref, 'xs', { className: i < have ? '' : 'is-missing' })),
        el('span', { className: 'rs-fusebox-arrow', text: '→' }),
        itemCell(game, result, 'sm'),
      ]),
      el('b', { className: 'rs-fusebox-name', text: itemName(result.itemId, result.rarity) }),
      el('p', { text: line }),
    ]);
    tint(box.querySelector('.rs-fusebox-name') as HTMLElement, to, game);
    return box;
  }

  function openSheet(mode: SheetMode): void {
    if (!data || !profile) return;
    const p = profile;
    const equipped = data.items.equipped;
    if (mode.kind === 'equipped') {
      const ref = equipped[mode.slot];
      if (!ref) return;
      sheetTitle.textContent = t('items.detailTitle', { slot: t(`items.slot.${mode.slot}`) }).toUpperCase();
      sheetBody.replaceChildren(
        el('div', { className: 'rs-cmp is-single' }, [cmpCard(t('items.cmpEquipped'), ref, mode.slot, true)]),
        diffRows(null, ref, true),
        ...(ref.rarity === 'legendary' ? [fuseBox(ref, 0, false)] : []),
        el('div', { className: 'rs-sheet-actions' }, [
          plate('iron', t('items.unequip'), () => act(async (pp) => (await pp.unequipItem(mode.slot)) && closeSheet()), {
            className: 'rs-sheet-main',
            attrs: { 'data-ui': 'items-sheet-unequip', 'data-sfx': 'ui_back' },
          }),
        ]),
        el('p', { className: 'rs-sheet-hint', text: t('items.hintUnequip') }),
      );
    } else {
      const s = mode.stack;
      const it = itemDef(game, s.itemId);
      if (!it) return;
      const eq = equipped[it.slot];
      const ready = p.canFuseItem(s.itemId, s.rarity);
      const to = nextRarity(s.rarity);
      sheetTitle.textContent = t('items.compareTitle', { slot: t(`items.slot.${it.slot}`) }).toUpperCase();
      const fuseBtn = plate(
        'cyan',
        t('items.fuse'),
        () =>
          act(async (pp) => {
            if (!(await pp.fuseItem(s.itemId, s.rarity)) || !to) return;
            closeSheet();
            reveal.open([{ itemId: s.itemId, rarity: to }], { source: 'fuse', equipped: equippedNow(), owned: ownedNow });
          }),
        {
          size: 'mini',
          className: 'rs-sheet-fuse',
          icon: icon(RUNES.algiz, 20),
          attrs: {
            'data-ui': 'items-sheet-fuse',
            ...(to ? { 'aria-label': t('items.fuseLabel', { count: fuseCount, from: rarityName(s.rarity), to: rarityName(to) }) } : {}),
          },
        },
      );
      fuseBtn.disabled = !ready;
      sheetBody.replaceChildren(
        el('div', { className: 'rs-cmp' }, [
          cmpCard(t('items.cmpEquipped'), eq, it.slot, false),
          el('span', { className: 'rs-cmp-arrow', attrs: { 'aria-hidden': 'true' } }, [icon(ARROW_SVG, 16)]),
          cmpCard(s.count > 1 ? t('items.cmpNewCount', { count: s.count }) : t('items.cmpNew'), s, it.slot, true),
        ]),
        diffRows(eq, s, false),
        fuseBox(s, s.count, ready),
        el('div', { className: 'rs-sheet-actions' }, [
          plate('gold', t('items.equip'), () => act(async (pp) => (await pp.equipItem(s.itemId, s.rarity)) && closeSheet()), {
            className: 'rs-sheet-main',
            attrs: { 'data-ui': 'items-sheet-equip' },
          }),
          fuseBtn,
        ]),
        el('p', { className: 'rs-sheet-hint', text: eq ? t('items.hintSwap', { name: itemName(eq.itemId, eq.rarity) }) : t('items.hintEmpty') }),
      );
    }
    show(sheetWrap, true);
  }

  // ---------- Fundir tudo ----------
  function openFuseAll(): void {
    if (!data) return;
    const plan = fuseAllPlan(data.items, game);
    if (plan.length === 0) return;
    let state: ItemsState = data.items;
    for (const step of plan) state = fuse(state, step.itemId, step.rarity, game) ?? state;
    fuseAllText.textContent = plan.length === 1 ? t('items.fuseAllBodyOne') : t('items.fuseAllBody', { count: plan.length });
    fuseAllPreview.replaceChildren(...gainedItems(data.items, state).map((r) => itemCell(game, r, 'sm')));
    show(fuseAllModal, true);
  }

  function runFuseAll(): void {
    act(async (p) => {
      const before = p.data().items;
      const plan = fuseAllPlan(before, game);
      for (const step of plan) if (!(await p.fuseItem(step.itemId, step.rarity))) break;
      show(fuseAllModal, false);
      const gained = gainedItems(before, p.data().items);
      if (gained.length > 0) reveal.open(gained, { source: 'fuse', equipped: equippedNow(), owned: ownedNow });
    });
  }

  function buyChest(): void {
    act(async (p) => {
      const drops = await p.openChest();
      if (drops && drops.length > 0) reveal.open(drops, { source: 'chest', equipped: equippedNow(), owned: ownedNow });
    });
  }

  // ---------- Desenho ----------
  function renderSum(d: Readonly<PlayerData>): void {
    const totals = new Map<SumKey, number>();
    const runes: PerkId[] = [];
    const chips: HTMLElement[] = [];
    for (const slot of ITEM_SLOTS) {
      const ref = d.items.equipped[slot];
      const it = ref && itemDef(game, ref.itemId);
      if (!ref || !it) continue;
      totals.set(sumKey(it), (totals.get(sumKey(it)) ?? 0) + itemValue(it, ref.rarity));
      if (rarityRank(ref.rarity) >= rarityRank('epic') && !runes.includes(it.epicRune)) {
        runes.push(it.epicRune);
        chips.push(
          el('span', { className: 'rs-eq-chip is-epic', attrs: { 'data-perk': it.epicRune } }, [
            artIcon(game.perks[it.epicRune].iconKey, 'rs-eq-chip-ic rs-art'),
            el('span', { text: perkName(it.epicRune) }),
          ]),
        );
      }
    }
    for (const slot of ITEM_SLOTS) {
      const ref = d.items.equipped[slot];
      if (!ref || ref.rarity !== 'legendary') continue;
      const name = itemName(ref.itemId, ref.rarity);
      const desc = itemLegendaryDesc(ref.itemId);
      chips.push(
        el('span', { className: 'rs-eq-chip is-legend', attrs: { 'data-legend': ref.itemId, title: desc, 'aria-label': t('items.legendChip', { name, desc }) } }, [
          itemArt(game, ref.itemId, 'rs-eq-chip-ic'),
          el('span', { text: name, attrs: { 'aria-hidden': 'true' } }),
        ]),
      );
    }
    const stats = SUM_ORDER.filter((k) => totals.has(k)).map((k) => {
      const v = totals.get(k) ?? 0;
      const value =
        k === 'atk' || k === 'maxHp'
          ? t('items.sumValue', { v })
          : k === 'cdr'
            ? t('items.sumCdr', { v: pct(v) })
            : t('items.sumPct', { v: pct(v) });
      const label = t(`items.sum.${k}`);
      return el('span', { attrs: { 'aria-label': t('items.sumLabel', { label, value }) } }, [
        el('small', { text: label, attrs: { 'aria-hidden': 'true' } }),
        el('b', { text: value, attrs: { 'aria-hidden': 'true' } }),
      ]);
    });
    sum.classList.toggle('is-empty', stats.length === 0);
    sum.classList.toggle('is-dense', stats.length > 5);
    sum.replaceChildren(
      ...(stats.length
        ? [el('div', { className: 'rs-eq-stats' }, stats), ...(chips.length ? [el('div', { className: 'rs-eq-chips' }, chips)] : [])]
        : [el('p', { className: 'rs-eq-sum-none', text: t('items.bonusNone') })]),
    );
  }

  function renderSlot(slot: ItemSlot, ref: ItemRef | null, fits: number): void {
    const btn = slotBtns[slot];
    const it = ref ? itemDef(game, ref.itemId) : undefined;
    const slotName = t(`items.slot.${slot}`);
    btn.classList.toggle('is-empty', !ref || !it);
    if (!ref || !it) {
      btn.style.removeProperty('--rs-rarity');
      btn.removeAttribute('data-rarity');
      btn.replaceChildren(
        itemCell(game, null, 'sm', { slot, className: 'rs-eq-slot-cell' }),
        el('small', { text: slotName }),
        el('b', { text: t('items.slotEmptyShort') }),
        ...(fits > 0 ? [el('em', { className: 'is-fits', text: fits === 1 ? t('items.slotFitsOne') : t('items.slotFits', { n: fits }) })] : []),
      );
      btn.setAttribute('aria-label', t('items.slotEmpty', { slot: slotName }));
      return;
    }
    tint(btn, ref.rarity, game);
    btn.replaceChildren(
      itemCell(game, ref, 'sm', { className: 'rs-eq-slot-cell' }),
      el('small', { text: slotName }),
      el('b', { text: itemShortBonus(it, ref.rarity) }),
      el('em', { text: rarityName(ref.rarity) }),
    );
    btn.setAttribute(
      'aria-label',
      t('items.slotLabel', { slot: slotName, name: itemName(ref.itemId, ref.rarity), rarity: rarityName(ref.rarity), bonus: itemBonus(it, ref.rarity) }),
    );
  }

  function cell(s: ItemStack, p: PlayerProfile, d: Readonly<PlayerData>): HTMLElement | null {
    const it = itemDef(game, s.itemId);
    if (!it) return null;
    const ready = p.canFuseItem(s.itemId, s.rarity);
    const better = isBetter(s, d.items.equipped[it.slot]);
    const have = Math.min(s.count, fuseCount);
    const label = [
      t('items.itemLabel', { name: itemName(s.itemId, s.rarity), rarity: rarityName(s.rarity), bonus: itemBonus(it, s.rarity), count: s.count }),
      better ? t('items.better') : '',
      ready ? t('items.fuseReadyLabel') : '',
    ]
      .filter(Boolean)
      .join('. ');
    return tint(
      el(
        'button',
        {
          className: `rs-btn rs-eq-cell${ready ? ' is-ready' : ''}${better ? ' is-better' : ''}`,
          attrs: { type: 'button', 'data-ui': `items-cell-${refKey(s)}`, 'aria-label': label },
          onClick: () => openSheet({ kind: 'compare', stack: s }),
        },
        [
          itemCell(game, s, 'fill'),
          el('span', { className: 'rs-eq-strip', attrs: { 'aria-hidden': 'true' } }, [
            el('em', { text: rarityName(s.rarity) }),
            s.rarity === 'legendary'
              ? null
              : el(
                  'span',
                  { className: 'rs-pips', attrs: { 'data-have': String(have) } },
                  Array.from({ length: fuseCount }, (_, i) => el('s', { className: i < have ? 'on' : '' })),
                ),
          ]),
          s.count > 1 ? el('i', { className: 'rs-eq-count', text: t('items.stack', { count: s.count }), attrs: { 'aria-hidden': 'true' } }) : null,
          better ? el('span', { className: 'rs-eq-up', attrs: { 'aria-hidden': 'true' } }, [icon(UP_SVG, 13)]) : null,
        ],
      ),
      s.rarity,
      game,
    );
  }

  function sortedStacks(d: Readonly<PlayerData>): ItemStack[] {
    const slotOf = (s: ItemStack): number => ITEM_SLOTS.indexOf(itemDef(game, s.itemId)?.slot ?? 'staff');
    return [...d.items.inventory].sort(
      (a, b) => slotOf(a) - slotOf(b) || rarityRank(b.rarity) - rarityRank(a.rarity) || a.itemId.localeCompare(b.itemId),
    );
  }

  function renderGrid(d: Readonly<PlayerData>, p: PlayerProfile): void {
    const stacks = sortedStacks(d).filter((s) => filter === 'all' || itemDef(game, s.itemId)?.slot === filter);
    const cells = stacks.map((s) => cell(s, p, d)).filter((c): c is HTMLElement => c !== null);
    const emptyText = d.items.inventory.length === 0 ? t('items.empty') : t('items.emptyFilter');
    grid.replaceChildren(...(cells.length ? cells : [el('p', { className: 'rs-eq-empty', text: emptyText, attrs: { 'data-ui': 'items-empty' } })]));
    grid.classList.toggle('is-empty', cells.length === 0);
    for (const [f, btn] of tabBtns) {
      btn.classList.toggle('is-on', f === filter);
      btn.setAttribute('aria-pressed', String(f === filter));
    }
  }

  function render(d: Readonly<PlayerData> | null, p: PlayerProfile | null): void {
    data = d;
    profile = p;
    if (!d || !p) {
      goldValue.textContent = t('common.empty');
      fuseAllBtn.disabled = true;
      chestBtn.disabled = true;
      return;
    }
    goldValue.textContent = String(d.gold);
    const fitsBySlot = new Map<ItemSlot, number>();
    const readyBySlot = new Set<ItemSlot>();
    for (const s of d.items.inventory) {
      const slot = itemDef(game, s.itemId)?.slot;
      if (!slot) continue;
      fitsBySlot.set(slot, (fitsBySlot.get(slot) ?? 0) + 1);
      if (p.canFuseItem(s.itemId, s.rarity)) readyBySlot.add(slot);
    }
    let count = 0;
    for (const slot of ITEM_SLOTS) {
      const ref = d.items.equipped[slot];
      if (ref) count += 1;
      renderSlot(slot, ref, fitsBySlot.get(slot) ?? 0);
      tabBtns.get(slot)?.classList.toggle('has-dot', readyBySlot.has(slot));
    }
    equippedCount.textContent = t('items.equippedCount', { n: count, total: ITEM_SLOTS.length });
    renderSum(d);
    renderGrid(d, p);
    const fusions = fuseAllPlan(d.items, game).length;
    fuseBadge.textContent = String(fusions);
    show(fuseBadge, fusions > 0);
    fuseAllBtn.disabled = fusions === 0;
    fuseAllBtn.setAttribute('aria-label', t('items.fuseAllLabel', { count: fusions }));
    chestBtn.disabled = d.gold < price;
  }

  function reset(): void {
    closeSheet();
    show(fuseAllModal, false);
    reveal.hide();
    filter = 'all';
    if (data && profile) renderGrid(data, profile);
    grid.scrollTop = 0;
  }

  return { root, overlays: [sheetWrap, fuseAllModal, reveal.root], render, reset };
}
