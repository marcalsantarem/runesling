import Phaser from 'phaser';
import type { ObstacleDef } from '../../data/types';
import { COLOR } from './palette';

const HIT_FRAMES = 8;

/** Cor por `kind` (procedural até a arte do capítulo, T-173); kind desconhecido = pedra. */
const KIND_COLOR: { readonly [kind: string]: { readonly fill: number; readonly rim: number } } = {
  log: { fill: 0x6b4a2b, rim: 0xa07850 },
  rock: { fill: COLOR.pillar, rim: COLOR.pillarRim },
  bush: { fill: COLOR.emerald, rim: COLOR.emerald },
};

/** Obstáculo do cenário (T-172): círculo, cápsula ou retângulo girado; arbusto translúcido (só freia). */
export class ObstacleView {
  private readonly g: Phaser.GameObjects.Graphics;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly o: ObstacleDef,
  ) {
    this.g = scene.add.graphics();
    this.draw(false);
  }

  private draw(hit: boolean): void {
    const o = this.o;
    const g = this.g;
    const c = KIND_COLOR[o.kind] ?? KIND_COLOR['rock']!;
    const soft = o.shape === 'circle' && o.brake !== undefined;
    g.clear();
    g.fillStyle(hit ? COLOR.pillarHit : c.fill, soft ? 0.32 : 1);
    g.lineStyle(soft ? 1 : 2, c.rim, soft ? 0.6 : 1);
    if (o.shape === 'circle') {
      g.fillCircle(o.x, o.y, o.r);
      g.strokeCircle(o.x, o.y, o.r);
    } else if (o.shape === 'capsule') {
      const len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
      const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
      const nx = -Math.sin(a) * o.r;
      const ny = Math.cos(a) * o.r;
      g.fillCircle(o.x1, o.y1, o.r);
      g.fillCircle(o.x2, o.y2, o.r);
      if (len > 0) {
        g.fillPoints([
          { x: o.x1 + nx, y: o.y1 + ny },
          { x: o.x2 + nx, y: o.y2 + ny },
          { x: o.x2 - nx, y: o.y2 - ny },
          { x: o.x1 - nx, y: o.y1 - ny },
        ], true);
        g.lineBetween(o.x1 + nx, o.y1 + ny, o.x2 + nx, o.y2 + ny);
        g.lineBetween(o.x1 - nx, o.y1 - ny, o.x2 - nx, o.y2 - ny);
      }
    } else {
      const a = (o.angleDeg * Math.PI) / 180;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      const pts = [
        [-o.w / 2, -o.h / 2],
        [o.w / 2, -o.h / 2],
        [o.w / 2, o.h / 2],
        [-o.w / 2, o.h / 2],
      ].map(([lx, ly]) => ({ x: o.x + lx! * cs - ly! * sn, y: o.y + lx! * sn + ly! * cs }));
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
    }
  }

  flash(): void {
    if (this.hit === 0) this.draw(true);
    this.hit = HIT_FRAMES;
  }

  update(frames: number): void {
    if (this.hit <= 0) return;
    this.hit = Math.max(0, this.hit - frames);
    if (this.hit === 0) this.draw(false);
  }
}
