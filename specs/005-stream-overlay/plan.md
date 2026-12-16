# Implementation Plan: Overlay das Streams (Overlay e OverLayer)

**Branch**: `005-stream-overlay` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-stream-overlay/spec.md`

## Summary

Cada stream em exibição — a principal e cada uma das até duas lives secundárias — vive dentro de um
**Overlay** com: (1) um header à esquerda com apenas `Nome - Espectadores` (ex.: "Nasa - 356"), sem a
categoria; (2) reprodução automática assim que o player fica pronto; (3) os três chats **carregados e
funcionais**, mas com apenas o chat do **stream em foco** visível e com foco de digitação; e (4) os
controles existentes — Toggle OverLayer, Toggle Mute e, só nas secundárias, "Tornar Principal".

**Abordagem técnica**:
1. **Header simplificado** — o título deixa de exibir `Categoria` (FR-002/FR-003): apenas
   `displayName - viewerCount`. O campo `category` (já propagado pela iteração anterior) deixa de ser
   consumido no header; **nenhum delta de backend** é necessário nesta iteração.
2. **Autoplay** (FR-006/FR-007) — já satisfeito pelo Interactive Frame (`autoplay: true`); a iteração
   acrescenta verificação/cobertura de que a reprodução inicia ao ficar pronto, sem clique.
3. **"Stream em foco"** — novo conceito no `HubStore`: um `activeStreamLogin` (default = principal)
   dirige **áudio e chat**. Hover de uma secundária muda o foco para ela; mouseout devolve para a
   principal. O mudo deixa de ser por papel e passa a ser por foco:
   `effectiveMuted(login) = override ?? (login !== activeLogin)` (override manual do "Toggle Mute"
   continua vencendo).
4. **Chat multi-stream** — o `LiveChatComponent` deixa de ser "um painel que segue a principal" e passa
   a renderizar os chats de **todas** as streams em exibição (até 3), mantendo-os carregados, exibindo
   apenas o do stream em foco e aplicando o foco de digitação nesse chat.

A mudança é **100% frontend** (`src/`): nenhuma alteração em `server/` (Constituição I).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022); Angular 22 (standalone, signals, control flow);
Node.js (server-side ESM — **sem mudança**).

**Primary Dependencies**: `@angular/core` (standalone, signals, `@for`/`@if`), `@angular/material`
(`mat-icon-button`, `matTooltip`, `mat-icon`), `@angular/common/http`. Player via **Twitch Interactive
Frame** (script CDN `https://player.twitch.tv/js/embed/v1.js`, carregado em runtime). Chat via iframe
oficial `https://www.twitch.tv/embed/{login}/chat`.

**Storage**: N/A — estado em memória via signals; nenhuma persistência nova (SQLite do servidor
permanece intocado).

**Testing**: Jest — unitário do `HubStore` (foco/áudio por stream ativo, chat por stream, troca/mudo/
OverLayer), e testes de componente do `StreamOverlayComponent` (header "Nome - Espectadores", hover) e
do `LiveChatComponent` (exibe só o ativo, foco no ativo).

**Target Platform**: Navegadores evergreen; desktop-first (resoluções comuns 1366×768 e 1920×1080).

**Project Type**: Aplicação web (SPA Angular + servidor Node/ProductAPI).

**Performance Goals**: transição de foco (áudio + chat + foco de digitação) refletida em até 1s ao
hover/mouseout (SC-004/SC-005), **sem recarregar** players nem chats; até 3 players + 3 chats carregados
simultaneamente sem degradação perceptível; header atualizado a cada 2 minutos sem re-embed (FR-004).

**Constraints**: título apenas `Nome - Espectadores` (FR-002); espectadores indisponíveis → "—" sem
quebrar layout (FR-003); reprodução automática ao ficar pronto (FR-006/FR-007); apenas o chat do stream
em foco visível (FR-009/FR-010/FR-012); foco de digitação no chat ativo (FR-011/FR-013); mudo/OverLayer
independentes por stream (FR-017/FR-019); troca sem interromper a outra secundária (FR-023).

**Scale/Scope**: frontend-only — 1 modelo novo (`activeStreamLogin`) + refactor do `HubStore` (chat por
stream + mudo por foco) + refactor do `LiveChatComponent` (multi-chat) + ajustes em
`stream-overlay`/`secondary-streams`/`hub.page` (hover e wiring). Sem nova dependência, sem nova
entidade persistida, sem mudança de contrato HTTP.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.2.0.

| Princípio | Avaliação | Status |
|-----------|-----------|--------|
| **I. Desenvolvimento guiado por requisitos** — código só em `src/` (front) e `server/` (server-side), rastreável a RF | Mudança 100% em `src/app/features/hub/…` e `src/app/domain/…`. Nenhum delta em `server/`. Cada mudança referencia FR de origem (FR-002…FR-024). | PASS |
| **II. Arquitetura em camadas** — regra de negócio em serviço, não em componente | Regra de "stream em foco" (áudio por foco, chat por stream, mudo por foco) vive no `HubStore`; componentes permanecem presentation-only (emitem hover, renderizam estado). | PASS |
| **III. Testes como portão** — regra de negócio com teste unitário | Testes Jest para `HubStore` (`focusStream`/`resetFocus`/`effectiveMuted` por foco, chat por stream, swap preservando a outra secundária), e testes de componente para header/hover/foco do chat. | PASS |
| **IV. Disciplina de dependências** — dependência nova exige justificativa | Nenhuma dependência npm nova; reutiliza Angular Material já presente. Player/chat continuam via SDK/iframe oficiais da Twitch carregados em runtime. | PASS |
| **V. Persistência em SQLite** | **N/A ao escopo**: nenhuma persistência nova; `server/data` (SQLite) não muda. | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Node + Jest** | Angular 22 + Jest, sem introdução de outra stack. | PASS |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]` | Nomes de classes/arquivos em inglês; hintbox/tooltips e rótulos em pt-BR; commits com identificador FR. | PASS |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Re-check pós-design (Fase 1)**: PASS. As decisões de `research.md` (foco como estado no `HubStore`;
mudo por foco com override manual vencendo; chat multi-stream mantido carregado via iframes preservados
no DOM; hover tratado por outputs do Overlay) mantêm regra de negócio na camada de serviço, não
introduzem dependência npm nova e permanecem 100% em `src/`.

## Project Structure

### Documentation (this feature)

```text
specs/005-stream-overlay/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — activeStreamLogin, chat por stream, mudo por foco
├── quickstart.md        # Fase 1 — validação end-to-end
├── contracts/           # Fase 1 — contratos de UI (sem delta de ProductAPI)
│   ├── ui-contracts.md
│   └── product-api.md
└── tasks.md             # Fase 2 — gerado por /speckit-tasks (NÃO aqui)
```

### Source Code (repository root)

Estrutura **single project (SPA)**. Arquivos tocados por esta feature (todos em `src/`):

```text
src/
├── app/
│   ├── domain/
│   │   └── models/
│   │       ├── channel.ts              # inalterado (category fica, mas deixa de ser exibido)
│   │       └── chat-state.ts           # reutilizado por stream (Map<login, ChatState>)
│   ├── features/hub/
│   │   ├── hub.page.ts                 # wiring: chatChannels + activeLogin + hover → store
│   │   ├── hub.store.ts                # NOVO: activeStreamLogin, chatStates (Map), mudo por foco,
│   │   │                               #   focusStream/resetFocus, syncChats (FR-008…FR-013)
│   │   ├── stream-overlay/
│   │   │   └── stream-overlay.component.ts  # header "Nome - Espectadores" (FR-002) + outputs de hover
│   │   ├── main-stream/main-stream.component.ts       # repassa hover (no-op) e muted por foco
│   │   ├── secondary-streams/secondary-streams.component.ts # repassa hover + muted por foco
│   │   └── live-chat/live-chat.component.ts  # multi-chat: N iframes, exibe/foca o ativo (FR-008…FR-013)
│   └── shared/util/twitch-embed.ts      # inalterado (chat URL + embed helpers reutilizados)
```

**Structure Decision**: mantém a estrutura existente. Nenhuma pasta nova além das já existentes; o
`LiveChatComponent` continua ocupando a coluna direita do grid, mas passa a manter **vários** chats
carregados e a exibir apenas o do stream em foco. Nenhum arquivo novo em `server/`.

## Complexity Tracking

> Preenchido apenas se houver violação justificada — não há violações nesta feature.
