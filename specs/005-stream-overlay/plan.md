# Implementation Plan: Overlay das Streams (Overlay e OverLayer)

**Branch**: `005-stream-overlay` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-stream-overlay/spec.md`

## Summary

Cada stream em exibição — a principal e cada uma das até duas lives secundárias — passa a ser
envolvida por um **Overlay** que acrescenta: (1) um header à esquerda com `Nome, Categoria -
Espectadores` (ex.: "Nasa, Just Chatting - 500"), atualizado a cada 2 minutos; (2) à direita, botões
somente-ícone com hintbox: **Toggle OverLayer** (ativa/desativa a camada que bloqueia cliques na
stream), **Toggle Mute** (liga/desliga o som) e, apenas nas secundárias, **Tornar Principal** (troca
de posição com a principal, sem interromper a outra secundária).

**Abordagem técnica**:
1. **Dado novo (`Categoria`)** — a Twitch entrega o jogo/categoria no `game_name` do endpoint de
   streams; hoje esse campo é descartado no `TwitchClient`. A feature o propaga do servidor
   (`server/src/data`) até o modelo `Channel` do client (`src/app`), tocando contrato, DTOs e mapper.
2. **Overlay (novo componente)** — `StreamOverlayComponent` encapsula header + player + OverLayer +
   controles; `main-stream` e `secondary-streams` passam a renderizá-lo. O player usa o **Interactive
   Frame** da Twitch (`Twitch.Embed`), carregado com `autoplay: true`.
3. **Estado por stream no `HubStore`** — mudo e OverLayer viram estado **por canal (login)** (sobrevive
   à troca e ao refresh); a troca "Tornar Principal" vira operação dirigida no store que preserva a
   outra secundária (FR-014). O mudo é aplicado **sem recarregar o player** via `player.setMuted()`
   (API JS do Interactive Frame).

A mudança é majoritariamente frontend (`src/`), com um delta pontual no backend (`server/`) para
expor `category` no contrato da ProductAPI (Constituição I: front em `src/`, server-side em `server/`).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022); Angular 22 (standalone, signals, control flow);
Node.js (server-side ESM).

**Primary Dependencies**: `@angular/core` (standalone, signals, `@for`/`@if`), `@angular/material`
(`mat-icon-button`, `matTooltip`, `mat-icon`), `@angular/common/http`. Server: `node:http` + client
Twitch Helix existente. Player via **Twitch Interactive Frame** (script CDN
`https://player.twitch.tv/js/embed/v1.js`, carregado em runtime — **não** é dependência npm nova).

**Storage**: N/A — estado em memória via signals; nenhuma persistência nova (SQLite do servidor
permanece intocado, só sessão/catálogo já existentes).

**Testing**: Jest — unitário do store (troca/mudo/OverLayer), dos services do servidor (mapeamento de
`category`), dos mappers/DTOs, e testes de componente do Overlay (header, botões, bloqueio de clique).

**Target Platform**: Navegadores evergreen; desktop-first (resoluções comuns 1366×768 e 1920×1080).

**Project Type**: Aplicação web (SPA Angular + servidor Node/ProductAPI).

**Performance Goals**: header atualizado a cada 2 minutos **sem re-embed** dos players (FR-004); mudo
alternado **sem recarregar o player** (via `player.setMuted()`); troca "Tornar Principal" refletida de
imediato **sem interromper a outra secundária** (FR-014); sem recarregamento de página.

**Constraints**: categoria/espectadores indisponíveis → marcador "—" sem quebrar layout (FR-003);
estado por stream independente (FR-009/FR-011); OverLayer cobre apenas a área de vídeo, header
permanece clicável; estados não persistem entre sessões.

**Scale/Scope**: MVP — 1 componente novo + refactor de 2 componentes + 1 store + delta de contrato
(`category`) em server/DTO/mapper; sem nova dependência, sem nova entidade persistida.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.1.0.

| Princípio | Avaliação | Status |
|-----------|-----------|--------|
| **I. Desenvolvimento guiado por requisitos** — código só em `src/` (front) e `server/` (server-side), rastreável a RF | Front em `src/app/features/hub/…` e modelos/mappers em `src/app/domain/…`; delta de `category` em `server/src/data/…`. Cada mudança referencia FR de origem (FR-001…FR-015). | PASS |
| **II. Arquitetura em camadas** — regra de negócio em serviço, não em componente/client | Troca "Tornar Principal" (FR-012/FR-013), mudo e OverLayer por login (FR-008/FR-011) vivem no `HubStore`; mapeamento de `category` no mapper; componentes permanecem presentation-only. | PASS |
| **III. Testes como portão** — regra de negócio com teste unitário | Testes Jest para `HubStore` (swap preservando a outra secundária, FR-014; mudo/OverLayer por login), para `following/live.service` e `channel.mapper` (FR-002/FR-004) e para o `StreamOverlayComponent` (header e controles). | PASS |
| **IV. Disciplina de dependências** — dependência nova exige justificativa | Nenhuma dependência npm nova; reutiliza Angular Material já presente. O Interactive Frame é o SDK de embed da Twitch carregado por script CDN (o projeto já depende de `player.twitch.tv` via iframe hoje) — não entra em `package.json`. | PASS |
| **V. Persistência em SQLite** | **N/A ao escopo**: nenhuma persistência nova; `server/data` (SQLite) não muda. | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Node + Jest** | Angular 22 + Node + Jest, sem introdução de outra stack. | PASS |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]` | Nomes de classes/arquivos em inglês; hintbox/tooltips e rótulos em pt-BR ("Ativar/Desativar OverLayer", "Ativar/Desativar som", "Tornar principal"); commits com identificador FR. | PASS |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Re-check pós-design (Fase 1)**: PASS. As decisões de `research.md` (propagar `category` no contrato
existente sem nova chamada de API; Overlay como componente único reutilizado por main/secondary; mudo e
OverLayer como estado por login no `HubStore`; mudo via `player.setMuted()` **sem re-embed** — Interactive
Frame; troca dirigida com `track by login`) mantêm regra de negócio na camada de serviço, não introduzem
dependência npm nova e permanecem em `src/` + delta em `server/`.

## Project Structure

### Documentation (this feature)

```text
specs/005-stream-overlay/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — Channel.category, estado por login, troca
├── quickstart.md        # Fase 1 — validação end-to-end
├── contracts/           # Fase 1 — contratos de UI e delta do contrato ProductAPI
│   ├── ui-contracts.md
│   └── product-api.md
└── tasks.md             # Fase 2 — gerado por /speckit-tasks (NÃO aqui)
```

### Source Code (repository root)

Estrutura **single project (SPA)** + servidor Node. Arquivos tocados por esta feature:

```text
src/
├── app/
│   ├── domain/
│   │   ├── models/channel.ts              # + category: string | null (FR-002)
│   │   ├── models/live-status.ts          # + category no LiveStatusSnapshot (FR-002)
│   │   └── mappers/
│   │       ├── product-api.dto.ts         # + category em ChannelDto/LiveStatusDto (FR-002)
│   │       └── channel.mapper.ts          # mapeia category (FR-002)
│   ├── features/hub/
│   │   ├── hub.page.ts                    # passa estado de mudo/OverLayer e troca ao Overlay
│   │   ├── hub.store.ts                   # estado por login (mudo/OverLayer) + swap (FR-008/011/012/013/014)
│   │   ├── stream-overlay/
│   │   │   └── stream-overlay.component.ts  # NOVO: header + player + OverLayer + botões (FR-001…FR-012)
│   │   ├── main-stream/main-stream.component.ts       # refactor: usa StreamOverlay (role main)
│   │   └── secondary-streams/secondary-streams.component.ts # refactor: loop de StreamOverlay (role secondary)
│   └── shared/util/twitch-embed.ts        # helper Interactive Frame: carrega o script + instancia Twitch.Embed + setMuted()

server/
├── src/
│   ├── auth/twitch.client.mjs             # getStreams: + gameName (s.game_name) (FR-002)
│   ├── data/following.service.mjs         # + category: stream?.gameName ?? null (FR-002)
│   └── data/live.service.mjs              # + category (stream.gameName / null offline) (FR-002)
```

**Structure Decision**: mantém a estrutura existente (front `src/`, server `server/`). Nenhuma pasta
nova além de `stream-overlay/` (componente) e `contracts/` (documentação). Sem novo serviço de backend
— apenas propaga um campo já retornado pela Twitch (`game_name`) até o client.

## Complexity Tracking

> Preenchido apenas se houver violação justificada — não há violações nesta feature.
