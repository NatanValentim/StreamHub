# Feature Specification: Remoção da OverLayer e do Botão Ativar/Desativar OverLayer

**Feature Branch**: `006-remove-overlayer`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "remova o overlayer que impede o usuário de clicar na live e o botão de ativar/desativar o overlayer. Esta funcionalidade deve ser removida."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Interação direta com qualquer live (Priority: P1)

O espectador, ao abrir o hub, quer interagir diretamente com qualquer stream em exibição — a principal e as secundárias — sem precisar antes "liberar" o player. Hoje, uma camada transparente (OverLayer) fica sobre a área de vídeo e bloqueia os cliques; o espectador precisa desativá-la para conseguir pausar, retomar ou usar o fullscreen do player. Após esta mudança, o clique do espectador na área de vídeo deve chegar diretamente ao player, sem nenhuma etapa intermediária.

**Why this priority**: É o núcleo da solicitação — eliminar o bloqueio de cliques é o objetivo central, e sem ele a remoção do botão não faria sentido.

**Independent Test**: Com qualquer stream em exibição, o espectador clica na área de vídeo e o player responde imediatamente (ex.: pausar/retomar/fullscreen), sem acionar nenhum controle adicional.

**Acceptance Scenarios**:

1. **Given** uma stream em exibição, **When** o espectador clica na área de vídeo, **Then** o clique chega ao player e a ação correspondente (ex.: play/pause) é executada.
2. **Given** uma live secundária em exibição, **When** o espectador clica na área de vídeo, **Then** o clique chega ao player daquela live, sem afetar as demais streams.
3. **Given** o espectador promove uma live secundária a principal, **When** ele clica na área de vídeo da nova principal, **Then** o clique continua chegando ao player normalmente.

---

### User Story 2 - Header sem o controle de OverLayer (Priority: P1)

O espectador deixa de ver o botão "Ativar/Desativar OverLayer" no header de qualquer stream. O header continua exibindo os demais controles — o botão de mudo em todas as streams e o botão "Tornar Principal" apenas nas lives secundárias — sem o controle que ligava/desligava a camada de bloqueio.

**Why this priority**: Remover o botão é consequência direta de remover a OverLayer; manter um botão órfão (sem função) confundiria o espectador.

**Independent Test**: Em cada stream em exibição, o header mostra apenas os controles restantes (mudo; e "Tornar Principal" nas secundárias), sem nenhum controle de OverLayer.

**Acceptance Scenarios**:

1. **Given** a stream principal em exibição, **When** o espectador observa o header, **Then** não há botão "Ativar/Desativar OverLayer"; apenas o controle de mudo é exibido.
2. **Given** uma live secundária em exibição, **When** o espectador observa o header, **Then** não há botão "Ativar/Desativar OverLayer"; apenas o mudo e o "Tornar Principal" são exibidos.
3. **Given** uma troca de principal (promoção/swap), **When** o espectador observa o header da nova principal, **Then** o controle de OverLayer permanece ausente.

---

### Edge Cases

- **Stream offline**: o placeholder offline substitui o player (sem área de vídeo clicável); a ausência da OverLayer não altera esse comportamento.
- **Troca de principal em sequência rápida**: a interação direta permanece válida em qualquer stream, independentemente de promoções consecutivas.
- **Foco por hover nas secundárias**: o mouseover/mouseout continua trocando mudo e chat da live em foco, sem interferência da (agora inexistente) OverLayer.
- **Acessibilidade por teclado**: a remoção do botão de OverLayer não pode quebrar a ordem de foco dos controles restantes (mudo e "Tornar Principal").

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema NÃO DEVE exibir nenhuma camada que bloqueie cliques sobre a área de vídeo de qualquer stream (principal ou secundária).
- **FR-002**: O clique/ponteiro do espectador na área de vídeo DEVE alcançar diretamente o player da stream, sem exigir nenhuma ação intermediária de "liberação".
- **FR-003**: O Overlay NÃO DEVE exibir o controle "Ativar/Desativar OverLayer" em nenhuma stream.
- **FR-004**: O Overlay DEVE continuar exibindo o controle "Toggle Mute" em todas as streams e o controle "Tornar Principal" somente nas lives secundárias.
- **FR-005**: O estado de OverLayer por stream (ativo/desativado) DEVE ser removido por completo, sem deixar estado residual ou referências no comportamento da aplicação.
- **FR-006**: Os comportamentos existentes NÃO relacionados à OverLayer DEVEM permanecer inalterados: autoplay do player, header "Nome - Espectadores", toggle de mudo, promoção/troca de principal e foco por hover nas secundárias (mudo/chat).
- **FR-007**: Após uma promoção ou troca de principal, a nova stream principal DEVE permanecer diretamente interativa.

### Key Entities *(include if feature involves data)*

- **Overlay**: contêiner de uma stream em exibição. Após esta mudança, o Overlay mantém apenas o header informativo e os controles restantes (mudo e, nas secundárias, "Tornar Principal"); a OverLayer e seu estado deixam de existir.
- **Estado de OverLayer (removido)**: atributo por stream que controlava o bloqueio de cliques. É eliminado; nenhum dado novo o substitui.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O espectador interage com qualquer stream (play/pause/fullscreen) em até 1 clique, sem etapa adicional.
- **SC-002**: Nenhuma stream em exibição apresenta o controle "Ativar/Desativar OverLayer"; o header mostra apenas mudo (e "Tornar Principal" nas secundárias).
- **SC-003**: 100% dos comportamentos não relacionados à OverLayer (autoplay, header, mudo, promoção/troca, hover/chat) permanecem funcionais após a remoção.
- **SC-004**: O espectador conclui a tarefa de interagir com uma live com zero etapas extras (antes era necessária 1 etapa para desativar a OverLayer).

## Assumptions

- A remoção da camada de bloqueio significa que todas as streams passam a ser permanentemente interativas; este é o estado final desejado.
- O escopo limita-se à OverLayer (camada que bloqueia cliques) e ao seu botão de alternância; o restante do Overlay (header, player e demais controles) não é alterado.
- O estado de OverLayer era por sessão (não persistido), portanto não há migração de dados ou persistência a remover.
- Os controles nativos do player da Twitch (play/pause/fullscreen) permanecem disponíveis e passam a ser alcançáveis diretamente.
- Esta especificação altera os requisitos da especificação 005 relacionados à OverLayer (FR-014 a FR-017 do "Overlay das Streams"), que deixam de valer.
