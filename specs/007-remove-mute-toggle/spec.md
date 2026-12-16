# Feature Specification: Remoção do Botão e da Funcionalidade de Ativar/Desativar Som e Correção dos Ícones

**Feature Branch**: `007-remove-mute-toggle`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Remova também o botão e a funcionalidade de ativar/desativar som. Adicionalmente, verifique o motivo dos ícones não estarem sendo exibidos corretamente"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Header sem o controle de som (Priority: P1)

O espectador deixa de ver o botão "Ativar/Desativar som" no header de qualquer stream. O header continua exibindo à esquerda o título "Nome - Espectadores" e, à direita, apenas o controle "Tornar principal" — e somente nas lives secundárias. A stream principal passa a exibir apenas o título, sem nenhum controle de som.

**Why this priority**: É o núcleo da solicitação — remover o controle de som da interface. Sem ele, os demais ajustes (estado removido, ícones) não têm contexto.

**Independent Test**: Em cada stream em exibição, o header mostra apenas o título (e "Tornar principal" nas secundárias), sem nenhum botão "Ativar/Desativar som" — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** a stream principal em exibição, **When** o espectador observa o header, **Then** não há botão "Ativar/Desativar som"; apenas o título "Nome - Espectadores" é exibido.
2. **Given** uma live secundária em exibição, **When** o espectador observa o header, **Then** não há botão "Ativar/Desativar som"; apenas o título e o controle "Tornar principal" são exibidos.
3. **Given** uma troca de principal (promoção/swap), **When** o espectador observa o header da nova principal e das novas secundárias, **Then** o controle de som permanece ausente em todas.

---

### User Story 2 - Áudio continua automático por foco (Priority: P1)

Após a remoção do controle manual, o áudio continua determinado automaticamente pelo foco: a stream principal reproduz com som e as secundárias reproduzem silenciadas. Ao passar o mouse sobre o overlay de uma live secundária, ela passa a ser ouvida e as demais são silenciadas; ao retirar o mouse, o som volta para a principal. Nada disso exige ação manual do espectador.

**Why this priority**: A remoção do botão não pode degradar o comportamento central do hub (qual stream se ouve em cada momento). Sem garantir isso, a remoção quebraria a experiência de áudio existente.

**Independent Test**: Com as lives em exibição, o espectador passa o mouse sobre uma secundária e ouve apenas ela; ao retirar o mouse, volta a ouvir a principal — sem nenhum botão de som envolvido.

**Acceptance Scenarios**:

1. **Given** as lives carregadas, **When** o hub é exibido, **Then** a stream principal reproduz com som e as secundárias reproduzem silenciadas.
2. **Given** o mouse entra no overlay de uma live secundária, **When** o espectador observa o áudio, **Then** a live sob o cursor é desmutada e as demais (principal e outra secundária) são mutadas.
3. **Given** o mouse sai do overlay da live secundária, **When** o espectador observa o áudio, **Then** as secundárias voltam a ficar mutadas e a principal volta a ser desmutada.

---

### User Story 3 - Ícones dos controles exibidos corretamente (Priority: P1)

Os controles que dependem de ícones — em especial o botão "Tornar principal" das lives secundárias — exibem o ícone correto, e não texto bruto, quadrado vazio ou glifo ausente. O espectador identifica de imediato a função de cada controle apenas pelo ícone.

**Why this priority**: É uma correção solicitada explicitamente; um controle sem ícone (ou com texto bruto) confunde o espectador e degrada a interface, sobretudo agora que o botão de som foi removido e o "Tornar principal" passa a ser o principal controle visual do header.

**Independent Test**: Em qualquer live secundária, o botão "Tornar principal" apresenta o ícone de troca de posição, sem texto bruto ou glifo ausente — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma live secundária em exibição, **When** o espectador observa o header, **Then** o controle "Tornar principal" exibe o ícone correto (e não o nome do ícone em texto).
2. **Given** qualquer controle por ícone em exibição, **When** o espectador observa o header, **Then** nenhum controle apresenta texto bruto, quadrado vazio ou glifo ausente.
3. **Given** uma troca de principal, **When** o espectador observa o header da nova secundária, **Then** o ícone do controle "Tornar principal" continua exibido corretamente.

---

### Edge Cases

- **Stream offline**: o placeholder offline substitui o player; a ausência do botão de som e a correção dos ícones não alteram esse comportamento.
- **Troca de principal em sequência rápida**: a ausência do controle de som e a exibição correta do ícone permanecem válidas em qualquer stream, independentemente de promoções consecutivas.
- **Foco por hover nas secundárias**: o mouseover/mouseout continua trocando o áudio e o chat da live em foco, sem interferência do controle de som removido.
- **Acessibilidade por teclado**: a remoção do botão de som não pode quebrar a ordem de foco dos controles restantes ("Tornar principal"); o rótulo acessível de cada controle continua descrevendo sua função.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema NÃO DEVE exibir o controle "Ativar/Desativar som" no header de nenhuma stream (principal ou secundária).
- **FR-002**: A funcionalidade de ativar/desativar som manual (estado de mudo manual por stream) DEVE ser removida por completo, sem deixar estado residual ou referências no comportamento da aplicação.
- **FR-003**: O Overlay DEVE continuar exibindo o título "Nome - Espectadores" à esquerda e, somente nas lives secundárias, o controle "Tornar principal" à direita.
- **FR-004**: O áudio DEVE continuar seguindo o foco automaticamente: a stream principal reproduz com som, as secundárias reproduzem silenciadas; ao passar o mouse sobre uma secundária, ela passa a ser ouvida e as demais silenciadas; ao retirar o mouse, o som volta para a principal.
- **FR-005**: Todos os controles que usam ícones DEVEM exibir o ícone correto (glifo), sem exibir texto bruto, quadrado vazio ou glifo ausente.
- **FR-006**: Os comportamentos existentes NÃO relacionados à remoção do som DEVEM permanecer inalterados: autoplay do player, header "Nome - Espectadores", promoção/troca de principal, foco por hover nas secundárias (áudio/chat) e chat funcional.

### Key Entities *(include if feature involves data)*

- **Estado de mudo manual (removido)**: atributo por stream que permitia ao espectador alternar o som manualmente, independentemente do foco. É eliminado; o áudio passa a ser derivado exclusivamente do foco (principal vs. secundária sob o cursor).
- **Controle "Tornar principal"**: botão das lives secundárias que promove a stream a principal. Permanece e deve exibir seu ícone corretamente.
- **Ícone de controle**: representação visual de um controle do header. Deve exibir o glifo correto em todos os controles que o utilizam.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nenhuma stream em exibição apresenta o controle "Ativar/Desativar som"; o header mostra apenas o título (e "Tornar principal" nas secundárias).
- **SC-002**: 100% do comportamento automático de áudio por foco (principal com som, secundárias mudas, hover troca o que se ouve, mouseout volta) permanece funcional após a remoção.
- **SC-003**: 100% dos controles por ícone exibem o ícone correto, sem texto bruto, quadrado vazio ou glifo ausente.
- **SC-004**: 100% dos comportamentos não relacionados à remoção do som (autoplay, header, promoção/troca de principal, chat) permanecem funcionais.

## Assumptions

- "Funcionalidade de ativar/desativar som" refere-se ao controle **manual** de mudo — o botão "Ativar/Desativar som" e o estado de mudo manual por stream. O roteamento **automático** de áudio por foco (principal com som, secundárias mudas, hover troca o que se ouve) NÃO é removido e permanece como está.
- Com a remoção, o áudio passa a ser determinado exclusivamente pelo foco (principal vs. secundária sob o cursor), sem nenhum override manual por parte do espectador.
- O estado de mudo manual era por sessão (não persistido); portanto, não há migração de dados ou persistência a remover.
- A causa da exibição incorreta dos ícones foi identificada como recurso de ícone não carregado; a correção deve fazer todos os controles por ícone exibirem o glifo correto.
- Esta especificação altera os requisitos das especificações 005 e 006 referentes ao controle "Toggle Mute"/"Ativar/Desativar som" (na 005, o botão "Toggle Mute"; na 006, a FR-004 no trecho do "Toggle Mute"), que deixam de valer.
