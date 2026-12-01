# Contrato M10 — capítulos e fases (T-105, AG04)

Decisões 92, 93, 95, 96, 97. Um **capítulo** é um grupo de **fases**; cada fase é uma run.

## Dados
- `src/data/stages.json` → `GameData.stages: { [id]: StageDef }`.
  - `StageDef` = conteúdo da run (`StageContentDef`, o antigo `ChapterDef`: `arenaId`, `theme`, `totalWaves`, `draftWaves`, `perkPool`, `fixedSpawns`, `poolByWave`, `waveSize`, `spawnLayout`) mais:
    - `kind: 'training' | 'chapter' | 'extra'`; `chapterId: string | null` (só `chapter` tem);
    - `unlockAfter: string | null` (fase que, vencida, libera esta; null = livre);
    - `firstWinGold: number` (ouro pago só na 1ª vitória);
    - `timing: { durationSec, minibossAtSec: number | null, bossAtSec: number | null }` (tempo real; null = sem miniboss/chefe, decisão 95);
    - `placeholder?: 'T-106'` (números provisórios copiados da Cripta).
- `src/data/chapters.json` → `GameData.campaignChapters: { [id]: CampaignChapterDef }` = `{ id, number, name, stageIds[] }` (ordem das fases).
- Ids: `training_ground` (avulsa), capítulo `forest` (nº 1, Bosque das Lápides) com `forest_1`…`forest_10`, `crypt_obsidian` (extra, `unlockAfter: forest_10`).
- Sequência: `training_ground → forest_1 → … → forest_10 → crypt_obsidian`.
- **Alias provisório:** `GameData.chapters.chapter_1` = `crypt_obsidian` com `id: 'chapter_1'` e tipo `ChapterDef` (= `StageContentDef`, `@deprecated`). Mantém o jogo abrindo a Cripta como hoje. Constantes: `LEGACY_CHAPTER_ID`, `LEGACY_STAGE_ID`. Some quando AG01/AG02 migrarem.

## Funções puras (`src/meta/stages.ts`, `data` opcional)
`stageById(id)`, `nextStage(id)`, `stagesUnlockedBy(id)`, `stageOrder()`, `chapterList()`, `isUnlocked(id, progress)`, `isWon(id, progress)`, `defaultSelectedStage(progress)`, `applyStageWin(id, progress) → { progress, firstWinGold, newlyUnlocked }`.

## Perfil (`src/meta/profile.ts`, save continua v2)
- `PlayerData.stages: { [stageId]: { unlocked, won, firstWinPaid } }` e `PlayerData.selectedStageId` (sempre liberada; padrão = última liberada na ordem).
- `RunResult.stageId?`: com vitória, marca vencida, libera a seguinte e soma `firstWinGold` ao banco (uma vez). Sem `stageId` → fases intactas (fluxo atual).
- `profile.lastRunOutcome() → { firstWinGold, newlyUnlocked }` (tela de fim), `profile.isStageUnlocked(id)`, `profile.selectStage(id) → boolean`.
- Save antigo sem `stages`: quem tem `cleared` ou `bossDefeated` ganha `crypt_obsidian` vencida e liberada (decisão 96).

## O que AG01 muda (`src/match/`, `src/scenes/`)
- `BattleScene.ts:29` `CHAPTER_ID = 'chapter_1'` → ler `profile.data().selectedStageId` e `data.stages[id]`; passar `stageId` no `RunResult`.
- `Match.ts:106` `data.chapters[chapterId]` → `data.stages[stageId]`; tipos `ChapterDef` em `Match.ts` e `waves.ts` → `StageContentDef`.
- Tempo real: usar `stage.timing` no lugar de `durationSec`/`minibossAtSec`/`bossAtSec` de `realtime.json` (null = não nasce).
- Testes que leem `data.chapters['chapter_1']` (`tests/match/*`, `tests/qa/m2-*`) → `data.stages.crypt_obsidian`.

## O que AG02 muda (`src/ui/`)
- `menu.ts:63-68,127,184` e `index.ts:62` usam `Object.values(game.chapters)[0]` → fase selecionada (`stageById(profile.selectedStageId)`).
- `strings.ts:304` `chapterName` → nome do capítulo em `campaignChapters`, nome da fase em `stages`.
- Mapa: um nó por fase (`stageOrder()`/`chapterList()`), bloqueio por `isUnlocked`, escolha por `selectStage`; fim de run mostra `lastRunOutcome()`.
