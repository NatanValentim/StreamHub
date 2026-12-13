# Quickstart — Validação end-to-end (Layout, Tray e Chat do Hub)

**Feature**: 004-layout-tray-chat | **Date**: 2026-12-12

Guia de validação/execução (não contém implementação). Detalhes em
[`contracts/ui-contracts.md`](./contracts/ui-contracts.md) e [`data-model.md`](./data-model.md).

---

## Pré-requisitos

- Node.js LTS + npm.
- Angular CLI 22 e dependências instaladas (`npm install`).
- Acesso à **ProductAPI** (server local ou mock — ver Dados) para autenticar e listar canais.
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

### US1 — Layout / cabeçalho (FR-001…FR-005)

1. Autenticado, abrir o hub em 1920×1080 e 1366×768.
   - **Esperado**: a página ocupa a altura da tela; **sem barra de rolagem vertical**.
2. Observar o topo.
   - **Esperado**: uma **única** barra com a marca **"COMUNITY HUB"** e, à direita, "Conectado como
     {seu nome}".
3. Confirmar ausência da segunda barra ("Canais seguidos") e, sem sessão, ausência do "Conectado como".

### US2 — Tray ordenado e paginado (FR-006…FR-010)

1. Seguir canais **ao vivo** e **offline** (mais de 8 no total).
   - **Esperado**: os ao vivo aparecem **antes** dos offline; no máximo 8 cartões visíveis.
2. Na primeira página: botão **"Anterior" desabilitado**; navegar com **"Próximo"**.
   - **Esperado**: avança 8 em 8; na **última página** "Próximo" fica **desabilitado**.
3. Verificar miniaturas dos cartões: URL renderizada com **160×90** (sem `{width}`/`{height}` literal).
   - **Esperado**: imagens carregam corretamente; canal sem thumbnail mostra o placeholder.

### US3 — Chat (FR-011/FR-012)

1. Com transmissão ao vivo selecionada, observar o chat.
   - **Esperado**: o painel ocupa 100% da altura **abaixo do cabeçalho**, sem invadi-lo e sem
     transbordar a página (sem rolagem vertical).

---

## Rodar testes (Jest)

```bash
npm test                 # execução única
npm run test:watch       # watch
npm run test:coverage    # cobertura
```

**Focos de teste desta feature**:
- `hub.store.spec.ts` — ordenação "ao vivo primeiro" (estável, principal excluído) (FR-006).
- `thumbnail.pipe.spec.ts` — substituição `{width}/{height}` → 160×90, defaults, placeholder,
  rejeição de protocolo (FR-010/FR-008).
- `channel-tray.component.spec.ts` — 8 por página; "Anterior"/"Próximo" desabilitados nos limites;
  clamp ao encolher a lista (FR-007/FR-008).
- `app.component.spec.ts` / `hub.page.spec.ts` — marca "COMUNITY HUB", "Conectado como" apenas
  autenticado, ausência da segunda toolbar (FR-002/FR-003/FR-004/FR-005).
- `live-chat.component.spec.ts` — preenchimento de altura sem invasão do header (FR-011/FR-012).

Saída esperada: suíte Jest **verde**.

---

## Build / lint

```bash
npm run build          # produção
npm run lint           # eslint
npm run format:check   # prettier
```

---

## Dados para desenvolvimento (sem ProductAPI real)

Os mocks em `src/testing/msw-handlers.ts` já simulam `GET /me/following` com canais ao vivo/offline e
thumbnails de teste. Para validar a paginação com mais de 8 itens e a ordenação, estender o handler
com mais canais (mantendo `thumbnailUrl` como template `{width}x{height}`). Ver `research.md → R1`.
