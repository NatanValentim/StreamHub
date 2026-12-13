# StreamHub

Hub de streams (Twitch) com layout em três colunas: bandeja de canais seguidos,
player principal (com até dois streams secundários) e chat ao vivo.

## Arquitetura

- **SPA Angular 22** (`src/`) — interface do hub. Carrega apenas o `TWITCH_CLIENT_ID`
  (público no fluxo OAuth).
- **ProductAPI (BFF)** (`server/`) — Node.js sem dependências externas (`node:http`,
  `node:sqlite`, `node:crypto`, `fetch`). Intermedia o login via Twitch
  (Authorization Code Grant) e mantém a sessão em SQLite. O `TWITCH_CLIENT_SECRET`
  fica **somente aqui**, nunca no navegador.

## Pré-requisitos

- Node.js `>= 22.5` (o servidor usa `node:sqlite` e `node:http`)
- npm (o projeto fixa `npm@12.2.2` via `packageManager`)

## Instalação

```bash
npm install
```

## Desenvolvimento

Suba o SPA e o BFF em terminais separados:

```bash
# SPA → http://localhost:4200
npm start

# ProductAPI (BFF) → http://localhost:3000
npm run api          # ou: npm run api:dev (com --watch)
```

### Configuração de ambiente

O servidor carrega automaticamente `.env` e `.env.<NODE_ENV>` da raiz do repositório
(`development` por padrão). Copie o exemplo e preencha as credenciais da Twitch:

```bash
cp .env.example .env.development
```

```text
TWITCH_CLIENT_ID=...
TWITCH_CLIENT_SECRET=...
```

> **Segurança:** o `TWITCH_CLIENT_SECRET` nunca é enviado ao SPA — ele é consumido
> apenas pelo ProductAPI. Em produção, injete as credenciais como **variáveis de
> ambiente da plataforma de hospedagem** (elas têm precedência sobre os arquivos
> `.env`); nunca envie um `.env` para o servidor. O `redirect_uri` registrado no
> Twitch Dev Console deve ser `http://localhost:3000/auth/callback` (ou
> `PRODUCT_API_BASE_URL` + `/auth/callback`).

## Testes

```bash
# SPA (Jest)
npm test                      # ou: npm run test:watch / npm run test:coverage

# ProductAPI (Jest — unitários + integração)
cd server && npm test
```

## Lint e formatação

```bash
npm run lint
npm run format:check
```

## Build

```bash
npm run build                # gera os artefatos em dist/
```

A documentação de domínio (specs, planos e contratos) fica em [`specs/`](specs/).
