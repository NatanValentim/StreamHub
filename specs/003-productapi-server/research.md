# Phase 0 — Research & Decisions

**Feature**: ProductAPI (Server) | **Date**: 2026-12-05

Resolve as incógnitas do Technical Context para o servidor. As decisões de **fluxo OAuth** já foram
consolidadas em [[../002-twitch-login/research]] (R1–R7) e são **reutilizadas**, não repetidas aqui:
Authorization Code Grant Flow via BFF (R1), sessão + token em `sessionStorage` (R2), tratamento de
negação/callback inválido (R3), sessão expirada (R4), escopos/`/validate` (R6), app access token +
`refresh_token` + SSO silencioso (R7).

---

## R1 — Linguagem/runtime: Node.js ≥ 22.5, ESM, JavaScript puro (sem build)

**Decisão**: O servidor roda em **Node.js ≥ 22.5** usando **ESM** e **JavaScript puro** (`.mjs`), sem
etapa de compilação.

**Rationale**: a Constituição VI fixa "Node" como stack. Node ≥ 22.5 expõe `node:sqlite` estável, o
que elimina a necessidade de dependência nativa para SQLite. JavaScript puro evita um toolchain de
build (tsc/tsx) e mantém o princípio YAGNI (Constituição IV); a SPA continua em TypeScript, mas o BFF
é um processo pequeno e isolado.

**Alternatives considered**:
- *TypeScript no backend*: rejeitado — adiciona build/runner (tsc, ts-node ou tsx) sem benefício
  proporcional para o escopo MVP.
- *CommonJS*: rejeitado — ESM é o padrão atual do Node e o ecossistema novo já o adota.

---

## R2 — Framework HTTP: nenhum (built-in `node:http`)

**Decisão**: Usar o módulo nativo `node:http` com um roteador mínimo escrito no projeto; **sem**
Express/Fastify.

**Rationale**: o contrato da ProductAPI é pequeno e estável (auth/sessão/dados). Um framework adiciona
dependência e superfície sem retorno proporcional (Constituição IV — YAGNI). O roteador manual fica em
`server/src/index.mjs`.

**Alternatives considered**:
- *Express*: rejeitado — dependência extra, convenções de middleware que não são necessárias aqui.
- *Fastify*: rejeitado — idem; performance não é gargalo no MVP.

---

## R3 — Persistência: SQLite via `node:sqlite` (built-in)

**Decisão**: SQLite (Constituição V) acessado pelo módulo nativo `node:sqlite` (`DatabaseSync`), com
arquivo em `server/data/sessions.db`.

**Rationale**: `node:sqlite` é built-in no Node ≥ 22.5 — evita a dependência nativa `better-sqlite3`
(compilação) e mantém zero dependências. SQLite é a persistência mandatória (Constituição V).

**Alternatives considered**:
- *better-sqlite3 / sqlite3*: rejeitados — dependências nativas que exigem build.
- *In-memory apenas*: rejeitado — a sessão deve sobreviver a reinícios (FR-005).

---

## R4 — Mecanismo de sessão: cookie HttpOnly (bootstrap) + token Bearer (demais chamadas)

**Decisão**: o servidor emite um **token de sessão opaco** e o devolve no corpo de `GET /auth/session`.
No primeiro acesso pós-callback (quando a SPA ainda não tem o token), a sessão é identificada por um
**cookie HttpOnly** setado durante o redirect OAuth; nas chamadas seguintes, a SPA envia
`Authorization: Bearer <token>`.

**Rationale**: mantém o Bearer decidido em [[../002-twitch-login/research]] (R2), mas resolve o
"bootstrap" do pós-callback sem expor o token na URL. Cookie `HttpOnly` + `SameSite=Lax` reduz o risco
de vazamento via XSS; CORS com `credentials` permite o envio cross-origin (`localhost:4200` →
`localhost:3000`).

**Alternatives considered**:
- *Token na query do callback*: rejeitado — vaza em logs/histórico e é sensível a vazamento por
  referer.
- *Cookie para tudo (sem Bearer)*: rejeitado — diverge do contrato já definido em `002`.

---

## R5 — Fluxos OAuth: authorization_code + client_credentials + refresh_token

**Decisão**: reutilizar as decisões de [[../002-twitch-login/research]]: **Authorization Code Grant
Flow** para o login do espectador (R1), **Client Credentials Grant Flow** para o app access token de
dados públicos (R7) e renovação silenciosa via **refresh_token** para manter `GET /auth/session`
válido (R7). O `client_secret` e os tokens da Twitch vivem somente no servidor.

**Rationale**: são exatamente os fluxos oficiais da Twitch para um client confidencial (com servidor) e
para dados públicos; já documentados no contrato [[../002-twitch-login/contracts/auth-api]].

**Alternatives considered**: PKCE (rejeitado — destina-se a apps sem servidor); Implicit (rejeitado —
desaconselhado pela Twitch).

---

## R6 — Testes: Jest (Constituição VI)

**Decisão**: testes do backend executados com **Jest**, em configuração própria (`server/jest.config.mjs`),
cobrindo as regras de sessão/auth/dados (Constituição III).

**Rationale**: a Constituição VI exige Jest e proíbe introduzir outro runner. O Jest já é dependência
dev do projeto, então não há dependência nova.

**Alternatives considered**: `node:test` (rejeitado — seria "outro runner", violando a Constituição VI).

---

## R7 — Resiliência: retry com backoff para Twitch (429/timeout)

**Decisão**: chamadas à Twitch que falhem com **429** (rate limit) ou **timeout** são repetidas com
backoff exponencial (máx. 3 tentativas) antes de propagar um erro "indisponível"; 401 da Twitch
invalida a sessão. Mensagens sempre em pt-BR (FR-013).

**Rationale**: exigência de resiliência da Constituição (Additional Constraints) e coerente com a
política de resiliência do client em `001`.

**Alternatives considered**: sem retry (rejeitado — viola a resiliência exigida); retry infinito
(rejeitado — risco de sobrecarregar a Twitch).

---

## R8 — CORS: origem da SPA com credenciais

**Decisão**: o servidor aceita requisições cross-origin apenas da origem da SPA (`http://localhost:4200`
em dev), com `Access-Control-Allow-Credentials: true` e cabeçalhos `Authorization`/`Content-Type`.

**Rationale**: SPA e BFF são origens distintas; o cookie de sessão exige credenciais. Origem exata (não
`*`) é obrigatória com credenciais.

**Alternatives considered**: proxy do `ng serve` (rejeitado — o contrato usa `API_BASE_URL` absoluto);
`*` (rejeitado — incompatível com cookies).

---

## Consolidated dependency justification (Constituição IV)

Nenhuma dependência nova é adicionada: o servidor usa somente módulos nativos do Node (`node:http`,
`node:sqlite`, `node:crypto`) e o Jest já presente no projeto. Justificativa registrada nas decisões
R1–R8 acima.

## Open items

Nenhum `NEEDS CLARIFICATION` restante. Único risco externo: divergência do fluxo real da Twitch (R5),
mitigado pelo contrato [[../002-twitch-login/contracts/auth-api]] como fonte única.

## Output

`research.md` concluído. Prosseguir para Fase 1 (design).
