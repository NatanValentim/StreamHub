# ProductAPI (BFF)

Backend que intermedeia o login via Twitch e mantém a sessão do hub (SQLite).
Ver [product-api](../specs/003-productapi-server/contracts/product-api.md) para o contrato.

Zero dependências: usa apenas módulos nativos do Node (`node:http`, `node:sqlite`,
`node:crypto`, `fetch`).

## Rodar

```bash
# a partir da raiz do repositório
npm run api          # node server/src/index.mjs
npm run api:dev      # com --watch
```

O servidor escuta em `http://localhost:3000` (padrão).

## Configuração

O servidor carrega automaticamente os arquivos `.env` e `.env.<NODE_ENV>`
(`development` por padrão) da **raiz do repositório**. As credenciais da Twitch
ficam em `.env.development` / `.env.production`:

```text
TWITCH_CLIENT_ID=...
TWITCH_CLIENT_SECRET=...
```

O `redirect_uri` registrado no Twitch Dev Console deve ser
`http://localhost:3000/auth/callback` (ou `PRODUCT_API_BASE_URL` + `/auth/callback`).

## Endpoints

| Método | Rota                     | Descrição                                |
| ------ | ------------------------ | ---------------------------------------- |
| GET    | `/health`                | Liveness                                 |
| GET    | `/auth/login`            | Inicia o fluxo OAuth → 302 à Twitch      |
| GET    | `/auth/callback`         | Callback da Twitch (`?code`/`?error`)    |
| GET    | `/auth/session`          | Sessão atual (cookie ou `Bearer`) ou 401 |
| POST   | `/auth/logout`           | Revoga a sessão atual                    |
| GET    | `/me/following`          | Canais seguidos do espectador            |
| GET    | `/channels/{login}/live` | Status ao vivo de um canal               |
| GET    | `/channels/{login}/chat` | Disponibilidade de chat de um canal      |
| GET    | `/streams`               | Streams públicos (app access token)      |
| GET    | `/categories`            | Categorias públicas (app access token)   |

## Testes

```bash
cd server && npm test   # Jest (unitários + integração)
```
