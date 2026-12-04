/** HUD da partida: faixa superior (HP, onda, ouro, pausa), faixa de runas, barra inferior e banner. */
import type { RunSpeed, RunState } from '../core/events';
import type { GameData, PerkId } from '../data/types';
import { artIcon, el, icon, iconButton, ICONS, plate, setPlateLabel, show } from './dom';
import { pct } from './menu';
import { perkName, t } from './strings';
import { createTips, type TipsView } from './tips';

export interface HudHandlers {
  onPause(): void;
  onToggleSpeed(): void;
  /** Auto-play (decisão 129): tocar no AUTO liga/desliga. */
  onToggleAuto?(): void;
  onRecall(): void;
}

export interface HudView {
  readonly root: HTMLElement;
  update(state: RunState): void;
  /** Limpa para uma nova run; `speed` = velocidade salva no perfil (T-090), padrão 1×. */
  reset(speed?: RunSpeed): void;
  /** Auto-play (decisão 129): `allowed` = fase já vencida (senão o AUTO some); `on` = aceso. */
  setAuto(allowed: boolean, on: boolean): void;
  /** Decisão 131: teto de velocidade da fase. Em 1× o botão fica com aparência desligada (o toque só mostra a dica). */
  setSpeedMax(max: RunSpeed): void;
  /** Aviso curto do auto-play (runa escolhida no Draft), no balão das dicas. */
  notice(text: string, label?: string): void;
  banner(text: string): void;
  /** Nome da fase da run (T-108): aparece sob o aviso do chefe ("Campo das Gosmas — Fase 5"). */
  setStage(name: string, short?: string): void;
  /** Abertura da fase (decisão 128): fita com zoom no centro; some em `hideIntro`, no reset e no destroy. */
  intro(o: StageIntro): void;
  hideIntro(): void;
  /** Dicas do Campo de treino (T-108). */
  readonly tips: TipsView;
  setPauseEnabled(enabled: boolean): void;
  destroy(): void;
}

export const BANNER_MS = 1800;

export interface StageIntro {
  title: string;
  sub: string;
  boss: boolean;
  durationSec: number;
}

/** Agrupa runas repetidas, mantendo a ordem da primeira escolha. */
export function groupPerks(perks: readonly PerkId[]): { id: PerkId; count: number }[] {
  const out: { id: PerkId; count: number }[] = [];
  for (const id of perks) {
    const g = out.find((o) => o.id === id);
    if (g) g.count += 1;
    else out.push({ id, count: 1 });
  }
  return out;
}

function stat(label: string, key: string): { node: HTMLElement; label: HTMLElement; value: HTMLElement } {
  const value = el('b', { attrs: { 'data-ui': key } });
  const small = el('small', { text: label });
  return { node: el('span', { className: 'rs-foot-stat' }, [small, value]), label: small, value };
}

/** Banner de chefe ("MINI-CHEFE: NOME"): separa em chamada + nome para quebrar em 2 linhas (T-093). */
export function splitBanner(text: string): { kicker: string; name: string } | null {
  const i = text.indexOf(': ');
  return i > 0 ? { kicker: text.slice(0, i), name: text.slice(i + 2) } : null;
}

/** Banner que não some sozinho: fim do tempo em fase sem chefe (decisão 112). */
export function isStickyBanner(text: string): boolean {
  return text === t('run.bannerClearRest');
}

/** Encaixes da faixa de runas mostrados mesmo vazios (mockup: 4 runas + 3 vazios). */
export const RUNE_SLOTS = 6;

export function createHud(game: GameData, h: HudHandlers): HudView {
  const hpFill = el('div', { className: 'rs-hp-fill' });
  const hpText = el('span', { className: 'rs-hp-txt', attrs: { 'data-ui': 'hud-hp' } });
  const waveNum = el('b');
  const waveTotal = el('em');
  const waveLabel = el('small', { text: t('hud.waveLabel'), attrs: { 'aria-hidden': 'true' } });
  const waveText = el('div', { className: 'rs-wave', attrs: { 'data-ui': 'hud-wave', role: 'status' } }, [
    waveLabel,
    el('span', { className: 'rs-wave-num', attrs: { 'aria-hidden': 'true' } }, [waveNum, waveTotal]),
  ]);
  // Nome curto da fase ao lado do relógio (decisão 128).
  const stageTag = el('span', { className: 'rs-hud-stage', attrs: { 'data-ui': 'hud-stage' } });
  show(stageTag, false);
  const goldText = el('span', { attrs: { 'data-ui': 'hud-gold' } });
  const pauseBtn = iconButton(ICONS.pause, t('hud.pause'), () => h.onPause(), {
    attrs: { 'data-ui': 'hud-pause' },
    piece: 'ui_icon_pause',
    square: true,
    size: 24,
  });

  const top = el('div', { className: 'rs-hud-row' }, [
    pauseBtn,
    el('div', { className: 'rs-hp', attrs: { 'aria-label': t('hud.hpLabel') } }, [
      el('div', { className: 'rs-hp-track' }, [hpFill, hpText]),
      icon(ICONS.heart, 36, 'ui_icon_heart'),
    ]),
    el('span', { className: 'rs-gold-pill rs-hud-gold', attrs: { 'aria-label': t('hud.goldLabel') } }, [
      icon(ICONS.coin, 30, 'ui_icon_coin'),
      goldText,
    ]),
  ]);
  const strip = el('div', { className: 'rs-rune-strip', attrs: { 'data-ui': 'hud-runes' } });
  // Tempo real (T-091): barra fina de XP com o nível (estilo inline, sem redesign).
  const xpFill = el('div', { attrs: { 'data-ui': 'hud-xp-fill' } });
  xpFill.style.cssText = 'height:100%;width:0;background:var(--rs-gold);border-radius:2px;transition:width .15s';
  const xpTrack = el('div', {}, [xpFill]);
  xpTrack.style.cssText = 'flex:1;height:4px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden';
  const xpLevel = el('small', { attrs: { 'data-ui': 'hud-level' } });
  xpLevel.style.cssText =
    'font:800 10px var(--rs-font-ui);letter-spacing:.12em;color:var(--rs-gold);white-space:nowrap;text-shadow:0 1px 0 #000,0 0 3px #000';
  // T-093: fora do fluxo, logo abaixo da faixa (sobre a borda do campo), para não empurrar pausa/HP/ouro para o topo.
  const xpRow = el('div', { className: 'rs-hud-xp', attrs: { 'data-ui': 'hud-xp', role: 'status' } }, [xpLevel, xpTrack]);
  xpRow.style.cssText = 'display:none;align-items:center;gap:6px';
  const showXp = (on: boolean): void => {
    xpRow.style.display = on ? 'flex' : 'none';
  };
  const topBand = el('div', { className: 'rs-band rs-band-top' }, [
    el('div', { className: 'rs-band-in' }, [top, el('div', { className: 'rs-hud-row rs-hud-row2' }, [strip, stageTag, waveText]), xpRow]),
  ]);

  const atk = stat(t('hud.atk'), 'hud-atk');
  const orbs = stat(t('hud.orbs'), 'hud-orbs');
  const crit = stat(t('hud.crit'), 'hud-crit');
  const recallBtn = plate('cyan', t('hud.recall'), () => h.onRecall(), {
    size: 'mini',
    className: 'rs-btn-recall',
    icon: icon(ICONS.recall, 18, 'ui_icon_recall'),
    attrs: { 'data-ui': 'hud-recall' },
  });
  const speedBtn = plate('iron', t('hud.speed.1'), () => h.onToggleSpeed(), {
    size: 'mini',
    className: 'rs-btn-speed',
    attrs: { 'data-ui': 'hud-speed' },
  });
  const autoBtn = plate('iron', t('hud.auto'), () => h.onToggleAuto?.(), {
    size: 'mini',
    className: 'rs-btn-auto',
    attrs: { 'data-ui': 'hud-auto', 'aria-pressed': 'false', 'aria-label': t('hud.autoLabel') },
  });
  show(autoBtn, false);
  // Recolher só no modo por ondas, sempre visível e desativado fora do voo (BRF-049); some no tempo real (decisão 88).
  const recallSlot = el('div', { className: 'rs-recall-slot' }, [recallBtn]);
  const bottom = el('div', { className: 'rs-hud-row rs-hud-foot' }, [
    el('div', { className: 'rs-foot-stats' }, [atk.node, orbs.node, crit.node]),
    autoBtn,
    speedBtn,
    recallSlot,
  ]);
  /** Tempo real (T-098): sem Recolher; a barra de baixo redistribui o espaço (CSS `.is-realtime`). */
  const setRealtime = (on: boolean): void => {
    root.classList.toggle('is-realtime', on);
    show(recallSlot, !on);
  };
  const bottomBand = el('div', { className: 'rs-band rs-band-bottom' }, [el('div', { className: 'rs-band-in' }, [bottom])]);

  const bannerText = el('span', { className: 'rs-ribbon-text' });
  const bannerEl = el('div', { className: 'rs-banner rs-ribbon rs-ribbon-big', attrs: { 'data-ui': 'hud-banner', role: 'status' } }, [
    bannerText,
  ]);

  const bannerStage = el('div', { className: 'rs-banner-stage', attrs: { 'data-ui': 'hud-banner-stage' } });
  show(bannerStage, false);
  let stageName = '';

  // Abertura da fase: mesma fita do aviso de chefe; normal = fita escura, chefe = vermelha com "CHEFE".
  const introText = el('span', { className: 'rs-ribbon-text' });
  const introEl = el(
    'div',
    { className: 'rs-banner rs-ribbon rs-ribbon-big rs-intro', attrs: { 'data-ui': 'hud-intro', role: 'status' } },
    [introText],
  );
  show(introEl, false);
  const hideIntro = (): void => {
    introEl.classList.remove('is-shown');
    show(introEl, false);
  };
  const intro = (o: StageIntro): void => {
    const lines = [el('span', { className: 'rs-intro-title', text: o.title })];
    if (o.boss) lines.unshift(el('small', { className: 'rs-banner-kicker', text: t('hud.introBoss') }));
    if (o.sub) lines.push(el('small', { className: 'rs-intro-sub', text: o.sub }));
    introText.replaceChildren(...lines);
    introEl.classList.toggle('is-defeat', !o.boss);
    introEl.classList.toggle('is-boss', o.boss);
    introEl.style.setProperty('--rs-intro-dur', `${Math.max(0.1, o.durationSec)}s`);
    // Reinicia a animação se vier outra abertura com a fita ainda na tela.
    introEl.classList.remove('is-shown');
    show(introEl, true);
    void introEl.offsetWidth;
    introEl.classList.add('is-shown');
  };
  const tips = createTips();

  const root = el('section', { className: 'rs-screen rs-hud', attrs: { 'data-ui': 'screen-hud' } }, [
    topBand,
    bannerEl,
    bannerStage,
    introEl,
    tips.root,
    bottomBand,
  ]);

  let bannerTimer: ReturnType<typeof setTimeout> | undefined;
  let lastPerks = '';

  function renderRunes(perks: readonly PerkId[]): void {
    const key = perks.join(',');
    // Atalho só quando a faixa já mostra estas runas (reset() esvazia a faixa antes).
    if (key === lastPerks && strip.childElementCount > 0) return;
    lastPerks = key;
    const groups = groupPerks(perks);
    const empty = Array.from({ length: Math.max(0, RUNE_SLOTS - groups.length) }, () =>
      el('span', { className: 'rs-rune rs-rune-empty', attrs: { 'aria-hidden': 'true' } }),
    );
    strip.classList.toggle('is-empty', perks.length === 0);
    strip.replaceChildren(
      ...(perks.length === 0 ? [el('span', { className: 'rs-rune-hint', text: t('hud.runesEmpty') })] : []),
      ...groups.map(({ id, count }) =>
        el(
          'span',
          {
            className: `rs-rune rs-syn-${game.perks[id].synergy}`,
            attrs: {
              'data-perk': id,
              'aria-label': count > 1 ? t('hud.runeCount', { name: perkName(id), count }) : perkName(id),
            },
          },
          [
            artIcon(game.perks[id].iconKey, 'rs-rune-icon rs-art'),
            count > 1 ? el('span', { className: 'rs-rune-count', text: t('hud.runeStack', { count }) }) : null,
          ],
        ),
      ),
      ...(perks.length === 0 ? [] : empty),
    );
  }

  function update(s: RunState): void {
    const ratio = s.maxHp > 0 ? Math.max(0, Math.min(1, s.hp / s.maxHp)) : 0;
    hpFill.style.width = `${ratio * 100}%`;
    hpText.textContent = t('hud.hp', { hp: s.hp, max: s.maxHp });
    if (s.clock !== undefined) {
      const m = Math.floor(s.clock / 60);
      const ss = String(s.clock % 60).padStart(2, '0');
      waveLabel.textContent = t('hud.clockLabel');
      waveNum.textContent = t('hud.clock', { m, ss });
      waveTotal.textContent = '';
      waveText.setAttribute('aria-label', t('hud.clockAria', { m, ss }));
      const level = s.level ?? 1;
      const xp = s.xp ?? 0;
      const next = s.xpNext ?? 1;
      xpLevel.textContent = t('hud.level', { level });
      xpFill.style.width = `${Math.max(0, Math.min(1, xp / next)) * 100}%`;
      xpRow.setAttribute('aria-label', t('hud.xpAria', { level, xp, next }));
      showXp(true);
      setRealtime(true);
    } else {
      waveLabel.textContent = t('hud.waveLabel');
      waveNum.textContent = String(s.wave);
      waveTotal.textContent = t('hud.waveTotal', { total: s.totalWaves });
      waveText.setAttribute('aria-label', t('hud.wave', { wave: s.wave, total: s.totalWaves }));
      showXp(false);
      setRealtime(false);
    }
    goldText.textContent = String(s.gold);
    atk.value.textContent = String(s.atk);
    // Tempo real: `s.orbs` já é orbes por disparo (T-093: rótulo "POR TIRO").
    const perShot = s.clock !== undefined;
    orbs.label.textContent = t(perShot ? 'hud.orbsShot' : 'hud.orbs');
    orbs.label.style.cssText = perShot ? 'letter-spacing:.04em;white-space:nowrap' : '';
    orbs.value.textContent = String(s.orbs);
    crit.value.textContent = t('hud.critValue', { pct: pct(s.crit) });
    setSpeed(s.speed);
    recallBtn.disabled = s.phase !== 'flight';
    renderRunes(s.perks);
  }

  function hideBanner(): void {
    if (bannerTimer !== undefined) clearTimeout(bannerTimer);
    bannerTimer = undefined;
    bannerEl.classList.remove('is-shown');
    show(bannerEl, false);
    show(bannerStage, false);
  }

  function banner(text: string): void {
    hideBanner();
    const parts = splitBanner(text);
    if (parts) {
      bannerText.replaceChildren(
        el('small', { className: 'rs-banner-kicker', text: parts.kicker }),
        el('span', { className: 'rs-banner-name', text: parts.name }),
      );
    } else bannerText.textContent = text;
    bannerEl.classList.toggle('is-two', parts !== null);
    show(bannerEl, true);
    // Aviso de chefe: nome da fase logo abaixo da fita.
    bannerStage.textContent = stageName;
    show(bannerStage, parts !== null && stageName !== '');
    bannerEl.classList.add('is-shown');
    // "Derrote os inimigos restantes" (decisão 112) fica até o fim da run (reset/destroy escondem).
    if (!isStickyBanner(text)) bannerTimer = setTimeout(hideBanner, BANNER_MS);
  }

  let speedMax: RunSpeed = 4;
  let speedNow: RunSpeed = 1;
  function setSpeed(speed: RunSpeed): void {
    speedNow = speed;
    const speedText = t(`hud.speed.${speed}`);
    setPlateLabel(speedBtn, speedText);
    const locked = speedMax === 1;
    speedBtn.setAttribute('aria-label', locked ? t('hud.speedLockedLabel') : t('hud.speedLabel', { speed: speedText }));
    speedBtn.classList.toggle('is-on', speed !== 1);
    // Sem `disabled`: o toque ainda chega para mostrar a dica; o visual é o de botão desligado.
    speedBtn.classList.toggle('is-locked', locked);
    speedBtn.setAttribute('aria-disabled', String(locked));
  }

  function setSpeedMax(max: RunSpeed): void {
    speedMax = max;
    setSpeed(speedNow > max ? max : speedNow);
  }

  function setAuto(allowed: boolean, on: boolean): void {
    show(autoBtn, allowed);
    const lit = allowed && on;
    autoBtn.classList.toggle('is-on', lit);
    autoBtn.setAttribute('aria-pressed', String(lit));
  }

  function reset(speed: RunSpeed = 1): void {
    hideBanner();
    hideIntro();
    tips.stop();
    lastPerks = '';
    hpFill.style.width = '100%';
    for (const n of [hpText, waveNum, waveTotal, goldText, atk.value, orbs.value, crit.value]) n.textContent = '';
    orbs.label.textContent = t('hud.orbs');
    waveText.removeAttribute('aria-label');
    showXp(false);
    setRealtime(false);
    xpFill.style.width = '0';
    speedMax = 4;
    setSpeed(speed);
    setAuto(false, false);
    recallBtn.disabled = true;
    // Limpa a faixa antes de redesenhar: sem isso o atalho de renderRunes manteria as runas da run anterior.
    strip.replaceChildren();
    renderRunes([]);
  }

  function setPauseEnabled(enabled: boolean): void {
    pauseBtn.disabled = !enabled;
  }

  reset();
  return {
    root,
    update,
    reset,
    setAuto,
    setSpeedMax,
    notice: (text: string, label?: string) => tips.notice(text, label),
    banner,
    setStage: (name: string, short = '') => {
      stageName = name;
      stageTag.textContent = short;
      stageTag.setAttribute('aria-label', short ? t('hud.stageAria', { name: short }) : '');
      show(stageTag, short !== '');
    },
    intro,
    hideIntro,
    tips,
    setPauseEnabled,
    destroy: () => {
      hideBanner();
      hideIntro();
      tips.stop();
    },
  };
}
