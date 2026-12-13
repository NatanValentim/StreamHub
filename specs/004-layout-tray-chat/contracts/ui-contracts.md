# UI Contracts — Layout, Tray e Chat do Hub

**Feature**: 004-layout-tray-chat | **Date**: 2026-12-12

Contratos de interface dos componentes alterados. O contrato da ProductAPI **não muda** nesta feature
(ver `specs/001-stream-hub/contracts/product-api.md` e `specs/003-productapi-server`); `thumbnailUrl`
continua sendo o template Twitch (`{width}x{height}`).

---

## AppComponent (shell / cabeçalho)

**Responsabilidade**: cabeçalho global único da aplicação.

| Item | Contrato |
|------|----------|
| Seletor | `app-root` |
| Marca | texto fixo **"COMUNITY HUB"** (FR-002) |
| Usuário | "Conectado como {displayName}" à direita, **apenas** quando autenticado (FR-003/FR-004) |
| Dependência | injeta `AuthStore` (somente leitura de `session`) |
| Estrutura | **uma** `mat-toolbar` (topo) + `router-outlet` |

**Regras**:
- Sem sessão → não renderizar "Conectado como" (FR-004).
- Nenhuma segunda toolbar dentro do conteúdo roteado (a toolbar do hub é removida — FR-005).

---

## HubPage (grid do hub)

**Responsabilidade**: grade tray/main/chat dentro da altura da viewport.

| Item | Contrato |
|------|----------|
| Altura | `.hub-page` ocupa `height: calc(100vh - 64px)`; sem rolagem vertical da página (FR-001) |
| Grid | `.hub-grid` estica até a base (`align-items: stretch`); colunas `280px minmax(0,1fr) 320px` |
| Cabeçalho | **removido** (`mat-toolbar.hub-toolbar` e o título "Canais seguidos" saem) (FR-005) |
| Slots | `app-channel-tray`, `app-main-stream`/`app-secondary-streams`, `app-live-chat` (inalterados) |

---

## ChannelTrayComponent (tray paginado)

**Responsabilidade**: lista paginada de canais seguidos (ao vivo primeiro).

**Inputs**:
- `channels: Channel[]` — já ordenado "ao vivo primeiro" pelo `HubStore` (FR-006).
- `state: TrayState` — `'loading' | 'ready' | 'empty' | 'unavailable'`.

**Outputs** (inalterados): `promote(login)`, `retry()`.

**Contrato de paginação (FR-007/FR-008)**:
- Exibe até **8** cartões por página (estado `ready`).
- Abaixo da lista, quando `total > 8`: botões **"Anterior"** e **"Próximo"**.
- "Anterior" **desabilitado** na página 1; "Próximo" **desabilitado** na última página.
- Com `total ≤ 8` (ou estados loading/empty/unavailable): sem controles de paginação.

**Acessibilidade**: seção `aria-label="Canais seguidos"` mantida; botões com rótulos em pt-BR
("Anterior"/"Próximo").

---

## ThumbnailPipe (resolução de miniatura)

**Responsabilidade**: transformar `thumbnailUrl` em URL utilizável (FR-010/FR-008).

| Assinatura | `transform(value: string \| null \| undefined, width?: number, height?: number): string` |
|------------|------------------------------------------------------------------------------------------|
| Defaults | `width = 160`, `height = 90` |
| `null`/inválido | `THUMBNAIL_PLACEHOLDER` |
| Template | substitui `{width}`→width, `{height}`→height |
| Protocolo | rejeita não-`http(s)` → placeholder |

---

## LiveChatComponent (chat)

**Responsabilidade**: painel de chat da transmissão principal.

**Contrato (FR-011/FR-012)**:
- O painel ocupa **100% da altura disponível** (coluna do grid), **abaixo do cabeçalho**, sem
  invadi-lo.
- O iframe não ultrapassa a altura da página nem gera rolagem vertical.
- Estados `available` / `disabled` / `unavailable` e erro com "Tentar novamente" (inalterados).

---

## Notas de integração

- Nenhuma mudança de rota, guard ou interceptor.
- Nenhuma mudança de contrato HTTP: `GET /me/following` e `GET /channels/{login}/live` continuam
  retornando `thumbnailUrl` como template (a resolução é 100% client-side).
