# Phase 1 — Data Model

**Feature**: Overlay das Streams (Overlay e OverLayer) | **Date**: 2026-12-12

Estado de **client + delta de contrato** afetado por esta feature. Nenhuma entidade persistida nova: a
mudança adiciona `category` ao fluxo de dados existente e introduz **estado de apresentação por canal**
(mudo/OverLayer) e a operação de troca no `HubStore`.

---

## 1. Campo novo: `Channel.category` (FR-002/FR-003)

`src/app/domain/models/channel.ts`:

| Campo | Tipo | Regra |
|-------|------|-------|
| `category` | `string \| null` | jogo/categoria da Twitch (`game_name`); `null` quando offline/indisponível |

**Fluxo completo do dado** (R1):

| Camada | Arquivo | Campo |
|--------|---------|-------|
| Twitch | `server/src/auth/twitch.client.mjs` → `getStreams` | `gameName` ← `s.game_name` |
| Service | `server/src/data/following.service.mjs` | `category: stream?.gameName ?? null` |
| Service | `server/src/data/live.service.mjs` | `category: stream.gameName` (ao vivo) / `null` (offline) |
| DTO | `product-api.dto.ts` → `ChannelDto`, `LiveStatusDto` | `category?: string \| null` |
| Mapper | `channel.mapper.ts` → `mapChannelDto`, `mapLiveStatusDto` | `category: dto.category ?? null` (no live-status, `dto.category ?? current?.category ?? null`) |
| Modelo | `channel.ts`, `live-status.ts` | `category: string \| null` |

**Invariante**: offline/ausente → `null`; o header renderiza "—" (FR-003), nunca string vazia.

---

## 2. Estado por canal no `HubStore` (FR-008/FR-009/FR-011)

Mudo e OverLayer são estado **por canal (login)**, não por posição — sobrevivem à troca e ao refresh
(R4/R5).

| Estado | Tipo | Default | Semântica |
|--------|------|---------|-----------|
| `mutedOverrides` | `Map<login, boolean>` (signal) | vazio | override explícito de mudo; ausência → default por papel |
| `overlayDisabled` | `Set<login>` (signal) | vazio | logins com OverLayer **desativada** (clicável); ausência → OverLayer ativa |

**Derivados**:

```
effectiveMuted(login, role) = mutedOverrides[login] ?? (role === 'secondary')  // main sem mudo, secondary muda (default)
overlayActive(login)        = !overlayDisabled.has(login)                        // default: ativa (bloqueia)
```

**Operações** (testáveis no store):
- `toggleMute(login)` — alterna o `effectiveMuted` do login e grava o override.
- `toggleOverlay(login)` — adiciona/remove o login em `overlayDisabled`.
- Ambos são **por sessão** (não persistidos). O `toggleMute` reflete no player via `player.setMuted()`
  **sem re-embed** (R4/R7); o `toggleOverlay` é puramente CSS (`pointer-events`).

**Justificativa de localização**: o estado precisa seguir o **canal** quando ele muda de slot na troca;
portanto vive no `HubStore` (fonte única de estado, Constituição II/III), não no componente.

---

## 3. Troca "Tornar Principal" (FR-012/FR-013/FR-014)

Novo método no `HubStore`:

```
swapWithMain(secondaryLogin):
  guarda: mainChannelLogin é live (senão no-op — principal offline/retida)
  oldMain = mainChannelLogin
  mainChannelLogin ← secondaryLogin
  secondaryLogins ← secondaryLogins com secondaryLogin substituído por oldMain
  (a outra secundária permanece com o mesmo login e na mesma posição relativa)
  syncChat()   // chat segue a nova principal (FR-015)
```

**Invariantes**:
- Não chamar `assignSecondaries` (reordenaria/re-embeddaria a outra secundária → viola FR-014).
- `track by login` no loop de secundárias preserva o DOM/player (instância do Interactive Frame) da
  outra secundária.
- Após a troca, mudo/qualidade seguem o **papel** (novo main sem mudo/default; antigo main vira
  secundária → 360p e mudo, salvo override explícito do usuário).
- `lockedMainLogin` (principal offline) bloqueia a troca (botão desabilitado — edge case).

---

## 4. `StreamOverlayComponent` (novo) — estado de entrada

| Item | Contrato |
|------|----------|
| `channel` | `Channel` (login, displayName, category, viewerCount, …) |
| `role` | `'main' \| 'secondary'` |
| `muted` | `boolean` (efetivo, vindo do store) |
| `overlayActive` | `boolean` (vindo do store) |
| outputs | `toggleOverlay`, `toggleMute`, `makePrimary` (só `secondary`) |

**Player (Interactive Frame — R7)**:
- Instância `Twitch.Embed` criada por `channel.login` + `role`, com `autoplay: true`, `muted` inicial
  por papel (principal `false`, secundária `true`) e `parent` do hostname.
- O componente guarda a referência do player e aplica mudanças **sem re-embed**:
  - `muted` → `player.setMuted(muted)` (R4).
  - qualidade da secundária → `player.setQuality('360p')` (FR-019).
  - `Twitch.Player.READY` antes de `setMuted`/`setQuality`.

**Derivações internas (sem re-embed indevido — R3)**:
- `header = displayName + ', ' + (category ?? '—') + ' - ' + (viewerCount ?? '—')`.
- O player é função **apenas** de `(login, role)` — `viewerCount`/`category`/`displayName` não recriam
  o player; `muted` muta via `setMuted()` (não recria).

**Camada OverLayer**: elemento posicionado sobre a área de vídeo; `pointer-events: auto` quando
`overlayActive`, `pointer-events: none` quando não; **não** cobre o header.

---

## 5. Sem mudança em `StreamSlot` / persistência

- `StreamSlot` (domínio derivado) não é consumido pelos componentes atuais; `muted`/`quality` passam a
  ser derivados do estado por login + `role` descritos acima, sem nova entidade.
- Nenhuma entidade persistida nova; `server/data` (SQLite) não muda.
