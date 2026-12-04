import Phaser from 'phaser';
import type { WallSegmentDef } from '../../data/types';
import { COLOR } from './palette';

const HIT_FRAMES = 8;
/** Espessura do traço na parede (mundo lógico). */
const THICK = 5;

/** Cor = mecânica (GDD §6): bumper violeta/ciano, multiplicador esmeralda, acelerador magma. */
const STYLE: { readonly [k in WallSegmentDef['kind']]: { readonly fill: number; readonly rim: number } } = {
  bumper: { fill: COLOR.violet, rim: COLOR.cyan },
  multiply: { fill: COLOR.emerald, rim: COLOR.white },
  boost: { fill: COLOR.magma, rim: COLOR.gold },
};

/** Trecho especial de parede (T-171): traço procedural por tipo até a arte da T-173. */
export class WallSegmentView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly x: number;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly seg: WallSegmentDef,
    worldWidth: number,
  ) {
    this.x = seg.side === 'left' ? 0 : worldWidth - THICK;
    this.g = scene.add.graphics();
    this.draw(false);
  }

  private draw(hit: boolean): void {
    const s = STYLE[this.seg.kind];
    const { from, to } = this.seg;
    const g = this.g;
    g.clear();
    g.fillStyle(hit ? COLOR.white : s.fill, hit ? 1 : 0.85);
    g.fillRect(this.x, from, THICK, to - from);
    g.lineStyle(1.5, s.rim, 1);
    g.strokeRect(this.x, from, THICK, to - from);
    // Marcas por tipo: setas (acelerador), losangos (bumper), cruzes (multiplicador).
    const cx = this.x + THICK / 2;
    const dir = this.seg.side === 'left' ? 1 : -1;
    for (let y = from + 10; y < to - 4; y += 16) {
      if (this.seg.kind === 'boost') g.lineBetween(cx - 2 * dir, y - 3, cx + 2 * dir, y);
      else if (this.seg.kind === 'bumper') g.strokeCircle(cx, y, 1.6);
      else g.lineBetween(cx - 2, y, cx + 2, y);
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
