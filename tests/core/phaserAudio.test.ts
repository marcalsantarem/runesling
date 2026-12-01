import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const mainTs = readFileSync(join(__dirname, '../../src/main.ts'), 'utf8');

describe('áudio do Phaser (M6-01)', () => {
  it('a configuração do jogo desliga o áudio do Phaser', () => {
    expect(mainTs).toMatch(/audio:\s*\{\s*noAudio:\s*true\s*\}/);
  });
});
