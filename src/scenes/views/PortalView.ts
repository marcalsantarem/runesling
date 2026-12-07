import Phaser from 'phaser';
import type { Circle, PortalDef } from '../../data/types';
import { sceneSettings } from '../sceneSettings';
import { COLOR } from './palette';
import { ATLAS_ENEMIES, circleObstacleScale, FRAME_PORTAL_A, FRAME_PORTAL_B, hasTexture } from './sprites';

const HIT_FRAMES = 10;
const SPIN = 0.003; // rad/ms
/** Giro do sprite (mais lento que os arcos procedurais: o aro tem runas). */
const SPRITE_SPIN = 0.0008; // rad/ms
/** Cor por par (o par usa a mesma cor nas duas pontas). */
const PAIR_COLORS = [COLOR.violet, COLOR.cyan, COLOR.gold] as const;

/** Uma ponta com sprite: o portal e uma cópia aditiva que acende quando um orbe passa. */
interface SpriteEnd {
  readonly img: Phaser.GameObjects.Image;
  readonly lit: Phaser.GameObjects.Image;
}

/**
 * Par de portais (T-172). Com o atlas (T-164): `obstacle_portal_a` (violeta) e `_b` (esmeralda)
 * girando devagar em sentidos opostos (parados com movimento reduzido) e acendendo juntos quando um
 * orbe passa; pares além do primeiro levam o tom da cor do par. Sem o atlas: anéis procedurais.
 */
export class PortalView {
  private readonly g: Phaser.GameObjects.Graphics | null = null;
  private readonly ends: SpriteEnd[] = [];
  private readonly color: number;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly p: PortalDef,
    pairIndex: number,
  ) {
    this.color = PAIR_COLORS[pairIndex % PAIR_COLORS.length]!;
    if (hasTexture(scene.textures, ATLAS_ENEMIES, FRAME_PORTAL_A) && hasTexture(scene.textures, ATLAS_ENEMIES, FRAME_PORTAL_B)) {
      for (const [c, frame] of [[p.a, FRAME_PORTAL_A], [p.b, FRAME_PORTAL_B]] as const) {
        const img = scene.add.image(c.x, c.y, ATLAS_ENEMIES, frame);
        img.setScale(circleObstacleScale(c.r, img.frame.realWidth));
        if (pairIndex > 0) img.setTint(this.color);
        const lit = scene.add
          .image(c.x, c.y, ATLAS_ENEMIES, frame)
          .setScale(img.scaleX)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0);
        this.ends.push({ img, lit });
      }
      return;
    }
    this.g = scene.add.graphics();
    this.draw(0);
  }

  private end(c: Circle, rot: number): void {
    const g = this.g!;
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
    if (this.g === null) {
      const rot = sceneSettings.reducedMotion ? 0 : t * SPRITE_SPIN;
      const glow = (this.hit / HIT_FRAMES) * 0.7;
      this.ends.forEach((e, i) => {
        const r = i === 0 ? rot : -rot;
        e.img.setRotation(r);
        e.lit.setRotation(r).setAlpha(glow);
      });
      return;
    }
    this.g.clear();
    const rot = sceneSettings.reducedMotion ? 0 : t * SPIN;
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
