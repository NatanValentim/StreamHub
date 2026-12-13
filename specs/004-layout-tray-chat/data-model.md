# Phase 1 — Data Model

**Feature**: Layout, Tray e Chat do Hub | **Date**: 2026-12-12

Modelo de **estado do client** afetado por esta feature. Nenhuma entidade persistida nova: a mudança
toca estado derivado (ordenação/paginação do tray) e a resolução de thumbnail. Tipos de domínio já
existentes em `src/app/domain/models/` permanecem; o contrato ProductAPI **não muda**.

---

## Estado do Tray (HubStore)

### `trayChannels` (computed) — ordenação "ao vivo primeiro" (FR-006)

Derivação atualizada do `HubStore`:

```
trayChannels = channelsState
  .filter(ch => ch.login !== mainChannelLogin)   // exclui o principal (FR-005, inalterado)
  .sort(byLiveFirst)                              // FR-006 — NOVO
```

**Regra de ordenação `byLiveFirst`** (estável):

| Ordem | Critério |
|-------|----------|
| 1º | `liveStatus === 'live'` vem antes de `'offline'` |
| 2º | dentro de cada grupo, preserva a ordem relativa original (ordenação **estável**) |

**Invariantes / casos**:
- Tray vazio → `[]` (estado `empty` preservado, FR-009/CE03).
- Principal excluído antes de ordenar (não aparece no tray).
- Refresh (`applyReconciliation`) preserva a ordenação: a lista reconciliada é reordenada ao ser lida
  por `trayChannels`, sem persistir índice de página.

---

## Paginação do Tray (ChannelTrayComponent)

Estado de apresentação **local ao componente** (não no store — research R3).

| Campo | Tipo | Regra |
|-------|------|-------|
| `pageIndex` | `signal<number>` (0-based) | página atual; inicial `0` |
| `pageSize` | constante `8` | FR-006/FR-007 |
| `visibleChannels` | `computed<Channel[]>` | `trayChannels().slice(pageIndex*8, pageIndex*8 + 8)` |
| `totalPages` | `computed<number>` | `Math.ceil(trayChannels().length / 8)` (mín. `0`) |

**Regras de navegação (FR-008)**:
- "Anterior" desabilitado quando `pageIndex === 0`.
- "Próximo" desabilitado quando `pageIndex >= totalPages - 1`.
- **Clamp em refresh**: ao mudar `trayChannels` (novo conjunto), `pageIndex` é limitado a
  `max(0, totalPages - 1)` — nunca aponta página vazia (edge case "atualização com paginação ativa").

**Estados de exibição (inalterados)**: `loading` / `ready` / `empty` / `unavailable` (FR-009/FR-010).
A paginação aplica-se apenas ao estado `ready` com mais de 8 canais.

---

## Resolução de Thumbnail (ThumbnailPipe) — FR-010

`Channel.thumbnailUrl` permanece `string | null` (template Twitch, **não resolvido**). A resolução
acontece no pipe:

| Entrada | Saída |
|---------|-------|
| `null`/`undefined` | placeholder SVG inline (`THUMBNAIL_PLACEHOLDER`) |
| URL com protocolo não-http(s) | placeholder |
| template `…-{width}x{height}.jpg` | substitui `{width}`→`160`, `{height}`→`90` |
| URL já resolvida (sem chaves) | mantida como está |

**Parâmetros**: largura/altura opcionais, **default 160×90** (FR-010 — menor resolução ≥ 88×50,
preservando 16:9). O placeholder e a rejeição de protocolos não-http(s) (FR-008/CE05) são preservados.

---

## Layout / Cabeçalho (sem entidade nova)

- **Shell (`app.component`)**: injeta `AuthStore`; expõe `displayName = session()?.displayName ?? null`
  para "Conectado como {displayName}" (FR-004). Marca fixa **"COMUNITY HUB"** (FR-002).
- **Altura**: `.app-content`/`.hub-page` usam `height: calc(100vh - 64px)` + `overflow: hidden`
  (FR-001); `.hub-grid` estica (`align-items: stretch`); chat preenche 100% da coluna sem invadir o
  cabeçalho (FR-011/FR-012).

Nenhum campo novo em `Session`/`Channel`/`ChatState`.
