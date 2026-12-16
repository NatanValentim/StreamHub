# UI Contracts — Remoção da OverLayer

**Feature**: 006-remove-overlayer | **Date**: 2026-12-16

Contratos de interface dos componentes alterados. A ProductAPI **não muda** nesta iteração (ver
[`product-api.md`](./product-api.md)).

---

## StreamOverlayComponent (Overlay)

**Responsabilidade**: contêiner de **um** stream — header + player + controles; reporta o hover
(mouseenter/mouseleave) para o store decidir o "stream em foco". **A OverLayer (camada de bloqueio de
cliques) e o seu controle são removidos.**

| Item | Contrato |
|------|----------|
| Seletor | `app-stream-overlay` |
| Inputs | `channel: Channel`; `role: 'main' \| 'secondary'`; `muted: boolean`; `makePrimaryDisabled: boolean` |
| Outputs | `toggleMute: void`; `makePrimary: void` (só `secondary`); `focusHover: void`; `focusLeave: void` |

**Removido (FR-001/FR-003)**:
- Botão **"Ativar/Desativar OverLayer"** (`toggleOverlay`).
- Camada `.stream-overlay-layer` sobre a área de vídeo (e o input `overlayActive`).

**Header (esquerda, FR-002/FR-003 da spec 005)**:
- Texto: `{displayName} - {viewerCount}` — ex.: `Nasa - 356`. `viewerCount` ausente → `"—"`.

**Controles (direita)**:
- Botões **somente-ícone** (`mat-icon-button` + `mat-icon` + `matTooltip`), tooltips em pt-BR:
  - **Toggle Mute** — `"Ativar/Desativar som"`.
  - **Tornar Principal** — apenas em `role === 'secondary'`; `"Tornar principal"`.

**Player (Interactive Frame)**:
- Instância `Twitch.Embed` por Overlay (`channel.login` + `parent`), `autoplay: true`; cliques alcançam o
  player **diretamente** (sem camada) — FR-001/FR-002.
- Mudo via `player.setMuted()` sem re-embed; 360p nas secundárias.

**Hover (FR-010/FR-012 da spec 005)**:
- Host emite `focusHover` no `mouseenter` e `focusLeave` no `mouseleave`; relevante apenas para
  `role === 'secondary'`.

**Acessibilidade**: `aria-label` descrevendo a stream; botões restantes com tooltip e rótulo acessível.

---

## MainStreamComponent (refactor)

**Responsabilidade**: slot principal (role `main`).

- Remove o input `overlayActive` e o output `toggleOverlay`.
- Mantém `<app-stream-overlay [role]="'main'" …>` com `channel`, `muted` e o output `toggleMute`.
- Mantém o placeholder offline existente.

---

## SecondaryStreamsComponent (refactor)

**Responsabilidade**: até duas lives secundárias (role `secondary`).

- Remove o input `overlayDisabled`, o output `toggleOverlay` e o método `overlayActiveFor`.
- Mantém o loop de `<app-stream-overlay [role]="'secondary'" …>` com **`track by login`**, `mutedLogins`,
  `makePrimaryDisabled`, e os outputs `toggleMute`/`makePrimary`/`focusHover`/`focusLeave`.

---

## HubPage (wiring)

- Remove `onToggleOverlayMain` e os bindings `[overlayActive]`/`(toggleOverlay)`/`[overlayDisabled]`.
- Mantém: `[muted]`/`[mutedLogins]`, `(toggleMute)`, `(makePrimary)="hubStore.swapWithMain($event)"`,
  `(focusHover)`/`(focusLeave)`, e o handler de troca.
- Nenhuma mudança de rota, guard ou interceptor.

---

## Notas de integração

- Nenhuma mudança de contrato HTTP (ver `product-api.md`).
- Sem nova dependência; usa Angular Material já presente.
- Estado de OverLayer removido (por sessão, não persistia).
