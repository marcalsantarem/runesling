/**
 * Entrada da UI HTML (BRF-017). Só conversa com o jogo pelo `gameBus` e com o meta pelo perfil.
 * Uso no main.ts: `mountUI(document.getElementById('ui-root')!)`.
 */
import '../styles/ui.css';
import '../styles/items.css';
import { mountSkin } from './skin';
import { gameBus, type GameEvents, type RunSpeed, type RunState } from '../core/events';
import type { EventBus } from '../core/EventBus';
import { loadGameData } from '../data/types';
import { audio as defaultAudio, type AudioEngine } from '../audio';
import {
  effectiveReducedMotion,
  getProfile,
  type PlayerData,
  type PlayerProfile,
  type PlayerSettings,
  type ReducedMotionPref,
} from '../meta/profile';
import { countOf, type ItemRef } from '../meta/items';
import { el, show } from './dom';
import { createHud } from './hud';
import { createItemReveal, REVEAL_AUTO_MS } from './itemReveal';
import { watchLayout } from './layout';
import { createMenu, readRecord, stageBoss } from './menu';
import { splitBanner } from './hud';
import { isWon } from '../meta/stages';
import { perkName, stageFullName, stageHudName, stageIntroText, t } from './strings';
import { requestRunStage } from './runStage';
import { clampSpeed, stageMaxSpeed } from './runSpeed';
import { createDraft, createEnd, createPause, systemPrefersReducedMotion } from './modals';
import type { SettingsHandlers } from './settings';

export type Screen = 'boot' | 'menu' | 'run';

/** Campos do `run:ended` no tempo real (contrato M9). */
interface RunEndedRealtime {
  timeSec: number;
  level: number;
  kills: number;
  bossDefeated: boolean;
}

/** O que a UI usa do áudio (T-046); injetável nos testes. */
export type UiAudio = Pick<AudioEngine, 'attachUnlock' | 'play' | 'setVolume' | 'setMuted'>;

export interface MountOptions {
  bus?: EventBus<GameEvents>;
  profile?: Promise<PlayerProfile>;
  audio?: UiAudio;
}

const SFX_ATTR = 'data-sfx';
/** Fase com as dicas da 1ª vez (decisão 106). */
const TIPS_STAGE_ID = 'training_1';
const UI_SFX = new Set(['ui_tap', 'ui_back', 'pick'] as const);
type UiSfx = typeof UI_SFX extends Set<infer K> ? K : never;

export interface UIHandle {
  /** Resolve quando o perfil carregou (ou falhou). */
  readonly ready: Promise<void>;
  screen(): Screen;
  destroy(): void;
}

export function mountUI(root: HTMLElement, options: MountOptions = {}): UIHandle {
  const bus = options.bus ?? gameBus;
  const game = loadGameData();
  /** Fase da run atual (T-108): a escolhida no mapa quando a run começou. */
  let runStageId = '';
  const totalWavesOf = (id: string): number => game.stages[id]?.totalWaves ?? Object.values(game.chapters)[0]?.totalWaves ?? 0;

  let profile: PlayerProfile | null = null;
  let data: Readonly<PlayerData> | null = null;
  let screen: Screen = 'boot';
  let lastState: RunState | null = null;
  let appReady = false;
  /** Melhor tempo salvo antes da run (T-098): o perfil grava o novo recorde no mesmo `run:ended`. */
  let bestBefore = 0;
  /** Auto-play da run atual (decisão 129): permitido só em fase já vencida; `autoOn` segue o `run:auto`. */
  let autoAllowed = false;
  let autoOn = false;
  /** Decisão 131: teto de velocidade da fase da run atual (calculado no início, com o save de antes da run). */
  let runMaxSpeed: RunSpeed = 4;
  /** Revelação do drop aberta na partida, aguardando fechar para emitir `ui:dropClosed`. */
  let dropClosePending = false;

  const sfx = options.audio ?? defaultAudio;
  const detachUnlock = sfx.attachUnlock();

  // Ajustes (T-049): aplica no áudio e avisa a cena pelo `settings:changed`.
  const motionQuery =
    typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let lastSent = '';
  function isReducedMotion(): boolean {
    return effectiveReducedMotion(data?.settings.reducedMotion ?? 'system', systemPrefersReducedMotion());
  }
  function applySettings(s: PlayerSettings, force = false): void {
    sfx.setMuted(s.muted);
    sfx.setVolume(s.sfxVolume);
    const reducedMotion = isReducedMotion();
    container.setAttribute('data-reduced-motion', String(reducedMotion));
    pause.setSettings(s);
    const payload = { muted: s.muted, sfxVolume: s.sfxVolume, reducedMotion };
    const key = JSON.stringify(payload);
    if (!force && key === lastSent) return;
    lastSent = key;
    bus.emit('settings:changed', payload);
  }
  const onSystemMotion = (): void => {
    if (data) applySettings(data.settings);
  };
  motionQuery?.addEventListener?.('change', onSystemMotion);

  const settingsHandlers: SettingsHandlers = {
    onToggleSound: () => {
      if (!profile || !data) return;
      // `updateSettings` aplica o estado na hora: ao religar, o toque já soa; ao desligar, não.
      void profile.updateSettings({ muted: !data.settings.muted });
      sfx.play('ui_tap');
    },
    onVolumeInput: (v) => sfx.setVolume(v),
    onVolumeCommit: (v) => {
      if (!profile) return;
      void profile.updateSettings({ sfxVolume: v });
      sfx.play('ui_tap');
    },
    onReducedMotion: (pref: ReducedMotionPref) => {
      void profile?.updateSettings({ reducedMotion: pref });
    },
  };

  const menu = createMenu(game, {
    onPlay: () => startRun(),
    ...settingsHandlers,
    onBuy: (id) => {
      void profile?.buyTalent(id);
    },
    onSelectStage: (id) => {
      void profile?.selectStage(id);
    },
    // TEMP T-061: remover antes do M7 (a tela inicial atualiza pelo onChange do perfil).
    onResetSave: () => {
      void profile?.reset();
    },
  });
  const hud = createHud(game, {
    onPause: () => {
      if (screen !== 'run' || draft.visible || end.visible || pause.visible) return;
      pause.open();
      bus.emit('ui:pause', { paused: true });
    },
    // Decisão 131: em fase nunca vencida o 1× fica travado; o toque só mostra a dica.
    onToggleSpeed: () => {
      if (screen === 'run' && runMaxSpeed === 1) hud.notice(t('hud.speedLocked'), t('tips.label'));
      else bus.emit('ui:toggleSpeed', {});
    },
    onToggleAuto: () => {
      if (autoAllowed) bus.emit('ui:toggleAuto', { on: !autoOn });
    },
    onRecall: () => bus.emit('ui:recall', {}),
  });
  const draft = createDraft(
    game,
    (perkId) => {
      refreshPause();
      bus.emit('ui:pickPerk', { perkId });
    },
    isReducedMotion,
  );
  // Decisão 114: "Jogar de novo" repete a fase que acabou (não a seleção do mapa); "Próxima fase" abre a recém-liberada.
  const end = createEnd(
    () => quitToMenu(),
    () => startRun(runStageId),
    game,
    (stageId) => startRun(stageId),
  );
  const pause = createPause({
    onResume: () => {
      pause.hide();
      refreshPause();
      bus.emit('ui:pause', { paused: false });
    },
    onQuit: () => quitToMenu(),
    ...settingsHandlers,
  });

  // Revelação do drop (T-088): acima dos modais, para o drop aparecer antes das Runas e do Fim de run.
  const reveal = createItemReveal(game, 'run-reveal');
  const container = el('div', { className: 'rs-ui', attrs: { 'data-ui': 'root' } }, [
    menu.root,
    hud.root,
    draft.root,
    end.root,
    pause.root,
    reveal.root,
  ]);
  root.appendChild(container);

  // Som dos botões (T-046): um só ouvinte, na captura (antes do clique mudar o estado do botão).
  // `data-sfx` escolhe o efeito (`ui_back`, `pick`) ou `none`; o padrão é `ui_tap`.
  const onClickSfx = (e: Event): void => {
    const btn = (e.target as Element | null)?.closest?.('button');
    if (!btn || btn.disabled || !container.contains(btn) || btn.closest('.is-closing')) return;
    const key = btn.getAttribute(SFX_ATTR) ?? 'ui_tap';
    if (UI_SFX.has(key as UiSfx)) sfx.play(key as UiSfx);
  };
  container.addEventListener('click', onClickSfx, true);
  const unwatch = watchLayout(root, container);
  void mountSkin(container);

  function refreshPause(): void {
    hud.setPauseEnabled(!draft.visible && !end.visible && !pause.visible && !pendingEnd);
  }

  // Fim de run espera a revelação do drop do chefe fechar (T-089): os dois eventos chegam juntos.
  type EndPayload = Parameters<typeof end.open>[0];
  let pendingEnd: { payload: EndPayload; won: boolean } | null = null;
  function openEnd(payload: EndPayload, won: boolean): void {
    end.open(payload);
    sfx.play(won ? 'victory' : 'defeat');
    refreshPause();
  }
  function flushPendingEnd(): void {
    const p = pendingEnd;
    pendingEnd = null;
    if (p && screen === 'run') openEnd(p.payload, p.won);
  }

  // Itens ganhos nesta run (só vão para o save no fim): contam na linha "Fusão n/3" da revelação.
  const runGot = new Map<string, number>();
  function ownedInRun(ref: ItemRef): number {
    const k = `${ref.itemId}:${ref.rarity}`;
    const got = (runGot.get(k) ?? 0) + 1;
    runGot.set(k, got);
    return (data ? countOf(data.items, ref.itemId, ref.rarity) : 0) + got;
  }

  // Muda a cada troca de tela: o que ficou na fila (Draft após a revelação) não vaza para a run seguinte.
  let screenSeq = 0;
  function setScreen(next: Screen): void {
    screen = next;
    screenSeq++;
    pendingEnd = null;
    container.setAttribute('data-screen', next);
    show(menu.root, next === 'menu');
    show(hud.root, next === 'run');
    // Toda troca de tela (inclusive Jogar de novo) começa sem modal aberto.
    draft.hide();
    end.hide();
    pause.hide();
    reveal.hide();
    if (next === 'menu') {
      menu.setTab('play');
      menu.render(data, profile);
    }
    refreshPause();
  }

  /** Inicia a run na fase dada (Fim de run) ou na selecionada no mapa (Jogar do menu). */
  function startRun(stageId?: string): void {
    if (!data) return;
    lastState = null;
    bestBefore = readRecord(data).bestTimeSec;
    runGot.clear();
    runStageId = stageId && game.stages[stageId] ? stageId : data.selectedStageId;
    requestRunStage(runStageId);
    const known = game.stages[runStageId] !== undefined;
    runMaxSpeed = known ? stageMaxSpeed(runStageId, data.stages, game) : 1;
    hud.reset(clampSpeed(data.settings.runSpeed, runMaxSpeed));
    hud.setSpeedMax(runMaxSpeed);
    hud.setStage(known ? stageFullName(runStageId) : '', known ? stageHudName(runStageId) : '');
    setScreen('run');
    // Dicas só na Fase 1 do Campo de treino, enquanto não vencida (decisão 106). Depois do setScreen (que esconde modais).
    hud.tips.start(runStageId === TIPS_STAGE_ID && !isWon(runStageId, data.stages));
    // Decisão 129: o AUTO só aparece em fase já vencida; o estado ligado vem do perfil (lembrado entre partidas).
    autoAllowed = known && isWon(runStageId, data.stages);
    autoOn = autoAllowed && data.settings.autoPlay === true;
    hud.setAuto(autoAllowed, autoOn);
    bus.emit('ui:startRun', {});
  }

  function quitToMenu(): void {
    setScreen('menu');
    bus.emit('ui:quitRun', {});
  }

  const offs = [
    bus.on('app:ready', () => {
      appReady = true;
      // A cena pode ter assinado depois do 1º aviso: reenvia os ajustes.
      if (data) applySettings(data.settings, true);
      if (screen === 'boot') setScreen('menu');
    }),
    bus.on('run:state', (s) => {
      lastState = s;
      if (screen === 'run') {
        hud.update(s);
        hud.tips.update(s);
      }
    }),
    bus.on('run:intro', ({ stageId, boss, durationSec }) => {
      if (screen !== 'run' || !game.stages[stageId]) return;
      hud.intro({ ...stageIntroText(stageId), boss, durationSec });
    }),
    bus.on('run:introEnd', () => hud.hideIntro()),
    bus.on('run:auto', ({ on }) => {
      if (screen !== 'run') return;
      autoOn = autoAllowed && on;
      hud.setAuto(autoAllowed, autoOn);
      // Lembrado entre partidas (decisão 129).
      if (autoAllowed && profile && data?.settings.autoPlay !== on) void profile.updateSettings({ autoPlay: on });
    }),
    bus.on('run:autoPick', ({ perkId }) => {
      if (screen !== 'run' || !game.perks[perkId]) return;
      // T-157: o AUTO ligado com o Draft já aberto escolhe pelo jogador; o modal fecha.
      if (draft.visible) {
        draft.hide();
        refreshPause();
      }
      hud.notice(t('hud.autoPick', { name: perkName(perkId) }));
    }),
    bus.on('run:banner', ({ text }) => {
      if (screen !== 'run') return;
      hud.banner(text);
      if (splitBanner(text)) hud.tips.boss();
    }),
    bus.on('draft:open', ({ choices }) => {
      if (screen !== 'run') return;
      const openDraft = (): void => {
        draft.open(choices, lastState?.perks ?? []);
        hud.tips.draft();
        sfx.play('draft_open');
        refreshPause();
      };
      // T-113: o nível e o drop do mini-chefe chegam no mesmo frame; o Draft espera a revelação fechar.
      if (!reveal.visible) return openDraft();
      const seq = screenSeq;
      reveal.afterClose(() => {
        if (screen === 'run' && seq === screenSeq && !end.visible && !pendingEnd) openDraft();
      });
    }),
    bus.on('run:itemDrop', ({ items, source }) => {
      if (screen !== 'run') return;
      reveal.open(items, { source, equipped: data?.items.equipped ?? null, autoMs: REVEAL_AUTO_MS, owned: ownedInRun });
      // Contrato AG01 (BRF-090): a simulação espera a revelação fechar (toque ou tempo). Um aviso por revelação,
      // só na partida (sair para o menu não avisa; baú/Fundir do menu usam outra revelação).
      if (!dropClosePending && reveal.visible) {
        dropClosePending = true;
        reveal.afterClose(() => {
          dropClosePending = false;
          if (screen === 'run') bus.emit('ui:dropClosed', {});
        });
      }
    }),
    bus.on('run:ended', (ev) => {
      if (screen !== 'run') return;
      const { won, wave, goldEarned, items } = ev;
      draft.hide();
      pause.hide();
      hud.tips.stop();
      const payload: EndPayload = { won, wave, goldEarned, items, totalWaves: lastState?.totalWaves ?? totalWavesOf(runStageId) };
      // T-108: o perfil já gravou a run antes do `run:ended` (RunController); o resultado da fase vem dele.
      if (game.stages[runStageId]) {
        const out = profile?.lastRunOutcome() ?? { firstWinGold: 0, newlyUnlocked: [] };
        payload.stage = {
          id: runStageId,
          name: stageFullName(runStageId),
          bossId: stageBoss(game, runStageId),
          firstWinGold: out.firstWinGold,
          unlocked: out.newlyUnlocked.map((id) => stageFullName(id)),
        };
        // Decisão 111: vencer e liberar a próxima → a seleção pula para a recém-liberada (revencer não muda nada).
        const next = won ? out.newlyUnlocked[0] : undefined;
        if (next) void profile?.selectStage(next);
        // Decisão 114: só a fase que esta vitória liberou ganha o botão "Próxima fase".
        if (next && game.stages[next]) payload.stage.nextId = next;
        // Decisão 131: a vitória que subiu o teto de velocidade da fase avisa no Fim de run (4× = capítulo concluído).
        const after = won && profile ? stageMaxSpeed(runStageId, profile.data().stages, game) : runMaxSpeed;
        if (after > runMaxSpeed && after !== 1) payload.stage.speedUnlocked = after;
      }
      // Contrato M9: campos do tempo real (opcionais aqui para aceitar o evento antigo). Só com relógio no `run:state`.
      const rt = ev as GameEvents['run:ended'] & Partial<RunEndedRealtime>;
      const realtime = lastState?.clock !== undefined;
      if (realtime) {
        const timeSec = Math.max(0, Math.floor(rt.timeSec ?? lastState?.clock ?? 0));
        payload.realtime = {
          timeSec,
          level: rt.level ?? lastState?.level ?? 1,
          kills: rt.kills ?? 0,
          bossDefeated: rt.bossDefeated ?? false,
          newRecord: timeSec > bestBefore,
        };
      }
      if (reveal.visible) {
        pendingEnd = { payload, won };
        refreshPause();
        reveal.afterClose(flushPendingEnd);
      } else openEnd(payload, won);
    }),
  ];

  // Decisão 129: começar a arrastar na arena (canvas do jogo) com o AUTO ligado desliga na hora, antes do tiro manual.
  // Captura no documento: roda antes do `pointerdown` do Phaser no canvas.
  const onArenaDown = (e: Event): void => {
    if (screen !== 'run' || !autoOn || !(e.target instanceof HTMLCanvasElement)) return;
    autoOn = false;
    hud.setAuto(autoAllowed, false);
    bus.emit('ui:toggleAuto', { on: false });
  };
  document.addEventListener('pointerdown', onArenaDown, true);

  setScreen('boot');

  let offProfile: (() => void) | undefined;
  let destroyed = false;
  const ready = (options.profile ?? getProfile()).then(
    (p) => {
      if (destroyed) return;
      profile = p;
      data = p.data();
      applySettings(data.settings, true);
      offProfile = p.onChange((d) => {
        data = d;
        applySettings(d.settings);
        if (screen === 'menu') menu.render(d, p);
      });
      if (screen === 'menu') menu.render(data, profile);
      else if (appReady && screen === 'boot') setScreen('menu');
    },
    (e: unknown) => {
      console.warn('[ui] falha ao carregar o perfil', e);
    },
  );

  return {
    ready,
    screen: () => screen,
    destroy: () => {
      destroyed = true;
      pendingEnd = null;
      requestRunStage(null);
      for (const off of offs) off();
      offProfile?.();
      container.removeEventListener('click', onClickSfx, true);
      document.removeEventListener('pointerdown', onArenaDown, true);
      motionQuery?.removeEventListener?.('change', onSystemMotion);
      detachUnlock();
      unwatch();
      hud.destroy();
      reveal.hide();
      container.remove();
    },
  };
}
