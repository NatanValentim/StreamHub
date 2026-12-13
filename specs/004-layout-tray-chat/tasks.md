# Tasks: Layout, Tray e Chat do Hub

**Input**: Design documents from `/specs/004-layout-tray-chat/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/ui-contracts.md](./contracts/ui-contracts.md),
[quickstart.md](./quickstart.md)

**Tests**: Incluídos como tarefas. Embora opcionais pelo template, são **obrigatórios** aqui pela
Constituição III (regra de negócio e comportamento de componente exigem teste unitário/de componente
antes/durante a implementação). Os testes são escritos primeiro (devem falhar) e depois a
implementação os torna verdes.

**Organization**: Tarefas agrupadas por história de usuário (US1…US3) para implementação e teste
independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: história à qual a tarefa pertence (US1, US2, US3)
- Caminhos de arquivo exatos nas descrições

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirmar que o projeto já inicializado atende à feature.

- [X] T001 Run `npm test` (script defined in `package.json`, config in `jest.config.ts`) at repo root
  and confirm the existing suite is green before any change; confirm no new dependency is required
  (plan.md → Constitution IV — N/A new deps).

---

## Phase 2: User Story 1 - Página sem rolagem e cabeçalho consolidado (Priority: P1) 🎯 MVP

**Goal**: Página do hub ocupa a altura da viewport sem rolagem vertical; cabeçalho único com marca
"COMUNITY HUB" e "Conectado como {usuário}"; segunda toolbar removida (FR-001…FR-005).

**Independent Test**: Autenticado, o hub não mostra rolagem vertical, exibe "COMUNITY HUB" e
"Conectado como {nome}" em uma única barra, sem a segunda barra "Canais seguidos".

### Tests for User Story 1 ⚠️

> **NOTE: write FIRST, ensure they FAIL before implementation**

- [X] T002 [P] [US1] Update `src/app/app.component.spec.ts` to assert the toolbar shows the brand
  "COMUNITY HUB" and "Conectado como {displayName}" only when `AuthStore.session` is set (FR-002/FR-004).
- [X] T003 [P] [US1] Update `src/app/features/hub/hub.page.spec.ts` to assert the second toolbar
  ("Canais seguidos") is removed and the page no longer relies on the hub toolbar (FR-005).

### Implementation for User Story 1

- [X] T004 [P] [US1] Update `src/app/app.component.ts` and `src/app/app.component.html` to inject
  `AuthStore`, expose `displayName` (computed from `session()?.displayName`), render "COMUNITY HUB" and
  "Conectado como {{ displayName() }}" only when present (FR-002/FR-003/FR-004).
- [X] T005 [P] [US1] Update `src/app/app.component.scss` so `.app-content` uses fixed height
  `calc(100vh - 64px)` with `overflow: hidden` (no page vertical scroll; FR-001).
- [X] T006 [P] [US1] Update `src/app/features/hub/hub.page.ts` to remove the `mat-toolbar.hub-toolbar`
  and "Canais seguidos" title, and change `.hub-page`/`.hub-grid` to fill the viewport height with
  `align-items: stretch` and no page scroll (FR-001/FR-005).

**Checkpoint**: US1 funcional e testável isoladamente.

---

## Phase 3: User Story 2 - Tray paginado com canais ao vivo primeiro (Priority: P2)

**Goal**: Tray ordena canais ao vivo antes dos offline; paginação de 8 em 8 com "Anterior"/"Próximo"
desabilitados nos limites; thumbnail resolvida em 160×90 (FR-006…FR-010).

**Independent Test**: Seguindo mais de 8 canais (ao vivo e offline), o espectador vê os ao vivo
primeiro, navega 8 em 8 e os botões ficam desabilitados na primeira/última página; miniaturas carregam
com 160×90.

### Tests for User Story 2 ⚠️

> **NOTE: write FIRST, ensure they FAIL before implementation**

- [X] T007 [P] [US2] Update `src/app/features/hub/hub.store.spec.ts` to cover live-first ordering of
  `trayChannels` (live before offline, stable relative order, main excluded) — FR-006, per
  data-model.md → `HubStore.trayChannels`.
- [X] T008 [P] [US2] Update `src/app/shared/util/thumbnail.pipe.spec.ts` to cover `{width}`/`{height}`
  → 160×90 substitution, defaults, placeholder fallback, and non-http(s) rejection — FR-010/FR-008.
- [X] T009 [P] [US2] Update `src/app/features/hub/channel-tray/channel-tray.component.spec.ts` to
  cover 8-per-page slicing, "Anterior"/"Próximo" disabled at first/last page, and page clamp when the
  list shrinks — FR-007/FR-008.
- [X] T010 [P] [US2] Extend `src/testing/msw-handlers.ts` with more than 8 channels (mix of live and
  offline) using template `thumbnailUrl` (`{width}x{height}`) to support the ordering/pagination test
  fixtures.

### Implementation for User Story 2

- [X] T011 [P] [US2] Update `src/app/features/hub/hub.store.ts` so the `trayChannels` computed sorts
  live-first with stable relative order (main still excluded) — FR-006, per data-model.md →
  `HubStore.trayChannels`.
- [X] T012 [P] [US2] Update `src/app/shared/util/thumbnail.pipe.ts` to substitute `{width}`→160 and
  `{height}`→90 (optional width/height params with these defaults) while preserving placeholder and
  protocol checks — FR-010, per data-model.md → Thumbnail resolution.
- [X] T013 [P] [US2] Update `src/app/features/hub/channel-tray/channel-tray.component.ts` to add a
  `pageIndex` signal, a `visibleChannels` computed (slice of 8), and "Anterior"/"Próximo" buttons
  disabled at the boundaries with page clamp on list shrink — FR-007/FR-008, per data-model.md →
  `ChannelTrayComponent.pageIndex`/`pageSize`/`totalPages`.

**Checkpoint**: US1 + US2 funcionais e testáveis isoladamente.

---

## Phase 4: User Story 3 - Chat ocupando toda a altura disponível (Priority: P2)

**Goal**: Chat preenche 100% da altura disponível abaixo do cabeçalho, sem invadi-lo e sem transbordar
a página (FR-011/FR-012).

**Independent Test**: Com transmissão ao vivo selecionada, o painel de chat ocupa 100% da altura abaixo
do cabeçalho, sem invadi-lo e sem rolagem vertical.

### Tests for User Story 3 ⚠️

> **NOTE: write FIRST, ensure they FAIL before implementation**

- [X] T014 [US3] Update `src/app/features/hub/live-chat/live-chat.component.spec.ts` to assert the chat
  panel fills the available height without overflow (FR-011/FR-012).

### Implementation for User Story 3

- [X] T015 [US3] Update `src/app/features/hub/live-chat/live-chat.component.ts` so `.live-chat` and the
  iframe fill 100% of the host height, removing the `min-height: 480px` overflow so the chat never
  exceeds the page or invades the header — FR-011/FR-012, per data-model.md → Layout/Chat
  (`calc(100vh - 64px)` below header).

**Checkpoint**: Todas as histórias funcionais e testáveis isoladamente.

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Validação final e consistência de documentação.

- [X] T016 [P] Run full validation from [quickstart.md](./quickstart.md): `npm test`, `npm run lint`,
  `npm run format:check`, and manually verify the three US acceptance scenarios (no scroll + single
  header, tray ordering/pagination, chat fills height).
- [X] T017 [P] Review [contracts/ui-contracts.md](./contracts/ui-contracts.md) and
  [data-model.md](./data-model.md) for drift against the implemented behavior and update any
  discrepancy.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **US1 (Phase 2)**: depende apenas do Setup. **Não há fase "Foundational" separada** — a SPA Angular
  22 já está inicializada e não há infraestrutura compartilhada nova a construir.
- **US2 (Phase 3)**: depende apenas do Setup; é independente da US1 (arquivos distintos).
- **US3 (Phase 4)**: depende da US1 (o chat precisa da grade de altura fixa/consolidada estabelecida
  em T006); não depende da US2.
- **Polish (Phase 5)**: depende de US1+US2+US3 concluídas.

### User Story Dependencies

- **US1 (P1)**: inicia após Setup — sem dependência de outras histórias.
- **US2 (P2)**: inicia após Setup — paralelizável com US1.
- **US3 (P2)**: inicia após US1 — integra a grade de altura fixa da US1.

### Within Each User Story

- Testes (marcados ⚠️) escritos primeiro e **falham** antes da implementação (Constituição III).
- Implementação após os testes, na ordem dos IDs.

### Parallel Opportunities

- T002/T003 (testes US1) em paralelo; T004/T005/T006 (implementação US1, arquivos distintos) em paralelo.
- T007/T008/T009/T010 (testes US2) em paralelo; T011/T012/T013 (implementação US2, arquivos distintos)
  em paralelo.
- US1 e US2 podem ser implementadas em paralelo por membros diferentes.
- T016/T017 (polish) em paralelo.

---

## Parallel Example: User Story 2

```bash
# Testes de US2 juntos:
Task: "hub.store.spec.ts — live-first ordering (FR-006)"
Task: "thumbnail.pipe.spec.ts — 160×90 substitution (FR-010)"
Task: "channel-tray.component.spec.ts — pagination + disabled + clamp (FR-007/FR-008)"
Task: "msw-handlers.ts — >8 channels with template thumbnails"

# Implementação de US2 juntos (arquivos distintos):
Task: "hub.store.ts — sort trayChannels live-first"
Task: "thumbnail.pipe.ts — resolve {width}/{height} → 160×90"
Task: "channel-tray.component.ts — pageIndex + visibleChannels + Anterior/Próximo"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Setup).
2. Complete Phase 2 (US1): testes T002/T003 → implementação T004/T005/T006.
3. **STOP and VALIDATE** US1 isoladamente (sem rolagem + cabeçalho único).
4. Deploy/demo se pronto.

### Incremental Delivery

1. Setup → base pronta.
2. US1 → testar isoladamente → deploy/demo (MVP).
3. US2 → testar isoladamente → deploy/demo (tray ordenado + paginado).
4. US3 → testar isoladamente → deploy/demo (chat 100% altura).
5. Cada história agrega valor sem quebrar as anteriores.

### Parallel Team Strategy

- Desenvolvedor A: US1; Desenvolvedor B: US2 (em paralelo); após US1, Desenvolvedor C: US3.

---

## Notes

- [P] = arquivos diferentes, sem dependência entre si.
- [Story] mapeia a tarefa à história para rastreabilidade (Constituição I).
- Nomes de classes/arquivos em inglês; rótulos "Anterior"/"Próximo" e mensagens em pt-BR
  (Constituição VII).
- Commits no formato `tipo(escopo) [requisito]: descrição` com o identificador FR correspondente.
- Citações a `data-model.md` nos campos restritos (ordenação, `pageSize=8`/clamp, thumbnail 160×90)
  são a fonte canônica — não duplique a regra na descrição, apenas referencie.
