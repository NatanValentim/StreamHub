# Phase 0 — Research & Decisions

**Feature**: Overlay das Streams (Overlay e OverLayer) | **Date**: 2026-12-13

Resolve as incógnitas do Technical Context e registra decisões com justificativa (Constituição IV).
Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Header "Nome - Espectadores" sem categoria (FR-002/FR-003)

**Decisão**: o título do Overlay deixa de exibir a categoria e passa a renderizar apenas
`{displayName} - {viewerCount}` (ex.: "Nasa - 356"). O campo `category` já existe em `Channel` (foi
propagado pela iteração anterior), mas deixa de ser consumido pelo header. **Nenhum delta de backend** é
necessário: o campo continua sendo retornado pela ProductAPI (inofensivo), apenas o header para de usá-lo.

**Rationale**: o requisito diz explicitamente "exiba apenas [{Nome} - {pessoas ao vivo}]" — a categoria
sai da apresentação. Remover a propagação de `category` do backend seria um diff maior (server + DTO +
mapper + testes) sem ganho de usuário e sem exigência da spec; mantê-lo no modelo é inofensivo e evita
retrabalho (YAGNI/IV).

**Alternatives considered**:
- *Remover `category` de ponta a ponta (server → DTO → mapper → modelo)*: rejeitado — maior superfície
  de mudança sem valor de usuário; a spec não pede remoção do dado, apenas da exibição.
- *Manter `category` no header junto do nome*: rejeitado — contraria FR-002 ("apenas").

**Risco/Ação**: teste de componente verifica que o header renderiza exatamente `displayName - viewerCount`
(com "—" para espectadores ausentes), sem `category`.

---

## R2 — "Stream em foco": estado único que dirige áudio e chat (FR-008…FR-013)

**Decisão**: introduzir no `HubStore` o estado `activeStreamLogin` (signal `string | null`, default
`null` = "a principal está em foco"). Derivado `activeLogin = activeStreamLogin ?? mainChannelLogin`.
Esse estado é a **fonte única** que decide, para cada stream: mudo (ativo desmutado, demais mutados) e
chat visível/focado (ativo visível e com foco, demais ocultos). Hover de uma secundária chama
`focusStream(login)`; mouseout chama `resetFocus()` (volta para `null` → principal).

**Rationale**: o requisito define exatamente **uma** stream "em foco" por vez (áudio + chat + foco de
digitação caminham juntos). Um único sinal evita estados divergentes entre mudo e chat e mantém a regra
de negócio no store (Constituição II), testável sem DOM (III). Hover sobre a própria principal é no-op
(ela já é o foco).

**Alternatives considered**:
- *Dois estados separados (`activeAudioLogin` e `activeChatLogin`)*: rejeitado — o requisito nunca os
  separa; dois sinais criariam risco de dessincronização.
- *Estado de hover local no `StreamOverlayComponent`*: rejeitado — o mudo e o chat de **outras** streams
  dependem de qual está em foco, então o estado precisa ser compartilhado (store), não local.

---

## R3 — Mudo por foco com override manual vencendo (FR-010/FR-012/FR-018…FR-020)

**Decisão**: o mudo deixa de ser por papel e passa a ser por foco. Precedência resolvida:

```
activeLogin = activeStreamLogin ?? mainChannelLogin
effectiveMuted(login) = mutedOverrides.get(login) ?? (login !== activeLogin)
```

- Sem override: o stream em foco é desmutado e os demais ficam mutados (comportamento automático do
  hover/mouseout — FR-010/FR-012).
- Com override (Toggle Mute): o override **vence** — um stream mutado manualmente continua mudo mesmo em
  foco; um stream desmutado manualmente continua com som mesmo fora de foco (FR-018/FR-019).

`toggleMute(login)` calcula `next = !effectiveMuted(login)` e grava o override (como hoje). O player
continua mutando **sem re-embed** via `player.setMuted()` (FR-020).

**Rationale**: o hover/mouseout define o fluxo padrão (FR-010/FR-012), e o "Toggle Mute" é o controle
explícito do espectador (FR-018). Override vencendo o default é a precedência intuitiva (intenção
explícita > automática) e mantém a independência por stream (FR-019). Reaproveita o `mutedOverrides`
existente.

**Alternatives considered**:
- *Hover sempre sobrescreve o mudo manual*: rejeitado — ignoraria a intenção explícita do usuário
  (mutar algo e vê-lo desmutado ao passar o mouse seria surpreendente).
- *Manter mudo por papel e adicionar um segundo mecanismo de hover*: rejeitado — dois mecanismos de
  mudo concorrentes (papel + foco) gerariam conflito e duplicação de lógica.

---

## R4 — Chat multi-stream: N iframes mantidos vivos, exibir/focar o ativo (FR-008…FR-013)

**Decisão**: o `LiveChatComponent` deixa de renderizar um único iframe "que segue a principal" e passa a
renderizar **um iframe por stream em exibição** (principal + até duas secundárias), todos mantidos no DOM
(carregados e funcionais — FR-008). Apenas o iframe do `activeLogin` é visível; os demais ficam ocultos
(FR-009). Ao trocar o stream em foco, o componente foca programaticamente o iframe do stream ativo para
que o espectador possa digitar de imediato (FR-011/FR-013).

- O `HubStore` passa a manter `chatStates: Map<login, ChatState>` (availability + loadError por login) e
  busca a disponibilidade de chat de **todas** as streams em exibição (`syncChats()`), não só da
  principal.
- O componente renderiza iframe apenas para canais com `availability === 'available'`; `disabled`/
  `unavailable` mostram empty-state (somente quando o canal é o ativo).
- Ocultar os inativos preserva a instância (iframe mantido no DOM, exibição alternada), para que a troca
  por hover seja imediata e o "chat" continue funcional (sem recarregar a cada hover).

**Rationale**: o requisito exige que os "3 chats estejam carregados e funcionais" e que "apenas o do
stream em foco seja exibido" — ou seja, múltiplas instâncias de chat vivas, não um único iframe que troca
de canal (trocar de canal recarregaria e violaria "carregados e funcionais"). Focar o iframe ativo é a
forma de entregar "foco para digitar" em um chat embutido cross-origin.

**Alternatives considered**:
- *Um único iframe que troca o `src` conforme o foco*: rejeitado — recarregaria o chat a cada hover
  (viola FR-008 "carregados e funcionais") e teria latência.
- *Criar/remover o iframe sob demanda (lazy)*: rejeitado — a primeira exibição de cada chat teria
  latência de rede; manter vivos é o que garante a troca instantânea.
- *Mover o chat para dentro de cada Overlay*: rejeitado — removeria a coluna dedicada de chat do grid
  (estabelecida em 004-layout-tray-chat) e exigiria redesenhar o layout sem ganho exigido pela spec.

**Risco/Ação**: o foco programático em iframe cross-origin é best-effort — garante-se que o iframe do
ativo fique visível e receba `focus()`; se o conteúdo interno não rotear o teclado automaticamente, o
espectador ainda pode clicar no campo (comportamento degradado aceitável). Documentar e cobrir com teste
de componente (exibição + chamada de foco no ativo). Esconder via `display:none` não recarrega o iframe;
validar no teste.

---

## R5 — Hover tratado por outputs do Overlay (FR-010/FR-012)

**Decisão**: o `StreamOverlayComponent` emite `focusHover` (mouseenter) e `focusLeave` (mouseleave) no
host. Os outputs são relevantes apenas para `role === 'secondary'` (hover sobre a principal é no-op,
pois ela já é o foco). `SecondaryStreamsComponent`/`HubPage` conectam os outputs a
`hubStore.focusStream(login)` e `hubStore.resetFocus()`.

**Rationale**: o hover é um evento de UI, mas a **consequência** (qual stream está em foco) é regra de
negócio no store. O Overlay apenas reporta o evento; o store decide (Constituição II). Reaproveita o
padrão de outputs já usado (`toggleMute`, `toggleOverlay`, `makePrimary`).

**Alternatives considered**:
- *Estado de hover local no Overlay sem store*: rejeitado — o mudo/chat de outras streams dependem do
  foco (R2), que precisa ser compartilhado.
- *`@HostListener` direto no store*: rejeitado — acoplaria o store ao DOM; outputs mantêm o store
  testável sem DOM (III).

---

## R6 — Autoplay ao ficar pronto (FR-006/FR-007)

**Decisão**: o autoplay já é atendido pelo Interactive Frame (`autoplay: true` em
`createTwitchEmbedPlayer`), com o handler de `Twitch.Player.READY` aplicando `setMuted`/`setQuality`
somente após o player estar pronto. Esta iteração **confirma** o comportamento e acrescenta cobertura de
teste/validação: cada stream (principal com som, secundárias mudas) inicia a reprodução sozinha ao ficar
pronta, sem clique.

**Rationale**: o requisito "dar play quando o player for carregado e estiver pronto" já é o contrato do
`autoplay: true` + evento READY do embed; não há novo mecanismo a introduzir. Registrar a verificação
evita regressão e torna o requisito explicitamente rastreado (FR-006/FR-007).

**Alternatives considered**:
- *Chamar `player.play()` explicitamente no READY*: rejeitado — o Interactive Frame com `autoplay: true`
  já inicia; `play()` não é exposto pela superfície mínima atual e seria redundante.
- *Iframe de URL com `autoplay`*: já rejeitado na iteração anterior (sem API JS para mudo sem re-embed).

---

## R7 — Troca/promote redefinem o foco para a principal (FR-022/FR-024)

**Decisão**: `swapWithMain`, `applyLatestPromotion` (promote) e `selectInitialMain`/`applyReconciliation`
passam a **resetar `activeStreamLogin` para `null`** (foco volta para a principal) e chamar `syncChats()`
para (re)carregar a disponibilidade de chat de todas as streams em exibição. O chat visível segue a nova
principal (FR-024).

**Rationale**: após uma troca, a nova principal é o stream em foco por definição; manter um
`activeStreamLogin` "preso" a um login que mudou de slot violaria a invariante "ativo = principal por
default". A redefinição é o mesmo tratamento que a iteração anterior dava ao chat (FR-015 antigo).

**Alternatives considered**:
- *Preservar o foco no login que estava sob o mouse após a troca*: rejeitado — após a troca o hover já
  não está mais sobre aquele overlay; voltar à principal é o comportamento estável e previsível.
