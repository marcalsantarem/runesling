/**
 * TEMP T-161 (decisão 133): remover antes do M15, junto com o botão "Save máximo" do menu (igual ao Resetar da T-061).
 * Função pura: transforma o save no "máximo" para testes.
 */
import { ITEM_RARITIES, ITEM_SLOTS, loadGameData, type GameData, type ItemRarity, type ItemSlot } from '../data/types';
import type { PlayerData, TalentId } from './profile';
import type { ItemRef } from './items';
import { isUnlocked, type StageProgress } from './stages';

/** Escola dos itens equipados pelo Save máximo. */
export const MAX_SAVE_SCHOOL = 'fire';

/** Melhor item de fogo do espaço: o Lendário; se faltar, a maior raridade disponível (anotado no retorno). */
function bestFireItem(slot: ItemSlot, data: GameData): { ref: ItemRef; fallback: boolean } | null {
  const entry = Object.entries(data.items.items).find(([, d]) => d.slot === slot && d.school === MAX_SAVE_SCHOOL);
  if (!entry) return null;
  const rarities = data.items.rules.rarities.map((r) => r.id).filter((r): r is ItemRarity => ITEM_RARITIES.includes(r));
  const rarity: ItemRarity = rarities.includes('legendary') ? 'legendary' : (rarities[rarities.length - 1] ?? 'common');
  return { ref: { itemId: entry[0], rarity }, fallback: rarity !== 'legendary' };
}

export interface MaxSaveResult {
  readonly data: PlayerData;
  /** Espaços sem Lendário de fogo (ficou o melhor de fogo disponível ou vazio). */
  readonly fallbackSlots: readonly ItemSlot[];
}

/**
 * Inventário e equipados zerados; um Lendário de fogo em cada espaço; todos os talentos no máximo;
 * todas as fases vencidas (com 1ª vitória já paga: não dá ouro). Ouro, recordes e configurações mantidos.
 */
export function buildMaxSave(save: Readonly<PlayerData>, data: GameData = loadGameData()): MaxSaveResult {
  const fallbackSlots: ItemSlot[] = [];
  const equipped = {} as Record<ItemSlot, ItemRef | null>;
  for (const slot of ITEM_SLOTS) {
    const best = bestFireItem(slot, data);
    equipped[slot] = best?.ref ?? null;
    if (!best || best.fallback) fallbackSlots.push(slot);
  }
  const talents = {} as Record<TalentId, number>;
  for (const id of Object.keys(data.talents) as TalentId[]) talents[id] = data.talents[id]!.maxLevel;
  const won: StageProgress = { unlocked: true, won: true, firstWinPaid: true };
  const stages: Record<string, StageProgress> = {};
  for (const id of Object.keys(data.stages)) stages[id] = { ...won };
  return {
    data: {
      ...save,
      talents,
      settings: { ...save.settings },
      items: { inventory: [], equipped },
      stages,
      selectedStageId: isUnlocked(save.selectedStageId, stages, data) ? save.selectedStageId : Object.keys(data.stages)[0]!,
    },
    fallbackSlots,
  };
}
