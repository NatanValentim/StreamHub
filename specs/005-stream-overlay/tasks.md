---
description: Task list for feature implementation
---

# Tasks: Overlay das Streams (Overlay e OverLayer)

**Input**: Design documents from `/specs/005-stream-overlay/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Este projeto adota testes como portão de qualidade (Constituição III — regra de negócio
MUST ter teste unitário). As tarefas de teste abaixo são **obrigatórias por governança**, não opcionais.
Cada regra de negócio (troca, mudo, OverLayer, mapeamento de `category`) ganha teste Jest.

**Organization**: Tarefas agrupadas por user story para permitir implementação e teste independentes.

## Format: `[ID] [P?] [Story] Descrição`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: User story a que a tarefa pertence (US1…US4)
- Caminhos exatos de arquivo nas descrições

## Path Conventions

- **Front (SPA Angular)**: `src/app/…`
- **Server (ProductAPI Node)**: `server/src/…`
- Ajustar conforme `plan.md` (estrutura single-project SPA + server).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Baseline verde antes das mudanças (projeto já inicializado — sem scaffolding novo).

- [X] T001 Verificar baseline verde antes de qualquer mudança: rodar `npm test`, `npm run build` e
  `cd server && npm test` na raiz do repositório (sem alteração de arquivo; registra o ponto de partida).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Propagar o campo `category` (jogo/categoria da Twitch) do servidor até o modelo `Channel`.
É pré-requisito do header (US1) e do modelo usado pelo Overlay em todas as stories.

**⚠️ CRITICAL**: Nenhuma user story começa antes desta fase (o `Channel` precisa de `category`).

- [X] T002 Adicionar `gameName: s.game_name` no mapeamento de `getStreams` em
  `server/src/auth/twitch.client.mjs` (research.md R1).
- [X] T003 [P] Adicionar `category: stream?.gameName ?? null` em
  `server/src/data/following.service.mjs` (research.md R1).
- [X] T004 [P] Adicionar `category` (ao vivo: `stream.gameName`; offline: `null`) em
  `server/src/data/live.service.mjs` (research.md R1).
- [X] T005 [P] Adicionar `category?: string | null` a `ChannelDto` e `LiveStatusDto` em
  `src/app/domain/mappers/product-api.dto.ts` (contracts/product-api.md; data-model.md §1).
- [X] T006 [P] Adicionar `category: string | null` ao modelo em `src/app/domain/models/channel.ts`
  (restrição canônica: `data-model.md` → `Channel.category`; `null` quando offline/indisponível).
- [X] T007 [P] Adicionar `category: string | null` a `LiveStatusSnapshot` em
  `src/app/domain/models/live-status.ts` (`data-model.md` → `LiveStatusSnapshot.category`).
- [X] T008 Mapear `category` em `mapChannelDto` e `mapLiveStatusDto` em
  `src/app/domain/mappers/channel.mapper.ts` — `category: dto.category ?? null` e, no live-status,
  `dto.category ?? current?.category ?? null` (data-model.md §1).
- [X] T009 [P] Testar o mapeamento de `category` (ao vivo e offline → `null`) em
  `server/src/data/following.service.spec.mjs` e `server/src/data/live.service.spec.mjs`.
- [X] T010 [P] Testar o mapeamento de `category` em `src/app/domain/mappers/channel.mapper.spec.ts`.
- [X] T011 [P] Atualizar o mock `src/testing/msw-handlers.ts` para incluir `category` em
  `GET /me/following` (canais ao vivo com categoria; offline com `null`) e nos fixtures
  `liveStatusDtoFixture`/`offlineLiveStatusDtoFixture`.
- [X] T012 [P] Atualizar `server/test/data.integration.spec.mjs`: adicionar `gameName: 'Just Chatting'`
  ao mock de `getStreams` e `category: 'Just Chatting'` às asserções `toEqual` de `GET /me/following` e
  `GET /channels/{login}/live`.
- [X] T013 [P] Atualizar `src/app/data/following.client.spec.ts`: adicionar `category` às asserções
  `toEqual` de `Channel` e `LiveStatusSnapshot` — `'Just Chatting'` para ao vivo e `null` para offline,
  consistente com os fixtures atualizados em T011.

**Checkpoint**: `category` disponível de ponta a ponta (server → DTO → modelo → mapper) e testado.

---

## Phase 3: User Story 1 - Overlay com header identificando cada stream (Priority: P1) 🎯 MVP

**Goal**: Envolver cada stream (principal e secundárias) em um `StreamOverlayComponent` com header
`Nome, Categoria - Espectadores` (atualizado a cada 2 min), player **Interactive Frame** da Twitch
(`Twitch.Embed`, `autoplay: true`) e os botões somente-ícone com hintbox.

**Independent Test**: Com o hub aberto, cada stream exibe o header à esquerda com os três dados (e `—`
para ausentes), o player começa a reproduzir sozinho (`autoplay`), os botões de ícone aparecem, e após
2 min os dados atualizam sem reiniciar o player.

### Implementation for User Story 1

- [X] T014 [US1] Adicionar helper do Interactive Frame em `src/app/shared/util/twitch-embed.ts`:
  carregar o script `https://player.twitch.tv/js/embed/v1.js` **uma única vez** (guard do
  `window.Twitch`) e expor `createTwitchEmbedPlayer(containerId, { channel, muted, parent })` que
  instancia `new Twitch.Embed(containerId, { channel, width: '100%', height: '100%', autoplay: true,
  muted, parent })` e devolve o player; manter `twitchChatEmbedUrl`/`twitchEmbedParent` (chat) e
  remover/substituir `twitchPlayerEmbedUrl` (research.md R7).
- [X] T015 [US1] Criar `src/app/features/hub/stream-overlay/stream-overlay.component.ts` com inputs
  `channel`, `role` ('main'|'secondary'), `muted` (default `role==='secondary'`) e `overlayActive`
  (default `true`); header à esquerda `{displayName}, {category ?? '—'} - {viewerCount ?? '—'}`
  (data-model.md §4); contêiner `<div>` com id único que monta o player via `createTwitchEmbedPlayer`
  (`autoplay: true`, `muted` inicial por papel: main `false`, secundária `true`); outputs
  `toggleOverlay`, `toggleMute`, `makePrimary`.
- [X] T016 [US1] Adicionar os três botões somente-ícone em `stream-overlay.component.ts` com
  `mat-icon-button` + `mat-icon` + `matTooltip` (pt-BR: "Ativar/Desativar OverLayer", "Ativar/Desativar
  som", "Tornar principal"); "Tornar principal" renderizado **apenas** quando `role==='secondary'`
  (FR-012); outputs emitidos nos cliques (comportamento ligado nas stories 2–4).
- [X] T017 [US1] Refatorar `src/app/features/hub/main-stream/main-stream.component.ts` para renderizar
  `<app-stream-overlay [role]="'main'">` com o canal principal, mantendo o placeholder offline existente.
- [X] T018 [US1] Refatorar `src/app/features/hub/secondary-streams/secondary-streams.component.ts`
  para iterar `<app-stream-overlay [role]="'secondary'">` com **`track by login`** (preserva a outra
  secundária — FR-014).
- [X] T019 [US1] Conectar `src/app/features/hub/hub.page.ts` para passar canal + `role` aos overlays
  (defaults de `muted`/`overlayActive` por papel nesta fase; o estado do store entra nas stories 2–3).
- [X] T020 [US1] Testar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts`:
  header `Nome, Categoria - Espectadores` (FR-002) e `—` para ausentes (FR-003); botões presentes;
  "Tornar principal" só em `secondary` (FR-012); player montado com `autoplay: true` e `muted` por
  papel; mudança de `category`/`viewerCount`/`displayName` **não recria** o player (FR-004).

**Checkpoint**: Overlay com header + botões + player Interactive Frame visíveis em principal e
secundárias; atualização de 2 min não reinicia o player.

---

## Phase 4: User Story 2 - Ativar e desativar a OverLayer por stream (Priority: P1)

**Goal**: Alternar a camada OverLayer por stream — bloqueia cliques na área de vídeo quando ativa.

**Independent Test**: Com a OverLayer ativa, clicar na área de vídeo não surte efeito; ao desativá-la
naquele stream, o player volta a responder; streams vizinhas permanecem bloqueadas.

### Implementation for User Story 2

- [X] T021 [US2] Adicionar estado por login no `src/app/features/hub/hub.store.ts`: `overlayDisabled`
  (`Set<login>`) e método `toggleOverlay(login)`; derivar `overlayActive(login)` (default `true`)
  (data-model.md §2 → `overlayDisabled`).
- [X] T022 [US2] Adicionar a camada OverLayer em `stream-overlay.component.ts` sobre a **área de
  vídeo** (não o header) com `pointer-events: auto` quando `overlayActive` e `pointer-events: none`
  quando não; conectar o output `toggleOverlay` ao `hub.page.ts` passando `overlayActive` do store
  (FR-005…FR-009).
- [X] T023 [US2] Testar `src/app/features/hub/hub.store.spec.ts` (toggle por login, independência entre
  streams) e `stream-overlay.component.spec.ts` (bloqueio/liberação de clique, header continua
  clicável).

**Checkpoint**: OverLayer alternável por stream, sem afetar as demais.

---

## Phase 5: User Story 3 - Ativar e desativar o som por stream (Priority: P2)

**Goal**: Alternar o som de cada stream de forma independente (principal e secundárias), **sem
recarregar o player** (via API JS do Interactive Frame).

**Independent Test**: Acionar "Toggle Mute" desliga o som daquela stream apenas **sem reiniciar/piscar
o player**; acionar de novo religa; o som das demais não muda.

### Implementation for User Story 3

- [X] T024 [US3] Adicionar estado por login no `src/app/features/hub/hub.store.ts`: `mutedOverrides`
  (`Map<login, boolean>`) e método `toggleMute(login)`; derivar
  `effectiveMuted(login, role) = override ?? (role==='secondary')` (data-model.md §2 →
  `mutedOverrides`).
- [X] T025 [US3] Conectar o output `toggleMute` ao `hub.page.ts` (→ `hubStore.toggleMute(login)`); em
  `stream-overlay.component.ts`, aplicar `muted` chamando `player.setMuted(effectiveMuted)` em um
  `effect()` **sem recriar o player** — só a stream tocada muda (FR-010/FR-011/FR-016, research.md
  R4/R7).
- [X] T026 [US3] Testar `src/app/features/hub/hub.store.spec.ts` (default por papel: principal sem
  mudo, secundária muda; override por login sobrevive à troca) e `stream-overlay.component.spec.ts`
  (alternar `muted` chama `player.setMuted()` **sem recriar** o `Twitch.Embed`; mantém qualidade 360p
  em secondary).

**Checkpoint**: Mudo alternável por stream via `setMuted`, sem re-embed e independente entre streams.

---

## Phase 6: User Story 4 - Tornar uma live secundária a principal (Priority: P2)

**Goal**: "Tornar Principal" troca a secundária com a principal **sem interromper a outra secundária**;
chat segue a nova principal.

**Independent Test**: Com duas secundárias, acionar "Tornar Principal" em uma troca as posições sem
recarregar a página e a outra secundária continua reproduzindo; o chat passa a exibir o novo principal.

### Implementation for User Story 4

- [X] T027 [US4] Adicionar `swapWithMain(secondaryLogin)` no `src/app/features/hub/hub.store.ts`:
  guarda quando a principal está offline (no-op); `mainChannelLogin ← secondaryLogin`; substituir em
  `secondaryLogins` a posição da secundária pelo antigo principal (a outra permanece); `syncChat()`
  (data-model.md §3; FR-012/FR-013/FR-014/FR-015).
- [X] T028 [US4] Conectar o output `makePrimary` ao `hub.page.ts` → `swapWithMain`; adicionar input
  `makePrimaryDisabled` a `stream-overlay.component.ts` e desabilitar o botão "Tornar principal" quando
  a principal está offline/retida (edge case).
- [X] T029 [US4] Testar `src/app/features/hub/hub.store.spec.ts`: swap troca a posição correta e
  **preserva a outra secundária** (mesmo login — FR-014); guarda com principal offline; chat aponta a
  nova principal (FR-015); e `stream-overlay.component.spec.ts` (botão desabilitado quando principal
  offline).

**Checkpoint**: Troca dirigida funcional, sem interromper a outra secundária.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validação final e conformidade.

- [X] T030 Executar os cenários de validação de `specs/005-stream-overlay/quickstart.md` end-to-end
  (US1–US4) e confirmar os resultados esperados (incluindo mudo sem recarregar o player).
- [X] T031 Rodar a suíte completa e gates: `npm test`, `npm run build`, `npm run lint`,
  `npm run format:check` e `cd server && npm test` — tudo verde.
- [X] T032 Revisar conformidade com a Constituição (Princípios I–VII): código em `src/`/`server/`,
  regra de negócio no `HubStore`/serviços, commits no formato `tipo(escopo) [FR-xxx]: descrição`,
  rótulos/tooltips em pt-BR e nomes em inglês.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — pode começar imediatamente.
- **Foundational (Phase 2)**: depende do Setup; **bloqueia** todas as user stories.
- **User Stories (Phase 3–6)**: dependem do Foundational. Ordem por prioridade: US1 → US2 → US3 → US4
  (US1 e US2 são P1). US2/US3/US4 constroem sobre o `StreamOverlayComponent` criado em US1.
- **Polish (Phase 7)**: depende de todas as stories desejadas.

### User Story Dependencies

- **US1 (P1)**: após Foundational; sem dependência de outras stories (MVP).
- **US2 (P1)**: após US1 (adiciona OverLayer ao componente criado em US1).
- **US3 (P2)**: após US1 (adiciona mudo dinâmico ao componente via `setMuted`).
- **US4 (P2)**: após US1 (adiciona a troca); independente de US2/US3.

### Within Each User Story

- Implementação do store/estado antes do wiring no componente.
- Testes junto da implementação (Constituição III).
- Story completa antes de avançar para a próxima prioridade.

### Parallel Opportunities

- Foundational: T003/T004 (services) e T005/T006/T007 (DTO/modelos) e T009/T010/T011 (testes/mock)
  são paralelizáveis entre si após T002.
- US2, US3 e US4 tocam arquivos distintos do store (estado por login vs. swap) e podem ser feitas por
  pessoas diferentes após US1; US2 e US3 tocam `stream-overlay.component.ts` + `hub.page.ts`, então
  coordene esses arquivos compartilhados.

---

## Parallel Example: Foundational (Phase 2)

```bash
# Após T002 (twitch.client), disparar em paralelo:
Task: "Adicionar category em server/src/data/following.service.mjs"
Task: "Adicionar category em server/src/data/live.service.mjs"
Task: "Adicionar category a ChannelDto/LiveStatusDto em product-api.dto.ts"
Task: "Adicionar category ao modelo em channel.ts e live-status.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup (baseline verde).
2. Phase 2: Foundational (`category` de ponta a ponta) — **CRÍTICO**, bloqueia tudo.
3. Phase 3: User Story 1 (Overlay + header + botões + player Interactive Frame + refresh 2 min).
4. **PARE E VALIDE**: US1 independente (header com categoria/espectadores e atualização sem re-embed).
5. Deploy/demo se pronto.

### Incremental Delivery

1. Setup + Foundational → base pronta.
2. US1 → valida/entrega (MVP).
3. US2 (OverLayer) → valida/entrega.
4. US3 (Mute sem re-embed) → valida/entrega.
5. US4 (Tornar Principal) → valida/entrega.
6. Cada story agrega valor sem quebrar as anteriores.

### Parallel Team Strategy

Com vários desenvolvedores, após Foundational + US1:
- Dev A: US2 (OverLayer).
- Dev B: US3 (Mute).
- Dev C: US4 (swap) — atenção ao arquivo compartilhado `hub.store.ts` (estado por login vs. swap).
- Coordenar edições em `stream-overlay.component.ts` e `hub.page.ts`.

---

## Notes

- [P] = arquivos diferentes, sem dependência de tarefa incompleta.
- [Story] mapeia a tarefa à user story para rastreabilidade (Constituição I).
- Tarefas de teste são obrigatórias por governança (Constituição III), não opcionais.
- O player usa o **Interactive Frame** (`Twitch.Embed`, `autoplay: true`); o mudo é aplicado via
  `player.setMuted()` **sem re-embed** (FR-016, research.md R4/R7).
- Commitar após cada tarefa ou grupo lógico, no formato `tipo(escopo) [FR-xxx]: descrição`.
- Parar em qualquer checkpoint para validar a story de forma independente.
- Evitar: tarefas vagas, conflito de arquivo, dependências entre stories que quebrem independência.
