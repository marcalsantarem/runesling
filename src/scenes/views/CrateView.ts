import Phaser from 'phaser';
import type { CrateDef } from '../../data/types';
import { COLOR } from './palette';

const HIT_FRAMES = 8;
/** Frames da quebra (estilhaços + fade). */
const BREAK_FRAMES = 18;
const WOOD = 0x6b4a2b;
const WOOD_DARK = 0x3d2a17;

/** Caixote quebrável (T-172): retângulo procedural com rachaduras por golpe até a arte da T-173. */
export class CrateView {
  private readonly g: Phaser.GameObjects.Graphics;
  private hp: number;
  private hit = 0;
  private breaking = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly c: CrateDef,
  ) {
    this.hp = c.hits;
    this.g = scene.add.graphics();
    this.draw(false);
  }

  private draw(hit: boolean): void {
    const { x, y, w, h } = this.c;
    const g = this.g;
    g.clear();
    g.setAlpha(1);
    if (this.hp <= 0) return;
    g.fillStyle(hit ? COLOR.white : WOOD, 1);
    g.fillRect(x, y, w, h);
    g.lineStyle(2, COLOR.gold, 0.9);
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.lineStyle(1.5, WOOD_DARK, 1);
    g.lineBetween(x + 3, y + 3, x + w - 3, y + h - 3);
    g.lineBetween(x + w - 3, y + 3, x + 3, y + h - 3);
    // Uma rachadura magma por golpe levado.
    const cracks = this.c.hits - this.hp;
    g.lineStyle(1.5, COLOR.magma, 1);
    for (let i = 0; i < cracks; i++) {
      const fx = x + ((i + 1) * w) / (cracks + 1);
      g.lineBetween(fx, y + 2, fx - 3, y + h / 2);
      g.lineBetween(fx - 3, y + h / 2, fx + 2, y + h - 2);
    }
  }

  private drawBreak(): void {
    const { x, y, w, h } = this.c;
    const g = this.g;
    const t = 1 - this.breaking / BREAK_FRAMES;
    const cx = x + w / 2;
    const cy = y + h / 2;
    g.clear();
    g.setAlpha(1 - t);
    g.fillStyle(WOOD, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = 4 + t * (w + h) * 0.5;
      g.fillRect(cx + Math.cos(a) * d - 2, cy + Math.sin(a) * d - 2, 4, 4);
    }
  }

  flash(): void {
    if (this.hp <= 0) return;
    if (this.hit === 0) this.draw(true);
    this.hit = HIT_FRAMES;
  }

  /** Segue o hp vivo do motor: rachaduras, quebra (estilhaços) e volta na nova onda. */
  sync(hp: number): void {
    if (hp === this.hp) return;
    const broke = hp <= 0 && this.hp > 0;
    this.hp = hp;
    if (broke) {
      this.hit = 0;
      this.breaking = BREAK_FRAMES;
      this.drawBreak();
    } else {
      this.breaking = 0;
      this.draw(this.hit > 0);
    }
  }

  update(frames: number): void {
    if (this.breaking > 0) {
      this.breaking = Math.max(0, this.breaking - frames);
      if (this.breaking === 0) this.g.clear();
      else this.drawBreak();
      return;
    }
    if (this.hit <= 0) return;
    this.hit = Math.max(0, this.hit - frames);
    if (this.hit === 0) this.draw(false);
  }
}
