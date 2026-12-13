# Tasks: Login via Twitch

**Input**: Design documents from `/specs/002-twitch-login/`

**Prerequisites**: [[plan]], [[spec]], [[research]],
[[data-model]], [[auth-api]],
[[quickstart]]

**Tests**: Incluídos — são **obrigatórios** pela Constituição III (toda regra de negócio com teste
unitário Jest). A feature é frontend (SPA Angular); os endpoints ficam na ProductAPI (externa), então
os testes são unitários de `AuthStore`, `authGuard`, `authInterceptor` e das páginas de login.

**Organização**: tarefas agrupadas por user story (US1/US2/US3) para implementação e teste
independentes.

**Contexto de implementação**: o projeto Angular já está scaffolded e o fluxo de login atual usa um
`POST /auth/login` simplificado. Esta feature **substitui** esse fluxo pelo **Authorization Code Grant
Flow** (redirect-based) da `plan.md` — as tarefas abaixo são majoritariamente *modificações* sobre o
código existente, não criação do zero.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: qual user story a tarefa pertence (US1, US2, US3)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: alinhar a configuração e os tipos de dados ao contrato de auth redirect-based.

- [X] T001 [P] Adicionar tokens de config OAuth (caminho de login e de callback) em `src/app/core/config/app-config.ts`, conforme `plan.md → Project Structure`
- [X] T002 [P] Atualizar DTOs de auth em `src/app/domain/mappers/product-api.dto.ts`: remover `LoginRequestDto`/`LoginResultDto` e incluir `token` (token de sessão do produto) no `SessionDto`, citando `data-model.md → Session.token` e `contracts/auth-api.md §1`
- [X] T003 [P] Atualizar `src/app/domain/mappers/session.mapper.ts`: remover `mapLoginResultDto` e mapear o `Session` (incluindo o token) a partir da resposta de `GET /auth/session`, citando `data-model.md → Session.token` e `Session.expiresAt`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: infraestrutura de OAuth redirect + transporte que TODAS as histórias dependem.

**⚠️ CRITICAL**: nenhuma user story começa antes desta fase.

- [X] T004 [P] Implementar `src/app/core/auth/oauth.ts`: construir a URL de login redirect (`${API_BASE_URL}/auth/login?redirect_uri=<callback>`) e helper para parsear `?error=`/`?state=` do callback, conforme `contracts/auth-api.md → Fluxo de autorização` e `research.md → R1`
- [X] T005 Atualizar `src/app/data/auth.client.ts`: remover o método `login()` (POST); alterar `getSession()` para não receber mais o token por parâmetro e devolver a `Session` (com o token do produto vindo da resposta), conforme `contracts/auth-api.md §1`
- [X] T006 [P] Atualizar `src/app/core/auth/auth.interceptor.ts`: remover a exclusão de 401 para `/auth/login` (login agora é redirect, não chamada HTTP); 401 em qualquer chamada protegida → logout + redirect `/login` (FR-006/CE03)

**Checkpoint**: fundação pronta — user stories podem começar.

---

## Phase 3: User Story 1 — Autenticar com a conta da Twitch (Priority: P1) 🎯 MVP

**Goal**: o botão de login redireciona à autorização da Twitch; após o callback, a sessão é concluída
e o espectador entra no hub.

**Independent Test**: `/` sem sessão → `/login` → clicar "Entrar com a Twitch" → autorizar na Twitch
→ retorna autenticado no hub (quickstart V1).

### Tests for User Story 1 ⚠️

> Escrever/atualizar PRIMEIRO e garantir que falham antes da implementação.

- [X] T007 [P] [US1] Atualizar `src/app/core/auth/auth.store.spec.ts`: cobrir a iniciação do redirect e o `completeLogin()` de sucesso (sessão gravada + navegação para `/`), citando `data-model.md → AuthState.status` (FR-001/FR-004)
- [X] T008 [P] [US1] Criar `src/app/features/login/login-callback.page.spec.ts`: callback com sucesso/erro chama `AuthStore.completeLogin()` e renderiza o estado correto (FR-004)

### Implementation for User Story 1

- [X] T009 [US1] Atualizar `src/app/core/auth/auth.store.ts`: substituir `login()` (POST) por redirect via `oauth.ts` (`location.assign`); manter `setSession()`/`bootstrapSession()` (FR-001)
- [X] T010 [US1] Adicionar `completeLogin()` em `src/app/core/auth/auth.store.ts`: ao voltar do callback, em sucesso chamar `authClient.getSession()` → `setSession()` → navegar para `/`; em erro setar `loginError` (FR-004)
- [X] T011 [P] [US1] Criar `src/app/features/login/login-callback.page.ts`: componente mínimo que executa `AuthStore.completeLogin()` no `ngOnInit` e renderiza progresso/erro
- [X] T012 [US1] Registrar a rota `/login/callback` em `src/app/app.routes.ts` (lazy-load → `LoginCallbackPage`)
- [X] T013 [US1] Atualizar `src/app/features/login/login.page.ts`: `startLogin()` dispara o redirect (via `AuthStore.login()`), com botão desabilitado durante o redirecionamento
- [X] T014 [US1] Atualizar `src/app/features/login/login-flow.spec.ts`: fiação de rotas para o fluxo de callback (stub de `AuthClient.getSession`), cobrindo quickstart V1

**Checkpoint**: US1 funcional e testável isoladamente (login completo via redirect).

---

## Phase 4: User Story 2 — Tratar autorização negada ou cancelada (Priority: P2)

**Goal**: negação/cancelamento na Twitch mantém o espectador fora, com mensagem pt-BR e retry.

**Independent Test**: negar/cancelar a autorização na Twitch → permanece não autenticado e vê
"Login cancelado. Tente novamente." (quickstart V2/V3).

### Tests for User Story 2 ⚠️

- [X] T015 [P] [US2] Adicionar casos de negação/cancelamento em `src/app/core/auth/auth.store.spec.ts` e `src/app/features/login/login-callback.page.spec.ts` (FR-005)

### Implementation for User Story 2

- [X] T016 [US2] Em `src/app/core/auth/auth.store.ts` (`completeLogin()`): mapear os erros do callback conforme `contracts/auth-api.md → Códigos de erro` — `?error=access_denied`/`cancelled` → `AUTH_CANCELLED` (FR-005/CE01/CE02); `?error=invalid`/`state` incompatível → `AUTH_INVALID` (CE05); timeout/falha da Twitch → `UPSTREAM_TIMEOUT` com `retriable=true` (CE04); sempre com mensagem pt-BR e `AuthState.error` setado (FR-007), citando `data-model.md → AuthState.error`
- [X] T017 [US2] Em `src/app/features/login/login-callback.page.ts` e `login.page.ts`: renderizar a mensagem de erro pt-BR com ação de "tentar novamente" (FR-007)

**Checkpoint**: US1 + US2 funcionam (login e tratamento de negação).

---

## Phase 5: User Story 3 — Sessão e redirecionamento ao login (Priority: P2)

**Goal**: sessão expirada/token inválido redireciona ao login; espectador autenticado que abre `/login`
vai ao hub.

**Independent Test**: token inválido → redirect `/login`; autenticado abrindo `/login` → hub
(quickstart V4/V5).

### Tests for User Story 3 ⚠️

- [X] T018 [P] [US3] Atualizar `src/app/core/auth/auth.guard.spec.ts`: rota protegida bloqueada sem sessão e autenticado em `/login` redirecionado ao hub (FR-008/CE06)
- [X] T019 [P] [US3] Atualizar `src/app/core/auth/auth.interceptor.spec.ts`: 401 → logout + redirect, sem retry (FR-006)

### Implementation for User Story 3

- [X] T020 [US3] Atualizar `src/app/core/auth/auth.guard.ts`: redirecionar espectador autenticado de `/login` para `/` (FR-008/CE06)
- [X] T021 [US3] Confirmar `src/app/core/auth/auth.interceptor.ts`: 401 → logout + redirect `/login`, sem retry (FR-006/CE03)

**Checkpoint**: todas as user stories independentemente funcionais.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: validação final e qualidade.

- [X] T022 [P] Rodar os cenários V1–V9 de [[quickstart]] contra o fluxo de login e corrigir desvios
- [X] T023 [P] Executar `npm run lint` e `npm run format:check`; corrigir problemas
- [X] T024 [P] Executar `npm test` (suíte completa verde — gate da Constituição III)

---

## Phase 7: OAuth2 Ampliado — App Access Token + SSO Silencioso

**Purpose**: implementar as adições OAuth2 do [[plan]] (Client Credentials Grant Flow, header
`Client-Id` e reuso de sessão silencioso). Divide-se em tarefas de **client** (`src/`) e de
**ProductAPI** (backend co-localizado em `server/`, rastreado por [[003-productapi-server/tasks]]).

### Client (src/)

- [X] T025 [US3] Confirmar/ajustar `bootstrapSession()` em `src/app/core/auth/auth.store.ts` para hidratar silenciosamente a sessão no bootstrap (`sessionStorage` → `GET /auth/session`), sem forçar re-login de quem já tem sessão — citando [[research]] R7 e [[data-model]] `Session`
- [X] T026 [P] [US3] Adicionar teste de SSO silencioso em `src/app/core/auth/auth.store.spec.ts`: espectador com sessão válida entra no hub sem reautenticar ([[quickstart]] V9 / CE06)
- [X] T027 [P] Verificar `src/app/core/config/app-config.ts`: expor apenas caminhos de login/callback (e `TWITCH_CLIENT_ID` se necessário); garantir que `TWITCH_CLIENT_SECRET`/`ACCESS_TOKEN_URL` nunca entrem no bundle ([[plan]] → OAuth2 Configuration)

### ProductAPI (server/, fora de src/)

> A ProductAPI (BFF) foi **co-localizada** em `server/` e hoje é rastreada pela feature
> [[003-productapi-server/tasks]]. O client nunca vê `client_secret`, app access token ou
> `refresh_token` ([[research]] R7). O fluxo Twitch real (`authorization_code` + `client_credentials`
> + `refresh_token`) já está implementado em `server/src/auth/`.

- [X] T028 [P] Implementar app access token (`client_credentials`) na ProductAPI via `POST https://id.twitch.tv/oauth2/token`, com cache e renovação (~60 dias; 401 da Helix = gatilho) — citando [[auth-api]] → App access token e [[003-productapi-server/tasks]] T025
- [X] T029 [P] Aplicar headers `Client-Id` + `Authorization: Bearer` nas chamadas ProductAPI → Helix API — citando [[auth-api]] → Configuração OAuth2 e [[003-productapi-server/tasks]] T027
- [X] T030 [P] Implementar renovação silenciosa via `refresh_token` na ProductAPI (token de usuário expirado) para manter `GET /auth/session` válido — citando [[research]] R7 e [[003-productapi-server/tasks]] T016

**Checkpoint**: OAuth2 ampliado coberto — app access token + header `Client-Id` no backend e SSO
silencioso no client.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — começa imediatamente.
- **Foundational (Phase 2)**: depende do Setup — BLOQUEIA todas as histórias.
- **User Stories (Phase 3+)**: dependem da Fase 2; podem seguir em paralelo ou em ordem de prioridade.
- **OAuth2 Ampliado (Phase 7)**: client (T025–T027) depende da Fase 2; ProductAPI (T028–T030) é backend
  co-localizado em `server/`, rastreado por [[003-productapi-server/tasks]].
- **Polish (Phase 6)**: depende das histórias desejadas concluídas.

### User Story Dependencies

- **US1 (P1)**: começa após a Fase 2 — sem dependência de outras histórias (MVP).
- **US2 (P2)**: estende o `completeLogin()` da US1 (mesmo fluxo de callback).
- **US3 (P2)**: depende da Fase 2 (guard/interceptor); independente da US1.

### Within Each User Story

- Testes escritos PRIMEIRO e falhando antes da implementação.
- Store antes das páginas; `oauth.ts`/client antes do store.
- Callback (`completeLogin`) antes da página de callback.

### Parallel Opportunities

- Fase 1: T001, T002, T003 em paralelo.
- Fase 2: T004, T005 e T006 em paralelo (arquivos distintos: `oauth.ts`, `auth.client.ts`, `auth.interceptor.ts`).
- US1: T007/T008 (testes) e T011 (callback page) podem ir em paralelo; T009/T010/T012/T013 encadeados.
- US2 e US3 podem ser trabalhadas em paralelo por pessoas diferentes após a Fase 2.
- Fase 7: T026/T027 (client) e T028–T030 (ProductAPI) podem rodar em paralelo; T025 antes de T026.

---

## Parallel Example: User Story 1

```bash
# Testes da US1 juntos:
Task: "Atualizar auth.store.spec.ts (redirect + completeLogin sucesso)"
Task: "Criar login-callback.page.spec.ts"

# Implementação independente em paralelo com os testes:
Task: "Criar login-callback.page.ts"
Task: "Atualizar login.page.ts (startLogin → redirect)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Fase 1 (Setup).
2. Completar Fase 2 (Foundational — CRÍTICO, bloqueia tudo).
3. Completar Fase 3 (US1).
4. **PARAR e VALIDAR**: testar US1 isoladamente (quickstart V1).
5. Fazer deploy/demo se pronto.

### Incremental Delivery

1. Setup + Foundational → fundação pronta.
2. US1 → testar isolado → deploy/demo (MVP!).
3. US2 → testar isolado → deploy/demo.
4. US3 → testar isolado → deploy/demo.
5. Cada história agrega valor sem quebrar as anteriores.

### Parallel Team Strategy

1. Equipe conclui Setup + Foundational juntos.
2. Após a Foundational:
   - Dev A: US1 (login redirect + callback)
   - Dev B: US3 (guard/interceptor — mais independente)
3. US2 segue o Dev A (mesma área de `completeLogin`).

---

## Notes

- Tarefas [P] = arquivos diferentes, sem dependência.
- [Story] mapeia a tarefa à user story para rastreabilidade (Constituição I).
- Citações `data-model.md → Entity.field` são a fonte canônica das constraints; não duplicar regras.
- `client_secret` da Twitch nunca aparece no código do client ([[research]] R1).
- T028–T030 são do backend ProductAPI (`server/`), concluídas pela feature [[003-productapi-server/tasks]]
  (T025/T027/T016, respectivamente); o client nunca vê `client_secret`, app access token ou `refresh_token`
  ([[research]] R7).
- Commits no formato `tipo(escopo) [requisito]: descrição` (Constituição VII).
