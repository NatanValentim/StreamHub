# Implementation Plan: Layout, Tray e Chat do Hub

**Branch**: `004-layout-tray-chat` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-layout-tray-chat/spec.md`

## Summary

Ajustes de interface no hub (SPA Angular 22 existente) sem mudança de contrato com a ProductAPI:

1. **Layout (US1)** — a página passa a ocupar exatamente a altura da janela (sem rolagem vertical);
   o cabeçalho vira uma única toolbar com a marca **COMUNITY HUB** e o "Conectado como {usuário}" é
   movido para ela; a segunda toolbar do hub é removida.
2. **Tray (US2)** — os canais **ao vivo** passam a aparecer antes dos offline; o tray é **paginado em
   blocos de 8** com botões "Anterior"/"Próximo" (desabilitados na primeira/última página); as
   **miniaturas** passam a ser solicitadas com largura/altura **160×90** (menor resolução ≥ 88×50).
3. **Chat (US3)** — o chat ocupa 100% da altura disponível **abaixo do cabeçalho, sem invadi-lo** e sem
   transbordar a página.

**Abordagem técnica**: mudança 100% frontend em `src/` (Constituição I). A regra de ordenação
(ao vivo primeiro) vive no `HubStore` (Constituição II); a paginação é estado de apresentação no
`ChannelTrayComponent`; a resolução da thumbnail (substituição de `{width}`/`{height}`) fica no
`ThumbnailPipe` (única superfície de renderização do tray). O contrato ProductAPI **não muda** — a
Twitch/ProductAPI continua entregando `thumbnailUrl` como template (`{width}x{height}`), e o client
resolve as dimensões.

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022), Angular 22 (standalone, signals, novo control flow).

**Primary Dependencies**: `@angular/core` (standalone, signals, `@for`/`@if`), `@angular/material`
(`mat-toolbar`, `mat-button`, `MatPaginator` **não** usado — controles próprios "Anterior"/"Próximo"),
`@angular/common/http`. Dev: `jest` + `jest-preset-angular`. Nenhuma dependência nova.

**Storage**: N/A (estado em memória via signals; sem persistência nova).

**Testing**: Jest — teste unitário da regra de ordenação (`HubStore`), do `ThumbnailPipe`
(substituição de dimensões + placeholder), e testes de componente para paginação, cabeçalho e chat.

**Target Platform**: Navegadores evergreen; layout desktop-first (resoluções comuns 1366×768 e
1920×1080 sem rolagem vertical).

**Project Type**: Aplicação web frontend (SPA Angular).

**Performance Goals**: troca de página do tray e troca de stream principal refletidas de imediato
(sem reload); sem rolagem vertical em nenhum estado do hub.

**Constraints**: página do hub sem scroll vertical (FR-001); chat preenche a altura disponível sem
invadir o cabeçalho (FR-011/FR-012); ordenação estável "ao vivo primeiro" preservando a ordem
relativa (FR-006); 8 canais por página (FR-007/FR-008); thumbnail 160×90 por padrão (FR-010).

**Scale/Scope**: MVP — 3 histórias, ~4 arquivos de componente alterados + 1 pipe + 1 store; sem novo
backend, sem nova entidade persistida, sem nova dependência.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.1.0.

| Princípio | Avaliação | Status |
|-----------|-----------|--------|
| **I. Desenvolvimento guiado por requisitos** — código só em `src/`, rastreável a RF | Todo o código alterado fica em `src/` (componentes, store, pipe). Cada mudança referencia FR de origem (FR-001…FR-012). | PASS |
| **II. Arquitetura em camadas** — regra de negócio fora de componentes/client; via serviço | A regra "ao vivo primeiro" (FR-006) fica no `HubStore` (serviço de estado), não no componente nem no client. Componentes permanecem presentation-only. | PASS |
| **III. Testes como portão** — regra de negócio com teste unitário | Ordenação do tray (FR-006) e substituição de dimensões da thumbnail (FR-010) terão teste Jest. Componentes (paginação FR-007/FR-008, header FR-002/FR-004, chat FR-011) terão teste de componente. | PASS |
| **IV. Disciplina de dependências** — nova dependência com justificativa | Nenhuma dependência nova; reutiliza Angular Material já presente. | PASS |
| **V. Persistência em SQLite** | **N/A ao escopo**: feature frontend; persistência permanece no server/ProductAPI (SQLite), fora de `src/`. | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Jest** | Angular 22 + Jest, sem introdução de outra stack. | PASS |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]` | Nomes de classes/arquivos em inglês; rótulos "Anterior"/"Próximo" e mensagens em pt-BR; commits com identificador FR. | PASS |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Re-check pós-design (Fase 1)**: PASS. As decisões de `research.md` (ordenação no `HubStore`,
paginação no componente, resolução de thumbnail no pipe, shell com cabeçalho único) mantêm regra de
negócio na camada de serviço, não introduzem dependência nova e permanecem em `src/` (Angular 22 +
Jest).

## Project Structure

### Documentation (this feature)

```text
specs/004-layout-tray-chat/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — estado do tray (ordenação/paginação) e resolução de thumbnail
├── quickstart.md        # Fase 1 — validação end-to-end
├── contracts/           # Fase 1 — contratos de UI alterados
│   └── ui-contracts.md
└── tasks.md             # Fase 2 — gerado por /speckit-tasks (NÃO aqui)
```

### Source Code (repository root)

Estrutura **single project (SPA)** — código em `src/` (Constituição I). Arquivos tocados por esta
feature:

```text
src/
├── app/
│   ├── app.component.ts          # shell: injeta AuthStore para "Conectado como"; marca "COMUNITY HUB"
│   ├── app.component.html        # toolbar única (marca + usuário)
│   ├── app.component.scss        # altura fixa da shell (sem scroll da página)
│   ├── features/hub/
│   │   ├── hub.page.ts           # remove a 2ª toolbar; grid preenche altura da viewport
│   │   ├── hub.store.ts          # trayChannels passa a ordenar "ao vivo primeiro" (FR-006)
│   │   └── channel-tray/
│   │       ├── channel-tray.component.ts   # paginação 8-em-8 + controles Anterior/Próximo
│   │       └── channel-card.component.ts   # (sem mudança estrutural; usa pipe resolvido)
│   ├── features/hub/live-chat/
│   │   └── live-chat.component.ts          # altura 100% disponível, sem invadir o header
│   └── shared/util/thumbnail.pipe.ts       # resolve {width}/{height} → 160×90 (FR-010)
└── styles.scss                      # (sem mudança obrigatória)
```

**Structure Decision**: mantém a estrutura single-project existente; nenhuma pasta nova além de
`contracts/` (documentação). Sem novo módulo/serviço de backend — a feature é exclusivamente de UI.

## Complexity Tracking

> Preenchido apenas se houver violação justificada — não há violações nesta feature.
