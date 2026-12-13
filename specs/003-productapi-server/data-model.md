# Phase 1 — Data Model

**Feature**: ProductAPI (Server) | **Date**: 2026-12-05

Modelo de dados **persistidos pelo servidor** (SQLite — Constituição V). Dados de conteúdo (canais,
status, chat) são transitórios, buscados da Twitch e **não** persistidos.

---

## Entidades persistidas (SQLite)

### Session (sessão do espectador) — tabela `sessions`

| Campo                 | Tipo             | Origem                  | Regras                                                            |
| --------------------- | ---------------- | ----------------------- | ----------------------------------------------------------------- |
| `token`               | `string` (PK)    | servidor                | token opaco de sessão do produto; usado no cookie/Bearer           |
| `userId`              | `string`         | Twitch                  | identificador do espectador                                       |
| `displayName`         | `string`         | Twitch                  | exibido no shell                                                  |
| `avatarUrl`           | `string \| null` | Twitch                  | opcional                                                          |
| `expiresAt`           | `string` (ISO)   | servidor                | expirado → 401 → novo login (FR-006)                              |
| `twitchAccessToken`   | `string`         | Twitch (troca de `code`) | server-side; **nunca** no client                                  |
| `twitchRefreshToken`  | `string`         | Twitch (troca de `code`) | server-side; renovação silenciosa (FR-008)                        |
| `scope`               | `string[]`       | Twitch                  | escopos concedidos (ex.: `user:read:follows`)                     |

> A SPA (`AuthStore`) espelha apenas os campos **não sensíveis** (`token`, `userId`, `displayName`,
> `avatarUrl`, `expiresAt`); os tokens da Twitch ficam somente no servidor (FR-001/FR-012).

### AppAccessToken (token de aplicação) — tabela `app_tokens`

| Campo         | Tipo           | Origem                       | Regras                                                       |
| ------------- | -------------- | ---------------------------- | ------------------------------------------------------------ |
| `accessToken` | `string`       | Twitch (`client_credentials`) | server-side; ~60 dias                                        |
| `expiresAt`   | `string` (ISO) | Twitch                       | renovar antes da expiração; 401 da Twitch = gatilho (FR-012) |

> Cache server-side de token único para dados públicos; nunca exposto ao client.

---

## Entidades transitórias (não persistidas)

### Channel (canal seguido)

| Campo          | Tipo                 | Origem |
| -------------- | -------------------- | ------ |
| `login`        | `string`             | Twitch |
| `displayName`  | `string`             | Twitch |
| `thumbnailUrl` | `string \| null`     | Twitch |
| `isLive`       | `boolean`            | Twitch |
| `title`        | `string \| null`     | Twitch |
| `viewerCount`  | `number \| null`     | Twitch |

### LiveStatus (status ao vivo)

| Campo          | Tipo                 | Origem |
| -------------- | -------------------- | ------ |
| `login`        | `string`             | Twitch |
| `isLive`       | `boolean`            | Twitch |
| `title`        | `string \| null`     | Twitch |
| `viewerCount`  | `number \| null`     | Twitch |
| `thumbnailUrl` | `string \| null`     | Twitch |

### ChatInfo (disponibilidade de chat)

| Campo         | Tipo                                       | Origem |
| ------------- | ------------------------------------------ | ------ |
| `login`       | `string`                                   | Twitch |
| `availability`| `'available' \| 'disabled' \| 'unavailable'` | Twitch |

---

## Transições de estado (sessão)

```
(sem sessão) --login (authorize)--> (autorizando) --callback ok--> ativa
                                        \--callback nega/erro--> (sem sessão, com erro pt-BR)
ativa --validação ok--> ativa
ativa --expirada/revogada (Twitch 401)--> (sem sessão) [FR-006]
ativa --logout--> (sem sessão) [FR-007]
ativa --refresh_token--> ativa (renovada) [FR-008]
```

---

## Mapeamento DTO ↔ persistência

| DTO (ProductAPI → SPA)                                            | Persistido (SQLite) | Notas                              |
| ----------------------------------------------------------------- | ------------------- | ---------------------------------- |
| `SessionDto {token, userId, displayName, avatarUrl, expiresAt}`   | `sessions`          | campos sensíveis da Twitch omitidos |

---

## Regras de negócio (base para testes unitários)

| ID      | Regra                                            | Onde                          | Teste                    |
| ------- | ------------------------------------------------ | ----------------------------- | ------------------------ |
| FR-003  | Callback conclui a autenticação e cria a sessão  | `auth.service`                | auth.service.spec        |
| FR-004  | Negação/cancelamento mantém não autenticado      | `auth.service`                | auth.service.spec        |
| FR-006  | Sessão expirada/revogada → recusa + novo login   | `auth.service`                | auth.service.spec        |
| FR-007  | Logout revoga a sessão                           | `auth.service`                | auth.service.spec        |
| FR-008  | Renovação silenciosa via `refresh_token`         | `auth.service`/`twitch.client`| auth.service.spec        |
| FR-009  | Fornece canais seguidos                          | `following.service`           | following.service.spec   |
| FR-010  | Fornece status ao vivo                           | `live.service`                | live.service.spec        |
| FR-011  | Fornece disponibilidade de chat                  | `chat.service`                | chat.service.spec        |
| FR-012  | Obtém/cacheia app access token                   | `twitch.client`               | twitch.client.spec       |
| FR-013  | 429/timeout → retry + erro pt-BR                 | serviços                      | *.spec                   |
