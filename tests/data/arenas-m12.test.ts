import { describe, expect, it } from 'vitest';
import { loadGameData, validateGameData, type ArenaDef } from '../../src/data/types';
import { Match } from '../../src/match/Match';
import { loadRealtimeDef } from '../../src/match/realtime';
import { Rng } from '../../src/match/rng';

/** T-174: uma arena por fase dos Cap. 1 e 2, de simples para complexa (decisão 139). */
const data = loadGameData();
const W = data.rules.world.width;
const H = data.rules.world.height;
const CHAPTERS = ['forest', 'darkwood'] as const;
const STAGES = CHAPTERS.flatMap((c) => Array.from({ length: 10 }, (_, i) => `${c}_${i + 1}`));

interface Box { kind: string; x0: number; y0: number; x1: number; y1: number }
const circ = (kind: string, x: number, y: number, r: number): Box => ({ kind, x0: x - r, y0: y - r, x1: x + r, y1: y + r });

/** Caixas (AABB) de tudo o que ocupa espaço; bumper móvel = área varrida. */
function boxes(a: ArenaDef): Box[] {
  const out: Box[] = [];
  for (const b of a.bumpers) {
    const m = b.move;
    const ax = m?.axis === 'x' ? m.amplitude : 0;
    const ay = m?.axis === 'y' ? m.amplitude : 0;
    out.push({ kind: m ? 'moving_bumper' : 'bumper', x0: b.x - ax - b.r, y0: b.y - ay - b.r, x1: b.x + ax + b.r, y1: b.y + ay + b.r });
  }
  for (const p of a.pillars) out.push({ kind: 'pillar', x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.h });
  for (const r of a.rings) out.push(circ('ring', r.x, r.y, r.r));
  for (const c of a.crates ?? []) out.push({ kind: 'crate', x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h });
  for (const o of a.obstacles ?? []) {
    if (o.shape === 'circle') out.push(circ(o.kind, o.x, o.y, o.r));
    else if (o.shape === 'capsule') {
      out.push({ kind: o.kind, x0: Math.min(o.x1, o.x2) - o.r, y0: Math.min(o.y1, o.y2) - o.r, x1: Math.max(o.x1, o.x2) + o.r, y1: Math.max(o.y1, o.y2) + o.r });
    } else {
      const t = (o.angleDeg * Math.PI) / 180;
      const hx = Math.abs((o.w / 2) * Math.cos(t)) + Math.abs((o.h / 2) * Math.sin(t));
      const hy = Math.abs((o.w / 2) * Math.sin(t)) + Math.abs((o.h / 2) * Math.cos(t));
      out.push({ kind: o.kind, x0: o.x - hx, y0: o.y - hy, x1: o.x + hx, y1: o.y + hy });
    }
  }
  for (const p of a.portals ?? []) out.push(circ('portal', p.a.x, p.a.y, p.a.r), circ('portal', p.b.x, p.b.y, p.b.r));
  return out;
}
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** Tipos de elemento presentes (para a curva de apresentação). */
function kinds(a: ArenaDef): Set<string> {
  const s = new Set(boxes(a).map((b) => b.kind));
  for (const w of a.walls ?? []) s.add(`wall_${w.kind}`);
  return s;
}
const arenaOf = (sid: string) => data.arenas[data.stages[sid]!.arenaId]!;

describe('arenas por fase dos Cap. 1 e 2 (T-174)', () => {
  it('cada fase tem arena própria, existente e válida', () => {
    expect(validateGameData(data)).toEqual([]);
    const ids = STAGES.map((s) => data.stages[s]!.arenaId);
    expect(ids).toEqual(STAGES.map((s) => `arena_${s}`));
    expect(new Set(ids).size).toBe(20);
    for (const s of STAGES) {
      const a = arenaOf(s);
      expect(a.launch).toEqual({ x: 180, y: 468 });
      expect(a.barrierY).toBe(436);
      for (const c of a.crates ?? []) expect(c.respawn).toBe('never');
    }
  });

  it('nada fora do mundo, na faixa de nascimento, perto da Barreira/lançador ou na saída do tiro', () => {
    for (const s of STAGES) {
      const a = arenaOf(s);
      const shot: Box = { kind: 'shot', x0: 140, y0: 300, x1: 220, y1: H }; // corredor central acima do lançador
      for (const b of boxes(a)) {
        const where = `${s}/${b.kind}`;
        expect(b.x0 >= 0 && b.x1 <= W, where).toBe(true);
        expect(b.y0, where).toBeGreaterThanOrEqual(110); // inimigos nascem em y 52–96
        expect(b.y1, where).toBeLessThanOrEqual(a.barrierY - 20);
        expect(overlap(b, shot), where).toBe(false);
      }
      for (const w of a.walls ?? []) {
        expect(w.from, s).toBeGreaterThanOrEqual(110);
        expect(w.to, s).toBeLessThanOrEqual(a.barrierY - 20);
      }
    }
  });

  it('elementos não se sobrepõem entre si', () => {
    for (const s of STAGES) {
      const bs = boxes(arenaOf(s));
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        expect(overlap(bs[i]!, bs[j]!), `${s}: ${bs[i]!.kind} × ${bs[j]!.kind}`).toBe(false);
      }
      const ws = arenaOf(s).walls ?? [];
      for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
        const [p, q] = [ws[i]!, ws[j]!];
        expect(p.side === q.side && p.from < q.to && q.from < p.to, `${s}: paredes sobrepostas`).toBe(false);
      }
    }
  });

  it('curva: 1–2 quase vazias, 3–4 trazem um elemento novo, chefes (5 e 10) abertos, portal só no fim do Cap. 2', () => {
    for (const c of CHAPTERS) {
      const seen = new Set<string>();
      for (let n = 1; n <= 10; n++) {
        const a = arenaOf(`${c}_${n}`);
        const k = kinds(a);
        const fresh = [...k].filter((x) => !seen.has(x));
        if (n <= 2) expect(boxes(a).length + (a.walls?.length ?? 0), `${c}_${n}`).toBeLessThanOrEqual(3);
        if (n === 3 || n === 4) expect(fresh.length, `${c}_${n}`).toBeGreaterThanOrEqual(1);
        if (n === 5 || n === 10) {
          // espaço para o chefe (nasce em 180,76): nada acima de y 160 e poucos sólidos
          for (const b of boxes(a)) expect(b.y0, `${c}_${n}`).toBeGreaterThanOrEqual(160);
          expect(boxes(a).filter((b) => b.kind !== 'ring' && b.kind !== 'portal').length, `${c}_${n}`).toBeLessThanOrEqual(2);
        }
        if (n >= 6 && n <= 9) expect(k.size, `${c}_${n}`).toBeGreaterThanOrEqual(3);
        k.forEach((x) => seen.add(x));
      }
    }
    for (const s of STAGES) {
      const hasPortal = (arenaOf(s).portals?.length ?? 0) > 0;
      expect(hasPortal, s).toBe(s === 'darkwood_9' || s === 'darkwood_10');
    }
    for (let n = 1; n <= 10; n++) {
      const k = kinds(arenaOf(`darkwood_${n}`));
      expect(['rock', 'log', 'bush'].some((x) => k.has(x)), `darkwood_${n} usa cenário da floresta`).toBe(true);
    }
  });

  it('o motor roda em todas as 20 arenas', () => {
    const cfg = loadRealtimeDef();
    for (const id of STAGES) {
      const m = new Match(data, id, new Rng(11), {}, undefined, { realtime: cfg });
      m.state.hp = m.state.maxHp = 1e9;
      for (let i = 0; i < 400; i++) {
        if (m.state.phase === 'draft') m.pickPerk(m.state.draftOptions[0]!);
        if (m.canFire()) m.launch(-Math.PI / 2 + ((i % 7) - 3) * 0.3, 1);
        m.step(data.rules.speed.multipliers[0]!);
      }
      expect(m.state.phase, id).not.toBe('lost');
    }
  });
});
