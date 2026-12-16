# Tasks: Overlay das Streams (Overlay e OverLayer)

**Input**: Design documents from `/specs/005-stream-overlay/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Incluídas como **obrigatórias** — a Constituição do projeto (Princípio III) exige teste
unitário para toda regra de negócio e teste de componente para o comportamento de UI.

**Organization**: Tasks agrupadas por user story para permitir implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependência de tarefas incompletas)
- **[Story]**: A qual user story a tarefa pertence (US1, US2, …)
- Caminhos de arquivo exatos na descrição

## Path Conventions

- **Single project (SPA Angular)**: `src/` na raiz do repositório.
- Sem mudança em `server/` nesta feature (ver plan.md).

---

## Phase 1: Setup & Baseline

**Purpose**: Confirmar o baseline e preparar fixtures antes de qualquer refatoração.

- [X] T001 Confirmar baseline: rodar `npm test` (raiz) e `cd server && npm test`; registrar qualquer falha pré-existente antes das mudanças (portão de entrada).
- [X] T002 [P] Adicionar fixture de chat para `gaules` (`availability: 'available'`) em `src/testing/msw-handlers.ts`, de modo que os três canais ao vivo (shroud, gaules, ninja) tenham fixture de chat para os testes multi-chat.

**Checkpoint**: baseline verde e fixtures prontas.

---

## Phase 2: Foundational — "Stream em foco" no `HubStore`

**Purpose**: Núcleo compartilhado (engine) que US3, US5 e US6 consomem. **Nenhuma** história de UI pode
avançar sem ele.

**⚠️ CRITICAL**: concluir esta fase antes de qualquer user story.

- [X] T003 Adicionar estado `activeStreamLogin` (`signal<string | null>`, default `null`) + readonly e computed `activeLogin = activeStreamLogin ?? mainChannelLogin` em `src/app/features/hub/hub.store.ts` (data-model.md §2 `activeStreamLogin`).
- [X] T004 Refatorar `effectiveMuted(login, role)` → `effectiveMuted(login)` = `mutedOverrides.get(login) ?? (login !== activeLogin)` em `src/app/features/hub/hub.store.ts` (data-model.md §2 `effectiveMuted`).
- [X] T005 Refatorar `toggleMute(login)` para `next = !effectiveMuted(login)` e remover `roleFor` caso fique sem uso em `src/app/features/hub/hub.store.ts` (data-model.md §2).
- [X] T006 Adicionar `focusStream(login)` (no-op salvo se `login` for secundária em exibição) e `resetFocus()` (`activeStreamLogin ← null`) em `src/app/features/hub/hub.store.ts` (data-model.md §2).
- [X] T007 Substituir `chatState` único por `chatStates: Map<login, ChatState>`; adicionar `syncChats()`, `loadChat(login)` e `retryChat(login)` por login; expor `displayedLiveChannels` e `activeChatLogin` (remover `chatChannel`/`chatAvailability`/`chatError` de principal única) em `src/app/features/hub/hub.store.ts` (data-model.md §3 `chatStates`).
- [X] T008 Atualizar `mainMuted` para o mudo por foco (`effectiveMuted(main.login)`) em `src/app/features/hub/hub.store.ts` (data-model.md §2).
- [X] T009 Atualizar `swapWithMain`, `applyLatestPromotion`, `selectInitialMain` e `applyReconciliation` para resetar `activeStreamLogin ← null` e chamar `syncChats()` (substituindo `syncChat()`) em `src/app/features/hub/hub.store.ts` (data-model.md §4).
- [X] T010 Adicionar/atualizar testes unitários em `src/app/features/hub/hub.store.spec.ts` para: mudo por foco (`effectiveMuted`), `focusStream`/`resetFocus`, precedência do override em `toggleMute`, `syncChats` por stream, e reset de foco após troca/promote.

**Checkpoint**: engine pronta — o store compila e os testes do store passam; histórias de UI podem começar.

---

## Phase 3: User Story 1 — Header "Nome - Espectadores" (Priority: P1) 🎯 MVP

**Goal**: Cada stream exibe no header apenas `Nome - Espectadores` (ex.: "Nasa - 356"), sem categoria.

**Independent Test**: Com o hub aberto, cada stream mostra o header "Nome - Espectadores"; espectadores
indisponíveis mostram "—" sem quebrar o layout.

### Implementation for User Story 1

- [X] T011 [US1] Alterar `headerText` para `${displayName} - ${viewerCount ?? '—'}` (remover `category`) em `src/app/features/hub/stream-overlay/stream-overlay.component.ts` (data-model.md §1 `headerText`).
- [X] T012 [P] [US1] Atualizar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts` para esperar o header "Nome - Espectadores" (sem categoria) e "—" para espectadores ausentes.

**Checkpoint**: US1 funcional e testável isoladamente.

---

## Phase 4: User Story 2 — Reprodução automática ao ficar pronto (Priority: P1)

**Goal**: Cada player inicia a reprodução sozinho ao ficar pronto, sem clique (principal com som,
secundárias mudas).

**Independent Test**: Abrir o hub sem clicar e observar cada player iniciar a reprodução sozinho.

### Implementation for User Story 2

- [X] T013 [US2] Confirmar/registrar teste em `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts` de que o player é criado com `autoplay: true` e que `setMuted`/`setQuality` são aplicados somente após `Twitch.Player.READY` (FR-006/FR-007).

**Checkpoint**: US2 validada (comportamento já existente, agora coberto por teste).

---

## Phase 5: User Story 3 — Chat e áudio acompanham o stream em foco (Priority: P1)

**Goal**: Os 3 chats ficam carregados; por padrão só o da principal é visível. Hover numa secundária
muta as outras, desmuta a sob o cursor, exibe/foca o chat dela; mouseout reverte para a principal.

**Independent Test**: Com as 3 lives, passar o mouse sobre uma secundária e ver áudio/chat/foco migrarem
para ela; retirar o mouse e ver tudo voltar à principal.

### Implementation for User Story 3

- [X] T014 [US3] Adicionar outputs `focusHover`/`focusLeave` emitidos no `mouseenter`/`mouseleave` do host em `src/app/features/hub/stream-overlay/stream-overlay.component.ts` (relevantes apenas para `role === 'secondary'`).
- [X] T015 [US3] Reescrever `src/app/features/hub/live-chat/live-chat.component.ts` para renderizar um iframe de chat por canal com `availability === 'available'`, exibir apenas o canal `activeLogin` e focar o iframe ativo (inputs: `channels`, `activeLogin`, `chatStates`; output: `retry(login)`).
- [X] T016 [US3] Atualizar `src/app/features/hub/secondary-streams/secondary-streams.component.ts` para repassar `muted` (efetivo por foco) e encaminhar `focusHover`/`focusLeave`.
- [X] T017 [US3] Atualizar `src/app/features/hub/main-stream/main-stream.component.ts` para repassar `muted` (efetivo por foco); hover sobre a principal permanece no-op.
- [X] T018 [US3] Atualizar `src/app/features/hub/hub.page.ts` para conectar `focusHover`/`focusLeave` → `focusStream`/`resetFocus` e passar `channels`/`activeLogin`/`chatStates` ao `app-live-chat`.
- [X] T019 [P] [US3] Adicionar/atualizar `src/app/features/hub/live-chat/live-chat.component.spec.ts` para: renderiza iframe por canal disponível; exibe apenas o ativo; foca o ativo.
- [X] T020 [P] [US3] Adicionar/atualizar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts` para a emissão de `focusHover`/`focusLeave`.

**Checkpoint**: US3 funcional e testável isoladamente (o comportamento central da feature).

---

## Phase 6: User Story 4 — Ativar/desativar a OverLayer (Priority: P1)

**Goal**: OverLayer por stream bloqueia/libera cliques no player (já implementado; sem mudança funcional).

**Independent Test**: Com a OverLayer ativa, clicar na área de vídeo não atinge o player; desativar
libera o clique apenas naquela stream.

### Implementation for User Story 4

- [X] T021 [US4] Verificar que o comportamento de OverLayer (toggle e independência por stream) permanece intacto após as mudanças; rodar os casos existentes de `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts` e `src/app/features/hub/hub.store.spec.ts` (sem mudança de código esperada).

**Checkpoint**: US4 validada.

---

## Phase 7: User Story 5 — Toggle Mute por stream (Priority: P2)

**Goal**: O botão de mudo liga/desliga o som de cada stream; o override manual vence o default por foco.

**Independent Test**: Mutar uma stream e passar o mouse sobre outra → o override manual é respeitado;
mudança de som não recarrega o player.

### Implementation for User Story 5

- [X] T022 [US5] Verificar/adicionar teste em `src/app/features/hub/hub.store.spec.ts` de que o override manual de `toggleMute` vence o default por foco (mutado-em-foco continua mutado; desmutado-fora-de-foco continua com som) (data-model.md §2, FR-018/FR-019).

**Checkpoint**: US5 validada (a regra de precedência já reside em T004/T005/T010).

---

## Phase 8: User Story 6 — Tornar uma secundária a principal (Priority: P2)

**Goal**: Trocar uma secundária com a principal sem recarregar, preservando a outra secundária; o foco e
o chat visível seguem a nova principal.

**Independent Test**: Acionar "Tornar Principal" numa secundária e ver a troca sem recarregar, com a
outra secundária reproduzindo ininterruptamente e o chat seguindo a nova principal.

### Implementation for User Story 6

- [X] T023 [US6] Verificar/adicionar teste em `src/app/features/hub/hub.store.spec.ts` de que `swapWithMain` reseta `activeStreamLogin` e o `activeChatLogin` passa a ser a nova principal (FR-022/FR-024), preservando a outra secundária (FR-023).

**Checkpoint**: US6 validada (o reset de foco já reside em T009).

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Fechamento, validação end-to-end e higiene.

- [X] T024 [P] Rodar a validação do `specs/005-stream-overlay/quickstart.md` (cenários US1–US6) e corrigir desvios.
- [X] T025 [P] Rodar `npm run lint` e `npm run format:check` e corrigir achados.
- [X] T026 Rodar `npm test` (raiz) e `cd server && npm test`; garantir suítes verdes antes de concluir.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — inicia imediatamente.
- **Foundational (Phase 2)**: depende de Setup — **bloqueia** todas as user stories.
- **User Stories (Phases 3–8)**: dependem de Foundational.
  - US1 (Phase 3) e US2 (Phase 4): independentes entre si e do restante.
  - US3 (Phase 5): depende de Foundational (engine).
  - US4 (Phase 6), US5 (Phase 7), US6 (Phase 8): dependem de Foundational; US5/US6 validam a semântica
    de mudo/troca já estabelecida na engine.
- **Polish (Phase 9)**: depende de todas as stories desejadas.

### User Story Dependencies

- **US1 (P1)**: após Foundational; sem dependência de outras stories.
- **US2 (P1)**: após Foundational; sem dependência de outras stories.
- **US3 (P1)**: após Foundational; consome `activeStreamLogin`/`effectiveMuted`/`chatStates`.
- **US4 (P1)**: após Foundational; independente (sem mudança funcional).
- **US5 (P2)**: após Foundational (e após T004/T005); valida a precedência do override.
- **US6 (P2)**: após Foundational (e após T009); valida o reset de foco na troca.

### Within Each User Story

- Testes de store antes/misto da implementação (engine primeiro).
- Mudanças de store antes das mudanças de componente que as consomem.
- Implementação de componente antes do teste de componente correspondente.

### Parallel Opportunities

- T002 (fixture) é independente do restante.
- US1 e US2 podem rodar em paralelo após Foundational.
- T012 e T013 (testes de componente do overlay) tocam o mesmo `.spec.ts` — sequencial.
- T019 (live-chat spec) e T020 (overlay spec) são arquivos diferentes — podem rodar em paralelo.
- T024, T025 são independentes entre si.

---

## Parallel Example: User Story 3

```bash
# Após a engine (Phase 2), lançar os testes de componente de US3 juntos:
Task: "Adicionar/atualizar live-chat.component.spec.ts (renderiza/ativa/foco)"
Task: "Adicionar/atualizar stream-overlay.component.spec.ts (focusHover/focusLeave)"

# Implementação de componentes (arquivos distintos, após os contratos definidos):
Task: "Reescrever live-chat.component.ts (multi-chat)"
Task: "Adicionar focusHover/focusLeave em stream-overlay.component.ts"
```

---

## Implementation Strategy

### MVP First (US1 isolado)

1. Concluir Phase 1 (Setup) e Phase 2 (Foundational).
2. Concluir Phase 3 (US1) e **parar/validar** o header "Nome - Espectadores".

> Nota: US1 é o menor incremento, mas o valor central da feature está em **US3** (chat/áudio por foco).
> Recomenda-se entregar US1+US2+US3 como o "MVP de valor".

### Incremental Delivery

1. Setup + Foundational → engine pronta.
2. US1 → validar header.
3. US2 → validar autoplay.
4. US3 → validar chat/áudio por foco (núcleo).
5. US4/US5/US6 → validar controles existentes e precedências.
6. Polish → quickstart + lint + suítes verdes.

### Parallel Team Strategy

- Após Foundational: um dev em US3 (núcleo) enquanto outro cobre US1+US2 e um terceiro valida US4/US5/US6.
- US3 é a trilha crítica; US5/US6 dependem da engine (Foundational), não de US3 em si.

---

## Notes

- `[P]` = arquivos diferentes, sem dependências.
- `[Story]` mapeia a tarefa à user story para rastreabilidade (Constituição I).
- Citações `data-model.md §N <campo>` apontam a definição canônica do campo (evitar duplicar constraints).
- Commitar após cada tarefa ou grupo lógico (formato `tipo(escopo) [req]`, Constituição VII).
- Parar em qualquer checkpoint para validar a história isoladamente.
