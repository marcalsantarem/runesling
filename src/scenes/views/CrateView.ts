import Phaser from 'phaser';
import type { CrateDef } from '../../data/types';
import { sceneSettings } from '../sceneSettings';
import { COLOR } from './palette';
import { ATLAS_ENEMIES, FRAME_CRATE, FRAME_CRATE_BROKEN, hasTexture, pillarFit } from './sprites';

const HIT_FRAMES = 8;
/** Frames da quebra (estilhaços + fade). */
const BREAK_FRAMES = 18;
const WOOD = 0x6b4a2b;
const WOOD_DARK = 0x3d2a17;
/** Tom leve no acerto do sprite (o tint multiplica: clareia sem apagar a madeira). */
const CRATE_HIT_TINT = 0xffe2b0;

/**
 * Caixote quebrável (T-172). Com o atlas (T-164): `obstacle_crate` inteiro, `obstacle_crate_broken`
 * depois do primeiro golpe e some ao quebrar (fade; instantâneo com movimento reduzido).
 * Sem o atlas: retângulo procedural com rachaduras por golpe.
 */
export class CrateView {
  private readonly g: Phaser.GameObjects.Graphics | null = null;
  private readonly img: Phaser.GameObjects.Image | null = null;
  private hp: number;
  private hit = 0;
  private breaking = 0;
  private baseX = 1;
  private baseY = 1;

  constructor(
    scene: Phaser.Scene,
    private readonly c: CrateDef,
  ) {
    this.hp = c.hits;
    if (hasTexture(scene.textures, ATLAS_ENEMIES, FRAME_CRATE) && hasTexture(scene.textures, ATLAS_ENEMIES, FRAME_CRATE_BROKEN)) {
      this.img = scene.add.image(c.x + c.w / 2, c.y + c.h / 2, ATLAS_ENEMIES, FRAME_CRATE);
      this.showSprite();
      return;
    }
    this.g = scene.add.graphics();
    this.draw(false);
  }

  /** Frame pelo hp (inteiro / quebrado), ajustado ao retângulo da colisão. */
  private showSprite(): void {
    const img = this.img!;
    const { w, h } = this.c;
    img.setFrame(this.hp < this.c.hits ? FRAME_CRATE_BROKEN : FRAME_CRATE);
    const fit = pillarFit(w, h, { x: 0, y: 0, w: img.frame.realWidth, h: img.frame.realHeight }, img.frame.realWidth, img.frame.realHeight);
    this.baseX = fit.scaleX;
    this.baseY = fit.scaleY;
    img.setScale(fit.scaleX, fit.scaleY).setOrigin(fit.originX, fit.originY).setAlpha(1).setVisible(this.hp > 0);
    if (this.hit > 0) img.setTint(CRATE_HIT_TINT);
    else img.clearTint();
  }

  private draw(hit: boolean): void {
    if (this.img) {
      if (hit) this.img.setTint(CRATE_HIT_TINT);
      else this.img.clearTint();
      return;
    }
    const { x, y, w, h } = this.c;
    const g = this.g!;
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
    const t = 1 - this.breaking / BREAK_FRAMES;
    if (this.img) {
      // Resto quebrado some encolhendo um pouco.
      const s = 1 + t * 0.15;
      this.img.setFrame(FRAME_CRATE_BROKEN).setVisible(true).setAlpha(1 - t).setScale(this.baseX * s, this.baseY * s);
      return;
    }
    const { x, y, w, h } = this.c;
    const g = this.g!;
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

  private clearBreak(): void {
    if (this.img) this.img.setVisible(false);
    else this.g!.clear();
  }

  flash(): void {
    if (this.hp <= 0) return;
    if (this.hit === 0) this.draw(true);
    this.hit = HIT_FRAMES;
  }

  /** Segue o hp vivo do motor: inteiro/quebrado (ou rachaduras), quebra e volta na nova onda. */
  sync(hp: number): void {
    if (hp === this.hp) return;
    const broke = hp <= 0 && this.hp > 0;
    this.hp = hp;
    if (broke) {
      this.hit = 0;
      if (sceneSettings.reducedMotion) {
        this.breaking = 0;
        this.clearBreak();
        return;
      }
      this.breaking = BREAK_FRAMES;
      this.drawBreak();
    } else {
      this.breaking = 0;
      if (this.img) this.showSprite();
      else this.draw(this.hit > 0);
    }
  }

  update(frames: number): void {
    if (this.breaking > 0) {
      this.breaking = Math.max(0, this.breaking - frames);
      if (this.breaking === 0) this.clearBreak();
      else this.drawBreak();
      return;
    }
    if (this.hit <= 0) return;
    this.hit = Math.max(0, this.hit - frames);
    if (this.hit === 0) this.draw(false);
  }
}
