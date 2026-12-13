# UI Contracts — Overlay das Streams

**Feature**: 005-stream-overlay | **Date**: 2026-12-12

Contratos de interface dos componentes alterados/criados. O contrato da ProductAPI muda **apenas** com
a adição de `category` (ver [`product-api.md`](./product-api.md)).

---

## StreamOverlayComponent (novo — Overlay)

**Responsabilidade**: contêiner de **um** stream — header + player + OverLayer + controles.

| Item | Contrato |
|------|----------|
| Seletor | `app-stream-overlay` |
| Inputs | `channel: Channel`; `role: 'main' \| 'secondary'`; `muted: boolean`; `overlayActive: boolean` |
| Outputs | `toggleOverlay: void`; `toggleMute: void`; `makePrimary: void` (emitido **apenas** quando `role === 'secondary'`) |

**Header (esquerda, FR-002/FR-003)**:
- Texto: `{displayName}, {category} - {viewerCount}` — ex.: `Nasa, Just Chatting - 500`.
- `category` ou `viewerCount` ausentes → `"—"` (nunca quebra o layout).

**Controles (direita, FR-004/FR-005…FR-012)**:
- Botões **somente-ícone** (`mat-icon-button` + `mat-icon` + `matTooltip`), tooltips em pt-BR:
  - **Toggle OverLayer** — `"Ativar/Desativar OverLayer"` (alterna o estado; FR-005…FR-009).
  - **Toggle Mute** — `"Ativar/Desativar som"` (FR-010/FR-011).
  - **Tornar Principal** — apenas em `role === 'secondary'`; `"Tornar principal"` (FR-012…FR-014).
- Ícones (Material): OverLayer, volume (up/off conforme estado), swap/expand para "Tornar Principal".

**OverLayer (FR-006/FR-007)**:
- Camada sobre a **área de vídeo** apenas (não cobre o header).
- `overlayActive === true` → intercepta cliques (`pointer-events: auto`); `false` → `pointer-events:
  none` (player interagível).

**Player (Interactive Frame — FR-001/FR-004/FR-010/FR-011)**:
- Instância `Twitch.Embed` por Overlay (`channel.login` + `parent`), carregada com `autoplay: true` e
  `muted` inicial por papel: principal `false`, secundária `true`.
- Mudo alternado **sem recarregar o player** via `player.setMuted(muted)` (a instância é preservada).
- Qualidade 360p nas secundárias via `player.setQuality('360p')`; chamadas após `Twitch.Player.READY`.
- Mudanças em `category`/`viewerCount`/`displayName` **não** recriam o player (FR-004).

**Acessibilidade**: `aria-label` descrevendo a stream (ex.: "Stream — Nasa"); botões com tooltip e
rótulo acessível.

---

## MainStreamComponent (refactor)

**Responsabilidade**: slot principal (role `main`).

- Passa a renderizar `<app-stream-overlay [role]="'main'" …>` com o canal principal e o estado de mudo/
  OverLayer daquele login.
- Mantém o placeholder offline existente (FR-017 do 001) quando o canal principal está offline.

---

## SecondaryStreamsComponent (refactor)

**Responsabilidade**: até duas lives secundárias (role `secondary`).

- Loop de `<app-stream-overlay [role]="'secondary'" …>` sobre os até dois canais, com **`track by
  login`** (garante que a outra secundária não é re-embeddada na troca — FR-014).
- Qualidade 360p e mudo por default (papel `secondary`), respeitando o override por login.

---

## HubPage (wiring)

- Injeta `HubStore` e conecta aos overlays: estado de mudo/OverLayer por login e o handler de troca
  (`swapWithMain`) para o output `makePrimary` das secundárias.
- Nenhuma mudança de rota, guard ou interceptor.

---

## Notas de integração

- Nenhuma mudança de contrato HTTP além de `category` (ver `product-api.md`).
- Sem nova dependência; usa Angular Material já presente.
- Estados de mudo/OverLayer não persistem entre sessões (por sessão).
