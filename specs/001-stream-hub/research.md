# Phase 0 — Research & Decisions

**Feature**: Hub de Streams (SPA Angular 22) | **Date**: 2026-11-28

Este documento resolve todas as incógnitas do Technical Context e registra as decisões de arquitetura
com justificativa (Constituição IV). Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Origem dos dados: "ProductAPI" vs. "Twitch"

**Decisão**: A SPA consome **uma única API REST/JSON externa, a ProductAPI**, para todo dado de
negócio: sessão/login, lista de canais seguidos, status ao vivo/offline, thumbnail e disponibilidade de
chat. O embed de **player e chat** continua sendo o **embed oficial da Twitch** (iframe) montado no
client, pois é restrição de produto (FR-011, FR-021, FR-026). A ProductAPI é a fonte de verdade que
encapsula o provedor de vídeo.

**Contrato assumido (até a API real existir)**: documentado em `contracts/product-api.md`. Endpoints:
`POST /auth/login`, `GET /auth/session`, `GET /me/following`, `GET /channels/:login/live`,
`GET /channels/:login/chat`. Erros seguem **ProblemDetails** (RFC 9457) com `status`, `title`,
`detail`, `code` (ex.: `UNAUTHENTICATED`, `RATE_LIMITED`, `UPSTREAM_TIMEOUT`).

**Rationale**: Alinha com a direção do usuário ("Integração com a API externa ProductAPI") sem violar a
spec (que exige Twitch como plataforma de vídeo). Mantém a regra de negócio no client/Serviços de
estado e o transporte isolado em `data/*.client.ts` (Constituição II).

**Alternatives considered**:
- *Chamar a API da Twitch diretamente do browser*: rejeitado — exige client secret (inseguro no browser)
  e mistura com a direção explícita de ProductAPI.
- *Mockar tudo localmente sem contrato*: rejeitado — perde rastreabilidade e a integração real exigida.
- *BFF próprio nesta feature*: fora de escopo; a ProductAPI é tratada como serviço externo já existente.

**Risco/Ação**: se a ProductAPI real divergir do contrato, atualizar `contracts/product-api.md` e os
mappers em `domain/mappers/` antes do `tasks.md` — única superfície de acoplamento.

---

## R2 — Angular 22: standalone, signals, control flow e DI funcional

**Decisão**: Usar **standalone components** (sem NgModules), **signals** para estado local, novo
**control flow** (`@if`, `@else`, `@for` com `track`) nos templates, e APIs funcionais de DI:
`provideHttpClient(withFetch(), withInterceptors([...]))`, `provideRouter(...)`, guards/interceptors
como **funções** (`CanActivateFn`, `HttpInterceptorFn`).

**Rationale**: É a direção técnica explícita do usuário e o padrão Angular moderno (estável desde v20).
`@for` com `track` melhora performance de listas (tray); signals simplificam derivação de estado e
reduzem `NgZone`/RxJS boilerplate.

**Alternatives considered**:
- *NgModules + zone.js + `*ngIf/*ngFor`*: rejeitado — direção do usuário e mais verboso.
- *RxJS puro para estado (`BehaviorSubject`)*: rejeitado como padrão — signals expressam melhor estado
  derivado; RxJS fica só onde já é nativo (HttpClient, timers via `interval`/`timer`).

**Nota zoneless**: O plano assume arquitetura *zoneless-ready* mas inicia com `zone.js` via
`provideZoneChangeDetection` por compatibilidade com Angular Material no v22; migração para zoneless
fica como follow-up (não bloqueia o MVP).

---

## R3 — Gerenciamento de estado com serviços de signals

**Decisão**: Um **store injetável por domínio**, baseado em signals:

- `AuthStore` — `session` (signal), `isAuthenticated` (computed), `login()`, `logout()`.
- `HubStore` — estado do hub: `channels` (signal), `mainChannelId`, `isRefreshing`, `trayState`
  (`'loading' | 'ready' | 'unavailable' | 'empty'`), `lastError`. Métodos que carregam as **regras de
  negócio**: `promote(channelId)` (FR-013/014/015/016), `assignSecondaries()` (FR-018/019),
  `refresh()` (FR-007), `onChannelWentOffline()` (FR-017).

Estado derivado via `computed`: `trayChannels` (seguidos ≠ principal, FR-005), `secondaryChannels`
(até 2 ao vivo ao carregar), `chatChannel` (= principal atual, FR-022), `hasChannels`.

**Regras de negócio (unit-testáveis)**:
- Só promove canal `isLive === true` (FR-013).
- Trocas rápidas: cada `promote()` incrementa um `requestSeq`; só aplica a resposta da maior sequência
  (FR-016 / CE08).
- Principal anterior volta ao tray se continuar ao vivo (FR-015).
- Máximo 2 secundárias, mudas, 360p (FR-018/019).
- Principal fica "preso" offline e não pode ser re-promovido até voltar ao vivo (FR-017 / CE01).

**Rationale**: Mantém regra de negócio fora de componentes e clients (Constituição II), testável sem DOM
(Constituição III), e o estado único evita inconsistência entre player, tray e chat.

**Alternatives considered**: NgRx/ComponentStore (rejeitado — dependência extra sem necessidade
justificável, ver R5); estado nos componentes (rejeitado — viola II; chat/tray/player divergiriam).

---

## R4 — HttpClient, interceptors funcionais e tratamento de erros

**Decisão**: `provideHttpClient(withFetch(), withInterceptors([authInterceptor, retryInterceptor, errorInterceptor]))`.

- **authInterceptor**: anexa `Authorization: Bearer <token>`; em `401`, dispara logout/redirect ao login
  (CE07 / FR-003) e re-lança erro.
- **retryInterceptor**: em `429` e timeouts (status `0`/`error.name === 'TimeoutError'`), retry com
  **backoff exponencial** (ex.: 3 tentativas, 300ms→600ms→1200ms) via RxJS `retry({ delay })` (CE06 /
  FR-010). Após esgotar → marca `trayState = 'unavailable'`.
- **errorInterceptor**: normaliza qualquer `HttpErrorResponse` em `AppError { code, messagePtBr,
  severity, retriable }`; traduz `ProblemDetails` (400/401/403/404/429/5xx) para mensagem em pt-BR;
  dispara `NotificationService` (snackbar) para feedback ao usuário (tema Material).

**Rationale**: Interceptors funcionais são o padrão moderno e centralizam resiliência/UX (Constituição
VII: mensagens pt-BR). Mantém os clients limpos.

**Alternatives considered**: class-based `HttpInterceptor` (rejeitado — funcional é padrão atual);
tratar erros em cada componente (rejeitado — duplicação e inconsistência).

---

## R5 — Testes unitários com Jest

**Decisão**: **Jest** + `jest-preset-angular` (ESM/transform via `ts-jest`). Estrutura:
- **Stores** (lógica): testes unitários puros de signals/computed e regras (prioridade máxima,
  Constituição III).
- **Interceptors**: teste com `HttpTestingController` + `HttpRequest` fake.
- **Clients**: `HttpTestingController` contra URLs do contrato.
- **Componentes**: `TestBed` + `Harness`/queries; foco em interações (clique em card → `promote`
  chamado; `@if` de estado vazio renderiza).
- **HTTP**: `provideHttpClientTesting()` + `withInterceptors`.

**Rationale**: Jest é exigido pela constituição (VI) e pelo usuário. `jest-preset-angular` cobre
decorators/templates; nativo para signals.

**Alternatives considered**: Karma/Jasmine (rejeitado — constituição exige Jest); Vitest (rejeitado —
fora da stack padronizada).

---

## R6 — UI: Angular Material + tema sci-fi (roxo/azul/verde-água) responsivo

**Decisão**: Angular Material (MDC-based) com **tema customizado** definido em `styles/_theme.scss`
usando `mat.define-theme`/tokens Material 3: primário **roxo** (ex. `#6C3BF4`), acento/secundário
**azul** (ex. `#2F6FEB`), terciário **verde-água** (ex. `#17C3B2`), com superfícies escuras
("sci-fi"): background grafite profundo, glows sutis, bordas neon. Componentes: `MatToolbar`
(shell), `MatSidenav`/coluna fixa (tray), `MatCard` (cards de canal), `MatButton`, `MatChip`
(selo "AO VIVO"), `MatSnackBar` (feedback), `MatDialog` (confirmações/erros), `MatProgressSpinner`.

**Responsivo**: CSS Grid + `BreakpointObserver` (CDK) → 3 colunas (tray | player+secundárias | chat)
em desktop; empilha em tablet/mobile (chat vira aba/painel inferior; tray horizontal scroll).

**Rationale**: Cumpre UI exigida; Material 3 tokens dão tema previsível; CDK já acompanha Material.

**Alternatives considered**: Tailwind (rejeitado — direção pediu Angular Material); tema Material
padrão (rejeitado — requisito de tema sci-fi).

---

## R7 — Layout responsivo e composição do hub

**Decisão**: `HubPage` como grid:
- Desktop (≥1024px): `grid-template-columns: 280px 1fr 340px` — **tray | (player principal + 2
  secundárias empilhadas) | chat**.
- Tablet (600–1023px): tray como rail horizontal no topo; chat colapsável.
- Mobile (<600px): coluna única; tray em carrossel; chat em `MatBottomSheet`/aba.

**Rationale**: Atende posições da spec (tray à esquerda, secundárias abaixo, chat à direita) e
responsividade exigida.

**Alternatives considered**: Flexbox simples (rejeitado — grid facilita colunas/empilhamento por
breakpoint).

---

## R8 — Embed de player/chat Twitch

**Decisão**: Componentes que montam iframes oficiais da Twitch usando URLs `player.twitch.tv` e
`www.twitch.tv/embed/:channel/chat`, com `parent` do domínio. Sanitização via
`DomSanitizer.bypassSecurityTrustResourceUrl` em `safe-twitch-embed.pipe.ts`. Principal: qualidade
padrão; secundárias: `muted=true` e `quality=360p` (FR-019). Apenas **um** iframe de chat ativo —
recriado (não duplicado) na troca de principal (FR-023/CE11).

**Rationale**: FR-011/021/026 exigem embed oficial; garante sem som/360p em secundárias.

**Alternatives considered**: Player próprio WebRTC/HLS (rejeitado — fora de escopo, spec).

---

## R9 — Atualização periódica do tray (2 min configurável)

**Decisão**: `HubStore.startAutoRefresh()` usa `timer(0, intervalMs)` (RxJS) com `intervalMs` vindo de
`REFRESH_INTERVAL_MS` InjectionToken (default `120000`). Cancelado em `ngOnDestroy` do `HubPage`.
Cada ciclo chama `followingClient.getLiveStatuses()` e reconcilia com estado (FR-007/CE06).

**Rationale**: Intervalo configurável sem sobrecarregar a API (FR-007); respeita ciclo de vida para
evitar vazamentos e chamadas órfãs.

**Alternatives considered**: `setInterval` cru (rejeitado — não cancela limpo, testável pior).

---

## R10 — Roteamento e autenticação

**Decisão**: `app.routes.ts` com lazy loading: `''` → `HubPage` (protegida por `authGuard`),
`'login'` → `LoginPage`. `authGuard: CanActivateFn` checa `AuthStore.isAuthenticated()`, senão
`router.createUrlTree(['/login'])`. Token persistido em `sessionStorage` (não localStorage — reduz
superfície XSS persistente).

**Rationale**: FR-002 (exigir auth), FR-003 (redirect em sessão expirada). Lazy routes reduzem
bundle inicial.

**Alternatives considered**: Eager loading (rejeitado — bundle maior); localStorage (rejeitado —
risco de token persistente).

---

## R11 — Quickstart / mock da ProductAPI para desenvolvimento e testes

**Decisão**: Sem dependência de MSW no runtime: usar `provideHttpClient` com `API_BASE_URL` de
ambiente. Para desenvolvimento local sem a API real, usar `src/testing/msw-handlers.ts` (opcional,
apenas em testes) ou um `HttpInterceptorFn` de mock em ambiente `dev`. Testes usam
`provideHttpClientTesting()` (nativo), **sem** nova dependência obrigatória.

**Rationale**: Minimiza dependências (Constituição IV); `HttpTestingController` já cobre testes.

**Alternatives considered**: MSW como dependência de produção (rejeitado — desnecessário);
json-server (rejeitado — dependência extra não justificada).

---

## Consolidated dependency justification (Constituição IV)

| Dependência | Necessária para | Justificativa |
|-------------|-----------------|---------------|
| `@angular/material` + `@angular/cdk` | UI sci-fi + componentes | Requisito explícito do usuário; CDK já vem com Material |
| `jest` + `jest-preset-angular` + `@types/jest` | Testes | Constituição VI exige Jest |
| `rxjs` | HttpClient/timers | Já é peer do Angular; sem alternativa |
| `eslint` + `prettier` (+ `@angular-eslint`) | Lint/formatação | Tooling de qualidade padrão do scaffold Angular; automatiza as convenções do Princípio VII |

Nenhuma outra dependência é adicionada. YAGNI respeitado (sem NgRx, sem Tailwind, sem player próprio).

---

## Open items

Nenhum `NEEDS CLARIFICATION` restante. Único risco externo: divergência do contrato da ProductAPI (R1),
mitigado por mappers isolados e por `contracts/product-api.md` como fonte única.

## Output

`research.md` concluído — todas as incógnitas resolvidas. Prosseguir para Fase 1.
