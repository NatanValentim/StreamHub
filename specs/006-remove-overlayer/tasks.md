# Tasks: Remoção da OverLayer e do Botão Ativar/Desativar OverLayer

**Input**: Design documents from `/specs/006-remove-overlayer/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Incluídas como tarefas de **atualização** (remoção) — a suíte existente referencia a OverLayer e
precisa ser ajustada junto com o código (Constituição III). Não há escrita de testes novos (feature é
remoção).

**Organization**: Tasks agrupadas por user story para permitir implementação/teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: Qual user story a tarefa pertence (US1, US2)
- Caminhos de arquivo exatos nas descrições

## Path Conventions

- Projeto único (SPA Angular): `src/` na raiz do repositório (ver `plan.md`).
- Nenhum delta em `server/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirmar a linha de base antes da remoção (projeto já existe; nenhuma inicialização nova).

- [X] T001 Executar `npm test` e confirmar que a suíte está verde antes da remoção (sem alterações de arquivo; linha de base para o diff)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Remover o estado de OverLayer do `HubStore` — a fonte única de verdade. Bloqueia US1/US2, que
referenciam esse estado.

**⚠️ CRITICAL**: Nenhuma tarefa de user story começa antes desta fase.

- [X] T002 Remover de `src/app/features/hub/hub.store.ts` o estado e as operações de OverLayer: `overlayDisabledState`/`overlayDisabled`, o derivado `mainOverlayActive`, e os métodos `overlayActive(login)` e `toggleOverlay(login)` (ver `data-model.md` §1)
- [X] T003 Atualizar `src/app/features/hub/hub.store.spec.ts` removendo os testes de OverLayer (`overlayActive`/`toggleOverlay`/`overlayDisabled`/`mainOverlayActive`)

**Checkpoint**: estado de OverLayer removido do store — US1 e US2 podem começar.

---

## Phase 3: User Story 1 - Interação direta com qualquer live (Priority: P1) 🎯 MVP

**Goal**: Remover a camada que bloqueia cliques (`overlayActive`/`.stream-overlay-layer`), de modo que o
clique do espectador alcance diretamente o player.

**Independent Test**: Com uma stream em exibição, clicar na área de vídeo → o player responde (play/pause),
sem etapa de "liberação". (A camada não existe mais; o botão de OverLayer pode ainda estar presente nesta
fase, órfão, mas sem efeito.)

### Implementation for User Story 1

- [X] T004 [US1] Remover de `src/app/features/hub/stream-overlay/stream-overlay.component.ts`: o elemento `.stream-overlay-layer` (template), o input `overlayActive`, o computed `effectiveOverlayActive` e o CSS da camada (`.stream-overlay-layer` / `.is-active`)
- [X] T005 [P] [US1] Remover de `src/app/features/hub/main-stream/main-stream.component.ts` o input `overlayActive` e o binding `[overlayActive]="overlayActive()"`
- [X] T006 [P] [US1] Remover de `src/app/features/hub/secondary-streams/secondary-streams.component.ts` o input `overlayDisabled`, o método `overlayActiveFor(channel)` e o binding `[overlayActive]="overlayActiveFor(channel)"`
- [X] T007 [P] [US1] Remover de `src/app/features/hub/hub.page.ts` os bindings `[overlayActive]="hubStore.mainOverlayActive()"` e `[overlayDisabled]="hubStore.overlayDisabled()"`
- [X] T008 [US1] Atualizar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts` removendo os testes da camada ("renders an active click-blocking layer…", "releases the click layer…", "covers only the video area…")
- [X] T009 [P] [US1] Atualizar `src/app/features/hub/main-stream/main-stream.component.spec.ts`, `secondary-streams.component.spec.ts` e `hub.page.spec.ts` removendo referências a `overlayActive`/`overlayDisabled`

**Checkpoint**: a camada de bloqueio de cliques não existe; cliques alcançam o player. O botão (US2) pode
ainda estar presente nesta fase.

---

## Phase 4: User Story 2 - Header sem o controle de OverLayer (Priority: P1)

**Goal**: Remover o botão "Ativar/Desativar OverLayer" e o output `toggleOverlay`, deixando o header apenas
com os controles restantes (mudo; e "Tornar Principal" nas secundárias).

**Independent Test**: Em cada stream, o header não exibe o botão "Ativar/Desativar OverLayer"; o principal
tem 1 botão (mudo) e a secundária tem 2 (mudo + "Tornar Principal").

### Implementation for User Story 2

- [X] T010 [US2] Remover de `src/app/features/hub/stream-overlay/stream-overlay.component.ts`: o botão "Ativar/Desativar OverLayer" (template), o output `toggleOverlay` e o computed `overlayIcon`
- [X] T011 [P] [US2] Remover de `src/app/features/hub/main-stream/main-stream.component.ts` o output `toggleOverlay` e o binding `(toggleOverlay)="toggleOverlay.emit()"`
- [X] T012 [P] [US2] Remover de `src/app/features/hub/secondary-streams/secondary-streams.component.ts` o output `toggleOverlay` e o binding `(toggleOverlay)="toggleOverlay.emit(channel.login)"`
- [X] T013 [P] [US2] Remover de `src/app/features/hub/hub.page.ts` o método `onToggleOverlayMain()` e os bindings `(toggleOverlay)="onToggleOverlayMain()"` e `(toggleOverlay)="hubStore.toggleOverlay($event)"`
- [X] T014 [US2] Atualizar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts`: contagem de botões (main = 1, secondary = 2) e remoção do teste "emits toggleOverlay when the overlay button is clicked"
- [X] T015 [P] [US2] Atualizar `src/app/features/hub/main-stream/main-stream.component.spec.ts`, `secondary-streams.component.spec.ts` e `hub.page.spec.ts` removendo referências a `toggleOverlay`/`onToggleOverlayMain`

**Checkpoint**: header sem o controle de OverLayer; apenas mudo (+ "Tornar Principal" nas secundárias).

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Validação final da remoção.

- [X] T016 Executar `npm test` e confirmar a suíte completa verde (sem casos de OverLayer)
- [X] T017 Executar a validação de `specs/006-remove-overlayer/quickstart.md` (US1: clique direto no player; US2: header sem o botão) e corrigir desvios

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **Foundational (Phase 2)**: depende de Setup — BLOQUEIA US1/US2.
- **US1 (Phase 3)** e **US2 (Phase 4)**: dependem de Foundational; US2 depende de US1 (ambos editam os
  mesmos arquivos de componente/page — o botão e a camada vivem no mesmo `StreamOverlayComponent`).
- **Polish (Phase 5)**: depende de US1 + US2.

### User Story Dependencies

- **US1 (P1)**: após Foundational; independente no critério de aceitação (clique direto no player).
- **US2 (P1)**: após US1 (mesmos arquivos); independente no critério de aceitação (header sem o botão).

### Within Each User Story

- Arquivos diferentes marcados `[P]` podem ser editados em paralelo.
- Atualizar o spec (`*.spec.ts`) junto do arquivo-fonte correspondente para manter a suíte coerente.
- O build só volta a compilar depois que todos os edits da fase (fonte + wiring + spec) aterrissarem.

### Parallel Opportunities

- Na US1: T005, T006, T007 são arquivos diferentes → paralelo (T004 define a remoção do input na fonte).
- Na US2: T011, T012, T013 são arquivos diferentes → paralelo.
- Specs: T009 e T015 agrupam três arquivos distintos que podem ser editados em paralelo.

---

## Parallel Example: User Story 1

```bash
# Após T002/T003 (Foundational) e T004 (fonte do overlay):
Task: "Remover de main-stream.component.ts o input overlayActive e o binding [overlayActive]"
Task: "Remover de secondary-streams.component.ts o input overlayDisabled, overlayActiveFor e [overlayActive]"
Task: "Remover de hub.page.ts os bindings [overlayActive] e [overlayDisabled]"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 (Setup) → linha de base verde.
2. Phase 2 (Foundational) → estado de OverLayer removido do store.
3. Phase 3 (US1) → camada removida; cliques alcançam o player.
4. **STOP and VALIDATE**: testar US1 (clique direto no vídeo).
5. (O botão pode ficar órfão nesta fase; é removido em US2.)

### Incremental Delivery

1. Setup + Foundational → estado limpo no store.
2. US1 → camada removida (interação direta).
3. US2 → botão removido (header limpo).
4. Polish → `npm test` verde + quickstart validado.

### Parallel Team Strategy

- Dev A: US1 (componentes + specs).
- Dev B: aguarda US1 e faz US2 (mesmos arquivos, sequencial).
- Ao final, um único `npm test` valida a remoção completa.

---

## Notes

- [P] = arquivos diferentes, sem dependência.
- [Story] mapeia a tarefa ao user story para rastreabilidade.
- US1 e US2 compartilham arquivos (`stream-overlay.component.ts`, `hub.page.ts`, etc.), portanto a execução
  é sequencial entre as fases, apesar dos critérios de aceitação independentes.
- Commit após cada fase (ou grupo lógico), no formato `tipo(escopo) [req]` (Constituição VII).
- A remoção é 100% frontend; nenhum arquivo em `server/` é tocado.
