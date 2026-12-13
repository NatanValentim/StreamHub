# Quickstart — Validação end-to-end (Login via Twitch)

**Feature**: 002-twitch-login | **Date**: 2026-12-02

Guia de validação/execução (sem implementação). Detalhes em [[auth-api]]
e [[data-model]].

---

## Pré-requisitos

- Node.js LTS + npm; Angular CLI 22.
- ProductAPI com `API_BASE_URL` configurado (ou mock local).
- Credenciais OAuth2 da Twitch na ProductAPI (server-side): `TWITCH_CLIENT_ID`,
  `TWITCH_CLIENT_SECRET`, `TWITCH_ACCESS_TOKEN_URL=https://id.twitch.tv/oauth2/token`.
- `REDIRECT_URL` registrado no Twitch Dev Console (`http://localhost:4200`), alinhado ao callback.

---

## Setup

```bash
npm install
export API_BASE_URL="https://productapi.example.com"
export TWITCH_CLIENT_ID="0akvl978yor5r2oll2xupwm7grznj1"
export TWITCH_CLIENT_SECRET="<TWITCH_CLIENT_SECRET>"   # server-side apenas
export TWITCH_ACCESS_TOKEN_URL="https://id.twitch.tv/oauth2/token"
```

---

## Executar / testes

```bash
npm start        # ng serve — SPA em http://localhost:4200
npm test         # Jest (auth.store, guard, interceptor, login.page)
```

---

## Cenários de validação (mapeados à spec)

| # | Cenário | Passos | Resultado esperado | Requisito |
|---|---------|--------|--------------------|-----------|
| V1 | Login | `/` sem sessão → redireciona `/login` → clicar "Entrar com a Twitch" → autorizar | entra no hub autenticado | US1 / FR-001/002/004 |
| V2 | Negação | negar autorização na Twitch | permanece fora + aviso pt-BR + "tentar novamente" | US2 / FR-005/007 |
| V3 | Cancelamento | cancelar na Twitch | permanece fora, sem estado inconsistente | US2 / CE02 |
| V4 | Sessão expirada | token expirado/inválido | redirect `/login` | US3 / FR-006 |
| V5 | Já autenticado | abrir `/login` autenticado | vai ao hub, sem reautenticar | US3 c2 / CE06 |
| V6 | Callback inválido | `/login/callback` sem code/state | trata como falha, sem conceder acesso | CE05 / FR-007 |
| V7 | Twitch indisponível | simular timeout | erro pt-BR + retry | CE04 / FR-007 |
| V8 | App access token | ProductAPI `POST /oauth2/token` (`client_credentials`) → chama Helix | dados públicos retornam sem usuário | R7 |
| V9 | SSO silencioso | retornar com sessão do hub válida (ou `refresh_token`) | entra no hub sem reautenticar | US3 c2 / R7 |

---

## Gate de qualidade (Constituição III)

- Testes unitários para todas as regras de `data-model.md → Regras de negócio`.
- `authInterceptor`/`authGuard` testados (401 → logout/redirect).
- `AuthStore` testado para negação/cancelamento (FR-005) e sessão expirada (FR-006).

---

## Critérios de sucesso (spec)

- SC-001: login concluído ≤ 60 s.
- SC-002: 100% de bloqueio de acesso sem autenticação.
- SC-003: 100% de orientação clara em negação/cancelamento.
- SC-004: 100% de redirect em sessão expirada/token inválido.
