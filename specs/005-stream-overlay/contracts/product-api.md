# ProductAPI Contract — Feature 005 (sem delta nesta iteração)

**Feature**: 005-stream-overlay | **Date**: 2026-12-13

Contrato canônico: `specs/001-stream-hub/contracts/product-api.md`. Esta iteração **não altera** o
contrato da ProductAPI. O único consumo novo é **reutilizar** o endpoint de chat já existente para todas
as streams em exibição (principal + até duas secundárias).

---

## Endpoint reutilizado: `GET /channels/{login}/chat`

- **Uso anterior**: apenas para o canal principal (um painel de chat).
- **Uso novo** (FR-008…FR-013): chamado para **cada** stream em exibição (principal e até duas
  secundárias), a fim de saber se o chat daquele canal pode ser embutido (`available`/`disabled`/
  `unavailable`).
- **Contrato inalterado**: mesma rota, mesma resposta (`ChatInfoDto`), mesmos códigos de status e
  autenticação.

---

## Campo `category` (herança da iteração anterior)

O campo `category` em `GET /me/following` e `GET /channels/{login}/live` **continua retornando**, mas
**deixa de ser exibido** no header (FR-002: o título é apenas `Nome - Espectadores`). Nenhuma remoção de
campo é feita nesta iteração; o client simplesmente não o consome no header.

---

## Regras de negócio (server)

- Nenhuma mudança em `server/`: endpoints, mapeamentos e persistência permanecem intactos.
- O retry/backoff e o estado "indisponível" da ProductAPI seguem a Constituição (retry com backoff,
  reflexo "indisponível" na UI), agora aplicados também às chamadas de chat por stream.

---

## Rastreabilidade

- FR-008 (3 chats carregados/funcionais), FR-009 (só o da principal visível), FR-010/FR-012 (chat do
  stream em foco), FR-011/FR-013 (foco de digitação no chat ativo).
- FR-002 (título sem categoria), FR-003 (espectadores indisponíveis → "—").
