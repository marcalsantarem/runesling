# Contrato do M9 — tempo real (AG01 × AG02 × AG04)

**Evento `run:ended`** (AG01 emite; AG02 e AG04 leem): passa a ser
`{ won: boolean; wave: number; goldEarned: number; items: ItemDrop[]; timeSec: number; level: number; kills: number; bossDefeated: boolean }`.
`wave` continua existindo (modo por ondas e saves antigos); no tempo real vale a "onda equivalente".

**Perfil** (AG04): `recordRun` grava, além do atual, `bestTimeSec` (maior tempo sobrevivido, inteiro) e `bossDefeated` (já venceu o chefe da Cripta pelo menos uma vez). Saves antigos sem os campos → 0 e `false`, sem perda. `cleared` continua.

**CDR** (AG04 calcula, AG01 aplica): `cooldownMult` da run = produto de (1 − cdr) de talento, Botas equipadas e runas pegas, com piso 0,5. O loadout entrega `cdr` total; a runa nova soma ao pegar durante a run. Id da runa: `arcane_flow` (nome a definir pelo AG06 junto da T-102; provisório "Fluxo Arcano"). Id do talento: `cdr`.

**HUD** (AG02): sem botão Recolher no tempo real (`ui:recall` fica no código para o modo por ondas). Relógio, barra de XP e nível como hoje.
