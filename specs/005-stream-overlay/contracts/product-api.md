# ProductAPI Contract — Delta da feature 005 (category)

**Feature**: 005-stream-overlay | **Date**: 2026-12-12

Contrato canônico: `specs/001-stream-hub/contracts/product-api.md`. Esta feature **adiciona** o campo
`category` às respostas abaixo; nada mais muda (métodos, códigos de status e autenticação permanecem).

---

## `GET /me/following`

Adiciona `category` a cada item de `channels`.

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `category` | `string \| null` | jogo/categoria da Twitch (`game_name`) quando ao vivo; `null` quando offline/indisponível |

```jsonc
{
  "channels": [
    {
      "login": "nasa",
      "displayName": "Nasa",
      "thumbnailUrl": "https://…-{width}x{height}.jpg",
      "isLive": true,
      "title": "Live da NASA",
      "viewerCount": 500,
      "category": "Just Chatting"     // NOVO
    }
  ]
}
```

---

## `GET /channels/{login}/live`

Adiciona `category` ao corpo.

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `category` | `string \| null` | `game_name` quando ao vivo; `null` quando offline |

```jsonc
{
  "login": "nasa",
  "isLive": true,
  "title": "Live da NASA",
  "viewerCount": 500,
  "thumbnailUrl": "https://…",
  "chatAvailability": "available",
  "category": "Just Chatting"          // NOVO
}
```

---

## Regras de negócio (server)

- `category` é derivado exclusivamente de `game_name` do endpoint Helix `/streams` (sem chamada extra).
- Offline (sem stream correspondente) → `category: null` (o client renderiza "—").
- Nenhuma mudança em `GET /auth/session`, `/auth/*`, `/channels/{login}/chat`, `/streams`,
  `/categories` ou `/health`.

---

## Rastreabilidade

- FR-002 (header exibe categoria), FR-003 (indisponível → "—"), FR-004 (atualização a cada 2 min via
  refresh existente).
