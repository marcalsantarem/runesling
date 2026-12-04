/**
 * Textos da UI (decisão 22): pt-BR agora, pronto para inglês no M6.
 * Nenhum outro arquivo da UI tem texto solto: tudo passa por `t()` ou pelos acessores de conteúdo abaixo.
 */
import { loadGameData, type ItemRarity, type PerkId, type Synergy } from '../data/types';
import { itemName as itemNameFor } from '../meta/items';

const ptBR = {
  'app.title': 'RUNESLING',
  'app.subtitle': 'Capítulo {n} · {name}',

  'menu.tab.talents': 'TALENTOS',
  'menu.tab.items': 'EQUIPAMENTOS',
  'menu.play': 'JOGAR',
  'menu.stat.atk': 'ATK',
  'menu.stat.hp': 'HP',
  'menu.stat.orbs': 'POR TIRO',
  'menu.stat.crit': 'CRIT',
  'menu.startStats': 'Atributos iniciais',
  'menu.record': 'RECORDE',
  'menu.recordAria': 'Recorde: {time} sobrevividos',
  'menu.recordBossAria': 'Recorde: {time} sobrevividos. Chefe da Cripta já vencido',
  'menu.tabBadgeLabel': '{count} talentos disponíveis para comprar',
  'menu.stageWon': 'VENCIDA',
  'menu.stageNew': 'NOVA',
  'menu.stageLocked': 'TRANCADA',
  'menu.stageAria': '{name}: {state}',
  'menu.stageAriaBoss': '{name}: {state}. Chefe: {boss}',
  'menu.stageCaption': '{name} · Chefe: {boss}',
  'menu.stageList': 'Fases',

  // M10 (decisões 92, 93, 96, 100): capítulos e fases.
  'stage.phase': 'Fase {n}',
  'stage.full': '{chapter} — Fase {n}',
  'stage.extra': 'Fase extra · {name}',
  'stage.extraShort': 'FASE EXTRA',
  // Nome curto na faixa do topo da partida (decisão 128): "Gosmas 5", "Treino 2".
  'stage.hud': '{chapter} {n}',
  'chapter.short.training': 'Treino',
  'chapter.short.forest': 'Gosmas',
  'chapter.short.darkwood': 'Mata',

  // Dicas da 1ª vez (decisões 93 e 106): só na Fase 1 do Campo de treino, enquanto ela não foi vencida.
  'tips.aim': 'Mire arrastando o dedo na arena e solte para lançar o orbe.',
  'tips.reload': 'Depois do disparo vem a recarga: espere e lance de novo.',
  'tips.xp': 'Abates dão XP. Ao subir de nível, escolha uma runa no Draft.',
  'tips.boss': 'Chefe! Derrote-o para vencer a fase.',
  'tips.label': 'Dica',
  'tips.autoLabel': 'Auto',

  'settings.label': 'Configurações',
  'settings.title': 'CONFIGURAÇÕES',
  'settings.close': 'FECHAR',

  // TEMP T-061: remover antes do M7 (botão de resetar o save).
  'reset.label': 'Resetar save',
  'reset.title': 'RESETAR SAVE',
  'reset.body': 'Apaga o ouro, os talentos e o recorde. O som fica como está. Não dá para desfazer.',
  'reset.confirm': 'APAGAR',
  'reset.cancel': 'CANCELAR',
  // TEMP T-161 (decisão 133): remover antes do M15, junto com o botão "Save máximo".
  'maxSave.label': 'Save máximo',
  'maxSave.title': 'SAVE MÁXIMO',
  'maxSave.body': 'Apaga o inventário, equipa lendários de fogo, maximiza os talentos e vence todas as fases. O ouro fica. Não dá para desfazer.',
  'maxSave.confirm': 'APLICAR',

  'talents.title': 'TALENTOS',
  'talents.subtitle': 'Melhorias mantidas entre todas as partidas',
  'talents.level': 'Nv. {level}/{max}',
  'talents.cost': '{cost}',
  'talents.back': 'Voltar',
  'talents.max': 'MÁX',
  'talents.buyLabel': 'Comprar {name} por {cost} de ouro',

  'items.title': 'EQUIPAMENTOS',
  'items.back': 'Voltar',
  'items.empty': 'Nenhum item ainda. Vença o mini-chefe ou o chefe, ou abra um baú.',
  'items.emptyFilter': 'Nenhum item deste espaço no inventário.',
  'items.stack': '×{count}',
  'items.slot.staff': 'Cajado',
  'items.slot.orb': 'Orbe',
  'items.slot.ring': 'Anel',
  'items.slot.amulet': 'Amuleto',
  'items.slot.cloak': 'Capa',
  'items.slot.boots': 'Botas',
  'items.equippedHead': 'EQUIPADO',
  'items.equippedCount': '{n}/{total}',
  'items.tapCompare': 'TOQUE PARA COMPARAR',
  'items.slotEmptyShort': 'Vazio',
  'items.slotFits': '▲ {n} servem',
  'items.slotFitsOne': '▲ 1 serve',
  'items.slotEmpty': '{slot}: vazio. Toque para ver os itens deste espaço',
  'items.slotLabel': '{slot}: {name} ({rarity}), {bonus}. Toque para ver',
  'items.itemLabel': '{name} ({rarity}), {bonus}, {count} no inventário. Toque para comparar',
  'items.better': 'Melhor que o equipado',
  'items.fuseReadyLabel': 'Pronto para fundir',
  'items.tab.all': 'TODOS',
  'items.tabAllLabel': 'Mostrar todos os itens',
  'items.tabLabel': 'Mostrar só {slot}',
  'items.rarity.common': 'Comum',
  'items.rarity.uncommon': 'Incomum',
  'items.rarity.rare': 'Raro',
  'items.rarity.epic': 'Épico',
  'items.rarity.legendary': 'Lendário',
  'items.stat.atk': '+{v} ATK',
  'items.stat.maxHp': '+{v} HP',
  'items.stat.critChance': '+{v}% CRIT',
  'items.stat.goldMult': '+{v}% ouro',
  'items.stat.schoolDamage.lightning': '+{v}% dano elétrico',
  'items.stat.schoolDamage.fire': '+{v}% dano ígneo',
  'items.stat.schoolDamage.spectral': '+{v}% dano espectral',
  'items.stat.shotBlockChance': '{v}% de anular tiros',
  'items.stat.cdr': '−{v}% de recarga',
  'items.short.schoolDamage.lightning': '+{v}% elétrico',
  'items.short.schoolDamage.fire': '+{v}% ígneo',
  'items.short.schoolDamage.spectral': '+{v}% espectral',
  'items.short.shotBlockChance': '{v}% anular tiros',
  'items.sum.atk': 'ATK',
  'items.sum.maxHp': 'HP',
  'items.sum.critChance': 'CRIT',
  'items.sum.goldMult': 'OURO',
  'items.sum.schoolDamage.lightning': 'ELÉTRICO',
  'items.sum.schoolDamage.fire': 'ÍGNEO',
  'items.sum.schoolDamage.spectral': 'ESPECTRAL',
  'items.sum.shotBlockChance': 'ANULAR',
  'items.sum.cdr': 'RECARGA',
  'items.sumCdr': '−{v}%',
  'items.sumValue': '+{v}',
  'items.sumPct': '+{v}%',
  'items.sumLabel': '{label} {value}',
  'items.epicRune': 'Runa: {name}',
  'items.startRune': 'Runa inicial: {name}',
  'items.bonusTitle': 'Bônus equipado',
  'items.bonusNone': 'Nada equipado ainda',
  'items.legendChip': '{name}: {desc}',
  'items.compareTitle': '{slot} · COMPARAR',
  'items.detailTitle': '{slot} · EQUIPADO',
  'items.cmpEquipped': 'EQUIPADO',
  'items.cmpNew': 'NOVO',
  'items.cmpNewCount': 'NOVO · ×{count}',
  'items.row.atk': 'ATK',
  'items.row.maxHp': 'HP',
  'items.row.critChance': 'CRIT',
  'items.row.goldMult': 'Ouro',
  'items.row.schoolDamage': 'Dano',
  'items.row.shotBlockChance': 'Anular',
  'items.row.cdr': 'Recarga',
  'items.row.rune': 'Runa inicial',
  'items.row.legend': 'Efeito',
  'items.row.school': 'Escola',
  'items.none': '—',
  'items.diffUp': 'melhora',
  'items.diffDown': 'piora',
  'items.diffSame': 'igual',
  'items.fuseHead': 'FUNDIR {n} → 1',
  'items.fuseReady': 'PRONTO',
  'items.fuseHave': '{have}/{n}',
  'items.legendHead': 'EFEITO LENDÁRIO',
  'items.equip': 'EQUIPAR',
  'items.unequip': 'TIRAR',
  'items.fuse': 'FUNDIR',
  'items.fuseLabel': 'Fundir {count} {from} em 1 {to}',
  'items.hintSwap': 'Ao equipar, {name} volta ao inventário.',
  'items.hintEmpty': 'Espaço vazio: equipar dá o bônus na próxima run.',
  'items.hintUnequip': 'Ao tirar, o item volta ao inventário.',
  'items.fuseAll': 'FUNDIR TUDO',
  'items.fuseAllLabel': 'Fundir tudo: {count} fusões prontas',
  'items.fuseAllTitle': 'FUNDIR TUDO',
  'items.fuseAllBody': 'Fazer {count} fusões de uma vez?',
  'items.fuseAllBodyOne': 'Fazer 1 fusão?',
  'items.fuseAllRule': '{n} iguais viram 1 da raridade seguinte. Itens equipados não contam.',
  'items.cancel': 'CANCELAR',
  'items.chestName': 'BAÚ',
  'items.chestLabel': 'Abrir um baú por {price} de ouro',
  'items.close': 'FECHAR',
  'items.endLabel': '{name} ({rarity})',

  'reveal.src.miniboss': 'MINI-CHEFE DERROTADO',
  'reveal.src.boss': 'CHEFE DERROTADO',
  'reveal.src.stage': 'FASE CONCLUÍDA',
  'reveal.src.fuse': 'FUSÃO',
  'reveal.src.chest': 'BAÚ ABERTO',
  'reveal.title': 'Item ganho',
  'reveal.titleLegendary': 'Item Lendário',
  'reveal.sub': '{slot} · {school}',
  'reveal.better': 'Melhor que o equipado: {name}',
  'reveal.betterEmpty': 'Espaço {slot} vazio: equipe no menu',
  'reveal.tapRun': 'VAI PARA O INVENTÁRIO · TOQUE PARA SEGUIR',
  'reveal.tapMenu': 'TOQUE PARA CONTINUAR',
  'reveal.count': '{i}/{n}',
  'reveal.fuse': 'Fusão',
  'reveal.label': '{title}: {name}, {rarity}. {bonus}',

  'hud.hp': '{hp}/{max}',
  'hud.wave': 'ONDA {wave}/{total}',
  'hud.waveLabel': 'ONDA',
  'hud.waveTotal': '/{total}',
  'hud.atk': 'ATK',
  'hud.orbs': 'ORBES',
  'hud.orbsShot': 'POR TIRO',
  'hud.crit': 'CRIT',
  'hud.critValue': '{pct}%',
  'hud.speed.1': '1×',
  'hud.speed.2': '2×',
  'hud.speed.4': '4×',
  'hud.auto': 'AUTO',
  'hud.autoLabel': 'Jogo automático',
  'hud.autoPick': 'Runa escolhida: {name}',
  'hud.speedLabel': 'Alternar velocidade (atual {speed})',
  'hud.speedLockedLabel': 'Velocidade 1× (vença a fase para liberar 2×)',
  'hud.speedLocked': 'Vença a fase para liberar 2×',
  'hud.recall': 'RECOLHER',
  'hud.pause': 'Pausar',
  'hud.runesEmpty': 'Arraste na arena para mirar e solte para lançar',
  'hud.runeCount': '{name} ×{count}',
  'hud.runeStack': '×{count}',
  'hud.goldLabel': 'Ouro da run',
  'hud.hpLabel': 'HP da barreira',
  'hud.clockLabel': 'TEMPO',
  'hud.clock': '{m}:{ss}',
  'hud.clockAria': 'Tempo {m}:{ss}',
  'hud.level': 'NV {level}',
  'hud.stageAria': 'Fase: {name}',
  'hud.introPhase': 'FASE {n}',
  'hud.introBoss': 'CHEFE',
  'hud.xpAria': 'Nível {level}, experiência {xp}/{next}',

  'run.bannerWave': 'ONDA {wave}/{total}',
  'run.bannerBoss': 'CHEFE FINAL: {name}',
  'run.bannerMiniBoss': 'MINI-CHEFE: {name}',
  /** Fim do tempo em fase sem chefe (decisão 112): o banner fica até o fim da run. */
  'run.bannerClearRest': 'Derrote os inimigos restantes',

  'fx.ring': '×2!',
  'fx.blocked': 'ESCUDO',
  'fx.combo': 'COMBO',

  'draft.title': 'ESCOLHA UMA RUNA',
  'draft.subtitle': 'Combine sinergias Elétrica, Ígnea ou Espectral.',
  'draft.newSynergy': 'Nova sinergia',
  'draft.nthSynergy': '{n}ª da sinergia',
  'draft.rarity.rare': 'Rara',
  'draft.rarity.epic': 'Épica',

  'synergy.lightning': 'Elétrica',
  'synergy.fire': 'Ígnea',
  'synergy.spectral': 'Espectral',
  'synergy.core': 'Arcana',

  'end.victory': 'CRIPTA CONQUISTADA',
  'end.victoryStage': 'FASE VENCIDA',
  'end.victorySubStage': '{name} vencida. O ouro foi para o banco.',
  'end.firstWin': '1ª vitória: +{gold} ouro',
  'end.unlocked': 'Fase liberada: {name}',
  'end.defeat': 'BARREIRA ROMPIDA',
  'end.victorySub': 'O capítulo foi vencido. O ouro foi para o banco.',
  'end.defeatSub': 'Fortaleça seus talentos e tente de novo.',
  'end.wave': 'ONDA ALCANÇADA',
  'end.waveValue': '{wave}/{total}',
  'end.time': 'TEMPO',
  'end.timeValue': '{m}:{ss}',
  'end.level': 'NÍVEL',
  'end.kills': 'ABATES',
  'end.boss': 'CHEFE VENCIDO',
  'end.newRecord': 'NOVO RECORDE',
  'end.gold': 'OURO GANHO',
  'end.goldValue': '+{gold}',
  'end.items': 'ITENS GANHOS',
  'end.menu': 'MENU',
  'end.again': 'JOGAR DE NOVO',
  'end.next': 'PRÓXIMA FASE',
  'end.speed2': 'Velocidade 2× desbloqueada!',
  'end.speed4': 'Velocidade 4× desbloqueada!',

  'pause.title': 'PAUSA',
  'pause.resume': 'CONTINUAR',
  'pause.quit': 'SAIR DA RUN',
  'pause.soundOn': 'SOM: LIGADO',
  'pause.soundOff': 'SOM: DESLIGADO',

  'settings.volume': 'VOLUME DOS EFEITOS',
  'settings.volumeValue': '{pct}%',
  'settings.motion': 'REDUZIR MOVIMENTO',
  'settings.motion.system': 'SISTEMA',
  'settings.motion.on': 'LIGADO',
  'settings.motion.off': 'DESLIGADO',

  'sound.label': 'Ligar ou desligar o som',
  'gold.label': 'Ouro',
  'common.empty': '–',
} as const;

export type StringKey = keyof typeof ptBR;
export type StringTable = Readonly<Record<StringKey, string>>;
export type Locale = 'pt-BR';

const tables: Record<Locale, StringTable> = { 'pt-BR': ptBR };
let current: Locale = 'pt-BR';

export function setLocale(locale: Locale): void {
  current = locale;
}

export function stringTable(locale: Locale = current): StringTable {
  return tables[locale];
}

/** Placeholders `{nome}` de um texto. */
export function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '');
}

/** Texto da chave com `{var}` substituídas. Variável ausente lança erro (pego nos testes). */
export function t(key: StringKey, vars: Readonly<Record<string, string | number>> = {}): string {
  const text = tables[current][key];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = vars[name];
    if (v === undefined) throw new Error(`[strings] "${key}" sem a variável {${name}}`);
    return String(v);
  });
}

// ---------- Conteúdo de jogo (nomes e descrições vêm de src/data/*.json) ----------
// Ponto único para a localização do conteúdo no M6: hoje lê o pt-BR dos JSON.

export function synergyName(s: Synergy): string {
  return t(`synergy.${s}`);
}

export function perkName(id: PerkId): string {
  return loadGameData().perks[id].name;
}

export function perkDesc(id: PerkId): string {
  return loadGameData().perks[id].desc;
}

export function talentName(id: string): string {
  return loadGameData().talents[id]?.name ?? id;
}

export function talentDesc(id: string): string {
  return loadGameData().talents[id]?.desc ?? '';
}

export function enemyName(id: string): string {
  return loadGameData().enemies[id]?.name ?? id;
}

/** Nome do capítulo (`campaignChapters`), da fase (`stages`) ou do alias antigo (`chapters`). */
export function chapterName(id: string): string {
  const d = loadGameData();
  return d.campaignChapters[id]?.name ?? d.stages[id]?.name ?? d.chapters[id]?.name ?? id;
}

/** Número da fase dentro do capítulo (1..N), ou null fora de capítulo. */
export function stageNumber(id: string): number | null {
  const d = loadGameData();
  const s = d.stages[id];
  const ch = s?.chapterId ? d.campaignChapters[s.chapterId] : undefined;
  const i = ch ? ch.stageIds.indexOf(id) : -1;
  return i >= 0 ? i + 1 : null;
}

/** Nome curto no mapa: "Fase N" no capítulo (decisão 100); senão o nome da fase. */
export function stageShortName(id: string): string {
  const n = stageNumber(id);
  if (n !== null) return t('stage.phase', { n });
  const s = loadGameData().stages[id];
  return s?.name ?? id;
}

/** Nome completo: "Campo das Gosmas — Fase N" no capítulo; senão o nome da fase. */
export function stageFullName(id: string): string {
  const n = stageNumber(id);
  const s = loadGameData().stages[id];
  if (n !== null && s?.chapterId) return t('stage.full', { chapter: chapterName(s.chapterId), n });
  return stageShortName(id);
}

/** Nome curto do capítulo para o HUD ("Gosmas"); sem texto curto, o nome inteiro. */
export function chapterShortName(id: string): string {
  const key = `chapter.short.${id}`;
  return key in tables[current] ? t(key as StringKey) : chapterName(id);
}

/** Nome curto da fase na faixa do topo (decisão 128): "Gosmas 5", "Treino 2"; fora de capítulo, o nome da fase. */
export function stageHudName(id: string): string {
  const n = stageNumber(id);
  const s = loadGameData().stages[id];
  if (n !== null && s?.chapterId) return t('stage.hud', { chapter: chapterShortName(s.chapterId), n });
  return stageShortName(id);
}

/** Textos da abertura da fase (decisão 128): "FASE N" + nome do capítulo; fase extra: "FASE EXTRA" + nome. */
export function stageIntroText(id: string): { title: string; sub: string } {
  const n = stageNumber(id);
  const s = loadGameData().stages[id];
  if (n !== null && s?.chapterId) return { title: t('hud.introPhase', { n }), sub: chapterName(s.chapterId) };
  return { title: t('stage.extraShort'), sub: s?.name ?? '' };
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function roman(n: number): string {
  // Capítulo 0 (Campo de treino, decisão 106) fica "0".
  return ROMAN[n] || String(n);
}

/** Título da fita do mapa: capítulo da fase (inclui "Capítulo 0 · Campo de treino") ou "Fase extra · nome". */
export function stageChapterTitle(id: string): string {
  const d = loadGameData();
  const s = d.stages[id];
  const ch = s?.chapterId ? d.campaignChapters[s.chapterId] : undefined;
  if (ch) return t('app.subtitle', { n: roman(ch.number), name: ch.name });
  if (s?.kind === 'extra') return t('stage.extra', { name: s.name });
  return stageShortName(id);
}

export function itemName(id: string, rarity: ItemRarity): string {
  const it = loadGameData().items.items[id];
  return it ? itemNameFor(it, rarity) : id;
}

export function itemLegendaryDesc(id: string): string {
  return loadGameData().items.items[id]?.legendary.desc ?? '';
}

/** Tempo em m:ss (T-098): Fim de run e recorde da tela inicial. */
export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return t('end.timeValue', { m: Math.floor(s / 60), ss: String(s % 60).padStart(2, '0') });
}
