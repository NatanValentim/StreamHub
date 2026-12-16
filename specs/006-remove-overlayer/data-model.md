# Phase 1 — Data Model

**Feature**: Remoção da OverLayer e do Botão Ativar/Desativar OverLayer | **Date**: 2026-12-16

Estado de **client** afetado por esta feature. Nenhuma entidade persistida nova e **nenhuma mudança no
contrato ProductAPI**: a iteração **remove** o estado de OverLayer por stream e simplifica o
`StreamOverlayComponent`.

---

## 1. Estado de OverLayer removido (FR-005)

O estado de OverLayer por stream deixa de existir:

| Estado (removido) | Tipo | Semântica antiga |
|-------------------|------|------------------|
| `overlayDisabledState` / `overlayDisabled` | `signal<Set<login>>` | logins com a OverLayer desativada (clicáveis) |
| `mainOverlayActive` | derivado | OverLayer do principal ativa quando não havia principal |

**Operações removidas** (testáveis pela ausência no store):
- `overlayActive(login)` — `!overlayDisabled.has(login)`.
- `toggleOverlay(login)` — alternava o login em `overlayDisabled`.

**Invariante**: após a remoção, não há estado nem referência a OverLayer em lugar algum; a interatividade
do player é o comportamento padrão (não configurável).

---

## 2. `StreamOverlayComponent` simplificado (FR-001/FR-002/FR-003)

O componente deixa de ter camada de bloqueio e de expor o controle de OverLayer:

| Item | Antes | Depois |
|------|-------|--------|
| Camada `.stream-overlay-layer` | presente (intercepta cliques) | **removida** — cliques alcançam o player |
| Input `overlayActive` | `boolean` (vindo do store) | **removido** |
| Output `toggleOverlay` | `void` | **removido** |
| Computed `effectiveOverlayActive` | `overlayActive ?? true` | **removido** |
| Computed `overlayIcon` | `layers`/`layers_clear` | **removido** |

**Mantidos**: `channel`, `role`, `muted`, `makePrimaryDisabled` (inputs); `toggleMute`, `makePrimary`,
`focusHover`, `focusLeave` (outputs); o header `Nome - Espectadores`; o player (`autoplay: true`, mudo via
`player.setMuted()`, 360p nas secundárias); e o hover.

**Invariante**: nenhum elemento sobre a área de vídeo intercepta `pointer-events`; o `Twitch.Embed`
(iframe interativo) recebe os cliques diretamente (FR-001/FR-002).

---

## 3. Componentes de slot e wiring (FR-003/FR-004)

- `MainStreamComponent` — remove o input `overlayActive` e o output `toggleOverlay`; mantém `channel`,
  `muted` e o output `toggleMute`.
- `SecondaryStreamsComponent` — remove o input `overlayDisabled`, o output `toggleOverlay` e o método
  `overlayActiveFor`; mantém `channels`, `mutedLogins`, `makePrimaryDisabled`, `toggleMute`, `makePrimary`,
  `focusHover`, `focusLeave`.
- `HubPage` — remove `onToggleOverlayMain` e os bindings `[overlayActive]`/`(toggleOverlay)`/
  `[overlayDisabled]`; mantém o restante do wiring (mudo, `makePrimary`/`swapWithMain`, hover).

**Invariante**: os demais controles (mudo; "Tornar Principal" nas secundárias) e comportamentos (autoplay,
header, troca, hover) permanecem inalterados (FR-004/FR-006).

---

## 4. Sem mudança em persistência / contrato HTTP

- Nenhuma entidade persistida nova; `server/data` (SQLite) não muda.
- Nenhuma mudança de contrato ProductAPI (ver [`contracts/product-api.md`](./contracts/product-api.md)).
