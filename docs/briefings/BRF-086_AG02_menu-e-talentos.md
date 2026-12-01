# BRF-086 — AG02 — T-094 Tela inicial sem ondas e rolagem dos Talentos
**Leia:** `docs/decisoes.md` 77–80, `src/ui/menu.ts`, `src/ui/strings.ts`, `src/styles/`. **Regra:** respostas curtas; sem commit/push/branches.
**Pedido do dono:** (1) **Tirar a contagem de ondas** da tela inicial (placa "melhor onda N/15" e o que mais citar onda), porque a campanha agora é por tempo; se a placa ficar vazia, trocar por algo coerente sem dado novo (ex.: só o nome do capítulo) ou remover. (2) **Rolagem dos Talentos:** ao comprar um talento a lista volta para o topo; deve manter a posição da rolagem (e o foco) depois da compra. Testes de UI; captura 390×844 da tela inicial.
**Permitido:** `src/ui/menu.ts`, `src/ui/strings.ts`, `src/styles/`, `tests/ui/`, `docs/qa/` (captura). **Proibido:** o resto, inclusive `src/meta/` (o `bestWave` do save fica como está).
**Pronto quando:** typecheck e suíte verdes. **Entrega:** até 3 linhas.
