// @vitest-environment happy-dom
// TEMP T-161 (decisão 133): remover antes do M15 junto com o botão "Save máximo".
import { afterEach, describe, expect, it } from 'vitest';
import { flush, setup, type Harness } from './helpers';

let h: Harness;
afterEach(() => h?.ui.destroy());

describe('botão temporário Save máximo (T-161)', () => {
  it('pede confirmação; cancelar não muda, confirmar aplica e atualiza a tela inicial', async () => {
    h = await setup();
    h.bus.emit('app:ready', {});
    const gold = h.profile.data().gold;

    expect(h.visible('modal-max-save')).toBe(false);
    h.click('menu-max-save');
    expect(h.visible('modal-max-save')).toBe(true);
    h.click('max-save-cancel');
    expect(h.visible('modal-max-save')).toBe(false);
    expect(h.profile.data().talents.atk).toBe(0);

    h.click('menu-max-save');
    h.click('max-save-confirm');
    await flush();
    expect(h.visible('modal-max-save')).toBe(false);
    expect(h.profile.data().gold).toBe(gold);
    expect(h.profile.data().talents.atk).toBeGreaterThan(0);
    expect(h.profile.data().items.equipped.staff).toEqual({ itemId: 'staff_fire', rarity: 'legendary' });
    expect(h.q('menu-gold').textContent).toBe(String(gold));
  });
});
