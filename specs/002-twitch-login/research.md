# Phase 0 — Research & Decisions

**Feature**: Login via Twitch | **Date**: 2026-12-02

Resolve as incógnitas do Technical Context e registra as decisões específicas do fluxo de login. As
decisões de arquitetura já consolidadas no `001-stream-hub` (Angular 22 standalone/signals, Jest,
Material, interceptors) são **reutilizadas** — ver `../001-stream-hub/research.md` (R2–R11) e não são
repetidas aqui.

---

## R1 — Fluxo OAuth: Authorization Code Grant Flow (client confidencial) via ProductAPI (BFF)

**Decisão**: O botão de login inicia o fluxo **Authorization Code Grant Flow** da Twitch, brokerizado
pela **ProductAPI** (BFF). Como o produto **tem servidor** (a ProductAPI armazena com segurança o
`client_secret` e faz chamadas server-to-server), o app é do **tipo Confidential** — o fluxo padrão
Authorization Code é o correto, **sem PKCE** (PKCE é para apps *sem* servidor).

Fluxo (endpoints oficiais — https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/):

1. `LoginPage` → navega para `${API_BASE_URL}/auth/login?redirect_uri=<spa>/login/callback`.
2. ProductAPI → 302 → `https://id.twitch.tv/oauth2/authorize?response_type=code&client_id=<twitch_client_id>&redirect_uri=<productapi>/auth/callback&scope=user:read:follows&state=<random>`.
3. Usuário autoriza (ou nega) na Twitch.
4. Twitch → 302 → ProductAPI `/auth/callback?code=...&state=...` (ou `?error=access_denied&error_description=...`).
5. ProductAPI → `POST https://id.twitch.tv/oauth2/token` (`client_id`, `client_secret`, `code`,
   `grant_type=authorization_code`, `redirect_uri`) → recebe `access_token` + `refresh_token` +
   `expires_in` + `scope`.
6. ProductAPI cria a própria sessão (SQLite) → 302 → SPA `/login/callback`.
7. SPA `/login/callback` → `GET /auth/session` → `AuthStore` → entra no hub.

**Rationale**: A spec exige "usar a api da twitch" + "código de autorização" (Assumptions) com a
comunicação encapsulada pelo backend. A Twitch distingue os fluxos pelo tipo de client: **com servidor
→ Authorization Code Grant Flow** (client secret no backend); **sem servidor → PKCE**. A ProductAPI é
um client **confidential**, então o `client_secret` nunca fica no browser e PKCE é desnecessário.

**Alternatives considered**:
- *PKCE-enhanced Authorization Code Grant Flow*: rejeitado — destina-se a apps **sem** servidor
  (client-side JS/mobile); aqui existe a ProductAPI.
- *Implicit Grant Flow*: rejeitado — a própria Twitch desaconselha (recomenda Authorization Code/PKCE).
- *SPA chamar a Twitch diretamente segurando client secret*: rejeitado — segredo exposto no browser.

**Risco/Ação**: se a ProductAPI real expuser um fluxo divergente, atualizar `contracts/auth-api.md`.

---

## R2 — Estado de sessão e armazenamento do token

**Decisão**: `AuthStore` (signals) mantém `session: signal<Session | null>` com `isAuthenticated`
(computed). O token é armazenado em `sessionStorage` e anexado como `Authorization: Bearer` pelo
`authInterceptor`. `GET /auth/session` hidrata a sessão na carga.

**Rationale**: consistente com `001` (R10); `sessionStorage` reduz a superfície de XSS persistente
vs `localStorage`.

**Alternatives considered**: `localStorage` (rejeitado — token persistente); cookie HttpOnly
(alternativa válida para o padrão BFF — registrada, mas mantém Bearer para consistência com `001`).

---

## R3 — Negação/cancelamento e callback inválido

**Decisão**: Twitch retorna `error=access_denied` (negação/cancelamento) ou o callback chega sem `code`
/ com `state` incompatível (CE05) → a ProductAPI responde `401 AUTH_CANCELLED` / `400 VALIDATION`;
o client mantém o espectador não autenticado e exibe mensagem pt-BR com opção de tentar novamente
(FR-005, FR-007, CE01, CE02, CE05).

**Rationale**: US2/FR-005 exigem não autenticar em negação/cancelamento e orientar claramente.

**Alternatives considered**: tratar negação como erro genérico (rejeitado — a spec exige orientação
específica em pt-BR).

---

## R4 — Sessão expirada / token inválido

**Decisão**: `authGuard` (CanActivateFn) bloqueia rotas protegidas sem sessão (FR-008); `authInterceptor`
em `401` faz logout e redireciona ao login (FR-006, CE03). Espectador já autenticado que abre `/login`
é redirecionado ao hub (US3 cenário 2 / CE06).

**Rationale**: FR-006/FR-008/SC-002/SC-004; consistente com `001` (R10).

---

## R5 — Reuso da arquitetura do `001-stream-hub`

**Decisão**: Nenhuma dependência nova. Reutiliza: Angular 22 standalone + signals (001 R2), stores de
signals (001 R3), interceptors funcionais + tratamento de erro pt-BR (001 R4), Jest (001 R5), Material
tema sci-fi (001 R6). Apenas o domínio de auth é detalhado nesta feature.

**Rationale**: Constituição IV (YAGNI) — a feature de login é um refinamento do `001`, não um novo
produto.

---

## R6 — Escopos e validação de token (/validate)

**Decisão**: Escopo mínimo para ler os canais seguidos: `user:read:follows`. A ProductAPI gerencia os
escopos no passo de autorização. Como o produto mantém sessão OAuth, ele MUST chamar
`GET https://id.twitch.tv/oauth2/validate` (server-to-server) para confirmar que o token segue válido;
token inválido (401) → invalida a sessão → novo login (FR-006/CE03).

**Rationale**: `user:read:follows` é o escopo de leitura de seguidos; `/validate` é exigência oficial
para apps de terceiros que mantêm sessão, mapeando para FR-006/SC-004.

**Alternatives considered**: confiar apenas no `expires_in` local (rejeitado — o token pode ser
revogado antes: senha alterada, app desconectado na Twitch, revogação manual).

---

## R7 — App access token (client_credentials) e reuso de sessão (SSO silencioso)

**Decisão**: Além do login do usuário (R1), a ProductAPI usa o fluxo **Client Credentials Grant Flow**
para obter um **app access token** da Twitch e chamar endpoints públicos da Helix (streams,
categorias) sem contexto de usuário. Configuração: `POST https://id.twitch.tv/oauth2/token` com
`client_id=0akvl978yor5r2oll2xupwm7grznj1`, `client_secret` (somente backend) e
`grant_type=client_credentials` → `{ access_token, expires_in(~60 dias), token_type=bearer }`. Toda
chamada à Helix usa o header `Client-Id: <client_id>` + `Authorization: Bearer <token>`.

Para **reuso de sessão existente** (evitar novo login): a SPA hidrata a sessão do hub via
`sessionStorage` + `GET /auth/session` (US3/CE06); quando o token da Twitch expira, a ProductAPI renova
silenciosamente com o `refresh_token`. **A leitura de cookies de `https://www.twitch.tv` pelo SPA é
inviável** (Same-Origin Policy: cookies são escopados por domínio e não são legíveis de
`http://localhost:4200` nem de qualquer outro origin); a intenção — "se o usuário já está logado,
reusar as credenciais" — é atendida pela sessão do hub + refresh silencioso, não por cookies.

**Rationale**: o hub precisa de dados públicos da Twitch (streams/categorias) mesmo sem usuário —
`client_credentials` é o fluxo oficial de app access token. O SSO silencioso é uma exigência de UX;
cookies cross-origin não são tecnicamente acessíveis a uma SPA.

**Alternatives considered**:
- *Ler cookies de `twitch.tv` no SPA*: rejeitado — impossível por Same-Origin Policy (domínio da
  Twitch, não legível por `localhost:4200`).
- *Extensão de navegador rodando em `twitch.tv`*: fora do escopo MVP (SPA Angular standalone).
- *Implicit/PKCE para tudo*: rejeitado — há servidor (ProductAPI); `client_credentials` +
  `authorization_code` cobrem os dois casos.

**Risco/Ação**: o app access token vale ~60 dias — a ProductAPI deve cachear e renovar antes da
expiração e tratar 401 da Helix como gatilho de renovação.

---

## Consolidated dependency justification (Constituição IV)

Nenhuma dependência nova é adicionada — o stack já está justificado em `001-stream-hub/research.md`.
O fluxo OAuth usa apenas `@angular/router` e `@angular/common/http`, já presentes.

## Open items

Nenhum `NEEDS CLARIFICATION` restante. A intenção de "reusar login existente via cookies da Twitch"
foi fechada em R7 (inviável cross-origin; substituída por sessão do hub + `refresh_token`). Risco
externo único: divergência do fluxo real da ProductAPI (R1), mitigado por [[auth-api]] como fonte única.

## Output

`research.md` concluído. Prosseguir para Fase 1.
