# UI Contracts — Remoção do Botão de Som e Correção dos Ícones

**Feature**: 007-remove-mute-toggle | **Date**: 2026-12-16

Contratos de interface dos componentes alterados. A ProductAPI **não muda** nesta iteração (ver
[`product-api.md`](./product-api.md)).

---

## StreamOverlayComponent (Overlay)

**Responsabilidade**: contêiner de **um** stream — header + player + controles; reporta o hover
(mouseenter/mouseleave) para o store decidir o "stream em foco". **O controle manual de som é removido; o
mudo passa a ser aplicado somente pelo foco.**

| Item | Contrato |
|------|----------|
| Seletor | `app-stream-overlay` |
| Inputs | `channel: Channel`; `role: 'main' \| 'secondary'`; `muted: boolean \| null`; `makePrimaryDisabled: boolean` |
| Outputs | `makePrimary: void` (só `secondary`); `focusHover: void`; `focusLeave: void` |

**Removido (FR-001/FR-002)**:
- Botão **"Ativar/Desativar som"** (`toggleMute` + computeds `muteIcon`/`effectiveMuted` de UI do botão).

**Mantido (FR-004)**:
- Input `muted` (mudo automático por foco) e `effectiveMuted` — aplicados via `player.setMuted()`.

**Header (esquerda)**:
- Texto: `{displayName} - {viewerCount}` — ex.: `Nasa - 356`. `viewerCount` ausente → `"—"`.

**Controles (direita)**:
- Botões **somente-ícone** (`mat-icon-button` + `mat-icon` + `matTooltip`), tooltips em pt-BR:
  - **Tornar Principal** — apenas em `role === 'secondary'`; `"Tornar principal"`; ícone `swap_horiz`.

**Ícones (FR-005)**:
- A fonte Material Icons (ligatura) é carregada no `index.html`; `<mat-icon>swap_horiz</mat-icon>` exibe o
  glifo correto (sem texto bruto, quadrado vazio ou glifo ausente).

**Player (Interactive Frame)**:
- Instância `Twitch.Embed` por Overlay (`channel.login` + `parent`), `autoplay: true`.
- Mudo via `player.setMuted()` sem re-embed; 360p nas secundárias.

**Hover**:
- Host emite `focusHover` no `mouseenter` e `focusLeave` no `mouseleave`; relevante apenas para
  `role === 'secondary'`.

**Acessibilidade**: `aria-label` descrevendo a stream; botões restantes com tooltip e rótulo acessível.

---

## MainStreamComponent (refactor)

**Responsabilidade**: slot principal (role `main`).

- Remove o output `toggleMute`.
- Mantém `<app-stream-overlay [role]="'main'" …>` com `channel` e `muted` (sem `(toggleMute)`).
- Mantém o placeholder offline existente.

---

## SecondaryStreamsComponent (refactor)

**Responsabilidade**: até duas lives secundárias (role `secondary`).

- Remove o output `toggleMute`.
- Mantém o loop de `<app-stream-overlay [role]="'secondary'" …>` com **`track by login`**, `mutedLogins`,
  `makePrimaryDisabled`, e os outputs `makePrimary`/`focusHover`/`focusLeave` (sem `(toggleMute)`).

---

## HubPage (wiring)

- Remove `onToggleMuteMain` e os bindings `(toggleMute)` de `app-main-stream` e `app-secondary-streams`.
- Mantém: `[muted]="hubStore.mainMuted()"`, `[mutedLogins]="hubStore.mutedLogins()"`,
  `(makePrimary)="hubStore.swapWithMain($event)"`, `(focusHover)`/`(focusLeave)`, e o handler de troca.
- Nenhuma mudança de rota, guard ou interceptor.

---

## Notas de integração

- Nenhuma mudança de contrato HTTP (ver `product-api.md`).
- Sem nova dependência npm; usa Angular Material já presente + fonte de ícones via `<link>`.
- Estado de mudo manual removido (por sessão, não persistia).
