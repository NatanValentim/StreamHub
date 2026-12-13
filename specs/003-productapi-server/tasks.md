# Tasks: ProductAPI (Server)

**Input**: Design documents from `/specs/003-productapi-server/`

**Prerequisites**: [[plan]], [[spec]], [[research]],
[[data-model]], [[product-api]],
[[quickstart]]

**Tests**: Incluídos — são **obrigatórios** pela [[constitution]] III (toda regra de negócio com teste
unitário Jest e todo endpoint com teste de integração de caminho feliz). O backend é um serviço Node;
os testes são unitários (serviços `auth/`, `data/`, client Twitch, acesso a dados) e de integração
(`server/test/*.integration.spec.mjs`), com `jest.config.mjs` próprio em `server/`.

**Organização**: tarefas agrupadas por user story (US1/US2/US3/US4) para implementação e teste
independentes.

**Contexto de implementação**: o servidor já está scaffolded em `server/` com os módulos base
(`index.mjs`, `config.mjs`, `db.mjs`, `session.mjs`). As tarefas abaixo **evoluem** esse código para
a arquitetura em camadas do [[plan]] (handlers → serviços → dados) e implementam o fluxo Twitch real +
endpoints de dados.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: qual user story a tarefa pertence (US1, US2, US3, US4)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: alinhar o tooling de testes do servidor à [[constitution]] VI.

- [X] T001 Adicionar `server/jest.config.mjs` (Jest, ESM) e os scripts `test`/`test:watch` em `server/package.json`, citando [[constitution]] VI

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: infraestrutura compartilhada (erros + persistência + retry + testabilidade) que TODAS as
histórias dependem.

**⚠️ CRITICAL**: nenhuma user story começa antes desta fase.

- [X] T002 [P] Extrair os helpers RFC 9457 de `server/src/index.mjs` para `server/src/http/problem-details.mjs` (`json`/`problem`/`statusTitle`, títulos pt-BR) e atualizar `index.mjs` para importá-los, citando [[product-api]] → Códigos de erro
- [X] T003 [P] Estender o schema de `server/src/db.mjs`: adicionar `twitch_access_token`, `twitch_refresh_token`, `scope` à tabela `sessions` e criar a tabela `app_tokens`, citando [[data-model]] → `Session.twitchAccessToken`/`Session.twitchRefreshToken`/`Session.scope` e `AppAccessToken.accessToken`/`AppAccessToken.expiresAt`
- [X] T004 Escrever testes unitários de `server/src/http/problem-details.mjs` (400/401/404/429/504 pt-BR) e de `server/src/db.mjs` (persistência de sessão/app token) em `*.spec.mjs` colocalizados (depende de T002 e T003)
- [X] T005 [P] Refatorar `server/src/index.mjs` para exportar `createServer()`/`route` e só auto-escuchar ao rodar como módulo principal, viabilizando testes de integração em porta efêmera ([[constitution]] III)
- [X] T006 [P] Implementar `server/src/http/retry.mjs`: retry com backoff exponencial (máx. 3 tentativas) para chamadas à Twitch com 429/timeout, sem retry em 401, citando [[research]] R7 e [[product-api]] → Política de resiliência (FR-013)
- [X] T007 Escrever testes unitários de `server/src/http/retry.mjs`: repete em 429/timeout, desiste após 3 tentativas, não repete em 401 (FR-013; depende de T006)

**Checkpoint**: fundação pronta — user stories podem começar.

---

## Phase 3: User Story 1 — Autenticar o espectador via Twitch (Priority: P1) 🎯 MVP

**Goal**: o servidor intermedeia o login via Twitch (Authorization Code Grant) e estabelece a sessão,
mantendo o `client_secret` fora do browser.

**Independent Test**: `/auth/login` redireciona à autorização da Twitch; após autorizar, o callback
troca o `code` e cria a sessão ([[quickstart]] V1/V2).

### Tests for User Story 1 ⚠️

> Escrever/atualizar PRIMEIRO e garantir que falham antes da implementação.

- [X] T008 [P] [US1] Escrever testes de `server/src/auth/oauth.spec.mjs` (build da URL de autorização + parsing de `?code`/`?error`/`state`) e de `server/src/auth/auth.service.spec.mjs` (callback de sucesso cria sessão; negação/cancelamento → erro pt-BR), citando [[data-model]] → `Session` e [[product-api]] → Fluxo de autorização (FR-003/FR-004)

### Implementation for User Story 1

- [X] T009 [P] [US1] Implementar `server/src/auth/oauth.mjs`: construir a URL de autorização da Twitch, gerar/validar `state` e parsear o callback (`code`/`error`), citando [[product-api]] → Fluxo de autorização e [[research]] R5
- [X] T010 [P] [US1] Implementar `server/src/auth/twitch.client.mjs`: trocar o `code` por tokens (server-side) e buscar o usuário na Twitch, usando o retry de `http/retry.mjs`, mantendo o `client_secret` fora de qualquer resposta, citando [[product-api]] → Fluxo de autorização (FR-001/FR-013)
- [X] T011 [US1] Implementar `server/src/auth/auth.service.mjs`: `startLogin()` (redirect) e `completeLogin(callback)` (troca de code → sessão), mapeando negação/cancelamento/inválido para erros pt-BR, citando [[data-model]] → `Session` (FR-002/FR-003/FR-004)
- [X] T012 [US1] Roteirizar `/auth/login` e `/auth/callback` em `server/src/index.mjs` para delegar ao `auth.service` (FR-002/FR-003)
- [X] T013 [US1] Escrever teste de integração em `server/test/auth.integration.spec.mjs`: caminho feliz de `/auth/login` → `/auth/callback` → `/auth/session` com client Twitch injetado ([[constitution]] III; FR-002/FR-003)

**Checkpoint**: US1 funcional e testável isoladamente (login real via Twitch).

---

## Phase 4: User Story 2 — Manter e proteger a sessão (Priority: P1)

**Goal**: o servidor valida a sessão a cada acesso protegido, expira sessões antigas, revoga no logout e
renova silenciosamente via `refresh_token`.

**Independent Test**: sessão válida → 200; expirada/revogada → 401; logout → sessão encerrada
([[quickstart]] V4/V5).

### Tests for User Story 2 ⚠️

- [X] T014 [P] [US2] Adicionar testes de sessão em `server/src/auth/auth.service.spec.mjs`: validação (FR-006), expiração (FR-006), logout (FR-007) e renovação silenciosa (FR-008), citando [[data-model]] → `Session.expiresAt` e transições de estado

### Implementation for User Story 2

- [X] T015 [US2] Implementar `getSession()` (validação + expiração) e `logout()` (revogação) em `server/src/auth/auth.service.mjs`, citando [[data-model]] → `Session.expiresAt` (FR-006/FR-007)
- [X] T016 [US2] Implementar renovação silenciosa via `refresh_token` em `server/src/auth/twitch.client.mjs`/`auth.service.mjs`, citando [[research]] R7 e [[data-model]] → `Session.twitchRefreshToken` (FR-008)
- [X] T017 [US2] Roteirizar `POST /auth/logout` e reforçar a expiração em `GET /auth/session` em `server/src/index.mjs`, citando [[product-api]] → Endpoints 3 e 4 (FR-006/FR-007)
- [X] T018 [US2] Adicionar teste de integração em `server/test/auth.integration.spec.mjs`: caminho feliz de `POST /auth/logout` ([[constitution]] III; FR-007)

**Checkpoint**: US1 + US2 funcionam (login + ciclo de vida da sessão).

---

## Phase 5: User Story 3 — Canais seguidos e status ao vivo (Priority: P2)

**Goal**: o servidor fornece os canais seguidos e o status ao vivo de um canal em nome do espectador
autenticado.

**Independent Test**: autenticado, `GET /me/following` e `GET /channels/{login}/live` retornam os dados
([[quickstart]] V6/V7).

### Tests for User Story 3 ⚠️

- [X] T019 [P] [US3] Escrever testes de `server/src/data/following.service.spec.mjs` (lista vazia + lista com canais) e de `server/src/data/live.service.spec.mjs` (canal ao vivo/offline), citando [[data-model]] → `Channel`/`LiveStatus` (FR-009/FR-010)

### Implementation for User Story 3

- [X] T020 [P] [US3] Implementar `server/src/data/following.service.mjs`: obter os canais seguidos do espectador (via `twitch.client.mjs`), citando [[data-model]] → `Channel.login`/`Channel.displayName`/`Channel.thumbnailUrl`/`Channel.isLive`/`Channel.title`/`Channel.viewerCount` (FR-009)
- [X] T021 [P] [US3] Implementar `server/src/data/live.service.mjs`: obter o status ao vivo de um canal (via `twitch.client.mjs`), citando [[data-model]] → `LiveStatus.isLive`/`LiveStatus.title`/`LiveStatus.viewerCount`/`LiveStatus.thumbnailUrl` (FR-010)
- [X] T022 [US3] Roteirizar `GET /me/following` e `GET /channels/{login}/live` em `server/src/index.mjs` (exigir sessão; 401/404/429/504), citando [[product-api]] → Endpoints 5 e 6
- [X] T023 [US3] Escrever teste de integração em `server/test/data.integration.spec.mjs`: caminho feliz de `GET /me/following` e `GET /channels/{login}/live` autenticados ([[constitution]] III; FR-009/FR-010)

**Checkpoint**: US1 + US2 + US3 funcionam (conteúdo do hub).

---

## Phase 6: User Story 4 — Chat e dados públicos (Priority: P2)

**Goal**: o servidor fornece a disponibilidade de chat e acessa dados públicos da Twitch sem usuário,
usando um app access token próprio.

**Independent Test**: `GET /channels/{login}/chat` retorna `availability`; dados públicos retornam sem
login ([[quickstart]] V8/V9).

### Tests for User Story 4 ⚠️

- [X] T024 [P] [US4] Escrever testes de `server/src/data/chat.service.spec.mjs` (mapeamento de `availability`) e do app access token em `server/src/auth/twitch.client.spec.mjs` (obter/cachear/renovar), citando [[data-model]] → `ChatInfo.availability` e `AppAccessToken` (FR-011/FR-012)

### Implementation for User Story 4

- [X] T025 [P] [US4] Implementar app access token (`client_credentials`) em `server/src/auth/twitch.client.mjs`: obter, cachear e renovar (~60 dias; 401 da Twitch = gatilho), citando [[data-model]] → `AppAccessToken.accessToken`/`AppAccessToken.expiresAt` e [[product-api]] → App access token (FR-012)
- [X] T026 [P] [US4] Implementar `server/src/data/chat.service.mjs`: mapear a disponibilidade de chat, citando [[data-model]] → `ChatInfo.availability` ∈ `available | disabled | unavailable` (FR-011)
- [X] T027 [US4] Roteirizar `GET /channels/{login}/chat` em `server/src/index.mjs` e aplicar os headers `Client-Id` + `Authorization` nas chamadas à Twitch, citando [[research]] R7 e [[product-api]] → Endpoint 7 (FR-011/FR-012)
- [X] T028 [US4] Adicionar teste de integração em `server/test/data.integration.spec.mjs`: caminho feliz de `GET /channels/{login}/chat` ([[constitution]] III; FR-011)

**Checkpoint**: todas as user stories independentemente funcionais.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: validação final e qualidade.

- [X] T029 [P] Rodar os cenários V1–V10 de [[quickstart]] contra o servidor e corrigir desvios
- [X] T030 [P] Executar `npm test` em `server/` (suíte Jest completa verde — gate da [[constitution]] III)
- [X] T031 [P] Revisão de segurança: garantir que `client_secret`/tokens da Twitch nunca vazam em respostas; verificar CORS/cookie e atualizar `server/README.md`/`server/.env.example` se necessário (FR-001/FR-012)

---

## Phase 8: Reforço — gaps identificados pós-análise

**Purpose**: cobrir regras de sessão e de app access token que a análise cruzada da
[[../002-twitch-login/tasks]] (Phase 7) identificou como ausentes no backend.

- [X] T032 [US2] Implementar validação de token via `GET https://id.twitch.tv/oauth2/validate` em `server/src/auth/twitch.client.mjs` (`validateToken()`) e usá-la em `getSession()` de `server/src/auth/auth.service.mjs` para invalidar sessão com token revogado antes do vencimento, com teste unitário em `server/src/auth/auth.service.spec.mjs`/`twitch.client.spec.mjs`, citando [[../002-twitch-login/research]] R6 e [[product-api]] → Política de resiliência (FR-006/SC-004; edge case da [[spec]] 'credencial revogada antes do vencimento')
- [X] T033 [P] [US4] Expor endpoint público de conteúdo (streams/categorias) que consuma o app access token via `twitchClient.getAppAccessToken()` — hoje obtido/cacheado mas sem consumidor — definindo a rota e o contrato em [[product-api]] e teste de integração em `server/test/data.integration.spec.mjs`, citando [[data-model]] → `AppAccessToken.accessToken`/`AppAccessToken.expiresAt` (FR-012/SC-005; caso de aceitação US4 'dados públicos sem usuário')

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — começa imediatamente.
- **Foundational (Phase 2)**: depende do Setup — BLOQUEIA todas as histórias.
- **User Stories (Phase 3+)**: dependem da Fase 2; podem seguir em paralelo ou em ordem de prioridade.
- **Polish (Phase 7)**: depende das histórias desejadas concluídas.

### User Story Dependencies

- **US1 (P1)**: começa após a Fase 2 — sem dependência de outras histórias (MVP).
- **US2 (P1)**: estende `auth.service`/`index.mjs` da US1 (mesma área de sessão).
- **US3 (P2)**: depende da Fase 2 (dados via serviço); independente de US1/US2.
- **US4 (P2)**: depende da Fase 2; reusa o `twitch.client` da US1.

### Within Each User Story

- Testes escritos PRIMEIRO e falhando antes da implementação.
- Serviços antes dos handlers; `oauth.mjs`/`twitch.client.mjs` antes do `auth.service`.
- Roteamento (`index.mjs`) por último em cada história.
- Teste de integração (happy path) após o roteamento do endpoint da história.

### Parallel Opportunities

- Fase 2: T002, T003, T005 e T006 em paralelo (arquivos distintos).
- US1: T008 (testes) e T009/T010 podem ir em paralelo; T011/T012/T013 encadeados.
- US2 e US3 podem ser trabalhadas em paralelo por pessoas diferentes após a Fase 2.
- US3: T020/T021 em paralelo; US4: T025/T026 em paralelo.

---

## Parallel Example: User Story 1

```bash
# Implementação independente em paralelo com os testes:
Task: "Implementar server/src/auth/oauth.mjs (URL + parsing do callback)"
Task: "Implementar server/src/auth/twitch.client.mjs (troca de code + usuário)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Fase 1 (Setup).
2. Completar Fase 2 (Foundational — CRÍTICO, bloqueia tudo).
3. Completar Fase 3 (US1) — login real via Twitch.
4. **PARAR e VALIDAR**: testar US1 isoladamente (quickstart V1/V2).
5. Fazer deploy/demo se pronto.

### Incremental Delivery

1. Setup + Foundational → fundação pronta.
2. US1 → testar isolado → deploy/demo (MVP!).
3. US2 → testar isolado → deploy/demo.
4. US3 → testar isolado → deploy/demo.
5. US4 → testar isolado → deploy/demo.
6. Cada história agrega valor sem quebrar as anteriores.

### Parallel Team Strategy

1. Equipe conclui Setup + Foundational juntos.
2. Após a Foundational:
   - Dev A: US1 (login) → depois US2 (sessão, mesma área).
   - Dev B: US3 (seguidos/live) e US4 (chat/app token), em paralelo.

---

## Notes

- Tarefas [P] = arquivos diferentes, sem dependência.
- [Story] mapeia a tarefa à user story para rastreabilidade ([[constitution]] I).
- Citações `data-model.md → Entity.field` são a fonte canônica das constraints; não duplicar regras.
- Testes de integração cobrem o caminho feliz de cada endpoint ([[constitution]] III); testes
  unitários cobrem as regras de negócio.
- `client_secret`/`refresh_token`/app access token da Twitch **nunca** saem do servidor ([[research]] R1/R7).
- Commits no formato `tipo(escopo) [requisito]: descrição` ([[constitution]] VII).
