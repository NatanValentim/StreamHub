# Phase 0 — Research & Decisions

**Feature**: Remoção do Botão e da Funcionalidade de Ativar/Desativar Som e Correção dos Ícones | **Date**: 2026-12-16

Resolve as incógnitas do Technical Context e registra decisões com justificativa (Constituição IV).
Formato: **Decisão / Rationale / Alternatives considered**.

---

## R1 — Escopo: remover o controle **manual** de som, preservar o áudio automático por foco (FR-001…FR-004)

**Decisão**: a remoção limita-se ao controle **manual** de mudo — o botão "Ativar/Desativar som" e o
estado de override manual por stream. O roteamento **automático** de áudio por foco (principal com som,
secundárias mudas, hover troca o que se ouve) é um comportamento distinto e **permanece intacto**.

**Rationale**: a spec 005 define dois mecanismos independentes de áudio: (1) o foco por hover — "no
mouseover do overlay de uma secundária: mutar as outras lives, desmutar a live sob o cursor…" (US3); e
(2) o botão "Toggle Mute" — um override manual por stream. O pedido "remova o botão e a funcionalidade de
ativar/desativar som" aponta para o (2): o botão (cujo tooltip é literalmente "Ativar/Desativar som") e o
seu estado manual. Remover o (1) quebraria o comportamento central de áudio do hub (três streams audíveis
simultaneamente) e contraria a spec 005.

**Alternatives considered**:
- *Remover também o mudo automático por foco*: rejeitado — deixaria todas as streams com som (cacofonia)
  ou exigiria redefinir o modelo de áudio; fora do pedido e sem requisito que o suporte.
- *Remover apenas o botão, mantendo o estado manual "para compatibilidade"*: rejeitado — estado residual
  sem consumidor (viola FR-002).

**Risco/Ação**: confirmar a suposição de escopo (Assumptions da spec) em `/speckit-clarify` se houver
dúvida; testes de regressão devem garantir que o hover ainda troca o áudio.

---

## R2 — Eliminar o estado de mudo manual no `HubStore` (FR-002/FR-004)

**Decisão**: remover por completo `mutedOverridesState` (`signal<Map<login, boolean>>`), o readonly
`mutedOverrides` e a operação `toggleMute(login)`. `effectiveMuted(login)` passa a derivar **somente** do
foco:

```
effectiveMuted(login) = login !== activeLogin()
```

`mainMuted`, `mutedLogins`, `activeLogin`, `focusStream` e `resetFocus` permanecem (são o mudo automático).

**Rationale**: FR-002 exige a remoção do estado sem resíduo. Sem botão, não há consumidor para o override;
mantê-lo seria estado morto (YAGNI/IV). A derivação por foco (`activeLogin`) já cobre todo o comportamento
de áudio restante (FR-004).

**Alternatives considered**:
- *Manter `mutedOverrides` vazio "por compatibilidade"*: rejeitado — estado residual sem consumidor.
- *Mover a regra de foco para o componente*: rejeitado — violaria a Constituição II (regra de negócio na
  camada de serviço/`HubStore`, não em componente).

---

## R3 — Áudio passa a ser derivado exclusivamente do foco (FR-004)

**Decisão**: o estado de mudo de cada stream é, a partir de agora, uma função pura do "stream em foco"
(`activeLogin`): a principal é desmutada por padrão; as secundárias são mutadas; ao entrar o hover numa
secundária, ela passa a ser o foco (desmutada) e as demais são mutadas; ao sair, o foco volta à principal.
O `StreamOverlayComponent` continua aplicando o mudo em runtime via `player.setMuted()` (sem re-embed).

**Rationale**: o mudo nunca foi uma configuração do espectador que precisasse de persistência; era um
derivado do foco mais um override manual. Removido o override, resta apenas a derivação por foco, que é
exatamente o comportamento automático especificado (FR-004) e já implementado.

**Alternatives considered**:
- *Congelar o áudio (principal sempre com som, secundárias sempre mudas, sem hover trocar)*: rejeitado —
  removeria o US3 da spec 005 (hover troca o áudio), comportamento explicitamente desejado e fora do
  escopo desta feature.

---

## R4 — Superfície de remoção (arquivos tocados) (FR-001/FR-002/FR-006)

**Decisão**: remoção localizada em 5 arquivos de componente/store + seus testes:

1. `stream-overlay.component.ts` — remover o botão "Ativar/Desativar som" (o `mat-icon-button` com
   `[matTooltip]="'Ativar/Desativar som'"` e `<mat-icon>{{ muteIcon() }}</mat-icon>`), o output
   `toggleMute` e o computed `muteIcon`. Manter o input `muted`, o computed `effectiveMuted`, o botão
   "Tornar principal" (`swap_horiz`), o header, o player e o hover.
2. `hub.store.ts` — remover `mutedOverridesState`/`mutedOverrides` e `toggleMute`; simplificar
   `effectiveMuted`.
3. `main-stream.component.ts` — remover o output `toggleMute` (mantém o input `muted`).
4. `secondary-streams.component.ts` — remover o output `toggleMute` (mantém `mutedLogins`/`mutedFor`).
5. `hub.page.ts` — remover `onToggleMuteMain` e os bindings `(toggleMute)` dos dois slots (mantém
   `[muted]`/`[mutedLogins]`).

**Rationale**: a funcionalidade manual atravessa esses pontos (botão → output → wiring → store → estado).
Removê-los de forma coerente evita estado/contrato morto e preserva os demais comportamentos (autoplay,
header, "Tornar Principal", hover — FR-004/FR-006).

**Alternatives considered**:
- *Remover só o botão, deixando o output/estado*: rejeitado — output/estado órfãos (viola FR-002).
- *Remover o input `muted` também*: rejeitado — o mudo automático por foco depende dele (R3).

---

## R5 — Correção dos ícones: carregar a fonte de ícones (FR-005)

**Decisão**: carregar a fonte **Material Icons** (ligatura) no `index.html` via `<link>` do Google Fonts:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/icon?family=Material+Icons" />
```

Isso faz o `<mat-icon>swap_horiz</mat-icon>` exibir o glifo correto, em vez do texto bruto da ligatura.

**Rationale**: a causa da falha é confirmada — o `StreamOverlayComponent` usa `<mat-icon>` com **ligaturas**
(`swap_horiz`, e antes `volume_off`/`volume_up`), mas a fonte Material Icons **não é carregada** em lugar
nenhum (sem `<link>` no `index.html`, sem fonte auto-hospedada, sem `MatIconRegistry` com SVG). Sem a
fonte, o navegador renderiza o texto da ligatura em fonte de fallback. Carregar a fonte é a correção
padrão do Angular Material, adiciona **zero dependência npm** e é coerente com o uso já existente de CDN
externo (script do Twitch.Embed).

**Alternatives considered**:
- *Auto-hospedar via `@fontsource/material-icons`*: rejeitado para este escopo — introduz dependência npm
  nova (exige justificativa maior na Constituição IV) e embarca uma fonte grande (~centenas de KB) para um
  único glifo remanescente (`swap_horiz`).
- *`MatIconRegistry` com SVG inline para `swap_horiz`*: rejeitado — mais invasivo (registro por ícone,
  mudança de abordagem do `mat-icon`) para o mesmo resultado; a fonte ligatura já atende todos os ícones
  atuais e futuros.
- *Substituir `mat-icon` por SVG inline no template*: rejeitado — muda o mecanismo de ícone existente e
  afasta-se do padrão Material do projeto.

**Risco/Ação**: se houver política de rede/CSP que bloqueie o Google Fonts, a alternativa auto-hospedada
(`@fontsource/material-icons`) é o fallback documentado. Hoje o projeto não define CSP e já depende do CDN
da Twitch.
