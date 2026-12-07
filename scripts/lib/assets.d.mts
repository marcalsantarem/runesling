export interface AssetPaths {
  root: string;
  manifest: string;
  raw: string;
  cut: string;
  out: string;
  preview: string;
  cache: string;
}
export interface ResolvedItem {
  key: string;
  preset: string;
  category: string;
  kind: 'sprite' | 'tile' | 'app' | 'ui' | 'icon';
  atlas: string | null;
  size: number | [number, number];
  circularMask: boolean;
  removeBg: boolean;
  bgColor: string | null;
  removeEnclosedBg: boolean;
  enclosedMinArea: number | null;
  eraseHaze: { dist: number; top?: number; open?: number } | null;
  despill: number | null;
  seamless: { blend?: number } | null;
  rim: { frame?: boolean; innerGamma?: number; inner?: number } | null;
  fit: { rotate?: number; width?: number; height?: number } | null;
  gamma: number | null;
  nineSlice: [number, number, number, number] | null;
  margin: number;
  trimGroup: string | null;
  raw: string;
  cut: string;
  standaloneIcon: boolean;
}
export interface Logger {
  log(...a: unknown[]): void;
  warn(...a: unknown[]): void;
}
export interface PhaserFrame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}
export interface PhaserAtlas {
  frames: Record<string, PhaserFrame>;
  meta: { app: string; version: string; image: string; format: string; size: { w: number; h: number }; scale: string };
}
export const CUT_VERSION: number;
export const MARGIN: number;
export const EXTRUDE: number;
export const WEBP_QUALITY: number;
export const APP_BG: string;
export function resolvePaths(opts?: Partial<AssetPaths>): AssetPaths;
export function parseColor(c: string | null | undefined): [number, number, number] | null;
export function loadManifest(paths: AssetPaths): { manifest: unknown; items: ResolvedItem[] };
export function ingest(
  inputs: string[],
  paths: AssetPaths,
  log?: Logger,
): Promise<{ ingested: string[]; unknown: string[]; duplicates: string[]; missing: string[] }>;
export function makeSeamless(input: Buffer | string, opts?: { blend?: number; gamma?: number }): Promise<Buffer>;
export function cutBackground(
  input: Buffer | string,
  opts?: { bgColor?: string | null; t0?: number; t1?: number; removeEnclosedBg?: boolean;
    enclosedMinArea?: number;
    eraseHaze?: { dist: number; top?: number; open?: number };
    despill?: number;
  },
): Promise<Buffer>;
export function findRim(input: Buffer | string): Promise<{ cx: number; cy: number; r: number }>;
export function cleanRim(input: Buffer | string, opts?: { innerGamma?: number; inner?: number; feather?: number }): Promise<Buffer>;
export function cutAll(
  paths: AssetPaths,
  opts?: { force?: boolean },
  log?: Logger,
): Promise<{ cut: string[]; copied: string[]; skipped: string[]; missing: string[] }>;
export function normalizeFit(input: Buffer | string, fit: { rotate?: number; width?: number; height?: number }): Promise<Buffer>;
export function applyGamma(input: Buffer | string, gamma: number): Promise<Buffer>;
export function normalizeSprite(
  input: Buffer | string,
  size: number,
  opts?: { circularMask?: boolean; margin?: number; rim?: { cx: number; cy: number; r: number } },
): Promise<Buffer>;
export function normalizeUiPiece(
  input: Buffer | string,
  w: number,
  h: number,
  slice?: [number, number, number, number] | null,
  opts?: { margin?: number; box?: { left: number; top: number; width: number; height: number } },
): Promise<Buffer>;
export function packAtlas(
  frames: { key: string; buffer: Buffer }[],
  name: string,
  opts?: { extrude?: number; padding?: number; maxSize?: number },
): Promise<{ image: Buffer; json: PhaserAtlas }>;
export function buildAll(
  paths: AssetPaths,
  log?: Logger,
): Promise<{ written: string[]; missing: string[]; atlases: Record<string, PhaserAtlas> }>;
export function writePreview(
  paths: AssetPaths,
  items: ResolvedItem[],
  atlasJson: Record<string, PhaserAtlas>,
  written: string[],
): void;
export function parseArgs(argv: string[]): Record<string, string | boolean> & { _: string[] };
export function runCli(fn: (opts: Record<string, string | boolean> & { _: string[] }) => Promise<void>): Promise<void>;
