/**
 * Revelação de item (T-088, decisões 73 e 74): ícone grande na célula de ferro da direção A, coluna de
 * luz no chão na cor da raridade (direção B) e textos da direção C (raridade, nome, bônus, runa, efeito
 * do Lendário, "Fusão ◆◇◇ n/3" e "melhor que o equipado"). Serve ao drop na partida (`run:itemDrop`), ao Fundir e ao baú.
 * Toque segue para o próximo item (ou fecha); na partida também segue sozinha depois de `autoMs`.
 * "Reduzir movimento": as animações caem pela regra global de `data-reduced-motion` e as faíscas somem.
 */
import type { GameData, ItemRarity } from '../data/types';
import type { Equipped, ItemRef } from '../meta/items';
import { el, show } from './dom';
import { isBetter, itemBonus, itemCell, itemDef, rarityName, tint } from './items';
import { itemLegendaryDesc, itemName, perkName, synergyName, t } from './strings';

export type RevealSource = 'miniboss' | 'boss' | 'stage' | 'fuse' | 'chest';

export interface RevealOptions {
  source: RevealSource;
  /** Equipado agora, para o aviso "melhor que o equipado". */
  equipped?: Equipped | null;
  /** Segue sozinha depois deste tempo (ms); sem ele, só no toque. */
  autoMs?: number;
  /**
   * Quantos iguais (mesmo item e raridade) o jogador tem no inventário contando o que acabou de chegar,
   * para a linha "Fusão n/3" (T-089). Chamada uma vez por item, na ordem, quando ele entra na fila.
   */
  owned?: (ref: ItemRef) => number;
}

export interface ItemRevealView {
  readonly root: HTMLElement;
  /** Mostra os itens um a um; se já estiver aberta, entram na fila. */
  open(items: readonly ItemRef[], opts: RevealOptions): void;
  /** Próximo item (ou fecha no último). */
  next(): void;
  hide(): void;
  /** Roda `cb` uma vez quando a revelação fechar (na hora, se já estiver fechada). */
  afterClose(cb: () => void): void;
  readonly visible: boolean;
}

/** Tempo da revelação na partida (barra da direção C). */
export const REVEAL_AUTO_MS = 3200;

interface Entry {
  ref: ItemRef;
  opts: RevealOptions;
  /** Iguais no inventário com este (linha de fusão); undefined = sem a linha. */
  have: number | undefined;
}

const MOTES = [18, 30, 42, 56, 68, 80];

export function createItemReveal(game: GameData, key: string): ItemRevealView {
  const queue: Entry[] = [];
  const closeCbs: (() => void)[] = [];
  const fuseCount = game.items.rules.fuseCount;
  let index = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const content = el('div', { className: 'rs-reveal-in' });
  const root = el(
    'section',
    { className: 'rs-reveal', attrs: { 'data-ui': key, role: 'dialog', 'aria-modal': 'true', 'aria-live': 'assertive' } },
    [content],
  );
  // Toque em qualquer ponto segue (o clique não passa para o que está embaixo).
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    next();
  });
  show(root, false);

  function clearTimer(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  function render(): void {
    clearTimer();
    const entry = queue[index];
    if (!entry) return;
    const { ref, opts, have } = entry;
    const it = itemDef(game, ref.itemId);
    const legendary = ref.rarity === 'legendary';
    const name = itemName(ref.itemId, ref.rarity);
    const title = legendary ? t('reveal.titleLegendary') : t('reveal.title');
    const bonus = it ? itemBonus(it, ref.rarity) : '';
    const rarity: ItemRarity = ref.rarity;

    const info: (HTMLElement | null)[] = [el('p', { className: 'rs-reveal-stat', text: bonus })];
    if (it) info.push(el('p', { className: 'rs-reveal-sub', text: t('reveal.sub', { slot: t(`items.slot.${it.slot}`), school: synergyName(it.school) }) }));
    if (it && (rarity === 'epic' || legendary)) info.push(el('p', { className: 'rs-reveal-rune', text: t('items.startRune', { name: perkName(it.epicRune) }) }));
    if (it && legendary) info.push(el('p', { className: 'rs-reveal-legend', text: itemLegendaryDesc(it.id) }));
    if (it && !legendary && have !== undefined) {
      const n = Math.min(have, fuseCount);
      info.push(
        el('p', { className: `rs-reveal-fuse${have >= fuseCount ? ' is-ready' : ''}`, attrs: { 'data-ui': `${key}-fuse` } }, [
          el('span', { text: t('reveal.fuse') }),
          el(
            'span',
            { className: 'rs-pips', attrs: { 'aria-hidden': 'true' } },
            Array.from({ length: fuseCount }, (_, i) => el('s', { className: i < n ? 'on' : '' })),
          ),
          el('span', { text: t('items.fuseHave', { have: n, n: fuseCount }) }),
        ]),
      );
    }
    if (it && opts.equipped !== undefined && opts.equipped !== null) {
      const eq = opts.equipped[it.slot];
      if (isBetter(ref, eq)) {
        info.push(
          el('p', {
            className: 'rs-reveal-better',
            attrs: { 'data-ui': `${key}-better` },
            text: eq ? t('reveal.better', { name: itemName(eq.itemId, eq.rarity) }) : t('reveal.betterEmpty', { slot: t(`items.slot.${it.slot}`) }),
          }),
        );
      }
    }

    const auto = opts.autoMs !== undefined && opts.autoMs > 0;
    const bar = auto ? el('span', { className: 'rs-reveal-bar', attrs: { 'aria-hidden': 'true' } }, [el('i')]) : null;
    if (bar) bar.style.setProperty('--rs-reveal-ms', `${opts.autoMs}ms`);
    const nextBtn = el('button', {
      className: 'rs-btn rs-reveal-next',
      text: auto ? t('reveal.tapRun') : t('reveal.tapMenu'),
      attrs: { type: 'button', 'data-ui': `${key}-next`, 'data-sfx': 'ui_tap' },
    });

    content.replaceChildren(
      el('div', { className: 'rs-reveal-fx', attrs: { 'aria-hidden': 'true' } }, [el('div', { className: 'rs-reveal-halo' })]),
      el('div', { className: 'rs-reveal-head' }, [
        el('small', { className: 'rs-reveal-src', text: t(`reveal.src.${opts.source}`) }),
        el('h2', { className: 'rs-reveal-title', text: title }),
      ]),
      el('div', { className: 'rs-reveal-stage', attrs: { 'aria-hidden': 'true' } }, [
        el('span', { className: 'rs-reveal-beam' }),
        el('span', { className: 'rs-reveal-ground' }),
        ...MOTES.map((x, i) => {
          const m = el('i', { className: 'rs-reveal-mote' });
          m.style.left = `${x}%`;
          m.style.setProperty('--d', `${1.8 + (i % 3) * 0.5}s`);
          m.style.setProperty('--dl', `${(i * 0.37) % 1.6}s`);
          return m;
        }),
        itemCell(game, ref, 'lg', { className: 'rs-reveal-cell' }),
      ]),
      el('span', { className: 'rs-reveal-pill', text: rarityName(rarity) }),
      el('b', { className: 'rs-reveal-name', attrs: { 'data-ui': `${key}-name` }, text: name }),
      el('div', { className: 'rs-reveal-info' }, info),
      el('div', { className: 'rs-reveal-foot' }, [
        bar,
        nextBtn,
        queue.length > 1 ? el('small', { className: 'rs-reveal-count', text: t('reveal.count', { i: index + 1, n: queue.length }) }) : null,
      ]),
    );
    tint(root, rarity, game);
    root.classList.toggle('is-legendary', legendary);
    root.setAttribute('aria-label', t('reveal.label', { title, name, rarity: rarityName(rarity), bonus }));
    if (auto) timer = setTimeout(next, opts.autoMs);
  }

  function hide(): void {
    clearTimer();
    queue.length = 0;
    index = 0;
    content.replaceChildren();
    show(root, false);
    for (const cb of closeCbs.splice(0)) cb();
  }

  function next(): void {
    if (root.hidden) return;
    index += 1;
    if (index >= queue.length) hide();
    else render();
  }

  function open(items: readonly ItemRef[], opts: RevealOptions): void {
    if (items.length === 0) return;
    const wasOpen = !root.hidden && queue.length > 0;
    queue.push(...items.map((ref) => ({ ref, opts, have: opts.owned?.(ref) })));
    if (wasOpen) {
      // Atualiza o contador "n/N" sem reiniciar o item da vez.
      const count = content.querySelector('.rs-reveal-count');
      if (count) count.textContent = t('reveal.count', { i: index + 1, n: queue.length });
      else render();
      return;
    }
    index = 0;
    show(root, true);
    render();
  }

  return {
    root,
    open,
    next,
    hide,
    afterClose(cb) {
      if (root.hidden) cb();
      else closeCbs.push(cb);
    },
    get visible() {
      return !root.hidden;
    },
  };
}
