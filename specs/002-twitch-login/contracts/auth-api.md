# Contract — ProductAPI: Autenticação (OAuth Twitch)

**Type**: external web service contract (consumido pela SPA)
**Base URL**: `${API_BASE_URL}`
**Auth**: `Authorization: Bearer <token>` (anexado por `authInterceptor`)

Erros seguem **ProblemDetails** (RFC 9457): `{ type, title, status, detail, code }`; mensagens em pt-BR.
Erro de validação → **400 + ProblemDetails** (Constituição III).

Este contrato **refina** a seção de login de [[product-api]] para o fluxo
OAuth **Authorization Code Grant Flow** (client confidencial), conforme a documentação oficial da
Twitch (https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/).

## Configuração OAuth2 (concreta)

| Item | Valor |
|------|-------|
| `CLIENT_ID` | `0akvl978yor5r2oll2xupwm7grznj1` |
| `CLIENT_SECRET` | `<TWITCH_CLIENT_SECRET>` (server-side, ProductAPI) |
| `ACCESS_TOKEN_URL` | `https://id.twitch.tv/oauth2/token` |
| `GRANT_TYPE` | `authorization_code` (login) · `client_credentials` (app token) |
| `REDIRECT_URL` | `http://localhost:4200` (base SPA; callback `/login/callback`) |
| Header Helix | `Client-Id: 0akvl978yor5r2oll2xupwm7grznj1` + `Authorization: Bearer <token>` |

> ⚠️ `redirect_uri` deve bater **exatamente** com o valor registrado no Twitch Dev Console. No fluxo
> BFF, o URI para onde a Twitch redireciona após a autorização é o callback da ProductAPI
> (`<productapi>/auth/callback`); `http://localhost:4200/login/callback` é o destino final para onde a
> ProductAPI redireciona o SPA após criar a sessão (não é registrado na Twitch).

---

## Fluxo de autorização (redirect)

1. **Iniciar login** — o botão navega para `${API_BASE_URL}/auth/login?redirect_uri=http://localhost:4200/login/callback`.
2. **ProductAPI → Twitch** — 302 para a autorização:
   `https://id.twitch.tv/oauth2/authorize?response_type=code&client_id=0akvl978yor5r2oll2xupwm7grznj1&redirect_uri=<productapi>/auth/callback&scope=user:read:follows&state=<random>`
3. **Autorização na Twitch** — usuário concede ou nega.
4. **Twitch → ProductAPI** — 302 para `GET <productapi>/auth/callback`:
   - sucesso: `?code=<authorization_code>&scope=<...>&state=<state>` (o `code` expira em ~10 min);
   - negação/cancelamento: `?error=access_denied&error_description=<...>&state=<state>`.
5. **ProductAPI troca o code** — `POST https://id.twitch.tv/oauth2/token` (form-urlencoded):
   `client_id`, `client_secret`, `code`, `grant_type=authorization_code`, `redirect_uri`.
   Resposta: `{ access_token, refresh_token, expires_in, scope[], token_type=bearer }`.
6. **ProductAPI cria sessão própria** (SQLite) e 302 → SPA `/login/callback`:
   - sucesso → `redirect_uri` (SPA) com a sessão estabelecida;
   - negação → `redirect_uri?error=cancelled`;
   - `code` ausente / `state` incompatível → `redirect_uri?error=invalid` (CE05).
7. **SPA** — `GET /auth/session` → `AuthStore` → hub.

> O `client_secret` da Twitch é usado **apenas** no passo 5 (server-to-server, na ProductAPI) e nunca
> chega ao browser.

---

## App access token — Client Credentials Grant Flow

A ProductAPI obtém um **app access token** (sem usuário, sem redirect) para chamar endpoints públicos
da Helix (streams, categorias) do hub.

**Request** — `POST https://id.twitch.tv/oauth2/token` (`Content-Type: application/x-www-form-urlencoded`):

```text
client_id=0akvl978yor5r2oll2xupwm7grznj1
&client_secret=<TWITCH_CLIENT_SECRET>   # server-side, nunca no SPA
&grant_type=client_credentials
```

**Response 200**:

```json
{ "access_token": "app-access-token", "expires_in": 5356800, "token_type": "bearer" }
```

**Uso nas chamadas à Helix API** (server-to-server, na ProductAPI):

```text
Client-Id: 0akvl978yor5r2oll2xupwm7grznj1
Authorization: Bearer <app-access-token>
```

O token vale ~60 dias: cachear e renovar antes da expiração; 401 da Helix é gatilho de renovação.

---

## Endpoints (SPA ↔ ProductAPI)

### 1) Sessão atual

`GET /auth/session`

**200** (`SessionDto`):
```json
{ "token": "product-session-token", "userId": "tw-12345", "displayName": "Namarava", "avatarUrl": "https://.../a.png", "expiresAt": "2026-12-02T12:00:00Z" }
```

`token` é o **token de sessão do produto** (opaco), usado no header `Authorization: Bearer`. Ele é
distinto do `access_token` da Twitch, que permanece server-side na ProductAPI.

**Errors**:
| Status | code | Ação no client |
|--------|------|----------------|
| 401 | `UNAUTHENTICATED` | logout + redirect `/login` (FR-006/CE03) |

### 2) Validação de token (ProductAPI → Twitch, server-to-server)

`GET https://id.twitch.tv/oauth2/validate` — não é chamada pela SPA. Apps de terceiros que mantêm uma
sessão OAuth **MUST** chamar `/validate` para confirmar que o token segue válido. Token inválido
(401) → ProductAPI invalida a sessão → client redireciona ao login (FR-006/SC-004).

---

## Códigos de erro

| code | Significado | UX (pt-BR) |
|------|-------------|------------|
| `AUTH_CANCELLED` | negação/cancelamento (`error=access_denied`) | "Autorização cancelada. Tente novamente." |
| `AUTH_INVALID` | callback inválido — `code` ausente / `state` incompatível (CE05) | "Não foi possível concluir o login." |
| `UPSTREAM_TIMEOUT` | Twitch indisponível (CE04) | "Serviço da Twitch indisponível. Tente novamente." |

---

## Política de resiliência (client)

- `401` não sofre retry → logout + redirect (FR-006).
- Falha transitória (timeout/5xx) na conclusão do login → `AppError.retriable=true` → "tentar novamente"
  (FR-007). Reusa o `errorInterceptor` do `001`.

## Escopos

- `user:read:follows` — leitura dos canais seguidos (necessário para o hub). Escopos são gerenciados
  pela ProductAPI no passo 2 (não são expostos à SPA).
