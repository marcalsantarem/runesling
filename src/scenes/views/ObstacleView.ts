import Phaser from 'phaser';
import type { ObstacleDef } from '../../data/types';
import { COLOR } from './palette';
import { arenaFloorOf, ATLAS_ENEMIES, circleObstacleScale, frameBody, hasTexture, obstacleFrame, pillarFit } from './sprites';

const HIT_FRAMES = 8;
/** Tom ciano leve no acerto do sprite (como o pilar). */
const OBSTACLE_HIT_TINT = 0x9ff3f0;

/** Cor por `kind` (procedural até a arte do capítulo, T-173); kind desconhecido = pedra. */
const KIND_COLOR: { readonly [kind: string]: { readonly fill: number; readonly rim: number } } = {
  log: { fill: 0x6b4a2b, rim: 0xa07850 },
  rock: { fill: COLOR.pillar, rim: COLOR.pillarRim },
  bush: { fill: COLOR.emerald, rim: COLOR.emerald },
};

/**
 * Obstáculo do cenário (T-172): círculo, cápsula ou retângulo girado.
 * Com o atlas (T-164): arte pela `kind` e pelo capítulo (tronco/arbusto das Gosmas ou da Mata, pedra
 * única); o corpo do sprite cobre a colisão e os enfeites (galhos) passam dela. Sem o atlas:
 * desenho procedural, arbusto translúcido (só freia).
 */
export class ObstacleView {
  private readonly g: Phaser.GameObjects.Graphics | null = null;
  private readonly img: Phaser.GameObjects.Image | null = null;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly o: ObstacleDef,
  ) {
    const frame = obstacleFrame(o.kind, arenaFloorOf(scene));
    if (hasTexture(scene.textures, ATLAS_ENEMIES, frame)) {
      this.img = this.addSprite(scene, frame);
      return;
    }
    this.g = scene.add.graphics();
    this.draw(false);
  }

  private addSprite(scene: Phaser.Scene, frame: string): Phaser.GameObjects.Image {
    const o = this.o;
    const img = scene.add.image(0, 0, ATLAS_ENEMIES, frame);
    const fw = img.frame.realWidth;
    const fh = img.frame.realHeight;
    if (o.shape === 'circle') return img.setPosition(o.x, o.y).setScale(circleObstacleScale(o.r, fw));
    // Cápsula = retângulo de comprimento (segmento + 2r) e espessura 2r, girado no ângulo do segmento.
    const rect =
      o.shape === 'capsule'
        ? {
            x: (o.x1 + o.x2) / 2,
            y: (o.y1 + o.y2) / 2,
            w: Math.hypot(o.x2 - o.x1, o.y2 - o.y1) + o.r * 2,
            h: o.r * 2,
            a: Math.atan2(o.y2 - o.y1, o.x2 - o.x1),
          }
        : { x: o.x, y: o.y, w: o.w, h: o.h, a: (o.angleDeg * Math.PI) / 180 };
    const fit = pillarFit(rect.w, rect.h, frameBody(frame, fw, fh), fw, fh);
    return img.setPosition(rect.x, rect.y).setOrigin(fit.originX, fit.originY).setScale(fit.scaleX, fit.scaleY).setRotation(rect.a);
  }

  private draw(hit: boolean): void {
    if (this.img) {
      if (hit) this.img.setTint(OBSTACLE_HIT_TINT);
      else this.img.clearTint();
      return;
    }
    const o = this.o;
    const g = this.g!;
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
