# Quickstart — Validação end-to-end (Overlay das Streams)

**Feature**: 005-stream-overlay | **Date**: 2026-12-13

Guia de validação/execução (não contém implementação). Detalhes em
[`contracts/ui-contracts.md`](./contracts/ui-contracts.md),
[`contracts/product-api.md`](./contracts/product-api.md) e
[`data-model.md`](./data-model.md).

---

## Pré-requisitos

- Node.js LTS + npm.
- Angular CLI 22 e dependências instaladas (`npm install`).
- Acesso à **ProductAPI** (server local ou mock) para autenticar, listar canais e consultar chat.
- Navegador evergreen.

---

## Setup

```bash
# na raiz do repositório
npm install

# opcional: subir a ProductAPI local (server/)
npm run api:dev          # porta do server (ver server/.env.example / README)
# e em outro terminal a SPA:
npm start                # ng serve — http://localhost:4200
```

Configuração de ambiente (`src/environments/environment*.ts`): `API_BASE_URL` apontando para a
ProductAPI; `REFRESH_INTERVAL_MS` (default 120000) opcional para acelerar a validação do refresh.

---

## Cenários de validação (aceitação)

### US1 — Header "Nome - Espectadores" (FR-001…FR-005)

1. Com uma stream principal e ao menos uma secundária ao vivo, observar o topo de cada stream.
   - **Esperado**: cada header exibe **apenas** `Nome - Espectadores` (ex.: "Nasa - 356"), **sem**
     categoria.
2. Com um canal cuja contagem de espectadores é indisponível, observar o header.
   - **Esperado**: espectadores ausentes mostram `—`, sem quebrar o layout.
3. Aguardar 2 minutos (ou reduzir `REFRESH_INTERVAL_MS`).
   - **Esperado**: nome e espectadores atualizam **sem** reiniciar/pausar o player.

### US2 — Reprodução automática (FR-006/FR-007)

1. Abrir o hub e não clicar em nada.
   - **Esperado**: cada player inicia a reprodução sozinho ao ficar pronto — a principal **com som** e as
     secundárias **silenciadas**.

### US3 — Chat/áudio/foco acompanham o stream em foco (FR-008…FR-013)

1. Com as três lives carregadas, observar o painel de chat.
   - **Esperado**: apenas o chat da principal está visível; os chats das secundárias estão ocultos (mas
     carregados). O áudio ativo é o da principal.
2. Passar o mouse sobre o overlay de uma live secundária.
   - **Esperado**: as outras lives são mutadas; a live sob o cursor é desmutada; o chat passa a ser o
     daquela live; o campo de digitação recebe o foco.
3. Retirar o mouse do overlay da secundária.
   - **Esperado**: as secundárias voltam a ficar mutadas; a principal é desmutada; o chat volta a ser o
     da principal; o campo de digitação da principal recebe o foco.
4. Passar o mouse rapidamente entre as duas secundárias.
   - **Esperado**: prevalece o último estado, sem flicker nem estado inconsistente de áudio/chat/foco.

### US4 — Toggle OverLayer (FR-014…FR-017)

1. Com a OverLayer ativa, clicar na área de vídeo → o clique não atinge o player.
2. Acionar "Toggle OverLayer" e clicar de novo → o player responde (pause/volume/fullscreen).
3. Desativar a OverLayer de **uma** stream apenas → somente ela fica clicável.

### US5 — Toggle Mute (FR-018…FR-020)

1. Com som ativo na principal, acionar "Toggle Mute" → o som desliga **sem recarregar/piscar o player**.
2. Acionar novamente → o som volta, sem recarregar.
3. Mutar manualmente uma stream e passar o mouse sobre outra → o override manual é respeitado.

### US6 — Tornar Principal (FR-021…FR-024)

1. Com duas secundárias ao vivo, acionar "Tornar Principal" em uma delas.
   - **Esperado**: ela vira a principal (maior, com som) e a antiga principal assume a posição da
     secundária; **a outra secundária continua reproduzindo sem reiniciar/pausar**.
2. Observar o chat → passa a exibir o chat da nova principal.
3. Confirmar que "Tornar Principal" **não** aparece na stream principal.

---

## Rodar testes (Jest)

```bash
npm test                 # execução única (front)
npm run test:watch       # watch
npm run test:coverage    # cobertura
cd server && npm test    # testes do servidor (sem mudança nesta iteração)
```

**Focos de teste desta feature**:
- `hub.store.spec.ts` — `focusStream`/`resetFocus`; `effectiveMuted` por foco (ativo desmutado, demais
  mutados) e override manual vencendo (FR-010/FR-012/FR-018/FR-019); `chatStates` por stream e
  `syncChats` para todas as streams (FR-008); troca/promote resetam o foco e o chat segue a nova
  principal (FR-022/FR-024); `swapWithMain` preserva a outra secundária (FR-023).
- `stream-overlay.component.spec.ts` — header `Nome - Espectadores` sem categoria (FR-002); "—" para
  espectadores ausentes (FR-003); `focusHover`/`focusLeave` emitidos no mouseenter/mouseleave; autoplay
  (`autoplay: true`) e mudo sem re-embed via `player.setMuted()` (FR-006/FR-020); OverLayer bloqueia/
  libera clique (FR-015/FR-016); "Tornar Principal" só em `secondary` (FR-021).
- `live-chat.component.spec.ts` — renderiza iframe por canal disponível (FR-008); exibe apenas o ativo e
  foca o ativo (FR-009/FR-011/FR-013); empty-state/retry por canal.

Saída esperada: suítes Jest **verde**.

---

## Build / lint

```bash
npm run build          # produção
npm run lint           # eslint
npm run format:check   # prettier
```

---

## Dados para desenvolvimento (sem ProductAPI real)

Os mocks em `src/testing/msw-handlers.ts` simulam `GET /me/following` e `GET /channels/{login}/chat`.
Garantir que os canais ao vivo tenham `chatAvailability: 'available'` (ou `disabled`) para validar o
painel multi-chat e a troca de foco (FR-008…FR-013). Ver `research.md → R4` e `contracts/product-api.md`.
