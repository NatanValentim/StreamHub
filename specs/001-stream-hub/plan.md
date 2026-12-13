# Implementation Plan: Hub de Streams — SPA Angular 22

**Branch**: `001-stream-hub` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-stream-hub/spec.md` + direção técnica do usuário:
Angular 22 SPA com componentes standalone (sem NgModules), novo control flow (`@if`, `@for`),
signals para estado local, integração com a API externa **ProductAPI** (REST/JSON) via `HttpClient`,
gerenciamento de estado com serviços baseados em signals, testes unitários com Jest, UI com Angular
Material (tema "sci-fi" roxo/azul/verde-água) responsiva e tratamento de erros com interceptors
funcionais + feedback ao usuário.

## Summary

O produto é uma SPA Angular 22 que entrega o "Hub de Streams": o espectador autentica, vê uma stream
principal em destaque, um tray de canais seguidos com selo "AO VIVO" à esquerda, até duas lives
secundárias mudas abaixo e o chat da stream principal à direita, trocando a principal por clique sem
recarregar a página.

**Abordagem técnica**: aplicação 100% frontend (SPA) consumindo a **ProductAPI** (REST/JSON externo)
via `HttpClient`. Cada domínio (auth, follow, live status) tem um _client_ de dados (`HttpClient`)
e um _store_ baseado em **signals** (serviço de estado) — os componentes standalone injetam o store e
derivam estado com `computed`. A UI usa Angular Material com tema customizado sci-fi
(roxo/azul/verde-água) e layout responsivo. Erros HTTP são normalizados por **interceptors funcionais**
(retry/backoff, 401 → login, mensagens em pt-BR) e exibidos via snackbar/dialog.

**Mapeamento spec→ProductAPI (premissa registrada)**: a spec fala em "Twitch". Neste plano, a origem
dos dados de canais/seguidos/status ao vivo e do login é a **ProductAPI** (API REST própria que
encapsula o provedor de vídeo). O embed de player/chat permanece o embed oficial da Twitch no client
(FR-011/FR-021), enquanto dados de negócio vêm da ProductAPI. Ver `research.md → R1` (contrato assumido

- mocks para desenvolvimento/teste caso a API ainda não exista).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022), Angular 22 (standalone APIs, zoneless-ready)

**Primary Dependencies**: `@angular/core` (standalone components, signals, novo control flow),
`@angular/common/http` (`HttpClient`, `withFetch`, functional interceptors), `@angular/router`,
`@angular/forms` (Reactive), `@angular/material` (MDC-based) + `@angular/cdk` (Overlay, Layout,
BreakpointObserver), `rxjs` (apenas para `HttpClient`/interop). Dev: `jest`, `jest-preset-angular`,
`@types/jest`, `@angular/cli`, `eslint`, `prettier` (justificados em `research.md`).

**Storage**: N/A no client (SPA). Estado de sessão em memória via signals + `sessionStorage` para
token; persistência de dados é responsabilidade da ProductAPI.

**Testing**: **Jest** (`jest-preset-angular`) — testes unitários de stores (signals), interceptors,
clients e componentes. `HttpTestingController` para HTTP.

**Target Platform**: Navegadores modernos (evergreen: Chrome/Edge/Firefox/Safari atuais). Layout
responsivo desktop→mobile.

**Project Type**: Aplicação web frontend única (SPA Angular).

**Performance Goals**: troca de stream principal refletida ≤ 2 s após clique (SC-003); primeira
renderização da principal ≤ 5 s após seleção (SC-002); bundle inicial enxuto via lazy routes.

**Constraints**: integração estrita por contrato JSON; sem reload de página em trocas (FR-014);
atualização do tray a cada 2 min configurável (FR-007); retry com backoff em 429/timeout
(CE06/FR-010); provedor de vídeo único no MVP (FR-026). Acesso exige autenticação (FR-002).

**Scale/Scope**: MVP — ~6 histórias, ~12-15 componentes, 2-3 stores, ~4 telas/estados principais.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.0.0.

| Princípio                                                                                                | Avaliação                                                                                                                                                                                                                                        | Status        |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| **I. Desenvolvimento guiado por requisitos** — código só em `src/`, rastreável a RF/RN/CA                | Todo o código da SPA ficará em `src/`; cada artefato referencia FR/CA de origem (ver `data-model.md`/`tasks.md`). Config de raiz (`jest.config.ts`, `angular.json`, tsconfig) é configuração de projeto, não código de feature.                  | PASS          |
| **II. Arquitetura em camadas** — regra de negócio fora de endpoints/handlers; dados via serviço          | Na SPA: _clients_ (`HttpClient`) só transportam; **regra de negócio fica nos stores de signals**, nunca nos componentes nem nos clients.                                                                                                         | PASS          |
| **III. Testes como portão** — toda regra de negócio tem teste unitário; validação 400 com ProblemDetails | Cada regra (só ao vivo promovível, máx. 2 secundárias, devolver anterior ao tray, última interação prevalece, chat único) terá teste Jest. ProblemDetails/400 é contrato da ProductAPI (ver `contracts/product-api.md`), tratado no interceptor. | PASS          |
| **IV. Disciplina de dependências** — nova dependência com justificativa escrita                          | Dependências justificadas em `research.md` (R2 Angular Material, R3 Jest preset, R4 HttpTestingController nativo). Nada além de Angular + Material + Jest.                                                                                       | PASS          |
| **V. Persistência em SQLite**                                                                            | **N/A ao escopo desta feature**: a SPA não persiste; persistência fica na ProductAPI — serviço externo **preexistente**, fora do escopo desta constituição (ver `research.md → R1`). Caso a ProductAPI venha a ser desenvolvida neste repositório, deverá usar SQLite e versionar esquema/migrações (Princípio V).                                                                                      | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Jest**                                                              | Exatamente Angular 22 + Jest, conforme pedido do usuário e constituição.                                                                                                                                                                         | PASS          |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]`            | Classes/arquivos/types em inglês; mensagens de erro e ProblemDetails em pt-BR; commits com identificador FR/RN/CA.                                                                                                                               | PASS          |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Nota de alinhamento**: a direção técnica do usuário (Angular 22 standalone, signals, Jest,
Material) coincide com a Constituição VI (Angular 22 + Jest). Nenhuma emenda constitucional é
necessária. O Princípio V (SQLite) aplica-se à ProductAPI (backend), explicitamente fora do escopo de
código desta SPA.

## Project Structure

### Documentation (this feature)

```text
specs/001-stream-hub/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — entidades, estados, validações
├── quickstart.md        # Fase 1 — validação end-to-end
├── contracts/           # Fase 1 — contrato ProductAPI + UI/rotas/eventos
│   ├── product-api.md
│   └── ui-contracts.md
└── tasks.md             # Fase 2 — gerado por /speckit-tasks (NÃO aqui)
```

### Source Code (repository root)

Estrutura **single project (SPA)** — todo o código-fonte em `src/` (Constituição I).

```text
src/
├── main.ts
├── index.html
├── styles/
│   ├── _theme.scss              # tema Material sci-fi (roxo/azul/verde-água)
│   └── _typography.scss
├── app/
│   ├── app.config.ts            # ApplicationConfig: provideHttpClient(withFetch, withInterceptors(...)), provideRouter, provideAnimations
│   ├── app.routes.ts            # rotas lazy; guard de auth
│   ├── app.component.ts         # shell (toolbar + router-outlet) standalone
│   ├── core/
│   │   ├── auth/
│   │   │   ├── auth.store.ts        # signals: session/user; login/logout
│   │   │   ├── auth.guard.ts        # functional CanActivateFn
│   │   │   └── auth.interceptor.ts  # anexa token; 401 → login
│   │   ├── http/
│   │   │   ├── error.interceptor.ts # normaliza erros → AppError pt-BR
│   │   │   ├── retry.interceptor.ts # retry com backoff em 429/timeout
│   │   │   └── notification.service.ts # snackbar/dialog feedback
│   │   ├── config/
│   │   │   └── app-config.ts        # API_BASE_URL, REFRESH_INTERVAL_MS InjectionTokens
│   │   └── errors/
│   │       └── app-error.ts         # tipo de erro normalizado
│   ├── domain/
│   │   ├── models/                  # Channel, Session, LiveStatus, ChatState...
│   │   └── mappers/                 # DTO (ProductAPI) → domain
│   ├── data/
│   │   ├── auth.client.ts           # HttpClient → ProductAPI auth
│   │   ├── following.client.ts      # canais seguidos + status ao vivo
│   │   └── chat.client.ts           # disponibilidade de chat
│   └── features/
│       ├── login/
│       │   ├── login.page.ts
│       │   └── login.page.spec.ts
│       └── hub/
│           ├── hub.page.ts              # layout principal (grid responsivo)
│           ├── hub.store.ts             # estado do hub (signals) — regra de negócio
│           ├── hub.store.spec.ts
│           ├── main-stream/
│           │   └── main-stream.component.ts (+ .spec)
│           ├── secondary-streams/
│           │   └── secondary-streams.component.ts (+ .spec)
│           ├── channel-tray/
│           │   ├── channel-tray.component.ts (+ .spec)
│           │   └── channel-card.component.ts (+ .spec)
│           └── live-chat/
│               └── live-chat.component.ts (+ .spec)
├── shared/
│   ├── ui/
│   │   ├── live-badge.component.ts
│   │   ├── status-placeholder.component.ts   # offline/indisponível/vazio
│   │   └── empty-state.component.ts
│   └── util/
│       ├── thumbnail.pipe.ts
│       └── safe-twitch-embed.pipe.ts
└── testing/
    ├── msw-handlers.ts          # handlers ProductAPI para desenvolvimento/teste
    └── jest-setup.ts

# Configuração de projeto na raiz (não é código de feature)
jest.config.ts
tsconfig.json / tsconfig.spec.json
angular.json
```

**Structure Decision**: SPA única (uma aplicação web frontend), código-fonte integralmente em `src/`
(Constituição I). Organização por **camadas horizontais**: `core` (transversal: auth, http,
config, erros), `data` (acesso à ProductAPI), `domain` (tipos + regras puras + mappers), `features`
(UI por tela), `shared` (UI/util reutilizáveis) e `testing` (mock). Regra de negócio isolada em
`hub.store.ts`/`auth.store.ts` (Constituição II), testável sem DOM.

## Constitution Check — Re-evaluation (post-Phase 1)

Após gerar `research.md`, `data-model.md`, `contracts/` e `quickstart.md`, o gate foi reavaliado:

| Princípio        | Efeito do design da Fase 1                                                                                                    | Status        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------- |
| I. Requisitos    | Todas as entidades/regras em `data-model.md` e os artefatos em `contracts/` referenciam FR/RN/CA; código permanece em `src/`. | PASS          |
| II. Camadas      | `data-model.md` separa clients (transporte) de stores (regra); contratos de componente só expõem I/O.                         | PASS          |
| III. Testes      | Tabela "Regras de negócio" em `data-model.md` mapeia 1:1 regra → spec; `quickstart.md` define o gate de testes.               | PASS          |
| IV. Dependências | `research.md → Consolidated dependency justification` cobre cada dependência.                                                 | PASS          |
| V. SQLite        | Permanece fora de escopo (ProductAPI); nenhum código de persistência no client.                                               | PASS (escopo) |
| VI. Stack        | Sem introdução de stack divergente; Angular 22 + Jest confirmados.                                                            | PASS          |
| VII. Idioma      | `contracts/` e mensagens definidas em pt-BR; tipos/arquivos em inglês.                                                        | PASS          |

**Resultado**: PASS mantido — design não introduziu violações. `Complexity Tracking` permanece vazio.

## Complexity Tracking

> Sem violações de constituição — seção intencionalmente vazia.
