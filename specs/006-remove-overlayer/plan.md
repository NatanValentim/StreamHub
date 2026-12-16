# Implementation Plan: Remoção da OverLayer e do Botão Ativar/Desativar OverLayer

**Branch**: `006-remove-overlayer` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-remove-overlayer/spec.md`

## Summary

Remove a **OverLayer** — a camada transparente que bloqueia cliques sobre a área de vídeo — e o botão
"Ativar/Desativar OverLayer" de todas as streams (principal e secundárias). Após a remoção, os cliques do
espectador alcançam diretamente o player da Twitch (play/pause/fullscreen), sem etapa de "liberação", e o
header do Overlay deixa de exibir o controle de OverLayer, mantendo os demais (Toggle Mute e, nas
secundárias, "Tornar Principal").

**Abordagem técnica** (100% frontend, `src/`):
1. **Remover a camada e o controle do `StreamOverlayComponent`** — excluir o botão "Ativar/Desativar
   OverLayer", o elemento `.stream-overlay-layer`, o input `overlayActive`, o output `toggleOverlay` e os
   computeds `effectiveOverlayActive`/`overlayIcon`. O player deixa de ter qualquer camada interceptora de
   cliques (FR-001/FR-002/FR-003).
2. **Remover o estado no `HubStore`** — excluir `overlayDisabledState`/`overlayDisabled`,
   `mainOverlayActive`, `overlayActive` e `toggleOverlay` (FR-005).
3. **Podar o wiring** — remover `overlayActive`/`toggleOverlay`/`overlayDisabled` de
   `MainStreamComponent`/`SecondaryStreamsComponent`/`HubPage`, incluindo `onToggleOverlayMain`
   (FR-003/FR-004).

Nenhuma alteração em `server/` (Constituição I).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022); Angular 22 (standalone, signals, control flow).

**Primary Dependencies**: `@angular/core` (standalone, signals), `@angular/material` (`mat-icon-button`,
`matTooltip`, `mat-icon`). Player via Twitch Interactive Frame (SDK CDN carregado em runtime).

**Storage**: N/A — estado em memória via signals. Remove-se apenas o estado de OverLayer por stream
(`overlayDisabled`), que não era persistido; `server/data` (SQLite) não muda.

**Testing**: Jest — unitário do `HubStore` (sem `overlayActive`/`toggleOverlay`), testes de componente do
`StreamOverlayComponent` (sem o botão nem a camada de OverLayer; contagem de botões atualizada) e ajustes
em `main-stream`/`secondary-streams`/`hub.page`.

**Target Platform**: Navegadores evergreen; desktop-first (resoluções comuns 1366×768 e 1920×1080).

**Project Type**: Aplicação web (SPA Angular + servidor Node/ProductAPI).

**Performance Goals**: interação direta com o player sem camada intermediária (zero etapa extra — SC-001);
sem recarregamento de players após a remoção (FR-006/FR-007).

**Constraints**: remover a OverLayer e o botão (FR-001/FR-003) sem alterar os demais comportamentos
(FR-004/FR-006); sem nova dependência (Constituição IV); tooltips/rótulos em pt-BR, nomes em inglês
(Constituição VII).

**Scale/Scope**: frontend-only — remoção da camada/botão/estado de OverLayer nos componentes de overlay e
no `HubStore` + poda do wiring. Nenhuma entidade persistida, nenhuma mudança de contrato HTTP.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.2.0.

| Princípio | Avaliação | Status |
|-----------|-----------|--------|
| **I. Desenvolvimento guiado por requisitos** — código só em `src/` (front) e `server/` (server-side), rastreável a RF | Mudança 100% em `src/app/features/hub/…`. Nenhum delta em `server/`. Cada mudança referencia FR de origem (FR-001…FR-007). | PASS |
| **II. Arquitetura em camadas** — regra de negócio em serviço, não em componente | A remoção do estado de OverLayer ocorre no `HubStore`; componentes permanecem presentation-only (apenas deixam de emitir `toggleOverlay`). | PASS |
| **III. Testes como portão** — regra de negócio com teste unitário | Atualização dos testes Jest do `HubStore` (sem OverLayer) e dos testes de componente (sem camada/botão). | PASS |
| **IV. Disciplina de dependências** — dependência nova exige justificativa | Nenhuma dependência npm nova; remove-se código, não se adiciona. | PASS |
| **V. Persistência em SQLite** | **N/A ao escopo**: nenhuma persistência nova; `server/data` (SQLite) não muda. | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Node + Jest** | Angular 22 + Jest, sem introdução de outra stack. | PASS |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]` | Nomes de classes/arquivos em inglês; rótulos/tooltips em pt-BR; commits com identificador FR. | PASS |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Re-check pós-design (Fase 1)**: PASS. As decisões de `research.md` (escopo = camada + botão; estado
`overlayDisabled` eliminado; cliques alcançam o player diretamente) mantêm a regra de negócio na camada de
serviço, não introduzem dependência nova e permanecem 100% em `src/`.

## Project Structure

### Documentation (this feature)

```text
specs/006-remove-overlayer/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — remoção do estado de OverLayer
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
├── app/features/hub/
│   ├── hub.page.ts                     # remove onToggleOverlayMain e o wiring (overlayActive/toggleOverlay/overlayDisabled)
│   ├── hub.store.ts                    # remove overlayDisabledState/overlayDisabled/mainOverlayActive/overlayActive/toggleOverlay
│   ├── stream-overlay/
│   │   └── stream-overlay.component.ts # remove camada .stream-overlay-layer + botão "Ativar/Desativar OverLayer"
│   │                                   #   + input overlayActive + output toggleOverlay (+ computeds overlayIcon/effectiveOverlayActive)
│   ├── main-stream/
│   │   └── main-stream.component.ts    # remove input overlayActive + output toggleOverlay
│   └── secondary-streams/
│       └── secondary-streams.component.ts # remove input overlayDisabled + output toggleOverlay + overlayActiveFor
```

**Structure Decision**: mantém a estrutura existente. Nenhuma pasta/arquivo novo; a mudança é de remoção
da OverLayer (camada + botão) e do seu estado no store. Nenhum arquivo novo em `server/`.

## Complexity Tracking

> Preenchido apenas se houver violação justificada — não há violações nesta feature.
