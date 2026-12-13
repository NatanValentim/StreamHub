# Contract — ProductAPI (REST/JSON)

**Type**: external web service contract (consumed by the SPA)
**Base URL**: `${API_BASE_URL}` (env; ver `core/config/app-config.ts`)
**Content-Type**: `application/json`
**Auth**: `Authorization: Bearer <token>` (anexado por `authInterceptor`)

Todos os erros seguem **ProblemDetails** (RFC 9457):
```json
{ "type": "string", "title": "string", "status": 400, "detail": "string", "code": "STRING_CODE" }
```
`code` mapeia para `AppError.code` (ver `data-model.md`). Mensagens (`title`/`detail`) já em pt-BR.
Erro de validação → **400 + ProblemDetails** (Constituição III).

---

## 1) Login

`POST /auth/login`

**Request**:
```json
{ "provider": "twitch", "redirectUri": "https://app.example/callback" }
```
**200 Response** (`LoginResultDto`):
```json
{
  "token": "opaque-string",
  "expiresAt": "2026-11-28T12:00:00Z",
  "session": {
    "userId": "tw-12345",
    "displayName": "Namarava",
    "avatarUrl": "https://.../avatar.png"
  }
}
```
**Errors**:
| Status | code | Quando |
|--------|------|--------|
| 400 | `VALIDATION` | `provider`/`redirectUri` inválidos |
| 401 | `AUTH_CANCELLED` | autorização negada/cancelada (US1 cenário 2) |

> Fluxo OAuth (redirect) é responsabilidade da ProductAPI; o client apenas inicia e consome o token.

---

## 2) Sessão atual

`GET /auth/session`

**200** (`SessionDto`):
```json
{ "userId": "tw-12345", "displayName": "Namarava", "avatarUrl": "https://.../avatar.png", "expiresAt": "2026-11-28T12:00:00Z" }
```
**Errors**:
| Status | code | Ação no client |
|--------|------|----------------|
| 401 | `UNAUTHENTICATED` | logout + redirect `/login` (FR-003/CE07) |

---

## 3) Canais seguidos

`GET /me/following`

**200** (`FollowingDto`):
```json
{
  "channels": [
    { "login": "shroud", "displayName": "shroud", "thumbnailUrl": "https://.../s.jpg", "isLive": true, "title": "Ranked", "viewerCount": 12345 },
    { "login": "ninja",  "displayName": "Ninja",  "thumbnailUrl": null, "isLive": false, "title": null, "viewerCount": null }
  ]
}
```
**Notas**: `thumbnailUrl` pode ser `null`/inválido → client exibe placeholder (FR-008/CE05).
Lista vazia → tray vazio + orientação (FR-009/CE03).
**Errors**: 401 `UNAUTHENTICATED`; 429 `RATE_LIMITED`; 504 `UPSTREAM_TIMEOUT`.

---

## 4) Status ao vivo de um canal

`GET /channels/{login}/live`

**200** (`LiveStatusDto`):
```json
{ "login": "shroud", "isLive": true, "title": "Ranked", "viewerCount": 12345, "thumbnailUrl": "https://.../s.jpg", "chatAvailability": "available" }
```
`chatAvailability` ∈ `available | disabled | unavailable` (FR-024/CE09).
**Errors**: 401; 404 `CHANNEL_NOT_FOUND`; 429 `RATE_LIMITED`; 504 `UPSTREAM_TIMEOUT`.

---

## 5) Disponibilidade de chat

`GET /channels/{login}/chat`

**200** (`ChatInfoDto`):
```json
{ "login": "shroud", "availability": "available" }
```
**Errors**: 401; 429; 504. Em `disabled`/`unavailable` → painel vazio (FR-024). Falha de rede →
`AppError.retriable=true` → botão "tentar novamente" (FR-025/CE10).

---

## Política de resiliência (lado client — `retryInterceptor`)

- **Retry**: apenas `429` e timeout (status `0` / `TimeoutError`).
- **Backoff exponencial**: 3 tentativas; ~300ms → 600ms → 1200ms (jitter leve).
- Esgotado → propaga `AppError` (ex.: `RATE_LIMITED`) com `retriable=true`.
- `HubStore.refresh` em falha → `trayState='unavailable'` (FR-010/CE06).
- `401` **não** sofre retry → `authInterceptor` faz logout + redirect (FR-003).

## Contrato de status HTTP usados

| HTTP | code | Categoria |
|------|------|-----------|
| 400 | `VALIDATION` | ProblemDetails de validação (Constituição III) |
| 401 | `UNAUTHENTICATED` / `AUTH_CANCELLED` | auth |
| 404 | `CHANNEL_NOT_FOUND` | recurso |
| 429 | `RATE_LIMITED` | resiliência (retry) |
| 504 | `UPSTREAM_TIMEOUT` | resiliência (retry) |
