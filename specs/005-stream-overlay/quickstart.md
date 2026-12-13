# Quickstart — Validação end-to-end (Overlay das Streams)

**Feature**: 005-stream-overlay | **Date**: 2026-12-12

Guia de validação/execução (não contém implementação). Detalhes em
[`contracts/ui-contracts.md`](./contracts/ui-contracts.md),
[`contracts/product-api.md`](./contracts/product-api.md) e
[`data-model.md`](./data-model.md).

---

## Pré-requisitos

- Node.js LTS + npm.
- Angular CLI 22 e dependências instaladas (`npm install`).
- Acesso à **ProductAPI** (server local ou mock) para autenticar e listar canais, agora com `category`.
- Navegador evergreen.

---

## Setup

```bash
# na raiz do repositório
npm install

# opcional: subir a ProductAPI local (server/) — expõe category nas respostas
npm run api:dev          # porta do server (ver server/.env.example / README)
# e em outro terminal a SPA:
npm start                # ng serve — http://localhost:4200
```

Configuração de ambiente (`src/environments/environment*.ts`): `API_BASE_URL` apontando para a
ProductAPI; `REFRESH_INTERVAL_MS` (default 120000) opcional para acelerar a validação do refresh.

---

## Cenários de validação (aceitação)

### US1 — Overlay + header (FR-001…FR-005)

1. Com uma stream principal e ao menos uma secundária ao vivo, observar o topo de cada stream.
   - **Esperado**: cada stream tem um header **à esquerda** com `Nome, Categoria - Espectadores`
     (ex.: "Nasa, Just Chatting - 500").
2. Com um canal offline/indisponível, observar o header.
   - **Esperado**: categoria/espectadores ausentes mostram `—`, sem quebrar o layout.
3. Aguardar 2 minutos (ou reduzir `REFRESH_INTERVAL_MS`).
   - **Esperado**: as três informações do header atualizam **sem** reiniciar/pausar o player.

### US2 — Toggle OverLayer (FR-005…FR-009)

1. Com a OverLayer ativa, clicar na área de vídeo.
   - **Esperado**: o clique não atinge o player (nenhuma interação).
2. Acionar "Toggle OverLayer" e clicar de novo.
   - **Esperado**: agora o player responde (pause/volume/fullscreen).
3. Desativar a OverLayer de **uma** stream apenas.
   - **Esperado**: somente ela fica clicável; as demais permanecem bloqueadas.

### US3 — Toggle Mute (FR-010/FR-011)

1. Com som ativo na principal, acionar "Toggle Mute".
   - **Esperado**: o som daquela stream desliga (as demais não mudam) **sem recarregar/piscar o player**
     — a reprodução continua ininterrupta.
2. Acionar novamente.
   - **Esperado**: o som volta naquela stream, novamente **sem recarregar o player**.
3. Desmutar uma secundária e confirmar que o áudio da principal permanece independente.
4. Confirmar que a principal inicia com som (`muted: false`) e cada secundária inicia muda
   (`muted: true`), ambas com `autoplay` (a reprodução começa sozinha).

### US4 — Tornar Principal (FR-012…FR-015)

1. Com duas secundárias ao vivo, acionar "Tornar Principal" em uma delas.
   - **Esperado**: ela vira a principal (maior, com som) e a antiga principal assume a posição da
     secundária; **a outra secundária continua reproduzindo sem reiniciar/pausar**.
2. Observar o chat.
   - **Esperado**: o chat passa a exibir o chat da nova principal.
3. Confirmar que o botão "Tornar Principal" **não** aparece na stream principal.

---

## Rodar testes (Jest)

```bash
npm test                 # execução única (front)
npm run test:watch       # watch
npm run test:coverage    # cobertura
cd server && npm test    # testes do servidor
```

**Focos de teste desta feature**:
- `server/…/following.service.spec.mjs`, `live.service.spec.mjs`, `twitch.client` — mapeiam `category`
  (`game_name`) e `null` quando offline (FR-002/FR-003).
- `channel.mapper.spec.ts` — `category` no `mapChannelDto`/`mapLiveStatusDto` (FR-002).
- `hub.store.spec.ts` — `toggleMute`/`toggleOverlay` por login (FR-008/FR-011); `swapWithMain` troca a
  posição correta e **preserva a outra secundária** (FR-014); guarda quando principal offline; chat
  segue a nova principal (FR-015).
- `stream-overlay.component.spec.ts` — header `Nome, Categoria - Espectadores` (FR-002); "—" para
  ausentes (FR-003); OverLayer bloqueia/libera clique (FR-006/FR-007); "Tornar Principal" só em
  `secondary` (FR-012); mudança de `viewerCount`/`category` **não recria** o player (FR-004); alternar
  `muted` chama `player.setMuted()` **sem recriar** o `Twitch.Embed` (FR-010/FR-011).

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

Os mocks em `src/testing/msw-handlers.ts` simulam `GET /me/following`. Estender o handler para incluir
`category` (ex.: `"Just Chatting"`) nos canais ao vivo e `null` nos offline, para validar o header
(FR-002/FR-003). Ver `research.md → R1` e `contracts/product-api.md`.
