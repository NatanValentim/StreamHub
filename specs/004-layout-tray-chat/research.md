# Phase 0 — Research & Decisions

**Feature**: Layout, Tray e Chat do Hub | **Date**: 2026-12-12

Resolve as incógnitas do Technical Context e registra decisões com justificativa (Constituição IV).
Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Resolução da thumbnail: substituir `{width}`/`{height}` no client (160×90)

**Decisão**: A ProductAPI/Twitch entrega `thumbnailUrl` como **template** no formato
`…/previews-ttv/live_user_{login}-{width}x{height}.jpg`. A resolução das dimensões acontece no
**client**, no `ThumbnailPipe` (única superfície de renderização de thumbnail do tray), substituindo
`{width}` → `160` e `{height}` → `90` por padrão (menor resolução 16:9 da Twitch que atende/excede
88×50). A validação de protocolo (http/https) e o fallback para placeholder são preservados
(FR-010/FR-008).

**Rationale**: Renderizar o template sem substituir as chaves produz URL inválida (imagem quebrada).
O `ThumbnailPipe` já centraliza a montagem da URL de thumbnail e é usado apenas pelos cartões do tray
(`channel-card.component.html`). Manter a resolução no client evita mudar o contrato do servidor e
mantém o tamanho como responsabilidade da UI.

**Alternatives considered**:
- *Resolver no servidor (server/data)*: rejeitado — acoplaria o backend ao tamanho de exibição do
  tray, exigiria redeploy e mudaria o contrato; o servidor hoje apenas repassa o template da Twitch.
- *Resolver no `channel.mapper.ts`*: rejeitado — acoplaria o mapeamento de domínio a uma dimensão de
  apresentação e congelaria o tamanho no modelo `Channel` (perde flexibilidade).

**Risco/Ação**: se a Twitch alterar o formato do template ou surgir outro tamanho de thumbnail, o
`ThumbnailPipe` aceitará largura/altura opcionais (default 160×90) — documentado no contrato de UI.

---

## R2 — Ordenação "ao vivo primeiro" como regra de negócio no `HubStore`

**Decisão**: A ordenação do tray (canais **ao vivo** antes dos **offline**) é implementada no
computed `HubStore.trayChannels`, preservando a ordem relativa original dentro de cada grupo
(FR-006). O canal principal continua excluído do tray.

**Rationale**: Ordenação da lista é regra de negócio (Constituição II) — deve viver no serviço de
estado, não no componente. Assim é unit-testável sem DOM (Constituição III) e vale de forma
consistente para a lista paginada.

**Alternatives considered**:
- *Ordenar no componente `ChannelTrayComponent`*: rejeitado — espalharia regra de negócio na camada de
  apresentação e dificultaria o teste unitário puro.
- *Ordenar no `mapFollowingDto`*: rejeitado — o mapper deve espelhar o contrato fielmente; a ordenação
  é política de exibição do hub, não do transporte.

---

## R3 — Paginação (8 por página) como estado de apresentação no componente

**Decisão**: A paginação é **estado de apresentação** local do `ChannelTrayComponent`: um `signal`
`pageIndex` (0-based) e um computed `visibleChannels = trayChannels().slice(page*8, page*8+8)`. Os
botões "Anterior"/"Próximo" ficam desabilitados quando `pageIndex === 0` e quando
`(pageIndex+1)*8 >= total`, respectivamente (FR-007/FR-008). Ao trocar o conjunto de canais (refresh),
o índice é **limitado** à última página válida (`min(pageIndex, ceil(total/8)-1)`) para nunca apontar
uma página vazia (edge case "atualização com paginação ativa").

**Rationale**: O índice de página não é consumido por nenhum outro componente nem persiste entre
navegações — é puro estado de view. Mantê-lo no componente preserva o `HubStore` como fonte de estado
de negócio e evita estado redundante.

**Alternatives considered**:
- *Estado de página no `HubStore`*: rejeitado — estado de view sem consumidor cruzado; adicionaria
  superfície pública desnecessária ao store.
- *`MatPaginator` do Angular Material*: rejeitado — componente pesado, orientado a tabelas, e a
  necessidade é de dois botões simples; dependeria de APIs que não agregam valor aqui (YAGNI/IV).

---

## R4 — Cabeçalho único e layout sem rolagem vertical

**Decisão**:
- **Cabeçalho único**: o `app.component` (shell) injeta `AuthStore` e renderiza a marca **COMUNITY
  HUB** e, à direita, "Conectado como {displayName}" quando autenticado (FR-002/FR-003/FR-004). A
  segunda `mat-toolbar` do `hub.page` é removida; o título "Canais seguidos" é descartado (assunção da
  spec). O rótulo permanece oculto quando não há sessão (FR-004).
- **Sem rolagem vertical**: a shell e o grid do hub passam a usar altura fixa de viewport. O conteúdo
  (`.app-content` e `.hub-page`) ocupa `height: calc(100vh - <altura da toolbar>)` com `overflow:
  hidden`; o `.hub-grid` estica até a base (`align-items: stretch`) para tray/main/chat preencherem a
  coluna; o chat preenche 100% da sua coluna **abaixo do cabeçalho** sem invadi-lo (FR-011/FR-012). A
  lista do tray, já paginada, e o iframe do chat gerenciam o próprio conteúdo sem estender a página.

**Rationale**: Atende FR-001 (sem scroll), FR-002/FR-003/FR-004 (cabeçalho único) e FR-011/FR-012
(chat 100% sem invadir o header) usando o grid/flex já existente, sem dependência nova. A shell é o
ponto natural para o "Conectado como" porque o cabeçalho é global à aplicação.

**Alternatives considered**:
- *Manter "Conectado como" no hub e mover a marca*: rejeitado — a spec pede explicitamente mover o
  "Conectado como" para o toolbar superior e remover o segundo.
- *Scroll apenas no main/tray mantendo página 100vh*: complementar (o chat deve preencher a altura
  sem invadir o header); a decisão adota estiramento do grid + overflow interno onde necessário.

**Risco/Ação**: a altura da toolbar do Material é 64px (default). Se o tema alterar esse valor, o
`calc(100vh - …)` deve ser ajustado junto — documentado no contrato de UI.
