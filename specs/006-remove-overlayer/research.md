# Phase 0 — Research & Decisions

**Feature**: Remoção da OverLayer e do Botão Ativar/Desativar OverLayer | **Date**: 2026-12-16

Resolve as incógnitas do Technical Context e registra decisões com justificativa (Constituição IV).
Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Escopo: remover a camada de bloqueio de cliques e o seu botão (FR-001…FR-005)

**Decisão**: a remoção limita-se à OverLayer — a camada transparente sobre a área de vídeo que intercepta
cliques (FR-015 da spec 005) — e ao botão "Ativar/Desativar OverLayer" (FR-014 da spec 005). Após a
remoção, **todas** as streams (principal e secundárias) passam a ser permanentemente interativas: o clique
do espectador alcança o player diretamente, sem nenhuma etapa de "liberação".

**Rationale**: o pedido é explícito — "remova o overlayer que impede o usuário de clicar na live". A
consequência natural é a interação direta com o player (FR-002), que é o estado final desejado. Remover
apenas o botão (mantendo a camada ativa) deixaria as streams permanentemente não-clicáveis; remover apenas
a camada (mantendo o botão) deixaria um botão órfão. Ambos devem sair juntos.

**Alternatives considered**:
- *Manter a camada ativa por padrão e só remover o botão*: rejeitado — as streams ficariam inacessíveis
  permanentemente, contrariando o objetivo de "poder clicar".
- *Substituir por outro mecanismo de bloqueio (ex.: bloquear só no hover)*: rejeitado — a spec pede a
  remoção da funcionalidade, não uma alternativa de bloqueio.

**Risco/Ação**: testes de componente devem confirmar que não há mais `.stream-overlay-layer` nem o botão
"Ativar/Desativar OverLayer" em nenhum papel (`main`/`secondary`).

---

## R2 — Eliminar o estado de OverLayer no `HubStore` (FR-005)

**Decisão**: remover por completo o estado de OverLayer por stream — `overlayDisabledState`
(`signal<Set<login>>`), o derivado `mainOverlayActive` e as operações `overlayActive(login)`/
`toggleOverlay(login)`. Nenhum estado residual: a ausência de OverLayer passa a ser um fato estrutural,
não um estado configurável.

**Rationale**: FR-005 exige a remoção do estado sem resíduo. Sem camada e sem botão, não há consumidor para
`overlayDisabled`, e mantê-lo seria estado morto (YAGNI/IV). O `mainOverlayActive` (usado só para ligar a
camada do principal) deixa de ter significado.

**Alternatives considered**:
- *Manter `overlayDisabled` vazio "para compatibilidade"*: rejeitado — estado residual sem consumidor.
- *Reaproveitar `overlayDisabled` para outra função*: rejeitado — fora do escopo e sem requisito.

---

## R3 — Clique alcança o player diretamente (FR-001/FR-002/FR-007)

**Decisão**: o `StreamOverlayComponent` deixa de renderizar qualquer camada sobreposta à área de vídeo. O
`Twitch.Embed` passa a receber os cliques diretamente (o iframe interativo ocupa a área de vídeo). A
interação direta vale para a principal e para as secundárias, inclusive após promoção/troca de principal
(FR-007) — nada disso depende da OverLayer, então nenhum mecanismo novo é introduzido.

**Rationale**: a OverLayer era justamente o elemento que tornava `pointer-events` não-interativo por
padrão. Removê-la restaura o comportamento padrão do iframe (interativo). Não há regra de negócio nova: a
"interatividade" é o default do player, não algo a implementar.

**Alternatives considered**:
- *Manter uma camada `pointer-events: none` "transparente" por segurança*: rejeitado — além de desnecessária
  (FR-001 proíbe "nenhuma camada que bloqueie cliques"), uma camada com `pointer-events: none` seria inócua
  e confundiria a revisão.

---

## R4 — Superfície de remoção (arquivos tocados) (FR-003/FR-004/FR-006)

**Decisão**: remoção localizada em 5 arquivos de componente/store + seus testes:

1. `stream-overlay.component.ts` — remover o botão "Ativar/Desativar OverLayer", o elemento
   `.stream-overlay-layer`, o input `overlayActive`, o output `toggleOverlay` e os computeds
   `effectiveOverlayActive`/`overlayIcon` (e o CSS da camada). Manter header, mudo, "Tornar Principal",
   player e hover.
2. `hub.store.ts` — remover `overlayDisabledState`/`overlayDisabled`, `mainOverlayActive`,
   `overlayActive` e `toggleOverlay`.
3. `main-stream.component.ts` — remover o input `overlayActive` e o output `toggleOverlay`.
4. `secondary-streams.component.ts` — remover o input `overlayDisabled`, o output `toggleOverlay` e o
   método `overlayActiveFor`.
5. `hub.page.ts` — remover `onToggleOverlayMain` e os bindings `[overlayActive]`/`(toggleOverlay)`/
   `[overlayDisabled]`.

**Rationale**: a funcionalidade de OverLayer atravessa esses pontos (camada + botão → output → wiring →
store → estado). Removê-los de forma coerente evita estado/contrato morto e preserva os demais
comportamentos (mudo, "Tornar Principal", autoplay, header, hover — FR-004/FR-006).

**Alternatives considered**:
- *Remover só a camada, deixando o botão e o estado*: rejeitado — botão/estado órfãos (viola FR-003/FR-005).
- *Remover só o botão, deixando a camada*: rejeitado — streams inacessíveis (viola FR-002).
