# Quickstart — Validação end-to-end (Hub de Streams SPA)

**Feature**: 001-stream-hub | **Date**: 2026-11-28

Guia de validação/execução (não contém implementação). Detalhes de contrato/dados em
[`contracts/product-api.md`](./contracts/product-api.md), [`contracts/ui-contracts.md`](./contracts/ui-contracts.md)
e [`data-model.md`](./data-model.md).

---

## Pré-requisitos

- Node.js LTS + npm.
- Angular CLI 22 (`npm i -g @angular/cli@latest`).
- Acesso à **ProductAPI** (ou mock local — ver Dados) com `API_BASE_URL` configurado.
- Navegador evergreen.

---

## Setup

```bash
# na raiz do repositório
npm install
# apontar para a ProductAPI
export API_BASE_URL="https://productapi.example.com"
# opcional: intervalo de refresh do tray (ms), default 120000
export REFRESH_INTERVAL_MS="120000"
```

Estrutura de origem esperada: ver "Source Code" em [`plan.md`](./plan.md). Todo código em `src/`.

---

## Executar (dev)

```bash
npm start          # ng serve — SPA em http://localhost:4200
```

## Rodar testes (Jest)

```bash
npm test                 # execução única
npm run test:watch       # modo watch
npm run test:coverage    # cobertura
```
Saída esperada: suíte Jest verde; cobertura cobrindo stores, interceptors, clients e componentes.

## Build

```bash
npm run build      # produção; bundle inicial enxuto via lazy routes
```

---

## Dados para desenvolvimento (sem ProductAPI real)

Opções (ver `research.md → R11`):
1. **Interceptor de mock** em ambiente `dev` que responde as rotas de `contracts/product-api.md`.
2. **Handlers de teste** em `src/testing/msw-handlers.ts` (somente testes/desenvolvimento).

Fixtures mínimas:
- Sessão válida; lista com ≥ 3 canais seguidos: 2+ ao vivo (com `thumbnailUrl`) e 1 offline
  (`thumbnailUrl: null` → placeholder).
- Cenários: vazio (0 canais), somente 1 canal, 429/timeout para testar retry/backoff.

---

## Cenários de validação (mapeados à spec)

| # | Cenário | Passos | Resultado esperado | Requisito |
|---|---------|--------|--------------------|-----------|
| V1 | Login | `/` sem sessão → redireciona `/login` → entrar | entra no hub, vê canais seguidos | US1 / FR-001/002 |
| V2 | Login cancelado | negar autorização | permanece em `/login` + aviso pt-BR | US1 c2 |
| V3 | Stream principal | abrir hub com canal ao vivo | principal em destaque, reproduzindo | US2 / FR-011 |
| V4 | Tray + selo | observar tray | thumbnails à esquerda; selo "AO VIVO" só em live; placeholder em sem-imagem | US3 / FR-005/006/008 |
| V5 | Refresh periódico | aguardar 2 min (ou `REFRESH_INTERVAL_MS` baixo) | selos/thumbnails atualizam | US3 c2 / FR-007 |
| V6 | Trocar principal | clicar em card ao vivo | vira principal **sem reload**; anterior volta ao tray | US4 / FR-014/015 |
| V7 | Cliques rápidos | clicar vários cards em sequência | só a última seleção prevalece; sem estado inconsistente | US4 c2 / FR-016/CE08 |
| V8 | Secundárias | observar abaixo da principal | até 2, mudas, 360p | US5 / FR-018/019 |
| V9 | Chat | observar à direita | chat da principal; 1 único painel | US6 / FR-021/022/023 |
| V10 | Chat acompanha troca | trocar principal | chat atualiza p/ novo canal | US6 c2 / FR-022 |
| V11 | Vazio (0 seguidos) | sessão sem canais | tray vazio + orientação | CE03 / FR-009 |
| V12 | Thumbnail inválida | canal com url ruim/nula | placeholder visual | CE05 / FR-008 |
| V13 | Rate limit/timeout | simular 429/timeout | retry com backoff; após esgotar → "indisponível" + retry manual | CE06 / FR-010 |
| V14 | Sessão expirada | token inválido/expira | redirect `/login` | CE07 / FR-003 |
| V15 | Principal sai do ar | canal principal fica offline | player indica offline; bloqueado de re-promover até voltar | CE01 / FR-017 |
| V16 | Chat indisponível | canal com chat `disabled` | painel vazio | CE09 / FR-024 |
| V17 | Erro de chat | falha ao carregar chat | erro + "tentar novamente" | CE10 / FR-025 |

---

## Validação de qualidade (gate — Constituição III)

- `npm test` deve passar com testes unitários para **todas as regras** listadas em
  `data-model.md → Regras de negócio` (stores) e para os **interceptors**.
- Cada interceptor com teste de retry (429/timeout) e mapeamento de erro → pt-BR.
- Cada componente com `@if`/`@for` crítico coberto (estado vazio, offline, chat vazio).

## Critérios de sucesso mensuráveis (spec)

- SC-003: troca de principal visível ≤ 2 s após o clique.
- SC-005: chat corresponde à principal em 100% das trocas (sem duplicar iframe).
- SC-006: refresh do tray efetivo em ≥ 95% dos ciclos.

---

## Troubleshooting

- **401 recorrente**: verificar `API_BASE_URL` e token/sessão; `authInterceptor` deve redirecionar.
- **Chat duplicado**: garantir recriação (não criação) do iframe na troca (FR-023).
- **Retry infinito**: `retryInterceptor` deve limitar tentativas e só para 429/timeout.
