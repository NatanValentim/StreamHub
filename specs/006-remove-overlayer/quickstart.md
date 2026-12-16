# Quickstart — Validação end-to-end (Remoção da OverLayer)

**Feature**: 006-remove-overlayer | **Date**: 2026-12-16

Guia de validação manual + automatizada para provar que a OverLayer e o seu botão foram removidos e que a
interação direta com o player funciona. Detalhes de contrato/estado estão em
[`contracts/ui-contracts.md`](./contracts/ui-contracts.md) e [`data-model.md`](./data-model.md).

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

### US1 — Interação direta com qualquer live (FR-001/FR-002/FR-007)

1. Com a principal e (se houver) uma secundária em exibição, clicar na **área de vídeo**.
   - **Esperado**: o clique alcança o player (ex.: play/pause ou fullscreen responde), sem etapa de
     "liberação".
2. Clicar na área de vídeo de uma **secundária**.
   - **Esperado**: o player daquela live responde, sem afetar as demais.
3. Promover uma secundária a principal ("Tornar principal") e clicar no vídeo da nova principal.
   - **Esperado**: o player continua respondendo diretamente.

### US2 — Header sem o controle de OverLayer (FR-003/FR-004)

1. Observar o header da stream principal.
   - **Esperado**: não há o botão "Ativar/Desativar OverLayer"; resta apenas o mudo.
2. Observar o header de uma secundária.
   - **Esperado**: não há o botão "Ativar/Desativar OverLayer"; restam o mudo e o "Tornar Principal".

## Validação automatizada (regressão)

- `stream-overlay.component.spec.ts` — nenhum elemento `.stream-overlay-layer`; contagem de botões:
  **1** no `main` (só mudo) e **2** no `secondary` (mudo + "Tornar Principal"); `toggleOverlay` não existe.
- `hub.store.spec.ts` — ausência de `overlayActive`/`toggleOverlay`/`overlayDisabled`; `mainOverlayActive`
  não existe.
- `main-stream`/`secondary-streams`/`hub.page` `.spec.ts` — sem `overlayActive`/`toggleOverlay`/
  `overlayDisabled`.

## Resultado esperado

- `npm test` — suíte completa verde (sem casos de OverLayer).
- No navegador, clicar numa live age sobre o player imediatamente; nenhum botão de OverLayer é exibido.
