# Quickstart — Validação end-to-end (ProductAPI)

**Feature**: 003-productapi-server | **Date**: 2026-12-05

Guia de validação/execução do servidor. Detalhes em [[product-api]]
e [[data-model]].

---

## Pré-requisitos

- Node.js ≥ 22.5 (para `node:sqlite`).
- SPA Angular rodando em `http://localhost:4200` (`npm start` na raiz).
- Para o fluxo real: credenciais OAuth da Twitch (`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`) e
  `redirect_uri` registrado no Twitch Dev Console.

---

## Setup

```bash
# na raiz do repositório
npm run api          # inicia a ProductAPI em http://localhost:3000
npm start            # (em outro terminal) inicia a SPA em http://localhost:4200
```

Copie `server/.env.example` para `server/.env`, preencha as credenciais da Twitch
(`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`) e rode `node --env-file=.env server/src/index.mjs`.

---

## Executar / testes

```bash
npm test                # Jest da SPA (auth.store, guard, interceptor…)
cd server && npm test   # Jest do servidor (unitários + integração)
```

---

## Cenários de validação (mapeados à spec)

| #  | Cenário                 | Passos                                                                  | Resultado esperado                                        | Requisito      |
| -- | ----------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------- | -------------- |
| V1 | Login                  | abrir `/` → redireciona `/login` → "Entrar com a Twitch" → autorizar    | entra no hub autenticado ("Conectado como Namarava")       | US1 / FR-001–003 |
| V2 | Autorização            | autorizar na Twitch                                                     | entra no hub autenticado                                  | US1 / FR-002/003 |
| V3 | Negação/cancelamento    | negar autorização na Twitch                                             | permanece fora + mensagem pt-BR + "tentar novamente"      | US1 / FR-004 |
| V4 | Sessão inválida         | `GET /auth/session` sem cookie/Bearer                                   | 401 `UNAUTHENTICATED`                                     | US2 / FR-006 |
| V5 | Logout                  | `POST /auth/logout` autenticado                                         | 204; acesso protegido recusado em seguida                 | US2 / FR-007 |
| V6 | Canais seguidos (vazio) | `GET /me/following` autenticado                                         | `{ "channels": [] }`                                      | US3 / FR-009 |
| V7 | Status ao vivo          | `GET /channels/{login}/live`                                            | `isLive` + título/viewers                                 | US3 / FR-010 |
| V8 | Disponibilidade de chat | `GET /channels/{login}/chat`                                            | `availability` ∈ available/disabled/unavailable           | US4 / FR-011 |
| V9 | Dados públicos          | sem usuário, consulta de conteúdo público via app access token          | dados retornam sem login                                  | US4 / FR-012 |
| V10| Twitch indisponível     | simular timeout/429                                                     | retry com backoff + erro pt-BR + nova tentativa           | US2 / FR-013 |

---

## Gate de qualidade (Constituição III)

- Testes unitários para todas as regras de `data-model.md → Regras de negócio`.
- `auth.service` testado para negação (FR-004), expiração (FR-006), logout (FR-007) e renovação (FR-008).
- `twitch.client` testado para app access token (FR-012) e retry (FR-013).
- Erros de validação → 400 + ProblemDetails.

---

## Critérios de sucesso (spec)

- SC-001: login concluído ≤ 60 s.
- SC-002: 100% de dados protegidos exigem sessão válida.
- SC-003: 100% de orientação clara em negação/cancelamento.
- SC-004: 100% de recusa em sessão expirada/revogada.
- SC-005: dados do hub entregues ≤ 3 s com nova tentativa em falha.
