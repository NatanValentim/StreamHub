---
description: "Task list for Hub de Streams (SPA Angular 22)"
---

# Tasks: Hub de Streams (Multistream Interativo da Twitch)

**Input**: Design documents from `/specs/001-stream-hub/`

**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅

**Tests**: Included — the plan and constitution (Princípio III) require unit tests for every business rule (stores) and interceptors, plus component tests for critical `@if`/`@for` states.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1..US6)
- Paths follow the structure defined in `plan.md` (single SPA project, all code under `src/`)

## Path Conventions

- Single SPA project: all source under `src/`, project config at repository root.
- Test files colocated as `*.spec.ts` next to the unit under test.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and base structure

- [X] T001 Initialize Angular 22 SPA project at repository root (standalone APIs, `ng new` scaffolding; no NgModules) with dependencies from `plan.md`
- [X] T002 Configure Jest (`jest.config.ts`, `jest-preset-angular`, `tsconfig.spec.json`) and `test`/`test:watch`/`test:coverage` npm scripts per `quickstart.md`
- [X] T003 [P] Create source directory skeleton under `src/` matching `plan.md` (`app/core`, `app/data`, `app/domain`, `app/features`, `app/shared`, `src/styles`, `src/testing`)
- [X] T004 [P] Create Material sci-fi theme (`src/styles/_theme.scss`, `src/styles/_typography.scss`) with tokens: primary `#6C3BF4`, secondary `#2F6FEB`, tertiary `#17C3B2`, dark surfaces `#0E1020` (R6)
- [X] T005 [P] Configure ESLint/Prettier for the project (root config)
- [X] T006 Configure environment `API_BASE_URL` and `REFRESH_INTERVAL_MS` (default `120000`) plumbing in `src/app/core/config/app-config.ts` and environment files

**Checkpoint**: Project builds, `npm test` runs (empty suite), theme tokens available.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure required before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T007 [P] Define domain models/union types in `src/app/domain/models/` (`LiveStatus`, `TrayState`, `ChatAvailability`, `RefreshTrigger`, `ErrorSeverity`, `Session`, `Channel`, `StreamSlot`, `ChatState`) per `data-model.md`
- [X] T008 [P] Implement normalized `AppError` type in `src/app/core/errors/app-error.ts` (`code`, `message` pt-BR, `severity`, `retriable`, `httpStatus`)
- [X] T009 [P] Create ProductAPI DTO mappers in `src/app/domain/mappers/` (SessionDto→Session, FollowingDto/ChannelDto→Channel[], LiveStatusDto, ChatInfoDto) per `contracts/product-api.md`
- [X] T010 [P] Implement `NotificationService` (`src/app/core/http/notification.service.ts`) — snackbar/dialog feedback, messages in pt-BR
- [X] T011 Implement `errorInterceptor` (`src/app/core/http/error.interceptor.ts`) — normalize `HttpErrorResponse`/ProblemDetails → `AppError`, trigger notification (R4)
- [X] T012 [P] Write `error.interceptor.spec.ts` (ProblemDetails 400/401/403/404/429/5xx → pt-BR `AppError` mapping)
- [X] T013 Implement `retryInterceptor` (`src/app/core/http/retry.interceptor.ts`) — retry only `429`/timeout(status 0) with exponential backoff 3 tries (~300→600→1200ms + jitter) (R4/FR-010/CE06)
- [X] T014 [P] Write `retry.interceptor.spec.ts` (retries 429/timeout, gives up after 3, no retry on 401)
- [X] T015 Implement `authInterceptor` (`src/app/core/auth/auth.interceptor.ts`) — attach `Authorization: Bearer`; on `401` logout+redirect `/login` (FR-003/CE07)
- [X] T016 [P] Write `auth.interceptor.spec.ts` (attaches token; 401 → logout + redirect)
- [X] T017 [P] Implement `AuthStore` (`src/app/core/auth/auth.store.ts`) with `session` signal, `isAuthenticated` computed, `login()`/`logout()` (R3); token persistence in `sessionStorage` (R10)
- [X] T018 Implement `authGuard` (`src/app/core/auth/auth.guard.ts`) — `CanActivateFn`, redirect to `/login` when unauthenticated (FR-002)
- [X] T019 [P] Write `auth.guard.spec.ts` (blocks unauthenticated → `/login`; allows authenticated)
- [X] T020 Implement `AuthClient` (`src/app/data/auth.client.ts`) for `POST /auth/login` and `GET /auth/session`
- [X] T021 [P] Write `auth.client.spec.ts` using `HttpTestingController` against contract URLs
- [X] T022 Implement `FollowingClient` (`src/app/data/following.client.ts`) for `GET /me/following` and `GET /channels/{login}/live`
- [X] T023 [P] Write `following.client.spec.ts` (`HttpTestingController`; maps DTOs; surfaces 429/504)
- [X] T024 Implement `ChatClient` (`src/app/data/chat.client.ts`) for `GET /channels/{login}/chat`
- [X] T025 [P] Write `chat.client.spec.ts` (`HttpTestingController`)
- [X] T026 Wire `app.config.ts` — `provideHttpClient(withFetch(), withInterceptors([authInterceptor, retryInterceptor, errorInterceptor]))`, `provideRouter`, `provideAnimations`, `provideZoneChangeDetection` (R2/R4)
- [X] T027 Create `app.routes.ts` with lazy `''` → `HubPage` (authGuard) and `'login'` → `LoginPage`, wildcard redirect (R10) and shell `app.component.ts` (toolbar + router-outlet)
- [X] T028 [P] Implement `safe-twitch-embed.pipe.ts` (`DomSanitizer.bypassSecurityTrustResourceUrl`) and `thumbnail.pipe.ts` (placeholder fallback) in `src/app/shared/util/` (R8/FR-008)
- [X] T029 [P] Implement shared UI primitives: `live-badge.component.ts` (MatChip), `status-placeholder.component.ts` (offline/indisponível), `empty-state.component.ts` in `src/app/shared/ui/`
- [X] T030 Add minimal ProductAPI mock fixtures/handlers in `src/testing/msw-handlers.ts` + `jest-setup.ts` (valid session; ≥3 channels: 2+ live w/ thumbnail, 1 offline null; empty; 429/timeout scenarios) per `quickstart.md` (R11)

**Checkpoint**: Foundation ready — interceptors, clients, stores, models, shared UI and mock data exist; user stories can now begin.

---

## Phase 3: User Story 1 - Login com a Twitch e acesso ao hub (Priority: P1) 🎯 MVP

**Goal**: Espectador autentica com a Twitch e entra no hub vendo a lista de canais seguidos.

**Independent Test**: Sem sessão → `/` redireciona `/login`; ao autenticar, entra no hub com canais seguidos visíveis; login cancelado permanece em `/login` com aviso pt-BR.

### Tests for User Story 1 ⚠️

- [X] T031 [P] [US1] Component test `src/app/features/login/login.page.spec.ts` — click "Entrar" triggers login; `AUTH_CANCELLED` keeps on `/login` with "Login cancelado. Tente novamente." (US1 c2)
- [X] T032 [P] [US1] Integration/guard test for redirect unauth → `/login` and post-login navigation to `/` (US1 c1 / FR-001/FR-002)

### Implementation for User Story 1

- [X] T033 [P] [US1] Implement `LoginPage` (`src/app/features/login/login.page.ts`) — sci-fi title, "Entrar com Twitch" primário, error message on `AUTH_CANCELLED` (R6/contracts ui)
- [X] T034 [US1] Implement `login()` flow in `AuthStore` (initiate ProductAPI login; on success store token+session and navigate `/`; capture `AUTH_CANCELLED`) (FR-001)
- [X] T035 [US1] Bootstrap session on app start in `AuthStore` (`GET /auth/session`; expired/invalid token → logout+`/login`) (FR-003/CE07)
- [X] T036 [US1] Minimal `HubPage` shell (`src/app/features/hub/hub.page.ts`) rendering toolbar + "lista de canais seguidos" placeholder area (proves US1 end-to-end home)

**Checkpoint**: User Story 1 fully functional and testable independently (MVP).

---

## Phase 4: User Story 2 - Assistir uma stream principal oficial (Priority: P1)

**Goal**: Um player principal em destaque exibe a stream do canal em foco; estado offline quando o canal sai do ar.

**Independent Test**: Com espectador autenticado e canal ao vivo, abrir o hub mostra a stream no player principal em destaque e reproduz.

### Tests for User Story 2 ⚠️

- [X] T037 [P] [US2] Component test `src/app/features/hub/main-stream/main-stream.component.spec.ts` — renders iframe embed when channel present; renders offline placeholder when `offline` (FR-011/FR-017/CE01)
- [X] T038 [P] [US2] `HubStore` test `src/app/features/hub/hub.store.spec.ts` — `mainChannel` computed selects single main; `onChannelWentOffline()` locks main from re-promotion until live again (FR-012/FR-017/CE01)

### Implementation for User Story 2

- [X] T039 [US2] Implement `HubStore` skeleton (`src/app/features/hub/hub.store.ts`) with signals `channels`, `mainChannelLogin`, `trayState`, `lastError`, `requestSeq` and computeds `mainChannel`, `hasChannels` (R3)
- [X] T040 [US2] Implement `HubStore.load()` — fetch following via `FollowingClient`, auto-select first live as main, set `trayState` (`ready`/`empty`) (FR-004/FR-012/FR-013)
- [X] T041 [US2] Implement `HubStore.onChannelWentOffline()` — set main channel offline+lock re-promotion until live (FR-017/CE01)
- [X] T042 [US2] Implement `MainStreamComponent` (`src/app/features/hub/main-stream/main-stream.component.ts`) — official Twitch player iframe (default quality), offline state via `@if` (FR-011/FR-017)
- [X] T043 [US2] Wire `HubStore` into `HubPage` (inject store, call `load()` on init) and render `MainStreamComponent` in the layout grid (R7)

**Checkpoint**: User Stories 1 AND 2 work independently (MVP of playback).

---

## Phase 5: User Story 3 - Tray de canais seguidos com selo "AO VIVO" (Priority: P2)

**Goal**: Miniaturas dos demais canais seguidos à esquerda, com selo "AO VIVO" só nos que transmitem, atualizadas periodicamente.

**Independent Test**: Autenticado com canais seguidos: miniaturas aparecem à esquerda, selo só nos live, atualizam no intervalo; tray vazio com orientação quando não segue ninguém; placeholder em thumbnail inválida.

### Tests for User Story 3 ⚠️

- [X] T044 [P] [US3] Component test `src/app/features/hub/channel-tray/channel-card.component.spec.ts` — `@if` shows badge when live, placeholder when thumbnail null (FR-006/FR-008/CE05)
- [X] T045 [P] [US3] Component test `src/app/features/hub/channel-tray/channel-tray.component.spec.ts` — `@for` renders cards; `@empty` shows guidance (FR-005/FR-009/CE03); renders loading skeleton & unavailable band (FR-010/CE06)
- [X] T046 [P] [US3] `HubStore` test — `refresh()` interval reconciles `liveStatus`/thumbnails; sets `trayState='unavailable'` on exhausted retry (FR-007/FR-010/CE06)

### Implementation for User Story 3

- [X] T047 [US3] Add computeds to `HubStore`: `trayChannels` (following ≠ main) and `refresh(trigger)` reconciling live status (FR-005/FR-007/FR-010)
- [X] T048 [US3] Implement auto-refresh `HubStore.startAutoRefresh()` using `timer(0, REFRESH_INTERVAL_MS)` and stop on destroy; set `trayState='unavailable'` on failure, `lastError` + notification (R9/FR-007/FR-010/CE06)
- [X] T049 [P] [US3] Implement `ChannelCardComponent` (`channel-tray.component.ts` sibling `channel-card.component.ts`) — signals inputs, `LiveBadgeComponent`, thumbnail placeholder, disabled for offline (FR-006/FR-008/CE02/CE05)
- [X] T050 [US3] Implement `ChannelTrayComponent` (`src/app/features/hub/channel-tray/channel-tray.component.ts`) — `@for` (with `track`) of cards, `@empty` state via `EmptyStateComponent`, loading/unavailable states, `(promote)`/`(retry)` outputs (FR-005/FR-009/FR-010)
- [X] T051 [US3] Render `ChannelTrayComponent` in `HubPage` left column and start auto-refresh on init / stop on destroy (R7/R9)

**Checkpoint**: User Stories 1–3 work independently; tray is live-updating.

---

## Phase 6: User Story 4 - Trocar a stream principal sem recarregar a página (Priority: P2)

**Goal**: Clique em miniatura de canal ao vivo promove-o a principal sem reload; canal anterior volta ao tray; última interação prevalece.

**Independent Test**: Hub com player+tray: clicar em miniatura ao vivo vira principal sem reload e devolve a anterior ao tray; cliques rápidos → última prevalece.

### Tests for User Story 4 ⚠️

- [X] T052 [P] [US4] `HubStore.promote` test `src/app/features/hub/hub.store.spec.ts` — only live promotable (FR-013); previous live returns to tray (FR-015); single main (FR-012)
- [X] T053 [P] [US4] `HubStore.promote` test — rapid successive clicks: only last (`requestSeq`) prevails, no inconsistent state (FR-016/CE08)
- [X] T054 [P] [US4] `ChannelTray`/`ChannelCard` interaction test — emitting `(promote)` on live card calls `HubStore.promote`; offline card disabled (FR-013/FR-014/CE02)

### Implementation for User Story 4

- [X] T055 [US4] Implement `HubStore.promote(candidateLogin)` — guard live + not-same (FR-013); increment `requestSeq`, apply only latest (FR-016); return previous to tray if still live (FR-015); keep single main (FR-012)
- [X] T056 [US4] Wire tray `(promote)` → `HubStore.promote` in `HubPage`/`ChannelTrayComponent`; ensure no full-page navigation (router untouched) — update is signal-driven (FR-014/SC-003)

**Checkpoint**: User Stories 1–4 work independently; live stream switching works without reload.

---

## Phase 7: User Story 5 - Duas lives secundárias abaixo da principal (Priority: P3)

**Goal**: Até duas lives secundárias mudas e em 360p abaixo da principal.

**Independent Test**: Hub aberto: até 2 secundárias aparecem abaixo da principal, mudas e em baixa qualidade; nunca mais de 2.

### Tests for User Story 5 ⚠️

- [X] T057 [P] [US5] Component test `src/app/features/hub/secondary-streams/secondary-streams.component.spec.ts` — renders ≤2 iframes, `muted` and `quality=360p` (FR-018/FR-019)
- [X] T058 [P] [US5] `HubStore` test — `assignSecondaries()` caps at 2, excludes main, picks live channels (FR-018)

### Implementation for User Story 5

- [X] T059 [US5] Implement `HubStore.assignSecondaries()` + `secondaryChannels`/`secondaryLogins` computed (≤2, live, ≠ main) (FR-018/FR-019)
- [X] T060 [US5] Implement `SecondaryStreamsComponent` (`src/app/features/hub/secondary-streams/secondary-streams.component.ts`) — `@for` up to 2 embeds muted + 360p (FR-018/FR-019)
- [X] T061 [US5] Render `SecondaryStreamsComponent` below `MainStreamComponent` in `HubPage` center column (R7)

**Checkpoint**: User Stories 1–5 work independently; multistream (3 live) available.

---

## Phase 8: User Story 6 - Chat da stream principal (Priority: P3)

**Goal**: Chat da Twitch da principal à direita do player, sempre sincronizado, painel único, estados vazio/erro.

**Independent Test**: Com principal em exibição: chat aparece à direita e acompanha a troca; canal com chat desativado → painel vazio; falha → erro + "tentar novamente".

### Tests for User Story 6 ⚠️

- [X] T062 [P] [US6] Component test `src/app/features/hub/live-chat/live-chat.component.spec.ts` — single iframe follows main channel (FR-021/FR-022/FR-023/SC-005)
- [X] T063 [P] [US6] Component test `live-chat.component.spec.ts` — `@if` empty state when `disabled/unavailable` (FR-024/CE09); error state with "tentar novamente" (FR-025/CE10); no duplicate panel on rapid switch (FR-023/CE11)

### Implementation for User Story 6

- [X] T064 [US6] Implement `HubStore` chat handling: `chat` signal pointing to `mainChannel`, reset to single `ChatState` on promotion (FR-022/FR-023)
- [X] T065 [US6] Implement `LiveChatComponent` (`src/app/features/hub/live-chat/live-chat.component.ts`) — official Twitch chat embed (single iframe, recreated not duplicated), empty state, retry error state (R8/FR-021..FR-025)
- [X] T066 [US6] Render `LiveChatComponent` in `HubPage` right column bound to `HubStore.chatChannel`/availability (R7)

**Checkpoint**: All user stories 1–6 work independently; full hub delivered.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements affecting multiple stories

- [X] T067 [P] Responsive layout verification/adjustments in `HubPage` (`BreakpointObserver` 3-col → rail → stacked; chat bottom-sheet on mobile) (R7)
- [X] T068 [P] Accessibility pass: keyboard-focusable cards, `aria-label` on "AO VIVO" badge/buttons, AA contrast, `aria-live` on loading/error (ui-contracts)
- [X] T069 Performance: lazy routes, `@for` `track` everywhere, verify SC-002/SC-003 timings (≤5s first paint of main, ≤2s switch)
- [X] T070 [P] Verify single chat panel invariant under rapid switching across full app (SC-005) and tray refresh ≥95% cycles (SC-006)
- [X] T071 Run full `npm test --coverage` gate — every business rule in `data-model.md → Regras de negócio` covered (Constituição III)
- [X] T072 Execute `quickstart.md` validation scenarios V1–V17 and fix discrepancies
- [X] T073 [P] Verify problem-details 400 handling path end-to-end (Constituição III) and pt-BR messages
- [X] T074 Code cleanup, remove dead code, ensure all source is under `src/` (Constituição I)
- [X] T075 [P] Verify tray correctness ≥95% of hub opens (SC-004) — assert badges/thumbnails match live status of followed channels on load (extends US3 tests)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Setup — **BLOCKS all user stories**.
- **User Stories (Phase 3+)**: All depend on Foundational completion.
  - US1 (P1) and US2 (P1) are the MVP core.
  - US3 (P2) depends conceptually on US1 (following list) and integrates with US2 (tray excludes main).
  - US4 (P2) depends on US2 (player) + US3 (tray) to be demonstrable.
  - US5 (P3) and US6 (P3) depend on US2 (main) and enrich the hub.
- **Polish (Phase 9)**: Depends on all targeted stories complete.

### User Story Dependencies

- **US1 (P1)**: After Foundational — independent (auth gate).
- **US2 (P1)**: After Foundational — independent (main player).
- **US3 (P2)**: After Foundational; integrates with US1 (following data) and US2 (excludes main from tray).
- **US4 (P2)**: After Foundational; integrates US2 player + US3 tray.
- **US5 (P3)**: After Foundational; integrates with US2 (positions relative to main).
- **US6 (P3)**: After Foundational; integrates with US2 (follows main channel).

### Within Each User Story

- Tests written first and failing before implementation (Constituição III).
- Store logic + its spec before component wiring.
- Core store methods before components that consume them.

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel.
- Foundational [P] tasks (models, mappers, interceptors+specs, clients+specs, shared UI) can run in parallel.
- Once Foundational completes, US1 and US2 can proceed in parallel by different developers.
- Within a story, its test tasks [P] run in parallel; independent components marked [P] run in parallel.
- US5 and US6 (P3) can be developed in parallel after US2.

---

## Parallel Example: Foundational Phase

```bash
# Parallel-capable foundations:
Task: "T007 Define domain models in src/app/domain/models/"
Task: "T008 Implement AppError in src/app/core/errors/app-error.ts"
Task: "T009 Create DTO mappers in src/app/domain/mappers/"
Task: "T010 Implement NotificationService in src/app/core/http/notification.service.ts"
Task: "T020 Implement AuthClient src/app/data/auth.client.ts"
Task: "T022 Implement FollowingClient src/app/data/following.client.ts"
Task: "T024 Implement ChatClient src/app/data/chat.client.ts"
Task: "T029 Implement shared UI primitives in src/app/shared/ui/"
```

## Parallel Example: User Story 4 Tests

```bash
Task: "T052 [US4] HubStore.promote live-only + return previous (hub.store.spec.ts)"
Task: "T053 [US4] HubStore.promote rapid clicks last-wins (hub.store.spec.ts)"
Task: "T054 [US4] ChannelCard interaction emits promote, offline disabled"
```
> Note: T052/T053 target the same spec file — coordinate or merge into one editing pass.

---

## Implementation Strategy

### MVP First (User Stories 1 + 2)

1. Complete Phase 1: Setup.
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories).
3. Complete Phase 3 (US1 login) + Phase 4 (US2 main player).
4. **STOP and VALIDATE**: login gate + main stream play independently.
5. Deploy/demo as the base MVP.

### Incremental Delivery

1. Setup + Foundational → Foundation ready.
2. US1 + US2 → MVP (authenticated playback) → validate → demo.
3. US3 (live tray) → validate V4/V5/V11/V12/V13 → demo.
4. US4 (switch main) → validate V6/V7 → demo.
5. US5 (secondary) → validate V8 → demo.
6. US6 (chat) → validate V9/V10/V16/V17 → demo.
7. Polish → full quickstart V1–V17 + coverage gate.

### Parallel Team Strategy

1. Team completes Setup + Foundational together.
2. Once Foundational done:
   - Dev A: US1 (login/auth end-to-end).
   - Dev B: US2 (main player + HubStore skeleton).
3. Thereafter: Dev A → US3, Dev C → US4; then US5 (Dev B) and US6 (Dev C) in parallel.

---

## Notes

- [P] tasks = different files, no dependencies.
- [Story] label maps each task to a user story for traceability.
- Every business rule in `data-model.md → Regras de negócio` must have a failing-then-passing test.
- Run tests first; implement to green; commit per task/logical group.
- Stop at any checkpoint to validate a story independently against `quickstart.md`.
- All source code stays under `src/` (Constituição I); root files are project config only.
