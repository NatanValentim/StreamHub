# UI Contracts — Overlay das Streams

**Feature**: 005-stream-overlay | **Date**: 2026-12-13

Contratos de interface dos componentes alterados. A ProductAPI **não muda** nesta iteração (ver
[`product-api.md`](./product-api.md)); apenas o endpoint de chat existente passa a ser chamado para todas
as streams em exibição.

---

## StreamOverlayComponent (Overlay)

**Responsabilidade**: contêiner de **um** stream — header + player + OverLayer + controles; reporta o
hover (mouseenter/mouseleave) para o store decidir o "stream em foco".

| Item | Contrato |
|------|----------|
| Seletor | `app-stream-overlay` |
| Inputs | `channel: Channel`; `role: 'main' \| 'secondary'`; `muted: boolean`; `overlayActive: boolean` |
| Outputs | `toggleOverlay: void`; `toggleMute: void`; `makePrimary: void` (só `secondary`); `focusHover: void`; `focusLeave: void` |

**Header (esquerda, FR-002/FR-003)**:
- Texto: `{displayName} - {viewerCount}` — ex.: `Nasa - 356`.
- `viewerCount` ausente → `"—"` (nunca quebra o layout). **Categoria não é exibida.**

**Controles (direita, FR-005/FR-014…FR-022)**:
- Botões **somente-ícone** (`mat-icon-button` + `mat-icon` + `matTooltip`), tooltips em pt-BR:
  - **Toggle OverLayer** — `"Ativar/Desativar OverLayer"` (FR-014…FR-017).
  - **Toggle Mute** — `"Ativar/Desativar som"` (FR-018/FR-019).
  - **Tornar Principal** — apenas em `role === 'secondary'`; `"Tornar principal"` (FR-021…FR-023).

**OverLayer (FR-015/FR-016)**:
- Camada sobre a **área de vídeo** apenas (não cobre o header).
- `overlayActive === true` → intercepta cliques (`pointer-events: auto`); `false` → `pointer-events:
  none` (player interagível).

**Player (Interactive Frame — FR-006/FR-007/FR-020)**:
- Instância `Twitch.Embed` por Overlay (`channel.login` + `parent`), carregada com `autoplay: true` e
  `muted` inicial por foco: principal `false`, secundária `true`.
- Reprodução inicia automaticamente ao ficar pronto, sem clique (FR-006/FR-007).
- Mudo alternado **sem recarregar o player** via `player.setMuted(muted)` (FR-020).
- Qualidade 360p nas secundárias via `player.setQuality('360p')`; chamadas após `Twitch.Player.READY`.
- Mudanças em `viewerCount`/`displayName` **não** recriam o player (FR-004).

**Hover (FR-010/FR-012)**:
- Host emite `focusHover` no `mouseenter` e `focusLeave` no `mouseleave`.
- Relevante apenas para `role === 'secondary'` (hover sobre a principal é no-op).

**Acessibilidade**: `aria-label` descrevendo a stream (ex.: "Stream — Nasa"); botões com tooltip e
rótulo acessível.

---

## LiveChatComponent (refactor — multi-stream)

**Responsabilidade**: manter os chats de **todas** as streams em exibição (até 3) carregados e exibir
apenas o do stream em foco, aplicando foco de digitação no ativo.

| Item | Contrato |
|------|----------|
| Seletor | `app-live-chat` |
| Inputs | `channels: Channel[]` (até 3, principal + secundárias); `activeLogin: string`; `chatStates: Map<login, ChatState>` |
| Outputs | `retry: string` (login cujo chat falhou) |

**Comportamento (FR-008…FR-013)**:
- Renderiza um iframe de chat por canal com `availability === 'available'`; todos mantidos no DOM
  (carregados e funcionais).
- Apenas o iframe do canal `activeLogin` fica visível; os demais ficam ocultos.
- Ao trocar o `activeLogin`, o iframe do canal ativo recebe foco programático (digitação imediata).
- Canal com `disabled`/`unavailable` mostra empty-state apenas quando é o ativo; `loadError` mostra
  retry.

---

## MainStreamComponent (refactor)

**Responsabilidade**: slot principal (role `main`).

- Renderiza `<app-stream-overlay [role]="'main'" …>` com o canal principal e `muted` = `effectiveMuted`
  (por foco).
- Mantém o placeholder offline existente quando o canal principal está offline.
- Hover sobre a principal é ignorado (o store trata como no-op).

---

## SecondaryStreamsComponent (refactor)

**Responsabilidade**: até duas lives secundárias (role `secondary`).

- Loop de `<app-stream-overlay [role]="'secondary'" …>` com **`track by login`** (preserva a outra
  secundária na troca — FR-023).
- Repassa `muted` = `effectiveMuted(login)` (por foco) e conecta `focusHover`/`focusLeave` a
  `focusStream(login)`/`resetFocus()`.

---

## HubPage (wiring)

- Injeta `HubStore` e conecta: estado de mudo/OverLayer por login, `focusStream`/`resetFocus` (hover), e
  o handler de troca (`swapWithMain`).
- Passa `channels` + `activeLogin` + `chatStates` ao `LiveChatComponent`.
- Nenhuma mudança de rota, guard ou interceptor.

---

## Notas de integração

- Nenhuma mudança de contrato HTTP (ver `product-api.md`).
- Sem nova dependência; usa Angular Material já presente.
- Estados de mudo/OverLayer/foco são por sessão (não persistem).
