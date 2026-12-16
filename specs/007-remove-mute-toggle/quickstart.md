# Quickstart — Validação end-to-end (Remoção do Botão de Som + Correção dos Ícones)

**Feature**: 007-remove-mute-toggle | **Date**: 2026-12-16

Guia de validação manual + automatizada para provar que o botão/estado de mudo manual foi removido, que o
áudio automático por foco continua funcionando e que os ícones exibem o glifo correto. Detalhes de
contrato/estado estão em [`contracts/ui-contracts.md`](./contracts/ui-contracts.md) e
[`data-model.md`](./data-model.md).

## Pré-requisitos

1. Sessão autenticada via OAuth da Twitch (login concluído).
2. Conta com **ao menos um canal seguido ao vivo** (e, idealmente, um segundo ao vivo para as secundárias).
3. Dependências instaladas (`npm install`) e ProductAPI disponível (opcional — o hub pode ser validado com
   mocks, mas a interação real exige a Twitch).

## Comandos

```bash
npm start           # SPA (ng serve) — requer a ProductAPI e a sessão OAuth
npm test            # suíte Jest (unitários de store + componentes)
```

## Cenários de validação

### US1 — Header sem o controle de som (FR-001/FR-002/FR-003)

1. Observar o header da stream **principal**.
   - **Esperado**: não há o botão "Ativar/Desativar som"; resta apenas o título "Nome - Espectadores".
2. Observar o header de uma **secundária**.
   - **Esperado**: não há o botão "Ativar/Desativar som"; restam o título e o "Tornar principal".

### US2 — Áudio continua automático por foco (FR-004)

1. Com as lives em exibição, ouvir o áudio.
   - **Esperado**: a principal tem som; as secundárias estão silenciadas.
2. Passar o mouse sobre o overlay de uma **secundária**.
   - **Esperado**: só a live sob o cursor passa a ser ouvida; as demais são silenciadas.
3. Retirar o mouse.
   - **Esperado**: o som volta para a principal; as secundárias voltam a ficar silenciadas.

### US3 — Ícones exibidos corretamente (FR-005)

1. Observar o header de uma **secundária**.
   - **Esperado**: o botão "Tornar principal" exibe o ícone de troca (duas setas horizontais), **não** o
     texto "swap_horiz", nem quadrado vazio ou glifo ausente.
2. Trocar a principal e observar o header da nova secundária.
   - **Esperado**: o ícone do "Tornar principal" continua correto.

## Validação automatizada (regressão)

- `stream-overlay.component.spec.ts` — contagem de botões: **0** no `main` e **1** no `secondary` (só
  "Tornar principal"); `toggleMute`/`muteIcon` não existem; o ícone do botão secundário é `swap_horiz`.
- `hub.store.spec.ts` — ausência de `toggleMute`/`mutedOverrides`; `effectiveMuted(login)` muda apenas com
  o foco (`focusStream`/`resetFocus`), nunca por override manual; `mainMuted`/`mutedLogins` seguem o foco.
- `main-stream`/`secondary-streams`/`hub.page` `.spec.ts` — sem `toggleMute`/`onToggleMuteMain`.
- `index.html` — contém o `<link>` da fonte Material Icons (ligatura).

## Resultado esperado

- `npm test` — suíte completa verde (sem casos de mudo manual).
- No navegador, o header não exibe controle de som; o hover ainda troca o áudio; o "Tornar principal"
  mostra o ícone correto.
