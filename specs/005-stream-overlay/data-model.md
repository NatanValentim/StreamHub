# Phase 1 — Data Model

**Feature**: Overlay das Streams (Overlay e OverLayer) | **Date**: 2026-12-13

Estado de **client** afetado por esta feature. Nenhuma entidade persistida nova e **nenhuma mudança no
contrato ProductAPI**: a iteração introduz o estado de **"stream em foco"** (`activeStreamLogin`), muda
o mudo para ser derivado do foco e transforma o chat de "um painel que segue a principal" em "um chat por
stream, exibindo o ativo".

---

## 1. Header simplificado (FR-002/FR-003)

`Channel` permanece inalterado (incluindo `category`, que deixa de ser exibido). O header passa a
derivar apenas:

```
headerText = `${displayName} - ${viewerCount ?? '—'}`
```

| Campo | Regra |
|-------|-------|
| `displayName` | nome de exibição do canal |
| `viewerCount` | `number \| null`; `null` → "—" (FR-003) |

**Invariante**: o header nunca exibe `category`; espectadores ausentes → "—" (nunca string vazia).

---

## 2. "Stream em foco" e mudo por foco (FR-010/FR-012/FR-018…FR-020)

Novo estado no `HubStore`:

| Estado | Tipo | Default | Semântica |
|--------|------|---------|-----------|
| `activeStreamLogin` | `signal<string \| null>` | `null` | login do stream em foco; `null` = a principal está em foco |
| `mutedOverrides` | `signal<Map<login, boolean>>` | vazio | override manual de mudo (Toggle Mute); ausência → default por foco |

**Derivados**:

```
activeLogin          = activeStreamLogin ?? mainChannelLogin
effectiveMuted(login) = mutedOverrides.get(login) ?? (login !== activeLogin)
```

- **Sem override**: o stream em foco fica desmutado; os demais, mutados (FR-010/FR-012).
- **Com override**: o override vence (FR-018/FR-019) — um stream mutado manualmente continua mudo mesmo
  em foco; um desmutado manualmente continua com som fora de foco.

**Operações** (testáveis no store):
- `focusStream(login)` — só se `login` é uma secundária em exibição; define `activeStreamLogin = login`
  (hover). No-op para a principal.
- `resetFocus()` — define `activeStreamLogin = null` (mouseout → volta à principal).
- `toggleMute(login)` — `next = !effectiveMuted(login)` e grava o override (como hoje, mas o default
  passa a ser por foco, não por papel).

**Justificativa de localização**: o mudo de uma stream depende de **qual** stream está em foco (estado
compartilhado), então vive no `HubStore` (fonte única, Constituição II/III).

---

## 3. Chat por stream (FR-008/FR-009/FR-011/FR-013)

O chat deixa de ser `ChatState` único e passa a ser por stream:

| Estado | Tipo | Default | Semântica |
|--------|------|---------|-----------|
| `chatStates` | `signal<Map<login, ChatState>>` | vazio | availability + loadError por login (todas as streams em exibição) |

**Fluxo**:
- `syncChats()` — para cada stream em exibição (principal + até duas secundárias), cria/sincroniza a
  entrada em `chatStates` e dispara `loadChat(login)` (busca `GET /channels/{login}/chat`, reutilizando o
  endpoint existente — sem mudança de contrato).
- `loadChat(login)` — atualiza `chatStates[login]` com `availability` ou `loadError`; resultados de uma
  stream que saiu de exibição são descartados.
- `retryChat(login)` — refaz a busca daquela stream.

**Derivados para o componente**:
```
displayedLiveChannels = [mainChannel, ...secondaryChannels]   // até 3, filtrados (live)
activeChatLogin       = activeLogin
```

**Invariantes**:
- Apenas o chat do `activeChatLogin` fica visível; os demais ficam ocultos mas mantidos carregados
  (FR-008/FR-009).
- Ao trocar o foco, o chat ativo recebe foco de digitação (FR-011/FR-013).
- Canais com `availability !== 'available'` não renderizam iframe (empty-state apenas quando ativos).

---

## 4. Troca/promote redefinem o foco (FR-022/FR-024)

`swapWithMain`, `applyLatestPromotion` e `selectInitialMain`/`applyReconciliation` passam a, além do que
já fazem:
1. `activeStreamLogin ← null` (foco volta à principal).
2. `syncChats()` (recarrega a disponibilidade de chat de todas as streams em exibição; o chat visível
   segue a nova principal — FR-024).

**Invariantes** (mantidas da iteração anterior):
- `swapWithMain` não chama `assignSecondaries`; usa `track by login` para preservar a outra secundária
  (FR-023).
- Mudo/qualidade seguem o foco (novo principal desmutado; demais mutados) salvo override manual.

---

## 5. `StreamOverlayComponent` — estado de entrada/saída

| Item | Contrato |
|------|----------|
| `channel` | `Channel` (login, displayName, viewerCount, …) |
| `role` | `'main' \| 'secondary'` |
| `muted` | `boolean` (efetivo, vindo de `effectiveMuted(login)`) |
| `overlayActive` | `boolean` (vindo do store) |
| outputs | `toggleOverlay`, `toggleMute`, `makePrimary` (só `secondary`), `focusHover` (mouseenter), `focusLeave` (mouseleave) |

**Hover**: `focusHover`/`focusLeave` são relevantes apenas para `role === 'secondary'` (R5). O host emite
mouseenter/mouseleave; o wiring conecta a `focusStream(login)` / `resetFocus()`.

**Header (FR-002/FR-003)**: `headerText = displayName - (viewerCount ?? '—')`.

**Player (Interactive Frame — R6)**: `autoplay: true`; mudo via `player.setMuted()` sem re-embed
(FR-020); qualidade 360p nas secundárias; header/`viewerCount` não recriam o player (FR-004).

---

## 6. Sem mudança em persistência / contrato HTTP

- Nenhuma entidade persistida nova; `server/data` (SQLite) não muda.
- Nenhuma mudança de contrato ProductAPI: `GET /channels/{login}/chat` é apenas **reutilizado** para
  todas as streams em exibição (ver [`contracts/product-api.md`](./contracts/product-api.md)).
