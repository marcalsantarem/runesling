import Phaser from 'phaser';
import type { Point } from '../../data/types';
import { ensureCanvasTexture } from './draw';
import { COLOR, CSS } from './palette';

/** Lançador arcano na base: aro violeta + orbe carregado (visível só na mira). */
export class LauncherView {
  private readonly orb: Phaser.GameObjects.Image;
  /** Anel de recarga (tempo real, T-091): arco que esvazia até o disparo ficar pronto. */
  private readonly cdRing: Phaser.GameObjects.Graphics;
  private readonly p: Point;
  private cdShown = -1;

  constructor(scene: Phaser.Scene, p: Point, res: number) {
    scene.add.graphics().setDepth(9).lineStyle(1.5, COLOR.violet, 0.5).strokeCircle(p.x, p.y, 18);
    const key = ensureCanvasTexture(scene, 'launcher_orb', 20, 20, res, (ctx) => {
      const g = ctx.createRadialGradient(7, 7, 2, 10, 10, 10);
      g.addColorStop(0, CSS.white);
      g.addColorStop(0.5, CSS.cyan);
      g.addColorStop(1, '#6c5ce7');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(10, 10, 10, 0, Math.PI * 2);
      ctx.fill();
    });
    this.orb = scene.add.image(p.x, p.y, key).setDisplaySize(20, 20).setDepth(9);
    this.p = p;
    this.cdRing = scene.add.graphics().setDepth(9);
  }

  /** `ratio` = recarga restante (1 = acabou de disparar, 0 = pronto). Redesenha só quando muda. */
  setCooldown(ratio: number): void {
    const q = Math.round(Math.max(0, Math.min(1, ratio)) * 60);
    if (q === this.cdShown) return;
    this.cdShown = q;
    const g = this.cdRing.clear();
    if (q === 0) return;
    const start = -Math.PI / 2;
    g.lineStyle(3, COLOR.cyan, 0.85).beginPath().arc(this.p.x, this.p.y, 18, start, start + (q / 60) * Math.PI * 2, false).strokePath();
  }

  setLoaded(loaded: boolean): void {
    if (this.orb.visible !== loaded) this.orb.setVisible(loaded);
  }
}
