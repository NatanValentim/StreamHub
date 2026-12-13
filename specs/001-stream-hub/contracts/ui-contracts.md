# Contract — UI, Rotas e Eventos de Usuário

**Type**: application UI contract (SPA). Descreve telas, rotas, e interações observáveis — base para
testes de componente e critérios de aceite. Sem código de implementação.

---

## Rotas (Angular Router)

| Rota | Componente | Guard | Requisito |
|------|-----------|-------|-----------|
| `/login` | `LoginPage` | (pública) | FR-001 |
| `/` | `HubPage` | `authGuard` | FR-002 |
| `/**` | redirect → `/` | — | — |

- Sem sessão em rota protegida → redireciona `/login` (FR-002).
- `401` em qualquer request → logout + `/login` (FR-003/CE07).

---

## Tela `LoginPage`

**Elementos**: título do produto (tema sci-fi), botão "Entrar com Twitch" (`MatButton` primário),
mensagem de erro quando login cancelado (`AUTH_CANCELLED` → pt-BR).

**Eventos**:
| Ação | Resultado |
|------|-----------|
| Clique "Entrar" | inicia fluxo de login (ProductAPI); sucesso → navega `/` |
| Autorização negada | permanece em `/login`, toast "Login cancelado. Tente novamente." (US1 cenário 2) |

---

## Tela `HubPage` (layout responsivo)

```
Desktop (>=1024px)
┌──────────────┬───────────────────────────────┬──────────────┐
│ ChannelTray  │ MainStream                     │ LiveChat     │
│ (esquerda)   ├───────────────────────────────┤ (direita)    │
│              │ SecondaryStreams (até 2, abaixo)│             │
└──────────────┴───────────────────────────────┴──────────────┘
```

- **Tray (esquerda)**: cards com thumbnail, selo "AO VIVO" quando `live`, título; placeholder se sem
  imagem (FR-005/006/008).
- **MainStream**: embed oficial da Twitch, maior na página (FR-011); estado offline quando principal
  sai do ar (FR-017/CE01).
- **SecondaryStreams**: até 2, mudas, 360p (FR-018/019).
- **LiveChat (direita)**: chat da principal; um único iframe (FR-021/022/023); estado vazio se
  `disabled`/`unavailable` (FR-024); erro + "tentar novamente" (FR-025).

### Estados observáveis

| Estado | Condição | UI esperada |
|--------|----------|-------------|
| loading | `trayState='loading'` | skeletons/spinner no tray |
| empty | `hasChannels()===false` (`'empty'`) | tray vazio + "Siga canais na Twitch para começar" (FR-009/CE03) |
| ready | lista carregada | cards |
| unavailable | 429/timeout após retry (`'unavailable'`) | faixa "Canais indisponíveis no momento" + retry (FR-010/CE06) |

---

## Interações (eventos de usuário → efeitos)

| Evento | Disparo | Efeito observável | Requisito |
|--------|---------|-------------------|-----------|
| Clique em card **ao vivo** do tray | `ChannelCard(promote)` | canal vira principal **sem reload**; anterior volta ao tray se segue ao vivo; chat atualiza | FR-013/014/015/022 |
| Clique em card **offline** | — | desabilitado/sem efeito; não promove | FR-013/CE02 |
| Cliques rápidos em vários cards | sequência | apenas a **última** seleção prevalece; sem estado inconsistente; 1 chat | FR-016/CE08/FR-023 |
| Principal sai do ar | refresh detecta offline | player indica offline; não pode ser re-promovido até voltar | FR-017/CE01 |
| Intervalo de refresh (2 min) | timer | thumbnails e selos atualizados | FR-007 |
| Retry manual (botão) | `refresh('manual')` | recarrega lista/status | FR-010 |

---

## Componentes standalone (contratos de I/O)

Todos `standalone: true`, `ChangeDetectionStrategy.OnPush`, entradas/saídas por signals (`input()`,
`output()`), templates com `@if`/`@for`.

| Componente | Inputs (signals) | Outputs | Descrição |
|------------|------------------|---------|-----------|
| `ChannelTrayComponent` | `channels`, `mainLogin`, `state` | `(promote)`, `(retry)` | coluna esquerda; `@for` + `@empty` |
| `ChannelCardComponent` | `channel`, `disabled` | `(select)` | card; `@if` para badge/placeholder |
| `MainStreamComponent` | `channel`, `offline` | — | embed principal (`@if` offline) |
| `SecondaryStreamsComponent` | `channels` (≤2) | — | `@for` até 2, muted/360p |
| `LiveChatComponent` | `channel`, `availability` | `(retry)` | 1 iframe; estados vazio/erro |
| `LiveBadgeComponent` | `visible` | — | selo "AO VIVO" (`MatChip`) |
| `StatusPlaceholderComponent` | `kind` | — | offline/indisponível |
| `EmptyStateComponent` | `title`, `message`, `actionLabel` | `(action)` | vazio/orientação |

---

## Tema sci-fi (tokens Material 3) — referência de contrato visual

- Primário **roxo** `#6C3BF4`; Secundário **azul** `#2F6FEB`; Terciário **verde-água** `#17C3B2`.
- Superfícies escuras (grafite `#0E1020`), textos claros, bordas/glow neon sutis.
- Feedback via `MatSnackBar` (erros) e `MatDialog` (confirmação/erro crítico) — mensagens em pt-BR.

---

## Acessibilidade (baseline)

- Cards focáveis por teclado; `aria-label` no selo "AO VIVO" e nos botões.
- Contraste AA no tema escuro.
- Estados de carregamento/erro anunciados (`aria-live="polite"`).
