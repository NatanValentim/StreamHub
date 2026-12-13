# Phase 0 — Research & Decisions

**Feature**: Overlay das Streams (Overlay e OverLayer) | **Date**: 2026-12-12

Resolve as incógnitas do Technical Context e registra decisões com justificativa (Constituição IV).
Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Origem do dado "Categoria": propagar `game_name` da Twitch até o client

**Decisão**: "Categoria" = jogo/categoria da Twitch (`game_name`). O endpoint Helix `/streams` já
retorna `game_name` junto do stream ao vivo, mas o `TwitchClient.getStreams` o descarta hoje. A feature
propaga o campo sem nova chamada de API:

- `server/src/auth/twitch.client.mjs` → `getStreams` passa a mapear `gameName: s.game_name`.
- `server/src/data/following.service.mjs` → `category: stream?.gameName ?? null` (ao vivo) / `null`
  (offline, pois `/channels/followed` não traz categoria).
- `server/src/data/live.service.mjs` → `category: stream.gameName` (ao vivo) / `null` (offline).
- Client: `ChannelDto.category` e `LiveStatusDto.category`; modelo `Channel.category` e
  `LiveStatusSnapshot.category`; `channel.mapper.ts` mapeia (preservando o `category` atual no merge
  de `mapLiveStatusDto`).

No header, `category` ausente (offline/indisponível) → marcador "—" (FR-003, edge case).

**Rationale**: `game_name` já vem na resposta de streams que o servidor **já consome** para
`viewerCount`/`title`/`thumbnailUrl`. Propagá-lo mantém o contrato da ProductAPI como fonte única e
não adiciona latência nem custo de rate limit (nada de chamada extra a `/channels` ou `/games`).

**Alternatives considered**:
- *Buscar `GET /channels?broadcaster_id=` para ter categoria mesmo offline*: rejeitado — adicionaria
  uma chamada extra por canal (rate limit) e a spec aceita "—" quando offline (edge case); YAGNI (IV).
- *Resolver categoria no client chamando a Twitch diretamente*: rejeitado — viola a fronteira da
  ProductAPI (segredos server-side) e o Princípio II; o client não fala com a Twitch diretamente.

**Risco/Ação**: `game_name` só existe quando o canal está ao vivo; offline exibe "—". Documentado no
contrato (`contracts/product-api.md`) e coberto por teste no `following/live.service`.

---

## R2 — Overlay como componente único reutilizado por main e secondary

**Decisão**: criar `StreamOverlayComponent` (`app-stream-overlay`) em
`src/app/features/hub/stream-overlay/`, dono de **um** stream completo: header (esquerda), botões
(direita), o player (**Interactive Frame** via `Twitch.Embed`, ver R7) e a camada OverLayer.
`MainStreamComponent` e `SecondaryStreamsComponent` são refatorados para renderizar o Overlay
(main → um overlay `role="main"`; secondary → loop de até dois overlays `role="secondary"`).

**Rationale**: a spec exige que **cada stream** (principal e secundárias) esteja "dentro de um Overlay"
com header e botões idênticos — um único componente evita duplicar header/botões/OverLayer em duas
árvores e centraliza o contrato de UI (FR-001…FR-012). O `role` parametriza as diferenças (tamanho,
`quality` 360p e o botão "Tornar Principal" só em `secondary`).

**Alternatives considered**:
- *Overlay como `<ng-content>` sobre o iframe existente*: rejeitado — o Overlay precisa do `Channel`
  para o header e dos estados (mudo/OverLayer) para os controles; projeção espalharia a lógica.
- *Duplicar header/botões em `main-stream` e `secondary-streams`*: rejeitado — duplicação de UI e de
  contrato, mais difícil de manter/testar (DRY, Princípio III).

---

## R3 — Atualização a cada 2 minutos do header **sem re-embed** dos players

**Decisão**: a atualização periódica (FR-004) reaproveita o refresh já existente do `HubStore`
(`REFRESH_INTERVAL_MS`, default 120000 = 2 min). O header lê `channel.displayName`,
`channel.category` e `channel.viewerCount` do mesmo objeto `Channel` reconciliado por
`applyReconciliation` — ou seja, nome/categoria/espectadores atualizam junto do refresh sem trabalho
adicional. O **player não é recriado** nesse ciclo porque a instância do Interactive Frame não depende
de `viewerCount`/`category`/`displayName` (R7).

**Rationale**: não há mecanismo novo de refresh; a única lacuna era o `category` não existir no modelo
(resolvida em R1). Como o header e o player são desacoplados (o player só depende de `login`/`role`/`muted`),
a atualização do header nunca reinicia a reprodução (FR-004 + FR-014).

**Alternatives considered**:
- *Timer próprio no Overlay*: rejeitado — criaria um segundo relógio concorrente ao refresh do store,
  com risco de dessincronização; o `HubStore` já é a fonte de verdade do refresh (Princípio II).

**Risco/Ação**: o teste de componente do Overlay deve verificar que alterar `viewerCount`/`category`/
`displayName` **não recria** o player nem altera o canal embutido.

---

## R4 — Toggle Mute: estado por canal (login) + mudo **sem re-embed** via `player.setMuted()`

**Decisão**: o mudo é **estado por canal** no `HubStore` (mapa `login → muted`), com default por
papel: principal sem mudo (`muted: false`), secundárias mudas (`muted: true`). O "Toggle Mute" alterna o
valor efetivo daquele login. O player é o **Interactive Frame** (`Twitch.Embed`, R7), que expõe a API
síncrona `player.setMuted(boolean)`; alternar o mudo chama `setMuted()` no player daquela stream **sem
trocar o `src`/recarregar o iframe** — o stream continua reproduzindo (FR-010/FR-011 + requisito do
usuário: "a alteração de volume deve ser feita sem atualizar a stream").

**Rationale**: estado por login (não por posição) faz o mudo sobreviver à troca "Tornar Principal" e
ao refresh (FR-010/FR-011). Viver no `HubStore` (não no componente) é necessário porque a troca muda
qual canal ocupa qual slot e o estado deve seguir o canal; também é unit-testável sem DOM (Princípio
III). O Interactive Frame (em vez do iframe de URL simples) é o que permite mutar via API JS sem
re-embed.

**Alternatives considered**:
- *Estado local no `StreamOverlayComponent`*: rejeitado — perderia o mudo ao trocar de posição (o slot
  mudaria de canal) e não seria testável no store.
- *Mutando por `src` com `muted=true` (re-embed)*: rejeitado — recarregaria o player a cada toggle,
  violando o requisito de continuidade da reprodução ("sem atualizar a stream").

---

## R5 — Toggle OverLayer: camada transparente com `pointer-events`

**Decisão**: a OverLayer é uma camada (elemento posicionado sobre a **área de vídeo** do player, não
sobre o header). Estado por canal no `HubStore` (conjunto de logins com OverLayer **desativada**;
default = OverLayer **ativa**/bloqueando para todos). Quando ativa, a camada intercepta cliques
(`pointer-events: auto`); quando desativada, `pointer-events: none` libera o clique para o player
(FR-005…FR-009). Sem re-embed do player (a camada é puramente CSS).

**Rationale**: bloquear/liberar clique é puramente CSS/estrutura — não toca o player. Default ativo
protege de cliques acidentais (assunção da spec). Estado por login no store pelos mesmos motivos de R4
(sobreviver à troca e ser testável).

**Alternatives considered**:
- *Desmontar/remontar overlay no DOM*: rejeitado — desnecessário; `pointer-events` basta e é barato.
- *Estado local no componente*: rejeitado — mesmos problemas de R4.

---

## R6 — "Tornar Principal": troca dirigida que preserva a outra secundária

**Decisão**: novo método no `HubStore` (ex.: `swapWithMain(secondaryLogin)`) que **troca** a secundária
escolhida com a principal: `mainChannelLogin ← secondaryLogin` e, em `secondaryLogins`, substitui a
posição da secundária pelo antigo principal (a **outra** secundária fica intacta — FR-014). O chat
acompanha a nova principal via `syncChat` (FR-015). A troca é **guardada**: só se aplica quando a
principal está ao vivo (se a principal está offline/retida, o botão fica desabilitado — edge case).

**Rationale**: difere de `promote` (tray), que recoloca o antigo principal no tray e **recalcula** as
secundárias (`assignSecondaries`). Aqui é um *swap* explícito: não chamar `assignSecondaries` e
renderizar as secundárias com `track by login` garante que a segunda secundária **não é re-embeddada**
(FR-014). A ordem das duas posições secundárias não é exigida pela spec.

**Alternatives considered**:
- *Reusar `promote` + `assignSecondaries`*: rejeitado — recalcularia as secundárias e reordenaria/
  re-embeddaria a outra secundária, violando FR-014.
- *Trocar só o `mainChannelLogin` deixando a secundária virar principal sem preencher o slot*:
  rejeitado — a spec pede "trocar com a principal" (o antigo principal assume a posição da secundária).

**Risco/Ação**: teste unitário do store cobre: swap atualiza main e substitui exatamente a posição da
secundária trocada; a outra secundária permanece com o mesmo login; guarda quando principal offline;
chat passa a apontar a nova principal.

---

## R7 — Player via Interactive Frame (`Twitch.Embed`) com `autoplay` e `setMuted`

**Decisão**: o player de cada Overlay deixa de ser um `<iframe>` com URL estática
(`player.twitch.tv/?channel=…`) e passa a ser o **Interactive Frame**: carregar o script
`https://player.twitch.tv/js/embed/v1.js` uma única vez (helper em `shared/util/twitch-embed.ts`), criar
um contêiner `<div>` por Overlay com id único e instanciar `new Twitch.Embed(id, options)` com:

- `channel: channel.login`
- `width`/`height`: `'100%'` (o grid/container define o tamanho)
- `parent: [twitchEmbedParent()]`
- `autoplay: true` (requisito: "A Stream deve ser carregada com autoplay: true")
- `muted`: default por papel — principal `false`, secundária `true` (requisito)

O `Twitch.Embed` devolve o player (ou expõe `getPlayer()`); o componente guarda a referência e aplica
mudo/qualidade **sem re-embed**:
- mudo → `player.setMuted(effectiveMuted)` (R4).
- qualidade 360p da secundária → `player.setQuality('360p')` (FR-019).
- O evento `Twitch.Player.READY` garante que `setMuted`/`setQuality` só sejam chamados após o player
  estar pronto.

**Rationale**: o Interactive Frame é a via oficial para controlar reprodução (mudo/volume/qualidade)
via JS após o carregamento — necessário para o requisito "alterar volume sem atualizar a stream". O
`autoplay: true` explícito + `muted` por papel garantem que a principal toca com som e as secundárias
tocam mudas desde o início.

**Alternatives considered**:
- *Manter o iframe de URL (`player.twitch.tv/?channel=…&muted=…`)*: rejeitado — não expõe API JS para
  mutar sem trocar o `src`; qualquer mudança de mudo/qualidade exigiria re-embed (viola o requisito).
- *Frame não-interativo*: rejeitado — o non-interactive frame também não oferece API JS de controle;
  o Interactive Frame é o recomendado para interatividade/controle.

**Risco/Ação**: o SDK é carregado via script externo (CDN) — depende de rede e do global `window.Twitch`;
o helper precisa carregar o script uma vez e tolerar ausência (estado de erro/fallback). O teste de
componente deve mockar `Twitch.Embed`/`setMuted` para verificar que alternar `muted` chama `setMuted()`
**sem recriar o player**.
