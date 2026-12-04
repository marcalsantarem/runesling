import Phaser from 'phaser';
import type { WallSegmentDef } from '../../data/types';
import { COLOR } from './palette';
import { ATLAS_ENEMIES, FRAME_WALL, hasTexture, WALL_CAP_PX, WALL_TRIM_WORLD } from './sprites';

const HIT_FRAMES = 8;
/** Espessura do traço na parede (mundo lógico). */
const THICK = 5;
/** Espessura do sprite (mundo lógico): a mesma da moldura lateral. */
const SPRITE_THICK = WALL_TRIM_WORLD;
/** Tom de acerto do sprite por tipo (cor = mecânica). */
const HIT_TINT: { readonly [k in WallSegmentDef['kind']]: number } = {
  bumper: COLOR.cyan,
  multiply: COLOR.gold,
  boost: COLOR.magma,
};

/**
 * Sub-frame `name` (ponta de cima, miolo, ponta de baixo) recortado do frame `base` do atlas,
 * criado uma vez por textura. Retorna o nome.
 */
function subFrame(tex: Phaser.Textures.Texture, base: string, name: string, y: number, h: number): string {
  if (!tex.has(name)) {
    const f = tex.get(base);
    tex.add(name, f.sourceIndex, f.cutX, f.cutY + y, f.cutWidth, h);
  }
  return name;
}

/** Cor = mecânica (GDD §6): bumper violeta/ciano, multiplicador esmeralda, acelerador magma. */
const STYLE: { readonly [k in WallSegmentDef['kind']]: { readonly fill: number; readonly rim: number } } = {
  bumper: { fill: COLOR.violet, rim: COLOR.cyan },
  multiply: { fill: COLOR.emerald, rim: COLOR.white },
  boost: { fill: COLOR.magma, rim: COLOR.gold },
};

/**
 * Trecho especial de parede (T-171). Com o atlas: arte vertical do tipo (`wall_*`) na largura da
 * moldura, pontas de ferro sem distorção e o miolo repetido pelo comprimento `from`–`to` (T-164).
 * Sem o atlas: traço procedural por tipo.
 */
export class WallSegmentView {
  private readonly g: Phaser.GameObjects.Graphics | null = null;
  private readonly parts: (Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite)[] = [];
  private readonly x: number;
  private hit = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly seg: WallSegmentDef,
    worldWidth: number,
  ) {
    const frame = FRAME_WALL[seg.kind];
    if (hasTexture(scene.textures, ATLAS_ENEMIES, frame)) {
      this.x = seg.side === 'left' ? 0 : worldWidth - SPRITE_THICK;
      this.addSprite(scene, frame);
      return;
    }
    this.x = seg.side === 'left' ? 0 : worldWidth - THICK;
    this.g = scene.add.graphics();
    this.draw(false);
  }

  private addSprite(scene: Phaser.Scene, frame: string): void {
    const tex = scene.textures.get(ATLAS_ENEMIES);
    const f = tex.get(frame);
    const fw = f.cutWidth;
    const fh = f.cutHeight;
    const k = SPRITE_THICK / fw;
    const len = this.seg.to - this.seg.from;
    // Trecho curto: as pontas encolhem juntas para caber (sem miolo).
    const capPx = Math.min(WALL_CAP_PX[frame] ?? 0, Math.floor(fh / 2) - 1);
    const cap = Math.min(capPx * k, len / 2);
    const top = subFrame(tex, frame, `${frame}#top`, 0, capPx);
    const bottom = subFrame(tex, frame, `${frame}#bottom`, fh - capPx, capPx);
    const mid = subFrame(tex, frame, `${frame}#mid`, capPx, fh - 2 * capPx);
    const x = this.x;
    const { from, to } = this.seg;
    const midLen = len - 2 * cap;
    if (midLen > 0) {
      this.parts.push(
        scene.add.tileSprite(x, from + cap, SPRITE_THICK, midLen, ATLAS_ENEMIES, mid).setOrigin(0).setTileScale(k, k),
      );
    }
    this.parts.push(scene.add.image(x, from, ATLAS_ENEMIES, top).setOrigin(0).setDisplaySize(SPRITE_THICK, cap));
    this.parts.push(scene.add.image(x, to - cap, ATLAS_ENEMIES, bottom).setOrigin(0).setDisplaySize(SPRITE_THICK, cap));
  }

  private tint(hit: boolean): void {
    for (const p of this.parts) {
      if (hit) p.setTintFill(HIT_TINT[this.seg.kind]);
      else p.clearTint();
    }
  }

  private draw(hit: boolean): void {
    if (!this.g) {
      this.tint(hit);
      return;
    }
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
