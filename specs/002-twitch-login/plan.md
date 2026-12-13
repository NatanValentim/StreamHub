# Implementation Plan: Login via Twitch

**Branch**: `002-twitch-login` | **Date**: 2026-12-02 | **Spec**: [[spec]]

**Input**: Feature specification from `/specs/002-twitch-login/spec.md`

## Summary

A feature **Login via Twitch** detalha o fluxo de autenticação do Hub de Streams: o botão de login
autentica o espectador usando a **API da Twitch** por meio de OAuth (código de autorização), com a
comunicação com o provedor encapsulada pelo backend (**ProductAPI**). Este plano foca exclusivamente
no fluxo de login/sessão e é um **refinamento** da User Story 1 do plano `001-stream-hub`
(FR-001..FR-003), reutilizando a arquitetura já decidida lá (Angular 22 SPA + ProductAPI).

**Abordagem técnica**: o botão de login inicia o fluxo **Authorization Code Grant Flow** (client
confidencial) da Twitch, brokerizado pela ProductAPI (BFF) — o `client_secret` da Twitch fica só no
backend e nunca no browser. Após o callback, o client obtém a
sessão e a mantém em um `AuthStore` (signals), com guard/interceptor para exigir autenticação e
redirecionar ao login quando a sessão expira. Erros (negação/cancelamento, callback inválido, falha na
Twitch) são normalizados e exibidos em pt-BR.

## OAuth2 / Twitch Configuration

Credenciais e endpoints concretos do provedor, consumidos pela **ProductAPI** (BFF). O
`client_secret` e os tokens da Twitch **nunca** vão ao browser (Constituição — segurança). Os valores
vêm das variáveis de ambiente do backend (`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` em
`.env.development`/`.env.production`).

| Item | Valor | Uso |
|------|-------|-----|
| `CLIENT_ID` | `0akvl978yor5r2oll2xupwm7grznj1` | `client_id` no token + header `Client-Id` na Helix API |
| `CLIENT_SECRET` | `<TWITCH_CLIENT_SECRET>` | **somente server-side** (ProductAPI) |
| `ACCESS_TOKEN_URL` | `https://id.twitch.tv/oauth2/token` | troca de `code` (login) e de `client_credentials` (app token) |
| `GRANT_TYPE` | `client_credentials` (app token) · `authorization_code` (login) | seleciona o fluxo OAuth2 |
| `REDIRECT_URL` | `http://localhost:4200` (callback `/login/callback`) | URI registrado na Twitch; exact-match — ver [[auth-api]] |
| Header Twitch API | `Client-Id: 0akvl978yor5r2oll2xupwm7grznj1` | exigido em toda chamada à Helix API |

**Dois fluxos OAuth2 coexistem** (mesmas credenciais, `grant_type` distintos):

1. **Authorization Code Grant Flow** (`grant_type=authorization_code`) — **login do espectador**
   (US1/FR-002..004). Usa `REDIRECT_URL`; devolve `access_token` + `refresh_token` de usuário. Detalhado
   em [[auth-api]] e [[research]] (R1).
2. **Client Credentials Grant Flow** (`grant_type=client_credentials`) — **app access token**
   server-to-server (ProductAPI → Twitch), **sem usuário e sem redirect**. Usado pela ProductAPI para
   chamadas públicas à Helix API (streams/categorias do hub). `POST {ACCESS_TOKEN_URL}` com
   `client_id`, `client_secret`, `grant_type=client_credentials` → `access_token` (app, ~60 dias).

**Reuso de sessão existente ("SSO silencioso")**: ao abrir o hub, a SPA hidrata a sessão já registrada
(`sessionStorage` + `GET /auth/session`) e a ProductAPI renova silenciosamente o token da Twitch via
`refresh_token`, evitando novo login. **A leitura de cookies de `https://www.twitch.tv` pelo SPA é
inviável** (Same-Origin Policy — cookies são escopados por domínio e não são legíveis de
`http://localhost:4200`); a intenção de "se já está logado na Twitch, reusar as credenciais" é atendida
pela sessão do hub + refresh silencioso (ver [[research]] R7).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022), Angular 22 (standalone APIs, signals)

**Primary Dependencies**: `@angular/core` (standalone, signals), `@angular/common/http` (`HttpClient`,
functional interceptors), `@angular/router` (guards funcionais). Mesmo stack do `001-stream-hub`
(ver `research.md → R5`); **nenhuma dependência nova**.

**Storage**: N/A no client (sem persistência própria). Token de sessão em `sessionStorage`; a sessão
em si é mantida pela ProductAPI (SQLite — Princípio V, em `server/`).

**Testing**: **Jest** (`jest-preset-angular`) — unitários do `AuthStore`, `authGuard`,
`authInterceptor` e `LoginPage`; `HttpTestingController` para o client de auth.

**Target Platform**: Navegadores modernos (evergreen).

**Project Type**: Aplicação web frontend (SPA Angular) + backend externo **ProductAPI** (BFF que
encapsula a Twitch).

**Performance Goals**: conclusão do login ≤ 60 s a partir do clique (SC-001); redirecionamento à
autorização imediato após o clique.

**Constraints**: fluxo OAuth **Authorization Code Grant Flow** (client confidencial — há servidor; ver
[[research]] R1) para o login; **Client Credentials Grant Flow** (`client_credentials`) para o
app access token server-to-server da Helix API (ver [[research]] R7); `client_secret` da Twitch
**nunca** no browser; header `Client-Id` exigido nas chamadas à Helix; mensagens de erro em pt-BR
(FR-007); nenhum recurso protegido acessível sem autenticação (FR-008/SC-002); reuso de sessão
existente via sessão do hub + `refresh_token` (silent SSO) — leitura de cookies de `twitch.tv` pelo
SPA é inviável.

**Scale/Scope**: MVP — 1 fluxo (login), 1 tela (`login`) + núcleo de auth (`AuthStore`, guard,
interceptor, client). Subconjunto do `001-stream-hub`.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Constituição vigente: [[constitution]] v1.1.0.

| Princípio                                                                                   | Avaliação                                                                                                                                                            | Status        |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| **I. Requisitos** — código em `src/` (front) / `server/` (server-side), rastreável a RF/RN/CA                              | Todo código de feature em `src/`; backend (ProductAPI) co-localizado em `server/` (exceção justificada na seção ProductAPI (BFF)); artefatos referenciam FR/CA da spec `002`.                                                                                         | PASS          |
| **II. Camadas** — regra de negócio fora de endpoints/handlers; dados via serviço            | Regra de negócio (auth) no `AuthStore`; transporte no `AuthClient`; guard/interceptor só orquestram.                                                                 | PASS          |
| **III. Testes** — toda regra com teste unitário; validação 400 + ProblemDetails             | Toda regra (sessão, expiração, negação) com teste Jest; 400+ProblemDetails é contrato da ProductAPI.                                                                 | PASS          |
| **IV. Dependências** — nova dependência com justificativa escrita                           | Nenhuma dependência nova (reusa stack `001`).                                                                                                                        | PASS          |
| **V. SQLite**                                                                               | N/A ao client; persistência de sessão é da ProductAPI (SQLite), em `server/`.                                                                                      | PASS (escopo) |
| **VI. Stack** Angular 22 + Jest                                                             | Angular 22 + Jest, conforme constituição.                                                                                                                             | PASS          |
| **VII. Idioma** — nomes em inglês, mensagens pt-BR, commit `tipo(escopo) [req]`             | Classes/arquivos em inglês; mensagens pt-BR; commit com identificador FR/CA.                                                                                         | PASS          |

**Resultado do gate**: PASS — única exceção (ProductAPI co-localizada em `server/`) justificada na seção ProductAPI (BFF); `Complexity Tracking` vazio.

## Project Structure

### Documentation (this feature)

```text
specs/002-twitch-login/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões do fluxo OAuth
├── data-model.md        # Fase 1 — entidades de sessão/auth
├── quickstart.md        # Fase 1 — validação end-to-end
└── contracts/
    └── auth-api.md      # Fase 1 — contrato de autenticação (OAuth)
```

### Source Code (repository root)

Refinamento do `001-stream-hub`; apenas os arquivos de auth são o foco (subconjunto do layout de
`001`, código em `src/` — Constituição I):

```text
src/app/
├── core/auth/
│   ├── auth.store.ts           # estado de sessão (signals); regras login/logout
│   ├── auth.guard.ts           # CanActivateFn — exige auth (FR-008)
│   ├── auth.interceptor.ts     # anexa token; 401 → logout + redirect (FR-006)
│   └── oauth.ts                # inicia redirect OAuth (build de URL/estado)
├── data/
│   └── auth.client.ts          # HttpClient → ProductAPI (session/token)
└── features/login/
    ├── login.page.ts           # botão "Entrar com a Twitch" (FR-001/002)
    ├── login-callback.page.ts  # recebe retorno do OAuth; conclui sessão (FR-004)
    └── *.spec.ts
```

**Structure Decision**: Mesma organização em camadas do `001-stream-hub` (`core`, `data`, `features`),
limitada ao domínio de auth. Nenhuma mudança estrutural em relação ao plano `001` — apenas os arquivos
de login/sessão são o escopo desta feature.

### ProductAPI (BFF) — co-localizada em `server/`

O plano original tratava a ProductAPI como serviço externo. Para viabilizar o login ponta a ponta sem
depender de um serviço fora do repositório, a ProductAPI passou a ser **co-localizada** em `server/`
(Node, zero dependências: `node:http` + `node:sqlite` + `node:crypto`).

**Justificativa da exceção à Constituição I** ("código apenas em `src/`"): a ProductAPI é o *backend
externo (BFF)* já previsto neste plano e em [[auth-api]]; mantê-la sob `src/` misturaria o bundle
Angular com o processo Node. Persistência em SQLite (Constituição V).

```text
server/
├── package.json           # sem dependências (built-ins do Node)
├── .env.example           # AUTH_MODE, PORT, CORS, credenciais Twitch (server-side)
└── src/
    ├── index.mjs          # HTTP + roteamento + CORS + cookie
    ├── config.mjs         # configuração via environment
    ├── db.mjs             # node:sqlite — tabela `sessions`
    └── session.mjs        # token, cookie e sessão mock
```

- **Fluxo mock (`AUTH_MODE=mock`, padrão)**: `/auth/login` cria uma sessão de sandbox, grava em
  SQLite, seta o cookie `HttpOnly` e faz 302 para o callback da SPA; `GET /auth/session` devolve a
  sessão por cookie ou `Bearer`.
- **Fluxo real (`AUTH_MODE=twitch`)**: a implementar no passo seguinte — `/auth/login` → 302 para
  `https://id.twitch.tv/oauth2/authorize`; `/auth/callback` troca o `code` server-side e cria a
  sessão (o `client_secret` nunca chega ao browser).

## Constitution Check — Re-evaluation (post-Phase 1)

Após gerar `research.md`, `data-model.md`, `contracts/auth-api.md` e `quickstart.md`, o gate foi
reavaliado: o fluxo OAuth (Authorization Code Grant Flow via BFF) e o app access token
(Client Credentials, também server-to-server) mantêm o `client_secret` fora do browser e a regra de
sessão isolada no `AuthStore`; nenhuma dependência nova; mensagens pt-BR. **PASS mantido.**

## Complexity Tracking

> Sem violações de constituição — seção intencionalmente vazia.
