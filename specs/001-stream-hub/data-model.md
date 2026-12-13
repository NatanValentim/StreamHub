# Phase 1 — Data Model

**Feature**: Hub de Streams (SPA Angular 22) | **Date**: 2026-11-28

Modelo de dados do **client** (SPA). Os tipos de domínio em `src/app/domain/models/` são a forma
consumida pela UI/stores; os DTOs da ProductAPI são mapeados para eles em `src/app/domain/mappers/`.
Persistência real é da ProductAPI (fora de `src/`); aqui modelamos estado e regras do client.

---

## Enums / Union types

```ts
// domínio
type LiveStatus = 'live' | 'offline';

type TrayState = 'idle' | 'loading' | 'ready' | 'empty' | 'unavailable'; // FR-009/FR-010/CE06
type ChatAvailability = 'available' | 'disabled' | 'unavailable';        // FR-024/CE09
type RefreshTrigger = 'manual' | 'interval' | 'initial';
type ErrorSeverity = 'info' | 'warning' | 'error';
```

---

## Entidades

### Session (Espectador autenticado) — `Session`

| Campo | Tipo | Origem | Regras |
|-------|------|--------|--------|
| `userId` | `string` | `GET /auth/session` | identificador do espectador |
| `displayName` | `string` | `GET /auth/session` | exibido no shell |
| `avatarUrl` | `string \| null` | `GET /auth/session` | opcional |
| `token` | `string` | `POST /auth/login` | guardado em `sessionStorage` (R10) |
| `expiresAt` | `string (ISO)` | login/session | se expirado → 401 → login (FR-003/CE07) |

**Estado**: representado por `AuthStore.session: signal<Session | null>`.
**Derivados**: `isAuthenticated = computed(() => session() !== null)`.

---

### Channel (Canal seguido) — `Channel`

Espelha `Canal` da spec.

| Campo | Tipo | Regras |
|-------|------|--------|
| `login` | `string` | identificador único (URL-safe); chave |
| `displayName` | `string` | nome exibido |
| `thumbnailUrl` | `string \| null` | se inválido/ausente → placeholder (FR-008/CE05) |
| `liveStatus` | `LiveStatus` | `live` \| `offline` |
| `title` | `string \| null` | só quando live |
| `viewerCount` | `number \| null` | opcional (exibição) |
| `chatAvailability` | `ChatAvailability` | usado pela principal (FR-024) |

**Identidade**: `login` é a chave natural.

---

### FeaturedStreamItem (posição de stream) — `StreamSlot`

Derivado; não persistido.

| Slot | Conteúdo | Regra |
|------|----------|-------|
| `main` | 1 `Channel` | FR-012 — apenas um |
| `secondary[0..1]` | até 2 `Channel` ao vivo | FR-018 |
| (tray) | todos os seguidos ≠ main | FR-005 |

```ts
interface StreamSlot {
  channel: Channel;
  role: 'main' | 'secondary';
  muted: boolean;       // secondary → true (FR-019)
  quality: 'default' | '360p'; // secondary → '360p'
}
```

---

### ChatState (Painel de chat da principal) — `ChatState`

| Campo | Tipo | Regra |
|-------|------|-------|
| `channelLogin` | `string` | = principal atual (FR-022) |
| `availability` | `ChatAvailability` | disabled/unavailable → estado vazio (FR-024/CE09) |
| `loadError` | `AppError \| null` | permite retry (FR-025/CE10) |

**Invariante**: existe **no máximo um** `ChatState` ativo e ele sempre aponta para `mainChannel`
(FR-023 / SC-005).

---

### AppError (Erro normalizado) — `AppError`

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `code` | `string` | ex.: `UNAUTHENTICATED`, `RATE_LIMITED`, `UPSTREAM_TIMEOUT`, `VALIDATION` |
| `message` | `string` | mensagem em pt-BR (Constituição VII) |
| `severity` | `ErrorSeverity` | informa estilo do feedback |
| `retriable` | `boolean` | habilita botão "tentar novamente" |
| `httpStatus` | `number \| null` | status original |

Produzido pelo `errorInterceptor`; ProblemDetails (`status`,`title`,`detail`,`code`) → `AppError`.

---

## Estado agregado do hub — `HubState`

Estado mantido por `HubStore` (signals):

| Signal | Tipo | Default | Requisito |
|--------|------|---------|-----------|
| `channels` | `Channel[]` | `[]` | FR-004 |
| `mainChannelLogin` | `string \| null` | auto (1º ao vivo) | FR-012/FR-013 |
| `secondaryLogins` | `string[]` (≤2) | auto | FR-018/FR-019 |
| `trayState` | `TrayState` | `'idle'` | FR-009/FR-010 |
| `chat` | `ChatState \| null` | `null` | FR-021..FR-025 |
| `lastError` | `AppError \| null` | `null` | feedback |
| `requestSeq` | `number` | `0` | FR-016 / CE08 |

**Computed derivados**:
- `mainChannel = computed(() => channels().find(c => c.login === mainChannelLogin()) ?? null)`
- `secondaryChannels = computed(() => secondaryLogins().map(fromChannels))`
- `trayChannels = computed(() => channels().filter(c => c.login !== mainChannelLogin()))`
- `hasChannels = computed(() => channels().length > 0)`
- `chatChannel = computed(() => mainChannel())`

---

## Regras de negócio (validações/estados) — base para testes unitários

| ID | Regra | Onde | Teste |
|----|-------|------|-------|
| FR-002 | Sem sessão não acessa hub | `authGuard`, `AuthStore` | guard spec |
| FR-013 | Só canal `live` promovível | `HubStore.promote` | hub.store.spec |
| FR-015 | Principal anterior volta ao tray se seguir ao vivo | `HubStore.promote` | hub.store.spec |
| FR-012 | Apenas 1 principal | `HubStore` (mainChannelLogin único) | hub.store.spec |
| FR-016/CE08 | Última interação prevalece (`requestSeq`) | `HubStore.promote` | hub.store.spec |
| FR-017/CE01 | Principal offline fica preso até voltar | `HubStore.onChannelWentOffline` | hub.store.spec |
| FR-018 | Máx. 2 secundárias | `HubStore.assignSecondaries` | hub.store.spec |
| FR-019 | Secundárias muted + 360p | `StreamSlot` derivado | componente spec |
| FR-022/023 | Chat segue principal; um só painel | `HubStore`/`LiveChatComponent` | componente spec |
| FR-024/CE09 | Chat disabled → vazio | `LiveChatComponent` `@if` | componente spec |
| FR-025/CE10 | Erro de chat → retry | `LiveChatComponent` | componente spec |
| FR-009/CE03 | Tray vazio → orientação | `ChannelTrayComponent` `@empty` | componente spec |
| FR-008/CE05 | Thumbnail inválida → placeholder | `ChannelCardComponent` | componente spec |
| FR-010/CE06 | 429/timeout → retry + indisponível | `retryInterceptor`,`HubStore.refresh` | interceptor spec |

---

## Transições de estado (máquina de estados — HubStore)

### Promoção de stream principal
```
states: mainChannelLogin
event: promote(candidateLogin)
guard: channels[candidate].liveStatus === 'live'           // FR-013
      && candidateLogin !== mainChannelLogin               // no-op
action:
  seq = ++requestSeq                                       // FR-016
  previous = mainChannelLogin
  if (seq is current) mainChannelLogin = candidateLogin    // última prevalece
  if (previous != null && channels[previous].liveStatus === 'live')
      ensure previous is in tray (it always is, since tray = following != main)  // FR-015
  secondaryLogins -= candidateLogin (se estava)             // FR-018 mantém ≤2
  chat = { channelLogin: candidateLogin, ... }              // FR-022/023
```

### Principal sai do ar (CE01/FR-017)
```
event: liveStatus(main) -> offline
action: mainChannel.liveStatus = 'offline'; mainChannelLogin stays but "locked"
        (não pode ser promovido de novo até voltar a 'live')
```

### Refresh do tray (FR-007/CE06)
```
event: interval tick | manual | initial
action: trayState = 'loading'
  try followingClient.getLiveStatuses() → reconcile channels (live/thumbnail/title)
      trayState = channels.length ? 'ready' : 'empty'        // FR-009
  catch AppError(retriable) after backoff exaurido
      trayState = 'unavailable'                              // FR-010
      lastError = err; notification (snackbar)
```

---

## Mapeamento DTO ↔ Domain (resumo; detalhe em `contracts/product-api.md`)

| DTO (ProductAPI) | Domain | Notas |
|------------------|--------|-------|
| `SessionDto {userId, displayName, avatarUrl, expiresAt}` | `Session` | `token` vem do login |
| `FollowingDto {channels: ChannelDto[]}` | `Channel[]` | |
| `ChannelDto {login, displayName, thumbnailUrl, isLive, title?, viewerCount?}` | `Channel` | `isLive → liveStatus` |
| `ChatInfoDto {availability}` | `ChatAvailability` | |
