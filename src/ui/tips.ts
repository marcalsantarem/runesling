/**
 * Dicas do Campo de treino (T-108, decisão 93): passos curtos na partida, só enquanto a fase não foi vencida.
 * Não bloqueiam o jogo: um balão sem toque (`pointer-events: none`) que some sozinho.
 */
import type { RunState } from '../core/events';
import { el, show } from './dom';
import { t, type StringKey } from './strings';

export type TipStep = 'aim' | 'reload' | 'xp' | 'boss';

/** Tempos (s de jogo; sem relógio, s reais desde o início). */
export const TIP_AIM_MAX_SEC = 10;
export const TIP_SHOW_SEC = 5;
/** Pausa entre uma dica e a próxima. */
export const TIP_GAP_SEC = 2;

/** Tempo do aviso avulso na tela (ms reais). */
export const NOTICE_MS = 2200;

const KEYS: Record<TipStep, StringKey> = { aim: 'tips.aim', reload: 'tips.reload', xp: 'tips.xp', boss: 'tips.boss' };

export interface TipsView {
  readonly root: HTMLElement;
  /** Liga (ou não) as dicas para a nova run. */
  start(active: boolean): void;
  stop(): void;
  update(s: RunState): void;
  /** Chegada do chefe (banner com chamada): mostra a dica do chefe depois do banner. */
  boss(): void;
  /** O Draft abriu: conta como a dica de XP vista. */
  draft(): void;
  /** Aviso avulso (auto-play, decisão 129; velocidade travada, 131) no mesmo balão, por `NOTICE_MS`; não mexe na fila de dicas. `label` = rótulo (padrão "Auto"). */
  notice(text: string, label?: string): void;
  readonly step: TipStep | null;
}

export function createTips(now: () => number = () => performance.now() / 1000): TipsView {
  const text = el('span', { className: 'rs-tip-text' });
  const kicker = el('small', { className: 'rs-tip-kicker', text: t('tips.label') });
  const root = el('div', { className: 'rs-tip', attrs: { 'data-ui': 'hud-tip', role: 'status', 'aria-live': 'polite' } }, [
    kicker,
    text,
  ]);
  show(root, false);

  let active = false;
  let step: TipStep | null = null;
  /** Próxima dica da fila e quando ela pode aparecer. */
  let queue: TipStep[] = [];
  let shownAt = 0;
  let nextAt = 0;
  let startedAt = 0;
  let clock = 0;
  let bossDue = false;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;

  function clearNotice(): void {
    if (noticeTimer === undefined) return;
    clearTimeout(noticeTimer);
    noticeTimer = undefined;
    root.removeAttribute('data-notice');
    kicker.textContent = t('tips.label');
  }

  const time = (s?: RunState): number => (s?.clock !== undefined ? s.clock : now() - startedAt);

  function display(next: TipStep | null): void {
    clearNotice();
    step = next;
    show(root, next !== null);
    if (next) {
      text.textContent = t(KEYS[next]);
      root.setAttribute('data-step', next);
      shownAt = clock;
    } else root.removeAttribute('data-step');
  }

  function finish(): void {
    display(null);
    nextAt = clock + TIP_GAP_SEC;
  }

  function tick(): void {
    if (!active) return;
    if (step === 'aim' && clock >= TIP_AIM_MAX_SEC) finish();
    else if (step && step !== 'aim' && clock - shownAt >= TIP_SHOW_SEC) finish();
    if (step === null && clock >= nextAt) {
      if (bossDue) {
        bossDue = false;
        queue = queue.filter((q) => q !== 'boss');
        display('boss');
      } else {
        const n = queue.find((q) => q !== 'boss');
        if (n) {
          queue = queue.filter((q) => q !== n);
          display(n);
        }
      }
    }
    if (step === null && queue.length === 0 && !bossDue) active = false;
  }

  return {
    root,
    get step() {
      return step;
    },
    start(on: boolean): void {
      active = on;
      startedAt = now();
      clock = 0;
      nextAt = 0;
      bossDue = false;
      queue = on ? ['reload', 'xp', 'boss'] : [];
      display(on ? 'aim' : null);
    },
    stop(): void {
      active = false;
      queue = [];
      bossDue = false;
      display(null);
    },
    update(s: RunState): void {
      if (!active) return;
      clock = time(s);
      // 1º disparo: a dica de mirar cumpriu o papel.
      if (step === 'aim' && s.phase === 'flight') finish();
      tick();
    },
    boss(): void {
      if (!active || !queue.includes('boss')) return;
      bossDue = true;
      if (step !== null) finish();
      // Deixa o banner do chefe aparecer antes da dica.
      nextAt = clock + TIP_GAP_SEC;
    },
    notice(msg: string, label: string = t('tips.autoLabel')): void {
      // Dica do tutorial na tela tem prioridade (só no Campo de treino, onde o AUTO nem aparece).
      if (step !== null) return;
      clearNotice();
      text.textContent = msg;
      kicker.textContent = label;
      root.setAttribute('data-notice', '');
      show(root, true);
      noticeTimer = setTimeout(() => {
        noticeTimer = undefined;
        root.removeAttribute('data-notice');
        kicker.textContent = t('tips.label');
        if (step === null) show(root, false);
      }, NOTICE_MS);
    },
    draft(): void {
      if (!active) return;
      if (step === 'xp') finish();
      else queue = queue.filter((q) => q !== 'xp');
    },
  };
}
