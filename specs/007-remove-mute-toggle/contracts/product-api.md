# Product API — Remoção do Botão de Som e Correção dos Ícones

**Feature**: 007-remove-mute-toggle | **Date**: 2026-12-16

**Sem mudança de contrato.**

Esta feature é 100% frontend (remoção do botão/estado de mudo manual nos componentes do hub e carregamento
da fonte de ícones). Nenhum endpoint, DTO, rota ou contrato HTTP da ProductAPI é criado, alterado ou
removido.

- O `GET /channels/following` (lista de seguidos) permanece inalterado.
- O `GET /channels/{login}/chat` (disponibilidade de chat) permanece inalterado.
- O estado de mudo manual era por sessão (não persistido), portanto não há migração de dados no SQLite.

Referência para os contratos HTTP vigentes: [`../../../specs/003-productapi-server/contracts/product-api.md`](../../003-productapi-server/contracts/product-api.md).
