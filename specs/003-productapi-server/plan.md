# Implementation Plan: ProductAPI (Server)

**Branch**: `003-productapi-server` | **Date**: 2026-12-05 | **Spec**: [[spec]]

**Input**: Feature specification from `/specs/003-productapi-server/spec.md`

## Summary

A **ProductAPI (BFF)** que intermedeia o login via Twitch, mantém a sessão do espectador e fornece ao
hub os dados de conteúdo (canais seguidos, status ao vivo, chat). Abordagem técnica: um serviço
**Node.js sem dependências de runtime** (módulos nativos `node:http`, `node:sqlite`, `node:crypto`),
com persistência em **SQLite**, fluxo OAuth **Authorization Code Grant** brokerizado (o `client_secret`
nunca vai ao browser) e **Client Credentials Grant** para dados públicos da Twitch. Reutiliza as
decisões OAuth já consolidadas em [[../002-twitch-login/research]] (R1–R7).

O backend já implementa o fluxo **Twitch real** (`server/`, Authorization Code Grant) e desbloqueia o
login `login → callback → hub` ponta a ponta; os endpoints de dados (seguidos/live/chat) são o próximo
passo deste plano.

## Technical Context

**Language/Version**: Node.js ≥ 22.5 (ESM, JavaScript puro — sem etapa de build)

**Primary Dependencies**: Nenhuma em runtime — `node:http`, `node:sqlite`, `node:crypto` (Constituição IV)

**Storage**: SQLite via `node:sqlite` (Constituição V) — `server/data/sessions.db`

**Testing**: Jest (Constituição VI), com configuração própria do servidor; testes **unitários** das
regras de sessão/auth/dados e testes de **integração** (caminho feliz por endpoint) (Constituição III)

**Target Platform**: Servidor Linux/macOS (Node); desenvolvimento em `http://localhost:3000`

**Project Type**: Web service (backend / BFF)

**Performance Goals**: validação de sessão e dados do hub em < 3 s (SC-005); login concluído ≤ 60 s
(SC-001)

**Constraints**: `client_secret` e tokens da Twitch nunca saem do servidor (FR-001/FR-012); zero
dependências novas de runtime; mensagens pt-BR (FR-013); SQLite (Constituição V); Jest (Constituição
VI); CORS restrito à SPA (`http://localhost:4200`)

**Scale/Scope**: MVP — 1 serviço (ProductAPI) com endpoints de auth/sessão/logout + dados (seguidos,
status ao vivo, chat); fluxo Twitch real

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Constituição vigente: [[constitution]] v1.1.0.

| Princípio                                                                       | Avaliação                                                                                                                                                              | Status       |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| **I. Requisitos** — código em `src/` (front) / `server/` (server-side)                                         | Backend co-localizado em `server/` (fora do `src/` da SPA). Exceção justificada: a ProductAPI é o *backend externo (BFF)* previsto na spec; `src/` é o bundle Angular. | PASS (just.) |
| **II. Camadas** — regra de negócio fora de handlers; dados via serviço          | Regras de sessão/auth/dados em serviços (`auth/`, `data/`); handlers HTTP só orquestram; acesso a dados via serviço.                                                   | PASS         |
| **III. Testes** — toda regra com teste unitário; todo endpoint com teste de integração; 400 + ProblemDetails | Regras com teste Jest; teste de integração (caminho feliz) por endpoint; erros de validação → 400 + ProblemDetails (RFC 9457). | PASS         |
| **IV. Dependências** — nova dependência com justificativa escrita               | Zero dependências novas de runtime (módulos nativos); Jest já presente (dev).                                                                                          | PASS         |
| **V. SQLite**                                                                   | Sessões persistidas em SQLite (`node:sqlite`); acesso via camada de serviço.                                                                                           | PASS         |
| **VI. Stack** Angular 22 + Node; Jest                                           | Node (backend) + Jest; sem nova stack/runner.                                                                                                                          | PASS         |
| **VII. Idioma** — nomes em inglês, mensagens pt-BR, commit `tipo(escopo) [req]` | Arquivos/classes em inglês; mensagens pt-BR; commits com identificador FR.                                                                                             | PASS         |

**Resultado do gate**: PASS — única exceção (co-localização em `server/`) justificada acima; `Complexity
Tracking` vazio.

## Project Structure

### Documentation (this feature)

```text
specs/003-productapi-server/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões do servidor
├── data-model.md        # Fase 1 — entidades persistidas (sessão, tokens)
├── quickstart.md        # Fase 1 — validação end-to-end
└── contracts/
    └── product-api.md   # Fase 1 — contrato HTTP da ProductAPI (auth + dados)
```

### Source Code (repository root)

Co-localizada em `server/` (backend) — subconjunto do layout em camadas exigido pela Constituição II:

```text
server/
├── package.json               # zero dependências; scripts start/dev/test
├── jest.config.mjs            # Jest para o backend (Constituição VI)
├── .env.example               # PORT, CORS, credenciais Twitch (server-side)
├── README.md
├── src/
    ├── index.mjs              # HTTP server + roteamento + CORS; exporta createServer() p/ testes
    ├── config.mjs             # configuração via environment
    ├── db.mjs                 # SQLite — conexão + schema (Constituição V)
    ├── session.mjs            # token/cookie de sessão + criação de sessão
    ├── auth/
    │   ├── oauth.mjs          # URL de autorização / parsing do callback (R1)
    │   ├── twitch.client.mjs  # chamadas à Twitch (troca de token, dados)
    │   └── auth.service.mjs   # regras login/callback/sessão/logout (Constituição II)
    ├── data/
    │   ├── following.service.mjs   # canais seguidos (FR-009)
    │   ├── live.service.mjs        # status ao vivo (FR-010)
    │   └── chat.service.mjs        # disponibilidade de chat (FR-011)
    ├── http/
    │   ├── problem-details.mjs     # respostas RFC 9457 (Constituição III)
    │   └── retry.mjs               # retry com backoff p/ Twitch 429/timeout (FR-013)
    └── test/
        ├── auth.integration.spec.mjs  # happy path /auth/* (US1/US2)
        └── data.integration.spec.mjs  # happy path /me/following, /channels/* (US3/US4)
```

**Structure Decision**: backend co-localizado em `server/` (exceção justificada à Constituição I, pois
`src/` é o bundle Angular da SPA e a ProductAPI é o BFF). Camadas: handlers (`index.mjs`) → serviços
(`auth/`, `data/`) → acesso a dados (`db.mjs`, `twitch.client.mjs`). `index.mjs` exporta `createServer()`
para viabilizar os testes de integração (`server/test/*.integration.spec.mjs`). O código base
(`index.mjs`, `config.mjs`, `db.mjs`, `session.mjs`) e os módulos `auth/` (`oauth.mjs`,
`twitch.client.mjs`, `auth.service.mjs`) já existem; os módulos `data/` e os demais testes são
adicionados nas fases seguintes.

## Constitution Check — Re-evaluation (post-Phase 1)

Após gerar `research.md`, `data-model.md`, `contracts/product-api.md` e `quickstart.md`, o gate foi
reavaliado: a persistência continua em SQLite (`node:sqlite`), a regra de negócio fica isolada em
serviços (`auth/`, `data/`) com os handlers apenas orquestrando, zero dependências novas de runtime,
testes unitários e de integração em Jest e mensagens pt-BR. O `client_secret` e os tokens da Twitch permanecem exclusivamente no
servidor. **PASS mantido** — a única exceção (co-localização em `server/`) segue justificada.

## Complexity Tracking

> Sem violações de constituição além da exceção já justificada — seção intencionalmente vazia.
