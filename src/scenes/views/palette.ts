/** Paleta Obsidian Arcane (GDD §6) usada pelo desenho procedural (decisão 19). Cor = mecânica. */
export const COLOR = {
  bgCenter: '#1a203d',
  bgMid: '#0d1020',
  bgEdge: '#070912',
  cyan: 0x00cec9,
  violet: 0x7c6cf6,
  gold: 0xfeca57,
  crimson: 0xff5e57,
  magma: 0xff9f43,
  emerald: 0x1dd1a1,
  white: 0xffffff,
  plate: 0x0a0c16,
  pillar: 0x1b213b,
  pillarHit: 0x3a4673,
  pillarRim: 0x586699,
  bumper: 0x151b33,
} as const;

export const CSS = {
  cyan: '#00cec9',
  violet: '#7c6cf6',
  gold: '#feca57',
  crimson: '#ff5e57',
  white: '#ffffff',
} as const;

export interface EnemyPalette {
  readonly col1: string;
  readonly col2: string;
  readonly rim: string;
  readonly eye: string;
}

/** Cores do medalhão por `spriteKey` (valores do vertical slice). */
export const ENEMY_PALETTES: { readonly [spriteKey: string]: EnemyPalette } = {
  enemy_goblin: { col1: '#c87d4b', col2: '#4a2511', rim: '#d4a373', eye: '#feca57' },
  enemy_shield: { col1: '#6474a8', col2: '#1e2540', rim: '#9fb0e0', eye: '#00cec9' },
  enemy_shooter: { col1: '#9c6bff', col2: '#2d1459', rim: '#d1b3ff', eye: '#ff5e57' },
  enemy_bomb: { col1: '#ff9f43', col2: '#7a2208', rim: '#ffeaa7', eye: '#fff6cc' },
  enemy_splitter: { col1: '#e056fd', col2: '#47126b', rim: '#f5b5ff', eye: '#ffffff' },
  enemy_mini: { col1: '#c56cf0', col2: '#381254', rim: '#e9b8ff', eye: '#ffffff' },
  enemy_healer: { col1: '#1dd1a1', col2: '#0b4d3c', rim: '#8ef5d8', eye: '#e8fff8' },
  miniboss_iron: { col1: '#7c8bb8', col2: '#1b223b', rim: '#feca57', eye: '#00cec9' },
  boss_obsidian: { col1: '#ff5e57', col2: '#450c17', rim: '#feca57', eye: '#fff3b0' },
  // M10 (provisórias até os sprites do AG08): Campo de treino e Bosque das Lápides.
  enemy_training_dummy: { col1: '#c9a26b', col2: '#4d3418', rim: '#ead2a8', eye: '#2b1a0a' },
  enemy_training_dummy_shield: { col1: '#a08a6a', col2: '#3a2f22', rim: '#9fb0e0', eye: '#00cec9' },
  boss_training_dummy: { col1: '#d9b26f', col2: '#5a3a12', rim: '#feca57', eye: '#ff5e57' },
  enemy_slime: { col1: '#7bed9f', col2: '#1e6b3a', rim: '#c8ffd9', eye: '#0b2a16' },
  enemy_mushroom: { col1: '#e17055', col2: '#5c1d10', rim: '#ffd3c2', eye: '#fff6cc' },
  enemy_boar: { col1: '#8d6e63', col2: '#2e211c', rim: '#c9b29b', eye: '#ff9f43' },
  enemy_slime_big: { col1: '#55c57a', col2: '#14512b', rim: '#a8f0c0', eye: '#0b2a16' },
  boss_gravedigger: { col1: '#6c7a89', col2: '#1c2129', rim: '#feca57', eye: '#1dd1a1' },
  miniboss_slime: { col1: '#2ed573', col2: '#0c4423', rim: '#feca57', eye: '#ffffff' },
  enemy_mushroom_thorn: { col1: '#8e6bd8', col2: '#2a1650', rim: '#c9b6ff', eye: '#ff4d4d' },
  miniboss_mushroom: { col1: '#e67e22', col2: '#4a2508', rim: '#feca57', eye: '#ffb142' },
  // M12 (provisórias até os sprites do AG08, decisão 136): Mata Sombria. enemy_wolf, enemy_raven e enemy_badger já têm sprite (T-164); o rim segue nos efeitos.
  enemy_wolf: { col1: '#8395a7', col2: '#222f3e', rim: '#c8d6e5', eye: '#feca57' },
  enemy_raven: { col1: '#4b4b6b', col2: '#12121f', rim: '#a29bfe', eye: '#ff5e57' },
  enemy_badger: { col1: '#7f6a5a', col2: '#231a14', rim: '#f1f2f6', eye: '#ff9f43' },
  miniboss_bear: { col1: '#5d7a4a', col2: '#1e2a14', rim: '#feca57', eye: '#ff9f43' },
  boss_pack_leader: { col1: '#dfe6e9', col2: '#3d4a57', rim: '#feca57', eye: '#ff5e57' },
};

export const DEFAULT_ENEMY_PALETTE: EnemyPalette = ENEMY_PALETTES['enemy_goblin']!;
