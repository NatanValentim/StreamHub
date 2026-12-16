# Phase 1 — Data Model

**Feature**: Remoção do Botão e da Funcionalidade de Ativar/Desativar Som e Correção dos Ícones | **Date**: 2026-12-16

Estado de **client** afetado por esta feature. Nenhuma entidade persistida nova e **nenhuma mudança no
contrato ProductAPI**: a iteração **remove** o estado de mudo manual por stream e simplifica a derivação
de mudo para depender somente do foco.

---

## 1. Estado de mudo manual removido (FR-002/FR-004)

O estado de mudo **manual** por stream deixa de existir:

| Estado (removido) | Tipo | Semântica antiga |
|-------------------|------|------------------|
| `mutedOverridesState` / `mutedOverrides` | `signal<Map<login, boolean>>` | override manual de mudo por login (botão "Ativar/Desativar som") |
| `toggleMute(login)` | operação | alternava o login no mapa de overrides |

**Derivação simplificada** (testável pela ausência do override):

```
effectiveMuted(login) = login !== activeLogin()
```

**Invariante**: após a remoção, o mudo de cada stream é uma função pura do "stream em foco"
(`activeLogin`), sem nenhum override manual. Nenhum estado de mudo residual permanece.

---

## 2. Estado de foco e áudio mantidos (FR-004)

Permanecem (são o mudo **automático** por foco, preservado):

| Estado | Tipo | Semântica |
|--------|------|-----------|
| `activeStreamLoginState` / `activeStreamLogin` | `signal<string \| null>` | login em foco; `null` = principal |
| `activeLogin` | derivado | `activeStreamLogin ?? mainChannelLogin` |
| `mainMuted` | derivado | `effectiveMuted(main.login)` |
| `mutedLogins` | derivado | logins cujo `effectiveMuted(login)` é `true` |
| `focusStream(login)` / `resetFocus()` | operações | movem o foco no hover (secundária / volta à principal) |

**Invariante**: o hover sobre uma secundária continua desmutando a live sob o cursor e mutando as demais;
ao sair, o som volta à principal (US2 da spec 007 / US3 da spec 005).

---

## 3. `StreamOverlayComponent` simplificado (FR-001/FR-003/FR-005)

O componente deixa de expor o controle manual de som; o mudo continua a ser **aplicado** via player:

| Item | Antes | Depois |
|------|-------|--------|
| Botão "Ativar/Desativar som" | presente (`mat-icon-button` + `volume_off`/`volume_up`) | **removido** |
| Output `toggleMute` | `void` | **removido** |
| Computed `muteIcon` | `volume_off`/`volume_up` por estado | **removido** |
| Input `muted` | `boolean \| null` | **mantido** (mudo automático) |
| Computed `effectiveMuted` | `muted ?? role === 'secondary'` | **mantido** |
| Botão "Tornar principal" (`swap_horiz`) | presente em `secondary` | **mantido** (ícone corrigido) |

**Mantidos**: `channel`, `role`, `makePrimaryDisabled` (inputs); `makePrimary`, `focusHover`,
`focusLeave` (outputs); o header `Nome - Espectadores`; o player (`autoplay: true`, mudo via
`player.setMuted()`, 360p nas secundárias); e o hover.

**Invariante**: o header da principal exibe só o título; o da secundária exibe título + "Tornar
principal"; nenhum controle de som é exibido; o ícone `swap_horiz` renderiza o glifo (FR-005).

---

## 4. Componentes de slot e wiring (FR-001/FR-002)

- `MainStreamComponent` — remove o output `toggleMute`; mantém `channel`, `offline` e o input `muted`.
- `SecondaryStreamsComponent` — remove o output `toggleMute`; mantém `channels`, `mutedLogins`,
  `makePrimaryDisabled`, `makePrimary`, `focusHover`, `focusLeave` e o método `mutedFor`.
- `HubPage` — remove `onToggleMuteMain` e os bindings `(toggleMute)`; mantém `[muted]`/
  `[mutedLogins]`, `(makePrimary)="swapWithMain($event)"`, `(focusHover)`/`(focusLeave)`.

**Invariante**: autoplay, header, promoção/troca de principal, hover e chat permanecem inalterados
(FR-006).

---

## 5. Fonte de ícones (FR-005)

- O `index.html` passa a carregar a fonte Material Icons (ligatura) para que `<mat-icon>` renderize o
  glifo. Nenhum dado de estado é introduzido; é uma dependência estática de apresentação (ver R5).

## 6. Sem mudança em persistência / contrato HTTP

- Nenhuma entidade persistida nova; `server/data` (SQLite) não muda.
- Nenhuma mudança de contrato ProductAPI (ver [`contracts/product-api.md`](./contracts/product-api.md)).
