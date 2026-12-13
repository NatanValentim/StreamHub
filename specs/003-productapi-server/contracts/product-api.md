# Contract — ProductAPI (Server): HTTP/JSON

**Type**: external web service contract (consumido pela SPA)
**Base URL**: `${API_BASE_URL}` (`http://localhost:3000` em desenvolvimento)
**Auth**: `Authorization: Bearer <token>` (anexado pela SPA) + cookie `HttpOnly` no bootstrap pós-callback

Erros seguem **ProblemDetails** (RFC 9457): `{ type, title, status, detail, code }`; mensagens em pt-BR.
Erro de validação → **400 + ProblemDetails** (Constituição III).

Este contrato **consolida** a superfície completa da ProductAPI (auth + sessão + logout + dados).
O fluxo OAuth (Authorization Code Grant) e o app access token estão detalhados em
[[../002-twitch-login/contracts/auth-api]] e não são duplicados aqui.

---

## Fluxo de autorização (resumo)

1. A SPA navega para `${API_BASE_URL}/auth/login?redirect_uri=<spa>/login/callback`.
2. A ProductAPI redireciona à autorização da Twitch e, no retorno, troca o `code` server-side.
3. A ProductAPI cria a sessão (SQLite), seta o cookie `HttpOnly` e redireciona ao callback da SPA.
4. A SPA chama `GET /auth/session` (cookie) e entra no hub. O `client_secret` nunca vai ao browser.

> Detalhes (endpoints da Twitch, escopos, app access token, `/validate`, `refresh_token`) em
> [[../002-twitch-login/contracts/auth-api]].

---

## Endpoints (SPA ↔ ProductAPI)

### 1) Iniciar login

`GET /auth/login?redirect_uri=<spa>/login/callback`

**302** → Twitch.

**Errors**: 400 `VALIDATION` (`redirect_uri` inválido/fora da lista permitida).

### 2) Callback da Twitch (server-side)

`GET /auth/callback?code=...&state=...` (ou `?error=access_denied`)

Troca o `code`, cria a sessão e **302** → SPA `/login/callback`; negação → `?error=cancelled`;
`code` ausente/`state` incompatível → `?error=invalid`.

### 3) Sessão atual

`GET /auth/session`

**200** (`SessionDto`):
```json
{ "token": "opaque", "userId": "tw-12345", "displayName": "Namarava", "avatarUrl": null, "expiresAt": "2026-12-12T00:00:00Z" }
```

**Errors**: 401 `UNAUTHENTICATED` (sem sessão válida).

### 4) Logout

`POST /auth/logout`

Revoga a sessão atual (FR-007). **204** em sucesso (ou 200 com corpo vazio).

**Errors**: 401 `UNAUTHENTICATED` (já não autenticado).

### 5) Canais seguidos

`GET /me/following`

**200** (`FollowingDto`):
```json
{ "channels": [ { "login": "shroud", "displayName": "shroud", "thumbnailUrl": null, "isLive": true, "title": "Ranked", "viewerCount": 12345 } ] }
```

Lista vazia → `{ "channels": [] }`. **Errors**: 401; 429 `RATE_LIMITED`; 504 `UPSTREAM_TIMEOUT`.

### 6) Status ao vivo de um canal

`GET /channels/{login}/live`

**200** (`LiveStatusDto`):
```json
{ "login": "shroud", "isLive": true, "title": "Ranked", "viewerCount": 12345, "thumbnailUrl": null }
```

**Errors**: 401; 404 `CHANNEL_NOT_FOUND`; 429; 504.

### 7) Disponibilidade de chat

`GET /channels/{login}/chat`

**200** (`ChatInfoDto`):
```json
{ "login": "shroud", "availability": "available" }
```

`availability` ∈ `available | disabled | unavailable`. **Errors**: 401; 404; 429; 504.

### 8) Conteúdo público — streams ao vivo

`GET /streams`

Dados públicos da Twitch (sem autenticação do espectador), servidos pela ProductAPI com o app access
token (`client_credentials`, FR-012).

**200** (`StreamDto[]`):
```json
{ "streams": [ { "userId": "u1", "login": "shroud", "title": "Ranked", "viewerCount": 12345, "thumbnailUrl": null } ] }
```

**Errors**: 429 `RATE_LIMITED`; 504 `UPSTREAM_TIMEOUT`.

### 9) Conteúdo público — categorias

`GET /categories`

**200** (`CategoryDto[]`):
```json
{ "categories": [ { "id": "g1", "name": "Just Chatting", "boxArtUrl": null } ] }
```

**Errors**: 429 `RATE_LIMITED`; 504 `UPSTREAM_TIMEOUT`.

---

## Códigos de erro

| code               | HTTP | Significado                                                      | UX (pt-BR)                                    |
| ------------------ | ---- | ---------------------------------------------------------------- | --------------------------------------------- |
| `VALIDATION`       | 400  | parâmetros inválidos                                             | mensagem de validação                         |
| `UNAUTHENTICATED`  | 401  | sem sessão válida (FR-006)                                       | "Sua sessão expirou. Entre novamente…"        |
| `AUTH_CANCELLED`   | 401  | autorização negada/cancelada (FR-004)                            | "Autorização cancelada. Tente novamente."     |
| `AUTH_INVALID`     | 400  | callback inválido — `code` ausente/`state` incompatível          | "Não foi possível concluir o login."          |
| `CHANNEL_NOT_FOUND`| 404  | canal inexistente                                                | "O canal solicitado não foi encontrado."      |
| `RATE_LIMITED`     | 429  | limite de requisições da Twitch                                  | "Muitas solicitações… Tente novamente."       |
| `UPSTREAM_TIMEOUT` | 504  | Twitch indisponível (FR-013)                                     | "Serviço da Twitch indisponível…"             |

---

## Política de resiliência (server)

- 429/timeout na Twitch → retry com backoff exponencial (máx. 3) antes de propagar erro (FR-013).
- 401 da Twitch (token revogado) → invalida a sessão → `UNAUTHENTICATED` (FR-006).
- Renovação silenciosa via `refresh_token` mantém a sessão ativa (FR-008).

## Escopos

- `user:read:follows` — leitura dos canais seguidos (necessário para o hub). Escopos gerenciados pela
  ProductAPI no passo de autorização (não expostos à SPA).
