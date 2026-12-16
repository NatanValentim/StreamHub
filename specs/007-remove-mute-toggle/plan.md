# Implementation Plan: Remoção do Botão e da Funcionalidade de Ativar/Desativar Som e Correção dos Ícones

**Branch**: `007-remove-mute-toggle` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-remove-mute-toggle/spec.md`

## Summary

Remove o botão **"Ativar/Desativar som"** (Toggle Mute) e a sua funcionalidade manual de todas as
streams (principal e secundárias), preservando o áudio **automático** por foco (principal com som,
secundárias mudas, hover troca o que se ouve). Corrige também a exibição dos ícones dos controles
restantes (em especial o "Tornar principal"), que hoje renderizam o nome da ligatura em texto bruto por
ausência da fonte de ícones.

**Abordagem técnica** (100% frontend, `src/`):
1. **Remover o controle de som do `StreamOverlayComponent`** — excluir o botão "Ativar/Desativar som"
   (o `mat-icon-button` com `volume_off`/`volume_up`), o output `toggleMute` e o computed `muteIcon`.
   Mantém o input `muted` e o `effectiveMuted` (usados para o mudo automático via `player.setMuted()`)
   e o botão "Tornar principal" (`swap_horiz`) (FR-001/FR-003).
2. **Remover o estado de mudo manual no `HubStore`** — excluir `mutedOverridesState`/`mutedOverrides` e
   `toggleMute(login)`; simplificar `effectiveMuted(login)` para derivar somente do foco
   (`login !== activeLogin`) (FR-002/FR-004).
3. **Podar o wiring** — remover `toggleMute`/`onToggleMuteMain` de `MainStreamComponent`/
   `SecondaryStreamsComponent`/`HubPage`, mantendo `muted`/`mutedLogins` (FR-001/FR-002).
4. **Corrigir os ícones** — carregar a fonte de ícones (ligatura) no `index.html`, para que o
   `<mat-icon>swap_horiz</mat-icon>` exiba o glifo em vez de texto bruto (FR-005).

Nenhuma alteração em `server/` (Constituição I).

## Technical Context

**Language/Version**: TypeScript 5.x (ES2022); Angular 22 (standalone, signals, control flow).

**Primary Dependencies**: `@angular/core` (standalone, signals), `@angular/material` (`mat-icon-button`,
`matTooltip`, `mat-icon`). Player via Twitch Interactive Frame (SDK CDN carregado em runtime). Fonte de
ícones Material Icons (ligatura) — carregada via `<link>` (ver R5).

**Storage**: N/A — estado em memória via signals. Remove-se apenas o estado de mudo manual por stream
(`mutedOverrides`), que não era persistido; `server/data` (SQLite) não muda.

**Testing**: Jest — unitário do `HubStore` (sem `toggleMute`/`mutedOverrides`; `effectiveMuted` só por
foco), testes de componente do `StreamOverlayComponent` (sem o botão de som; contagem de botões
atualizada; sem `toggleMute`/`muteIcon`), e ajustes em `main-stream`/`secondary-streams`/`hub.page`.

**Target Platform**: Navegadores evergreen; desktop-first (resoluções comuns 1366×768 e 1920×1080).

**Project Type**: Aplicação web (SPA Angular + servidor Node/ProductAPI).

**Performance Goals**: remoção sem recarregamento de players (FR-006); nenhuma etapa extra de interação;
ícones renderizados sem regressão perceptível (SC-003).

**Constraints**: remover o botão e o estado de mudo manual (FR-001/FR-002) sem alterar o áudio automático
por foco nem os demais comportamentos (FR-004/FR-006); sem nova dependência npm (Constituição IV);
tooltips/rótulos em pt-BR, nomes em inglês (Constituição VII).

**Scale/Scope**: frontend-only — remoção do botão/estado de mudo manual nos componentes de overlay e no
`HubStore` + poda do wiring + carregamento da fonte de ícones no `index.html`. Nenhuma entidade
persistida, nenhuma mudança de contrato HTTP.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Constituição vigente: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md) v1.2.0.

| Princípio | Avaliação | Status |
|-----------|-----------|--------|
| **I. Desenvolvimento guiado por requisitos** — código só em `src/` (front) e `server/` (server-side), rastreável a RF | Mudança 100% em `src/app/features/hub/…` + `src/index.html`. Nenhum delta em `server/`. Cada mudança referencia FR de origem (FR-001…FR-006). | PASS |
| **II. Arquitetura em camadas** — regra de negócio em serviço, não em componente | A derivação de mudo por foco permanece no `HubStore` (`effectiveMuted`/`mutedLogins`/`mainMuted`); componentes seguem presentation-only (apenas deixam de emitir `toggleMute`). | PASS |
| **III. Testes como portão** — regra de negócio com teste unitário | Atualização dos testes Jest do `HubStore` (mudo só por foco) e dos testes de componente (sem botão de som). | PASS |
| **IV. Disciplina de dependências** — dependência nova exige justificativa | Nenhuma dependência npm nova. O `<link>` da fonte de ícones é um recurso estático de runtime (não pacote), justificado em R5 e coerente com o CDN da Twitch já usado. | PASS |
| **V. Persistência em SQLite** | **N/A ao escopo**: nenhuma persistência nova; `server/data` (SQLite) não muda. | PASS (escopo) |
| **VI. Stack padronizada Angular 22 + Node + Jest** | Angular 22 + Jest, sem introdução de outra stack. | PASS |
| **VII. Convenções/idioma** — nomes em inglês, mensagens em pt-BR, commit `tipo(escopo) [req]` | Nomes de classes/arquivos em inglês; rótulos/tooltips em pt-BR; commits com identificador FR. | PASS |

**Resultado do gate**: PASS — sem violações; `Complexity Tracking` intencionalmente vazio.

**Re-check pós-design (Fase 1)**: PASS. As decisões de `research.md` (escopo = botão + estado de mudo
manual; áudio automático por foco preservado; fonte de ícones via `<link>`) mantêm a regra de negócio na
camada de serviço, não introduzem dependência npm nova e permanecem 100% em `src/`.

## Project Structure

### Documentation (this feature)

```text
specs/007-remove-mute-toggle/
├── plan.md              # Este arquivo
├── research.md          # Fase 0 — decisões e justificativas
├── data-model.md        # Fase 1 — remoção do estado de mudo manual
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
├── index.html                          # carrega a fonte Material Icons (ligatura) — FR-005
├── app/features/hub/
│   ├── hub.page.ts                     # remove onToggleMuteMain + (toggleMute) dos dois slots
│   ├── hub.store.ts                    # remove mutedOverridesState/mutedOverrides/toggleMute; simplifica effectiveMuted
│   ├── stream-overlay/
│   │   └── stream-overlay.component.ts # remove botão "Ativar/Desativar som" + output toggleMute + computed muteIcon
│   ├── main-stream/
│   │   └── main-stream.component.ts    # remove output toggleMute
│   └── secondary-streams/
│       └── secondary-streams.component.ts # remove output toggleMute
```

**Structure Decision**: mantém a estrutura existente. Nenhuma pasta/arquivo novo em `src/` além da linha
de fonte em `index.html`; a mudança é de remoção do controle de som (botão + estado) e de carregamento da
fonte de ícones. Nenhum arquivo novo em `server/`.

## Complexity Tracking

> Preenchido apenas se houver violação justificada — não há violações nesta feature.
