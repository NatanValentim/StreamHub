# Phase 1 — Data Model

**Feature**: Login via Twitch | **Date**: 2026-12-02

Modelo de estado do **client** para o fluxo de login/sessão. Persistência real é da ProductAPI
(SQLite, fora de `src/`). Tipos em `src/app/domain/models/` (reuso do `001-stream-hub`).

---

## Enums / Union types

```ts
type AuthStatus = 'unauthenticated' | 'authenticating' | 'authenticated' | 'failed';
// 'failed' carrega o AppError para exibição em pt-BR (FR-007)
```

---

## Entidades

### Session (espectador autenticado) — `Session`

| Campo | Tipo | Origem | Regras |
|-------|------|--------|--------|
| `userId` | `string` | `GET /auth/session` | identificador do espectador |
| `displayName` | `string` | `GET /auth/session` | exibido no shell |
| `avatarUrl` | `string \| null` | `GET /auth/session` | opcional |
| `token` | `string` | sessão ProductAPI (pós-callback) | guardado em `sessionStorage` (token de sessão do produto) |
| `expiresAt` | `string (ISO)` | login/session | expirado → 401 → login (FR-006/CE03) |

**Estado**: `AuthStore.session: signal<Session | null>`.
**Derivados**: `isAuthenticated = computed(() => session() !== null)`.

**Nota**: o `access_token`/`refresh_token` da Twitch (login) e o **app access token**
(`client_credentials`) vivem **somente** na ProductAPI (server-side, com `client_secret`); o client
guarda apenas o token de sessão do produto e sua expiração. O app access token não tem representação no
client (é interno da ProductAPI, ver [[auth-api]]).

### Estado do AuthStore — `AuthState`

| Campo | Tipo | Default | Requisito |
|-------|------|---------|-----------|
| `session` | `Session \| null` | `null` | FR-004 |
| `status` | `AuthStatus` | `'unauthenticated'` | FR-001/002 |
| `error` | `AppError \| null` | `null` | FR-007/CE01/02/05 |

---

## Regras de negócio (base para testes unitários)

| ID | Regra | Onde | Teste |
|----|-------|------|-------|
| FR-002 | Botão de login inicia OAuth via Twitch | `LoginPage` | login.page.spec |
| FR-004 | Callback conclui a sessão | `AuthStore.completeLogin` | auth.store.spec |
| FR-005 | Negação/cancelamento mantém não autenticado | `AuthStore` | auth.store.spec |
| FR-006 | Sessão expirada/token inválido → redirect | `authGuard`/`authInterceptor` | guard/interceptor spec |
| FR-007 | Falha de auth → mensagem pt-BR + retry | `AuthStore`/`LoginPage` | auth.store.spec |
| FR-008 | Sem auth não acessa recurso protegido | `authGuard` | guard spec |
| CE06 | Já autenticado abre `/login` → hub | `authGuard`/`LoginPage` | guard spec |

---

## Transições de estado (máquina de estados — AuthStore)

```
unauthenticated --login()--> authenticating --completeLogin(ok)--> authenticated
                                        \--completeLogin(deny/erro)--> failed
                                                                      \--tentar novamente--> unauthenticated
authenticated --logout()/401--> unauthenticated
```

---

## Mapeamento DTO ↔ Domain

| DTO (ProductAPI) | Domain | Notas |
|------------------|--------|-------|
| `SessionDto {userId, displayName, avatarUrl, expiresAt}` | `Session` | `token` vem do callback |
