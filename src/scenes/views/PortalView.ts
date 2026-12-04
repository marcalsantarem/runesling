import Phaser from 'phaser';
import type { Circle, PortalDef } from '../../data/types';
import { COLOR } from './palette';

const HIT_FRAMES = 10;
const SPIN = 0.003; // rad/ms
/** Cor por par (o par usa a mesma cor nas duas pontas). */
const PAIR_COLORS = [COLOR.violet, COLOR.cyan, COLOR.gold] as const;

/** Par de portais (T-172): dois anéis girando na cor do par; acendem juntos quando um orbe passa. */
export class PortalView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly color: number;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly p: PortalDef,
    pairIndex: number,
  ) {
    this.color = PAIR_COLORS[pairIndex % PAIR_COLORS.length]!;
    this.g = scene.add.graphics();
    this.draw(0);
  }

  private end(c: Circle, rot: number): void {
    const g = this.g;
    const lit = this.hit > 0;
    g.fillStyle(this.color, lit ? 0.55 : 0.22);
    g.fillCircle(c.x, c.y, c.r);
    g.lineStyle(2, lit ? COLOR.white : this.color, 1);
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      g.beginPath();
      g.arc(c.x, c.y, c.r, a, a + Math.PI / 3);
      g.strokePath();
    }
  }

  private draw(t: number): void {
    this.g.clear();
    const rot = t * SPIN;
    this.end(this.p.a, rot);
    this.end(this.p.b, -rot);
  }

  flash(): void {
    this.hit = HIT_FRAMES;
  }

  update(t: number, frames: number): void {
    if (this.hit > 0) this.hit = Math.max(0, this.hit - frames);
    this.draw(t);
  }
}
