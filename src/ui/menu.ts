/**
 * Tela inicial (mapa da expedição, decisão 45: `docs/mockups/tela-inicial-final.html`) e Talentos
 * (`docs/mockups/telas-estilo.html`). As duas são "abas" da mesma tela de menu.
 */
import type { GameData, StageDef, TalentStat } from '../data/types';
import { isUnlocked, isWon, stageOrder } from '../meta/stages';
import type { PlayerData, PlayerProfile, TalentId } from '../meta/profile';
import { createEquipment } from './equipment';
import { createSettingsControls, type SettingsHandlers } from './settings';
import realtimeJson from '../data/realtime.json';
import { artIcon, atlasFrame, el, icon, iconButton, ICONS, plate, ribbon, show } from './dom';
import {
  enemyName,
  formatTime,
  stageChapterTitle,
  stageFullName,
  stageNumber,
  stageShortName,
  t,
  talentDesc,
  talentName,
} from './strings';

// TEMP T-061: remover antes do M7. Flag única do botão "Resetar save" da tela inicial.
export const TEMP_RESET_SAVE = true;

export type MenuTab = 'play' | 'talents' | 'items';

export interface MenuView {
  readonly root: HTMLElement;
  render(data: Readonly<PlayerData> | null, profile: PlayerProfile | null): void;
  setTab(tab: MenuTab): void;
}

export interface MenuHandlers extends SettingsHandlers {
  onPlay(): void;
  onBuy(id: TalentId): void;
  /** Toque numa fase liberada do mapa (T-108). */
  onSelectStage?(id: string): void;
  /** TEMP T-061: remover antes do M7. */
  onResetSave?(): void;
}

export interface StartStats {
  atk: number;
  hp: number;
  orbs: number;
  critChance: number;
  goldMult: number;
}

// `cdr` (M9) não entra nos atributos de início mostrados (multiplica a recarga, não soma).
const STAT_FIELD: Record<TalentStat, keyof StartStats | null> = {
  atk: 'atk',
  maxHp: 'hp',
  orbs: 'orbs',
  critChance: 'critChance',
  goldMult: 'goldMult',
  cdr: null,
};

/** Atributos de início da run com os talentos (só exibição; a partida calcula os seus). */
export function startStats(talents: Readonly<Record<string, number>>, game: GameData): StartStats {
  const s: StartStats = { ...game.rules.runStart };
  for (const [id, def] of Object.entries(game.talents)) {
    const field = STAT_FIELD[def.effect.stat];
    if (field) s[field] += (talents[id] ?? 0) * def.effect.perLevel;
  }
  return s;
}

/**
 * Orbes por tiro no início da run (decisão 138): o mesmo número do "POR TIRO" do HUD,
 * `fire.baseOrbs` + orbes dos talentos acima de `runStart.orbs` (mesma conta de `orbsPerShot`).
 */
export function startOrbsPerShot(s: Readonly<StartStats>, game: GameData, baseOrbs: number = realtimeJson.fire.baseOrbs): number {
  return Math.max(1, baseOrbs + s.orbs - game.rules.runStart.orbs);
}

export function pct(v: number): number {
  return Math.round(v * 100);
}

/** Chefe de uma fase: o inimigo-chefe fixo da última onda com chefe (null se a fase não tem chefe, decisão 95). */
export function stageBoss(game: GameData, stageId: string): string | undefined {
  const stage = game.stages[stageId];
  if (!stage || stage.timing.bossAtSec === null) return undefined;
  const waves = Object.keys(stage.fixedSpawns).map(Number).sort((a, b) => b - a);
  for (const w of waves) {
    const id = stage.fixedSpawns[String(w)]?.find((e) => game.enemies[e]?.isBoss);
    if (id) return id;
  }
  return undefined;
}

/** Trilha do mapa (decisão 97): um nó por fase, de baixo (Capítulo 0) para cima (fase extra). */
export const TRAIL_STEP = 84;
export const TRAIL_GAP = 46;
export const TRAIL_PAD = 56;
/** Coluna do nó (em % da largura): zigue-zague 28 → 50 → 72 → 50 (o Campo de treino começa à esquerda). */
export function trailX(i: number): number {
  return [28, 50, 72, 50][i % 4] ?? 50;
}

export interface TrailPoint {
  readonly id: string;
  readonly x: number;
  /** Distância do fundo da trilha (px). */
  readonly y: number;
  /** Cabeçalho de grupo antes deste nó (capítulo novo ou fase extra). */
  readonly header: string | null;
}

/** Posições da trilha para a ordem de fases dada (puro; testável). */
export function trailLayout(order: readonly StageDef[]): { points: TrailPoint[]; height: number } {
  const points: TrailPoint[] = [];
  let y = TRAIL_PAD;
  let prevGroup: string | null = null;
  order.forEach((s, i) => {
    const group = s.kind === 'chapter' ? `c:${s.chapterId ?? ''}` : s.kind;
    let header: string | null = null;
    // Todo grupo novo tem cabeçalho, inclusive o 1º (Capítulo 0 · Campo de treino, decisão 106).
    if (group !== prevGroup) {
      header = s.kind === 'extra' ? t('stage.extraShort') : stageChapterTitle(s.id).toUpperCase();
      y += TRAIL_GAP;
    }
    if (i > 0) y += TRAIL_STEP;
    points.push({ id: s.id, x: trailX(i), y, header });
    prevGroup = group;
  });
  return { points, height: y + TRAIL_PAD };
}

/**
 * Ordem do mapa (T-168): as fases de capítulo na ordem da campanha e, no topo, as fases extras.
 * Com mais de um capítulo saindo da mesma fase (Cap. 2 e Cripta após `forest_10`), a Cripta não fica no meio da trilha.
 */
export function mapOrder(game: GameData): StageDef[] {
  const order = stageOrder(game);
  return [...order.filter((s) => s.kind !== 'extra'), ...order.filter((s) => s.kind === 'extra')];
}

/** Estrada entre nós vizinhos: sempre dentro da campanha; numa fase extra, só se ela sai do nó anterior. */
export function roadFromPrev(game: GameData, prevId: string, id: string): boolean {
  const s = game.stages[id];
  return s?.kind !== 'extra' || s.unlockAfter === prevId;
}

/** Sprite do atlas de inimigos em um nó do mapa (fallback: só o fundo do nó). */
function enemyArt(game: GameData, id: string, className: string): HTMLElement {
  const node = el('span', { className: `rs-atlas ${className}`, attrs: { 'aria-hidden': 'true' } });
  atlasFrame(node, 'enemies', game.enemies[id]?.spriteKey ?? id);
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Recorde do perfil (contrato M9): melhor tempo e chefe vencido; saves sem os campos → 0 e `false`. */
export function readRecord(data: Readonly<PlayerData> | null): { bestTimeSec: number; bossDefeated: boolean } {
  const r = (data ?? {}) as Partial<{ bestTimeSec: unknown; bossDefeated: unknown }>;
  const best = typeof r.bestTimeSec === 'number' && Number.isFinite(r.bestTimeSec) ? Math.max(0, Math.floor(r.bestTimeSec)) : 0;
  return { bestTimeSec: best, bossDefeated: r.bossDefeated === true };
}

export function createMenu(game: GameData, h: MenuHandlers): MenuView {
  const goldPill = (key: string): { node: HTMLElement; value: HTMLElement } => {
    const value = el('span', { attrs: { 'data-ui': key } });
    return {
      node: el('div', { className: 'rs-gold-pill', attrs: { 'aria-label': t('gold.label') } }, [
        icon(ICONS.coin, 30, 'ui_icon_coin'),
        value,
      ]),
      value,
    };
  };

  // ---------- Tela inicial: mapa ----------
  const gold = goldPill('menu-gold');
  const logo = el('div', { className: 'rs-logo', text: t('app.title') });
  // Recorde (T-098, decisão 87): melhor tempo e coroa de chefe vencido; some sem recorde.
  const recordTime = el('b', { attrs: { 'data-ui': 'menu-record-time' } });
  const recordCrown = el('span', { className: 'rs-record-crown', attrs: { 'data-ui': 'menu-record-boss' } }, [icon(ICONS.crown, 18)]);
  const record = el('div', { className: 'rs-record', attrs: { 'data-ui': 'menu-record', role: 'img' } }, [
    el('small', { text: t('menu.record'), attrs: { 'aria-hidden': 'true' } }),
    recordTime,
    recordCrown,
  ]);
  show(record, false);

  // Fases como nós da trilha (T-108, decisão 97). Fita = capítulo da fase escolhida; legenda = nome e chefe.
  const order = mapOrder(game);
  const layout = trailLayout(order);
  const chapterRibbon = ribbon('', 'rs-map-ribbon');
  chapterRibbon.label.setAttribute('data-ui', 'menu-chapter');
  const stageCaption = el('div', { className: 'rs-stage-caption', attrs: { 'data-ui': 'menu-stage' } });
  const trail = el('div', { className: 'rs-trail', attrs: { role: 'group', 'aria-label': t('menu.stageList') } });
  trail.style.height = `${layout.height}px`;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'rs-map-path');
  svg.setAttribute('viewBox', `0 0 100 ${layout.height}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  trail.appendChild(svg);
  // Estrada por nó (índice do nó); sem estrada quando o nó não sai do anterior (fase extra no topo, T-168).
  const segs: (SVGPathElement | undefined)[] = [];
  layout.points.forEach((p, i) => {
    const prev = layout.points[i - 1];
    if (!prev || !roadFromPrev(game, prev.id, p.id)) return;
    const y1 = layout.height - prev.y;
    const y2 = layout.height - p.y;
    const ym = (y1 + y2) / 2;
    const d = `M${prev.x} ${y1} C ${prev.x} ${ym}, ${p.x} ${ym}, ${p.x} ${y2}`;
    for (const cls of ['rs-road', 'rs-road-seg']) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('class', cls);
      path.setAttribute('d', d);
      path.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(path);
      if (cls === 'rs-road-seg') segs[i] = path;
    }
  });
  const nodes = layout.points.map((p) => {
    const bossId = stageBoss(game, p.id);
    const num = stageNumber(p.id);
    const btn = el('button', {
      className: `rs-node rs-stage-node${bossId ? ' is-boss' : ''}`,
      attrs: { type: 'button', 'data-ui': `stage-${p.id}` },
    }) as HTMLButtonElement;
    btn.style.left = `${p.x}%`;
    btn.style.top = `${layout.height - p.y}px`;
    btn.addEventListener('click', () => h.onSelectStage?.(p.id));
    const face = bossId
      ? enemyArt(game, bossId, 'rs-node-pic')
      : el('span', { className: 'rs-stage-num', text: num !== null ? String(num) : '', attrs: { 'aria-hidden': 'true' } });
    const lock = el('span', { className: 'rs-stage-lock' }, [icon(ICONS.lock, 26, 'ui_icon_lock')]);
    const check = el('span', { className: 'rs-stage-check' }, [icon(ICONS.check, 16, 'ui_icon_check')]);
    const state = el('span', { className: 'rs-stage-state' });
    const label = el('span', { className: `rs-stage-label${p.x > 50 ? ' is-left' : ''}`, attrs: { 'aria-hidden': 'true' } }, [
      el('b', { text: stageShortName(p.id) }),
      state,
    ]);
    btn.append(face, lock, check, label);
    const header = p.header ? el('div', { className: 'rs-trail-head', text: p.header, attrs: { 'aria-hidden': 'true' } }) : null;
    if (header) header.style.top = `${layout.height - p.y + (TRAIL_STEP + TRAIL_GAP) / 2}px`;
    trail.append(...(header ? [header] : []), btn);
    return { id: p.id, btn, lock, check, state, bossId };
  });
  const scroller = el('div', { className: 'rs-trail-scroll', attrs: { 'data-ui': 'menu-trail' } }, [trail]);

  const map = el('div', { className: 'rs-map' }, [
    el('div', { className: 'rs-map-head' }, [chapterRibbon.node, stageCaption]),
    scroller,
    el('div', { className: 'rs-fog', attrs: { 'aria-hidden': 'true' } }),
  ]);

  let scrolledTo = '';
  function renderStages(data: Readonly<PlayerData>): void {
    const sel = data.selectedStageId;
    nodes.forEach((n, i) => {
      const unlocked = isUnlocked(n.id, data.stages, game);
      const won = isWon(n.id, data.stages);
      const selected = n.id === sel;
      n.btn.disabled = !unlocked;
      n.btn.classList.toggle('rs-node-lock', !unlocked);
      n.btn.classList.toggle('rs-node-cur', selected);
      n.btn.classList.toggle('is-won', won);
      n.btn.setAttribute('aria-pressed', String(selected));
      show(n.lock, !unlocked);
      show(n.check, won);
      const stateText = t(!unlocked ? 'menu.stageLocked' : won ? 'menu.stageWon' : 'menu.stageNew');
      n.state.textContent = stateText;
      const name = stageFullName(n.id);
      n.btn.setAttribute(
        'aria-label',
        n.bossId ? t('menu.stageAriaBoss', { name, state: stateText, boss: enemyName(n.bossId) }) : t('menu.stageAria', { name, state: stateText }),
      );
      const seg = segs[i];
      if (seg) seg.setAttribute('class', `rs-road-seg ${unlocked ? 'rs-road-walk' : 'rs-road-locked'}`);
    });
    chapterRibbon.label.textContent = stageChapterTitle(sel);
    const bossId = stageBoss(game, sel);
    const name = stageShortName(sel);
    stageCaption.textContent = bossId ? t('menu.stageCaption', { name, boss: enemyName(bossId) }) : name;
    if (scrolledTo !== sel) scrollToStage(sel);
  }
  /** Centraliza a fase escolhida na trilha (só quando a escolha muda ou na 1ª vez com tamanho). */
  function scrollToStage(id: string): void {
    const n = nodes.find((x) => x.id === id);
    if (!n || scroller.clientHeight === 0) return;
    scrolledTo = id;
    scroller.scrollTop = Math.max(0, n.btn.offsetTop - scroller.clientHeight / 2);
  }

  const playBtn = plate('gold', t('menu.play'), () => h.onPlay(), { size: 'lg', attrs: { 'data-ui': 'menu-play' }, className: 'rs-btn-play' });
  const talentsDot = el('i', { className: 'rs-dot', attrs: { 'data-ui': 'nav-talents-badge', 'aria-hidden': 'true' } });
  const navTalents = iconButton(ICONS.star, t('menu.tab.talents'), () => setTab('talents'), {
    attrs: { 'data-ui': 'nav-talents' },
    piece: 'ui_icon_star',
    className: 'rs-ib-talents',
  });
  navTalents.appendChild(talentsDot);
  const navItems = iconButton(ICONS.sword, t('menu.tab.items'), () => setTab('items'), {
    attrs: { 'data-ui': 'nav-items' },
    piece: 'ui_icon_sword',
    className: 'rs-ib-items',
  });
  const soundBtn = iconButton(ICONS.soundOn, t('sound.label'), () => h.onToggleSound(), {
    attrs: { 'data-ui': 'menu-sound', 'data-sfx': 'none' },
    piece: 'ui_icon_sound',
    size: 22,
    className: 'rs-ib-sm',
  });
  const gearBtn = iconButton(ICONS.gear, t('settings.label'), () => openSettings(), {
    attrs: { 'data-ui': 'menu-settings' },
    piece: 'ui_icon_gear',
    size: 22,
    className: 'rs-ib-sm',
  });
  // TEMP T-061: remover antes do M7. Botão discreto + confirmação no estilo do jogo.
  const resetBtn = TEMP_RESET_SAVE
    ? plate('iron', t('reset.label'), () => show(resetModal, true), { size: 'mini', className: 'rs-btn-reset', attrs: { 'data-ui': 'menu-reset' } })
    : null;
  const resetModal = el(
    'section',
    { className: 'rs-modal rs-modal-center', attrs: { 'data-ui': 'modal-reset', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('reset.title') } },
    [
      el('div', { className: 'rs-modal-body rs-modal-panel' }, [
        ribbon(t('reset.title'), 'rs-ribbon-big rs-modal-ribbon').node,
        el('p', { className: 'rs-modal-sub rs-reset-body', text: t('reset.body') }),
        el('div', { className: 'rs-modal-stack' }, [
          plate('iron', t('reset.confirm'), () => {
            show(resetModal, false);
            h.onResetSave?.();
          }, { attrs: { 'data-ui': 'reset-confirm' } }),
          plate('gold', t('reset.cancel'), () => show(resetModal, false), { attrs: { 'data-ui': 'reset-cancel', 'data-sfx': 'ui_back' } }),
        ]),
      ]),
    ],
  );
  show(resetModal, false);

  // TEMP T-161 (decisão 133): remover antes do M15, igual ao Resetar. Aplica o save máximo; a tela atualiza pelo onChange do perfil.
  let menuProfile: PlayerProfile | null = null;
  const maxBtn = TEMP_RESET_SAVE
    ? plate('iron', t('maxSave.label'), () => show(maxModal, true), { size: 'mini', className: 'rs-btn-reset', attrs: { 'data-ui': 'menu-max-save', style: 'top: 18px; z-index: 2' } })
    : null;
  const maxModal = el(
    'section',
    { className: 'rs-modal rs-modal-center', attrs: { 'data-ui': 'modal-max-save', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('maxSave.title') } },
    [
      el('div', { className: 'rs-modal-body rs-modal-panel' }, [
        ribbon(t('maxSave.title'), 'rs-ribbon-big rs-modal-ribbon').node,
        el('p', { className: 'rs-modal-sub rs-reset-body', text: t('maxSave.body') }),
        el('div', { className: 'rs-modal-stack' }, [
          plate('iron', t('maxSave.confirm'), () => {
            show(maxModal, false);
            void menuProfile?.maxOut();
          }, { attrs: { 'data-ui': 'max-save-confirm' } }),
          plate('gold', t('reset.cancel'), () => show(maxModal, false), { attrs: { 'data-ui': 'max-save-cancel', 'data-sfx': 'ui_back' } }),
        ]),
      ]),
    ],
  );
  show(maxModal, false);

  const foot = el('div', { className: 'rs-menu-foot' }, [
    playBtn,
    resetBtn,
    el('div', { className: 'rs-nav-slots' }, [
      el('div', { className: 'rs-talents-slot rs-items-slot' }, [
        navItems,
        el('span', { className: 'rs-ib-label', text: t('menu.tab.items'), attrs: { 'aria-hidden': 'true' } }),
      ]),
      el('div', { className: 'rs-talents-slot' }, [
        navTalents,
        el('span', { className: 'rs-ib-label', text: t('menu.tab.talents'), attrs: { 'aria-hidden': 'true' } }),
      ]),
    ]),
    el('div', { className: 'rs-menu-tools' }, [soundBtn, gearBtn]),
  ]);

  const playPanel = el('div', { className: 'rs-panel rs-panel-play', attrs: { 'data-ui': 'tab-play' } }, [
    el('div', { className: 'rs-menu-top' }, [gold.node, record]),
    logo,
    map,
    foot,
  ]);

  // ---------- Talentos ----------
  const talentsGold = goldPill('talents-gold');
  const talentList = el('div', { className: 'rs-menu-body rs-talent-list' });
  const startStat = (label: string, key: string) => {
    const value = el('b', { attrs: { 'data-ui': key } });
    return { node: el('span', {}, [el('small', { text: label }), value]), value };
  };
  const atk = startStat(t('menu.stat.atk'), 'menu-atk');
  const hp = startStat(t('menu.stat.hp'), 'menu-hp');
  const orbs = startStat(t('menu.stat.orbs'), 'menu-orbs');
  const crit = startStat(t('menu.stat.crit'), 'menu-crit');
  const talentsPanel = el('div', { className: 'rs-panel rs-panel-talents', attrs: { 'data-ui': 'tab-talents' } }, [
    el('div', { className: 'rs-menu-top' }, [
      iconButton(ICONS.back, t('talents.back'), () => setTab('play'), { attrs: { 'data-ui': 'talents-back', 'data-sfx': 'ui_back' }, piece: 'ui_icon_back', square: true }),
      el('div', { className: 'rs-spacer' }),
      talentsGold.node,
    ]),
    el('div', { className: 'rs-talents-head' }, [
      ribbon(t('talents.title'), 'rs-ribbon-big').node,
      el('div', { className: 'rs-caption', text: t('talents.subtitle') }),
    ]),
    talentList,
    el('div', { className: 'rs-startp', attrs: { 'aria-label': t('menu.startStats') } }, [
      el('small', { text: t('menu.startStats') }),
      el('div', { className: 'rs-startp-row' }, [atk.node, hp.node, orbs.node, crit.node]),
    ]),
  ]);

  // ---------- Equipamentos (T-079) ----------
  const equipment = createEquipment(game, () => setTab('play'));

  // ---------- Configurações (engrenagem): som, volume e movimento (decisões 23 e 42) ----------
  const controls = createSettingsControls('settings', h);
  const settings = el(
    'section',
    { className: 'rs-modal rs-modal-center', attrs: { 'data-ui': 'modal-settings', role: 'dialog', 'aria-modal': 'true' } },
    [
      el('div', { className: 'rs-modal-body rs-modal-panel' }, [
        ribbon(t('settings.title'), 'rs-ribbon-big rs-modal-ribbon').node,
        el('div', { className: 'rs-modal-stack' }, [
          ...controls.nodes,
          plate('gold', t('settings.close'), () => show(settings, false), { attrs: { 'data-ui': 'settings-close', 'data-sfx': 'ui_back' } }),
        ]),
      ]),
    ],
  );
  show(settings, false);
  function openSettings(): void {
    show(settings, true);
  }

  const root = el('section', { className: 'rs-screen rs-menu', attrs: { 'data-ui': 'screen-menu' } }, [
    el('div', { className: 'rs-mapbg', attrs: { 'aria-hidden': 'true' } }),
    playPanel,
    talentsPanel,
    equipment.root,
    el('div', { className: 'rs-deco-frame', attrs: { 'aria-hidden': 'true' } }),
    settings,
    ...equipment.overlays,
    TEMP_RESET_SAVE ? resetModal : null,
    maxBtn, // TEMP T-161: canto superior direito (no rodapé não cabe em 360×640)
    TEMP_RESET_SAVE ? maxModal : null, // TEMP T-161
  ]);

  // A trilha só tem altura depois de visível: centraliza a fase escolhida quando ganha tamanho.
  let lastData: Readonly<PlayerData> | null = null;
  const fit = (): void => {
    if (lastData && scrolledTo !== lastData.selectedStageId) scrollToStage(lastData.selectedStageId);
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(scroller);

  let tab: MenuTab = 'play';
  function setTab(next: MenuTab): void {
    tab = next;
    show(playPanel, tab === 'play');
    show(talentsPanel, tab === 'talents');
    show(equipment.root, tab === 'items');
    equipment.reset();
    show(resetModal, false); // TEMP T-061
    show(maxModal, false); // TEMP T-161
    if (maxBtn) show(maxBtn, tab === 'play'); // TEMP T-161
    if (tab === 'talents') talentList.scrollTop = 0;
  }
  setTab('play');

  function renderTalents(data: Readonly<PlayerData>, profile: PlayerProfile): number {
    let affordable = 0;
    // T-094: a lista é refeita a cada compra; guarda a rolagem e o talento em foco para restaurar.
    const scroll = talentList.scrollTop;
    const active = document.activeElement;
    const focusedId =
      active instanceof HTMLElement && talentList.contains(active)
        ? active.closest<HTMLElement>('.rs-talent')?.dataset.ui
        : undefined;
    talentList.replaceChildren(
      ...(Object.keys(game.talents) as TalentId[]).map((id) => {
        const def = game.talents[id];
        const lv = data.talents[id] ?? 0;
        const max = def?.maxLevel ?? 0;
        const cost = profile.talentCost(id);
        const can = profile.canBuy(id);
        if (can) affordable += 1;
        let buy: HTMLButtonElement;
        if (cost === null) {
          buy = el('button', { className: 'rs-btn rs-maxb', attrs: { type: 'button', 'data-ui': `talent-buy-${id}` } }, [
            icon(ICONS.check, 18, 'ui_icon_check'),
            el('span', { text: t('talents.max') }),
          ]);
          buy.disabled = true;
        } else {
          buy = plate('gold', t('talents.cost', { cost }), () => h.onBuy(id), {
            size: 'mini',
            className: 'rs-btn-buy',
            icon: icon(ICONS.coin, 22, 'ui_icon_coin'),
            attrs: { 'data-ui': `talent-buy-${id}`, 'aria-label': t('talents.buyLabel', { name: talentName(id), cost }) },
          });
          buy.disabled = !can;
        }
        const pips = el(
          'span',
          { className: 'rs-pips', attrs: { 'aria-hidden': 'true' } },
          Array.from({ length: max }, (_, i) => el('i', { className: i < lv ? 'is-on' : '' })),
        );
        return el(
          'div',
          { className: `rs-talent rs-talent-${id}${cost === null ? ' is-max' : ''}`, attrs: { 'data-ui': `talent-${id}`, tabindex: '-1' } },
          [
            el('div', { className: 'rs-talent-in' }, [
              el('span', { className: 'rs-talent-icon' }, [artIcon(def?.iconKey ?? '', 'rs-talent-dot rs-art')]),
              el('div', { className: 'rs-talent-info' }, [
                el('div', { className: 'rs-talent-name', text: talentName(id) }),
                el('div', { className: 'rs-talent-desc', text: talentDesc(id) }),
                el('div', { className: 'rs-talent-level' }, [
                  pips,
                  el('span', {
                    className: 'rs-talent-lv',
                    text: t('talents.level', { level: lv, max }),
                    attrs: { 'data-ui': `talent-lv-${id}` },
                  }),
                ]),
              ]),
              buy,
            ]),
          ],
        );
      }),
    );
    talentList.scrollTop = scroll;
    if (focusedId) {
      const row = talentList.querySelector<HTMLElement>(`[data-ui="${focusedId}"]`);
      const buy = row?.querySelector<HTMLButtonElement>('button');
      (buy && !buy.disabled ? buy : row)?.focus({ preventScroll: true });
    }
    return affordable;
  }

  function render(data: Readonly<PlayerData> | null, profile: PlayerProfile | null): void {
    playBtn.disabled = !data;
    lastData = data;
    menuProfile = profile; // TEMP T-161
    if (data) renderStages(data);
    equipment.render(data, profile);
    if (!data || !profile) {
      gold.value.textContent = t('common.empty');
      talentsGold.value.textContent = t('common.empty');
      show(talentsDot, false);
      show(record, false);
      return;
    }
    const rec = readRecord(data);
    show(record, rec.bestTimeSec > 0);
    show(recordCrown, rec.bossDefeated);
    recordTime.textContent = formatTime(rec.bestTimeSec);
    record.setAttribute('aria-label', t(rec.bossDefeated ? 'menu.recordBossAria' : 'menu.recordAria', { time: formatTime(rec.bestTimeSec) }));
    gold.value.textContent = String(data.gold);
    talentsGold.value.textContent = String(data.gold);
    soundBtn.replaceChildren(
      data.settings.muted ? icon(ICONS.soundOff, 22, 'ui_icon_sound_off') : icon(ICONS.soundOn, 22, 'ui_icon_sound'),
    );
    soundBtn.setAttribute('aria-pressed', String(!data.settings.muted));
    controls.update(data.settings);
    const s = startStats(data.talents, game);
    atk.value.textContent = String(s.atk);
    hp.value.textContent = String(s.hp);
    orbs.value.textContent = String(startOrbsPerShot(s, game));
    crit.value.textContent = t('hud.critValue', { pct: pct(s.critChance) });
    const affordable = renderTalents(data, profile);
    talentsDot.textContent = String(affordable);
    show(talentsDot, affordable > 0);
    if (affordable > 0) navTalents.setAttribute('aria-description', t('menu.tabBadgeLabel', { count: affordable }));
    else navTalents.removeAttribute('aria-description');
  }

  return { root, render, setTab };
}
