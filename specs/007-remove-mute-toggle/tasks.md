# Tasks: Remoção do Botão e da Funcionalidade de Ativar/Desativar Som e Correção dos Ícones

**Input**: Design documents from `/specs/007-remove-mute-toggle/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: Incluídos (não opcionais nesta feature) porque a Constituição III exige teste unitário para regra
de negócio (`effectiveMuted`) e porque os testes existentes referenciam `toggleMute`/`mutedOverrides` e
precisam ser atualizados junto com a remoção.

**Organization**: Tasks agrupadas por user story para permitir implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos distintos, sem dependência)
- **[Story]**: qual user story a task atende (US1, US2, US3)
- Incluir caminhos exatos dos arquivos nas descrições.

## Path Conventions

- Projeto **single project (SPA Angular)** — código front em `src/`, conforme `plan.md`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Ponto de partida — sem infraestrutura nova (feature de remoção).

- [X] T001 Rodar `npm test` e confirmar a suíte verde antes das alterações; confirmar que nenhuma dependência npm nova é necessária (Constituição IV).

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Regra de negócio de mudo — removida a sobrescrição manual e derivada só do foco. Bloqueia as
user stories.

**⚠️ CRITICAL**: Nenhuma user story começa antes desta fase.

- [X] T002 Remover o estado e a operação de mudo manual no `HubStore` em `src/app/features/hub/hub.store.ts`: excluir `mutedOverridesState`, o readonly `mutedOverrides` e `toggleMute(login)`; simplificar `effectiveMuted(login)` para `login !== this.activeLogin()` (derivação em `data-model.md` §1); manter `mainMuted`, `mutedLogins`, `activeLogin`, `focusStream`, `resetFocus` (FR-002/FR-004).
- [X] T003 Atualizar `src/app/features/hub/hub.store.spec.ts`: remover os casos de `toggleMute`/`mutedOverrides`; adicionar casos que asseguram `effectiveMuted(login)` === `login !== activeLogin()` para principal e secundária (FR-004, Constituição III).

**Checkpoint**: fundação pronta — a regra de mudo deriva somente do foco; user stories podem começar.

---

## Phase 3: User Story 1 - Header sem o controle de som (Priority: P1) 🎯 MVP

**Goal**: O header de nenhuma stream exibe o botão "Ativar/Desativar som"; a principal mostra só o título e
a secundária mostra título + "Tornar principal".

**Independent Test**: Em cada stream, o header não tem controle de som — verificável isoladamente por inspeção
do template/contagem de botões.

### Implementation for User Story 1

- [X] T004 [P] [US1] Remover em `src/app/features/hub/stream-overlay/stream-overlay.component.ts`: o `mat-icon-button` "Ativar/Desativar som" (tooltip + `<mat-icon>{{ muteIcon() }}</mat-icon>`), o output `toggleMute` e o computed `muteIcon`; manter o input `muted`, o computed `effectiveMuted` e o botão "Tornar principal" (`swap_horiz`) (FR-001/FR-003).
- [X] T005 [P] [US1] Remover em `src/app/features/hub/main-stream/main-stream.component.ts`: o output `toggleMute` e o binding `(toggleMute)="toggleMute.emit()"`; manter o input `muted` (FR-001).
- [X] T006 [P] [US1] Remover em `src/app/features/hub/secondary-streams/secondary-streams.component.ts`: o output `toggleMute` e o binding `(toggleMute)="toggleMute.emit(channel.login)"`; manter `mutedLogins`/`mutedFor` (FR-001).
- [X] T007 [US1] Remover em `src/app/features/hub/hub.page.ts`: os bindings `(toggleMute)="onToggleMuteMain()"` (main) e `(toggleMute)="hubStore.toggleMute($event)"` (secondary) e o método `onToggleMuteMain()`; manter `[muted]`/`[mutedLogins]` (depende de T004–T006) (FR-001/FR-002).
- [X] T008 [P] [US1] Atualizar `src/app/features/hub/stream-overlay/stream-overlay.component.spec.ts`: contagem de botões — **0** no `role="main"` e **1** no `role="secondary"`; ausência de `toggleMute`/`muteIcon`; assegurar que o botão restante da secundária usa o ícone `swap_horiz` (FR-001/FR-005).
- [X] T009 [P] [US1] Atualizar `src/app/features/hub/main-stream/main-stream.component.spec.ts`: remover o teste de emissão de `toggleMute` (FR-001).
- [X] T010 [P] [US1] Atualizar `src/app/features/hub/secondary-streams/secondary-streams.component.spec.ts`: remover o teste de emissão de `toggleMute` (FR-001).
- [X] T011 [P] [US1] Atualizar `src/app/features/hub/hub.page.spec.ts`: remover o teste de `onToggleMuteMain` (FR-001/FR-002).

**Checkpoint**: User Story 1 funcional — nenhum controle de som no header; app compila e specs verdes.

---

## Phase 4: User Story 2 - Áudio continua automático por foco (Priority: P1)

**Goal**: O áudio segue o foco automaticamente (principal com som, secundárias mudas, hover troca), sem
controle manual.

**Independent Test**: Ao passar o mouse sobre uma secundária, só ela é ouvida; ao sair, volta para a
principal — sem nenhum botão de som.

### Implementation for User Story 2

- [X] T012 [US2] Adicionar em `src/app/features/hub/hub.store.spec.ts` os cenários de aceite do US2 sobre o foco: por padrão `mutedLogins` contém as secundárias e `mainMuted` é `false`; após `focusStream(secundaria)`, só a secundária fica desmutada (demais mutadas); após `resetFocus()`, volta a principal desmutada — sem nenhum override manual (FR-004).

**Checkpoint**: US1 e US2 funcionais — remoção feita e áudio por foco preservado (regressão coberta).

---

## Phase 5: User Story 3 - Ícones dos controles exibidos corretamente (Priority: P1)

**Goal**: O controle "Tornar principal" (e qualquer controle por ícone) exibe o glifo correto, sem texto
bruto.

**Independent Test**: Em qualquer secundária, o botão "Tornar principal" mostra o ícone de troca, não o
texto "swap_horiz".

### Implementation for User Story 3

- [X] T013 [US3] Adicionar em `src/index.html`, dentro de `<head>`, o `<link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons" />` para carregar a fonte Material Icons (ligatura) (FR-005; ver `research.md` R5).

**Checkpoint**: US3 funcional — a fonte de ícones é carregada; a validação visual do glifo fica no navegador
(`quickstart.md` US3).

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Validação final e regressão completa.

- [X] T014 Rodar `npm test`, `npm run lint` e `npm run format:check`; corrigir quaisquer falhas — suíte completa verde.
- [X] T015 Validar manualmente conforme `quickstart.md` (`npm start`): sem botão de som; hover ainda troca o áudio; "Tornar principal" exibe o ícone correto (US1/US2/US3).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — inicia imediatamente.
- **Foundational (Phase 2)**: depende do Setup — **BLOQUEIA** todas as user stories.
- **User Stories (Phase 3+)**: dependem da Foundational. US1 é o MVP; US2 e US3 são independentes entre si.
- **Polish (Phase 6)**: depende de todas as user stories desejadas.

### User Story Dependencies

- **US1 (P1)**: após Foundational (Phase 2) — sem dependência de outras stories. **MVP**.
- **US2 (P1)**: após Foundational — cobre regressão do áudio por foco (complementa US1).
- **US3 (P1)**: após Foundational — independente (fonte de ícones); pode rodar em paralelo com US1/US2.

### Within Each User Story

- Store (regra de negócio) antes dos componentes (Constituição II).
- Implementação (remoção) antes da atualização dos specs (os specs antigos falham até a remoção).
- Story completa antes de avançar.

### Parallel Opportunities

- **Foundational**: T002 e T003 são sequenciais (spec acompanha a mudança do store).
- **US1**: T004, T005, T006 rodam em paralelo (arquivos distintos); T007 após; T008–T011 em paralelo.
- **US2 e US3**: podem rodar em paralelo entre si e com os specs da US1 (arquivos distintos).

---

## Parallel Example: User Story 1

```bash
# Remoções independentes (arquivos distintos) — juntas:
Task: "T004 remover botão/output em stream-overlay.component.ts"
Task: "T005 remover output em main-stream.component.ts"
Task: "T006 remover output em secondary-streams.component.ts"

# Depois do wiring (T007), specs em paralelo:
Task: "T008 atualizar stream-overlay.component.spec.ts"
Task: "T009 atualizar main-stream.component.spec.ts"
Task: "T010 atualizar secondary-streams.component.spec.ts"
Task: "T011 atualizar hub.page.spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fase 1 (Setup) → Fase 2 (Foundational: store) → Fase 3 (US1: botão/output/wiring removidos).
2. **Parar e validar**: `npm test` verde; header sem controle de som.
3. Demo se pronto.

### Incremental Delivery

1. Setup + Foundational → fundação pronta (mudo só por foco).
2. + US1 → sem botão de som (MVP).
3. + US2 → regressão do áudio por foco coberta.
4. + US3 → fonte de ícones carregada; "Tornar principal" com glifo.
5. + Polish → validação completa (testes + lint + prettier + manual).

### Parallel Team Strategy

- Após a Foundational: um dev em US1, outro em US3 (ícones), e a regressão de US2 no store após T003.

---

## Notes

- [P] = arquivos distintos, sem dependência.
- [Story] mapeia a task à user story para rastreabilidade.
- Cada user story deve ser completável e testável de forma independente.
- A remoção em T002 (store) + T004–T007 (componentes/página) precisa ser aplicada de forma coerente para a
  app continuar compilando — a validação final (T014) fecha o ciclo.
- Evitar tasks vagas, conflito no mesmo arquivo e dependências cruzadas que quebrem a independência.
