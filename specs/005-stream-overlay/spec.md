# Feature Specification: Overlay das Streams (Overlay e OverLayer)

**Feature Branch**: `005-stream-overlay`

**Created**: 2026-12-12

**Last Updated**: 2026-12-13

**Status**: Draft

**Input**: User description: "Sobre o componente stream overlay — Para o título da stream, exiba apenas [{Nome} - {pessoas ao vivo}] (ex.: 'Nasa - 356'). Após o player for carregado e estiver pronto, dar play na stream. O chat das 3 lives deve estar carregado e funcional, mas apenas o da stream principal deve ser exibido; os outros 2 ficam ocultos. No mouseover do overlay de uma stream secundária: mutar as outras lives, desmutar a live sob o cursor, ocultar o chat das outras lives, exibir o chat da live sob o cursor e aplicar o foco de digitação nesse chat. Quando o mouse sai do overlay da stream secundária: mutar as lives secundárias, desmutar a live principal, ocultar o chat das outras lives, exibir o chat da stream principal e aplicar o foco de digitação no chat da principal."

Complementos do fluxo anterior (mantidos nesta especificação): cada stream vive dentro de um componente Overlay com header alinhado à esquerda; botões à direita sem texto (Toggle OverLayer, Toggle Mute e, somente nas secundárias, "Tornar Principal"); OverLayer que impede cliques na stream; atualização das informações do header a cada 2 minutos; e, durante a troca de principal, a outra live secundária não deve ser interrompida.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Header com título "Nome - Espectadores" (Priority: P1)

O espectador, ao abrir o hub, vê cada stream — a principal e cada uma das até duas lives secundárias — dentro de um contêiner próprio (Overlay) que, no topo, exibe à esquerda apenas o título "Nome - Espectadores" (por exemplo, "Nasa - 356"): o nome do canal e a quantidade de pessoas assistindo ao vivo, sem a categoria. Assim ele identifica de imediato qual canal está em cada posição e quantas pessoas assistem. Essas duas informações são mantidas atualizadas a cada 2 minutos.

**Why this priority**: É a fundação da funcionalidade — o Overlay e seu header dão identidade e contexto a cada stream e suportam todos os demais controles. Sem ele, nenhum dos outros comportamentos (autoplay, chat, mudo, troca) tem onde se apoiar.

**Independent Test**: Com o hub aberto e ao menos uma stream em exibição, cada stream apresenta um header à esquerda com "Nome - Espectadores" daquele canal — verificável isoladamente, sem depender dos demais controles.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado com uma stream principal em exibição, **When** ele observa o topo da stream, **Then** vê o header à esquerda com "Nome - Espectadores" daquele canal (ex.: "Nasa - 356"), sem exibir a categoria.
2. **Given** lives secundárias em exibição, **When** o espectador observa cada uma, **Then** cada secundária também apresenta o header com "Nome - Espectadores" do seu próprio canal.
3. **Given** um canal cuja contagem de espectadores está indisponível, **When** o header é renderizado, **Then** o valor indisponível é substituído por um marcador de "indisponível" (ex.: "—") sem quebrar o layout.
4. **Given** o hub aberto com streams em exibição, **When** decorrem 2 minutos, **Then** as informações do header (nome e espectadores) de cada stream são atualizadas para os valores mais recentes.

---

### User Story 2 - Reprodução automática quando o player fica pronto (Priority: P1)

O espectador não precisa clicar para iniciar a transmissão: assim que o player de cada stream é carregado e fica pronto, a reprodução inicia automaticamente (play). A stream principal reproduz com som e as secundárias reproduzem silenciadas, coerente com as regras de áudio deste hub.

**Why this priority**: Elimina uma etapa manual de interação logo na abertura do hub e garante que as três transmissões estejam efetivamente rodando (principal com som, secundárias como pré-visualização muda) para sustentar os comportamentos de chat e mudo por foco.

**Independent Test**: Com o hub aberto e ao menos uma stream em exibição, aguardar o player ficar pronto e verificar que a reprodução iniciou sozinha, sem clique do espectador — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** um espectador abre o hub com uma stream principal em exibição, **When** o player da principal é carregado e fica pronto, **Then** a reprodução da principal inicia automaticamente, sem ação do espectador.
2. **Given** lives secundárias em exibição, **When** o player de cada secundária fica pronto, **Then** a reprodução da secundária inicia automaticamente, silenciada.
3. **Given** um player que demora a ficar pronto, **When** o espectador observa a stream, **Then** a reprodução inicia assim que o player estiver pronto, sem exigir recarregamento ou clique.

---

### User Story 3 - Chat e áudio acompanham a stream em foco (Priority: P1)

Os chats das três lives são carregados e permanecem funcionais, mas, por padrão, apenas o chat da stream principal fica visível; os chats das duas secundárias ficam ocultos. Ao passar o mouse sobre o overlay de uma live secundária, o foco muda para ela: as outras lives são mutadas, a live sob o cursor é desmutada, os chats das outras lives são ocultados, o chat da live sob o cursor é exibido e o campo de digitação desse chat recebe o foco. Quando o mouse sai do overlay da secundária, o foco volta para a principal: as secundárias são mutadas, a principal é desmutada, os chats das outras lives são ocultados, o chat da principal é exibido e o campo de digitação da principal recebe o foco.

**Why this priority**: É o comportamento central pedido nesta iteração — sincronizar, com uma única interação de hover, qual stream se ouve, qual chat se vê e onde se digita, evitando a sobreposição de áudios e chats de três canais ao mesmo tempo.

**Independent Test**: Com as três lives em exibição, o espectador passa o mouse sobre uma secundária e percebe que só aquela stream tem som e chat visível; ao tirar o mouse, o som e o chat voltam para a principal — verificável isoladamente, sem depender de OverLayer ou de troca.

**Acceptance Scenarios**:

1. **Given** as três lives carregadas e funcionais, **When** o hub é exibido, **Then** apenas o chat da stream principal fica visível e os chats das duas secundárias ficam ocultos; o áudio ativo é o da principal.
2. **Given** o mouse entra no overlay de uma live secundária, **When** o espectador observa o resultado, **Then** as outras lives (principal e outra secundária) são mutadas e a live sob o cursor é desmutada.
3. **Given** o mouse sobre o overlay de uma live secundária, **When** o espectador observa os chats, **Then** os chats das outras lives são ocultados e apenas o chat da live sob o cursor é exibido.
4. **Given** o mouse sobre o overlay de uma live secundária, **When** o espectador tenta digitar, **Then** o campo de digitação do chat da live sob o cursor recebe o foco (pode digitar imediatamente).
5. **Given** o mouse sai do overlay da live secundária, **When** o espectador observa o resultado, **Then** as lives secundárias são mutadas e a live principal é desmutada.
6. **Given** o mouse sai do overlay da live secundária, **When** o espectador observa os chats, **Then** os chats das outras lives são ocultados e apenas o chat da stream principal é exibido.
7. **Given** o mouse sai do overlay da live secundária, **When** o espectador tenta digitar, **Then** o campo de digitação do chat da principal recebe o foco.

---

### User Story 4 - Ativar e desativar a OverLayer por stream (Priority: P1)

O espectador pode ligar ou desligar, para cada stream individualmente, uma camada transparente (OverLayer) que fica sobre a área de vídeo e impede que o cursor clique na stream. Com a OverLayer ativa, cliques não atingem o player; ao desativá-la, o espectador volta a poder interagir com a stream normalmente.

**Why this priority**: É um controle central da funcionalidade — proteger a stream de cliques acidentais — e entrega valor sozinho, independentemente do mudo e da troca de streams.

**Independent Test**: Com uma stream em exibição, o espectador ativa a OverLayer e percebe que cliques sobre o vídeo não surtem efeito; ao desativá-la, volta a clicar no player — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream com a OverLayer ativa, **When** o espectador tenta clicar na área de vídeo, **Then** o clique não atinge a stream (nenhuma interação do player é acionada).
2. **Given** uma stream com a OverLayer ativa, **When** o espectador aciona "Toggle OverLayer", **Then** a OverLayer é desativada e ele passa a interagir com a stream normalmente.
3. **Given** uma stream com a OverLayer desativada, **When** o espectador aciona novamente "Toggle OverLayer", **Then** a OverLayer volta a bloquear os cliques.
4. **Given** duas streams em exibição, **When** o espectador desativa a OverLayer de apenas uma delas, **Then** somente aquela stream fica clicável; as demais permanecem bloqueadas.

---

### User Story 5 - Ativar e desativar o som por stream (Priority: P2)

O espectador pode ligar ou desligar o som de cada stream de forma independente, usando o botão de mudo do Overlay. Isso vale tanto para a stream principal quanto para as secundárias.

**Why this priority**: Complementa o controle sobre a experiência de áudio; o hub já aplica a regra automática de áudio por foco, e este botão dá ao espectador o controle fino de qual stream ouvir.

**Independent Test**: Com uma stream em exibição, o espectador aciona o botão de mudo e percebe o áudio alternar entre ligado e desligado naquela stream — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream com som ativo, **When** o espectador aciona "Toggle Mute", **Then** o som daquela stream é desativado.
2. **Given** uma stream sem som, **When** o espectador aciona novamente "Toggle Mute", **Then** o som daquela stream é reativado.
3. **Given** a stream principal e uma secundária em exibição, **When** o espectador altera o mudo de apenas uma delas, **Then** o som da outra stream não é afetado.

---

### User Story 6 - Tornar uma live secundária a principal (Priority: P2)

O espectador pode, em uma live secundária, acionar o botão "Tornar Principal" para trocar aquela stream de posição com a stream principal: a secundária passa a ocupar o destaque (maior, com som) e a antiga principal passa a ocupar a posição da secundária (menor, sem som), sem recarregar a página. Durante a troca, a outra live secundária continua reproduzindo normalmente, sem interrupção. O chat passa a acompanhar a nova stream principal.

**Why this priority**: É a interação mais sofisticada e só faz sentido nas secundárias; depende das posições de principal/secundária já existentes, mas entrega valor perceptível de forma isolada.

**Independent Test**: Com uma stream principal e uma secundária em exibição, o espectador aciona "Tornar Principal" na secundária e vê as duas trocarem de posição sem recarregar a página, com o chat seguindo a nova principal — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream principal e uma live secundária em exibição, **When** o espectador aciona "Tornar Principal" na secundária, **Then** a secundária passa a ser a principal (maior e com som) e a antiga principal ocupa a posição da secundária (menor e sem som), sem recarregar a página.
2. **Given** a troca realizada, **When** o espectador observa o painel de chat, **Then** o chat visível passa a ser o do canal da nova stream principal.
3. **Given** a stream principal em exibição, **When** o espectador observa seus controles, **Then** o botão "Tornar Principal" não é exibido nela (aparece apenas nas secundárias).
4. **Given** duas lives secundárias em exibição, **When** o espectador aciona "Tornar Principal" em uma delas, **Then** a outra live secundária continua reproduzindo sem interrupção (não recarrega nem pausa).

---

### Edge Cases

- **Espectadores indisponíveis**: o header exibe um marcador de "indisponível" (ex.: "—") no lugar do valor ausente, sem quebrar o layout.
- **Player nunca fica pronto ou falha ao carregar**: a reprodução automática não ocorre; a stream apresenta estado de carregamento/erro, sem travar os demais comportamentos do hub.
- **Menos de três lives em exibição**: o comportamento de chat/áudio/foco aplica-se apenas às lives efetivamente presentes; se não houver secundária, o chat e o áudio permanecem na principal.
- **Mouse sobre a stream principal**: nenhuma mudança ocorre, pois a principal já é a stream em foco por padrão.
- **Entrada e saída rápida (hover) consecutiva entre secundárias**: prevalece o último estado, sem flicker nem estado inconsistente de áudio/chat/foco.
- **Stream principal offline**: o header continua identificando o canal, mas a contagem de espectadores é apresentada como indisponível/zero; os controles de OverLayer e mudo permanecem disponíveis ou são desabilitados conforme o estado offline.
- **Acionamentos sucessivos rápidos** (OverLayer ou mudo): prevalece a última ação, sem estado inconsistente.
- **"Tornar Principal" com a principal offline (retida)**: a troca não é aplicada (botão desabilitado ou sem efeito), preservando o bloqueio da stream offline.
- **Troca com duas secundárias em exibição**: a outra live secundária não é recarregada nem pausada durante a troca de posições.
- **Atualização periódica do header**: as informações do header (nome e espectadores) são atualizadas a cada 2 minutos sem interromper a reprodução nem resetar os estados de OverLayer, mudo e chat de cada stream.
- **Chat de uma live indisponível**: o chat correspondente permanece funcional quando disponível; se uma live não tiver chat, apenas as lives com chat participam do comportamento de exibição/foco.

## Requirements *(mandatory)*

### Functional Requirements

**Overlay e header**

- **FR-001**: O sistema DEVE envolver cada stream em exibição — a principal e cada live secundária — em um contêiner único (Overlay).
- **FR-002**: O Overlay DEVE exibir, alinhado à esquerda, um título com o formato "Nome - Espectadores" (ex.: "Nasa - 356"), contendo APENAS o nome de exibição do canal e a contagem de pessoas ao vivo, SEM exibir a categoria.
- **FR-003**: Quando a contagem de espectadores estiver indisponível, o header DEVE exibir um marcador de "indisponível" no lugar do valor, sem quebrar o layout.
- **FR-004**: O sistema DEVE atualizar as informações do header (nome e espectadores) a cada 2 minutos, em sincronia com a atualização periódica do hub.
- **FR-005**: O Overlay DEVE exibir, alinhados à direita, botões sem texto, representados por ícone e acompanhados de hintbox (dica/tooltip) descritiva da ação.

**Reprodução automática**

- **FR-006**: O sistema DEVE iniciar a reprodução de uma stream automaticamente (play) assim que o player daquela stream for carregado e ficar pronto, sem exigir clique do espectador.
- **FR-007**: A reprodução automática DEVE aplicar-se a cada stream em exibição (principal e secundárias), respeitando as regras de áudio: a principal reproduz com som e as secundárias reproduzem silenciadas.

**Chat e áudio por foco**

- **FR-008**: O sistema DEVE carregar e manter funcionais os chats das três lives (principal e duas secundárias).
- **FR-009**: Por padrão, o sistema DEVE exibir apenas o chat da stream principal e manter ocultos os chats das lives secundárias.
- **FR-010**: Ao detectar o mouse sobre (mouseover) o overlay de uma live secundária, o sistema DEVE: mutar as outras lives, desmutar a live sob o cursor, ocultar os chats das outras lives e exibir o chat da live sob o cursor.
- **FR-011**: Ao aplicar o foco de uma live secundária (mouseover), o sistema DEVE aplicar o foco de digitação ao campo de entrada do chat daquela live.
- **FR-012**: Ao detectar a saída do mouse (mouseout) do overlay de uma live secundária, o sistema DEVE: mutar as lives secundárias, desmutar a live principal, ocultar os chats das outras lives e exibir o chat da stream principal.
- **FR-013**: Ao retornar o foco para a stream principal (mouseout), o sistema DEVE aplicar o foco de digitação ao campo de entrada do chat da principal.

**OverLayer**

- **FR-014**: O Overlay DEVE oferecer um controle "Toggle OverLayer" que ativa ou desativa a OverLayer daquela stream.
- **FR-015**: A OverLayer DEVE ser uma camada que sobrepõe a área de vídeo da stream; quando ativa, DEVE impedir que o usuário clique na stream com o cursor, bloqueando a interação com o player.
- **FR-016**: Quando a OverLayer é desativada, o usuário DEVE poder interagir com a stream (player) normalmente.
- **FR-017**: O estado da OverLayer DEVE ser independente por stream; alterar a OverLayer de uma stream NÃO DEVE afetar as demais.

**Mudo**

- **FR-018**: O Overlay DEVE oferecer um controle "Toggle Mute" que ativa ou desativa o som daquela stream.
- **FR-019**: O estado de mudo DEVE ser independente por stream; alterar o som de uma stream NÃO DEVE afetar as demais.
- **FR-020**: Ao ativar ou desativar o som de uma stream, o player daquela stream NÃO DEVE ser recarregado nem interrompido — a mudança de volume DEVE ser aplicada em tempo real, preservando a reprodução (sem reiniciar/pausar o stream).

**Troca de principal**

- **FR-021**: Somente nas lives secundárias, o Overlay DEVE exibir um controle "Tornar Principal"; esse controle NÃO DEVE ser exibido na stream principal.
- **FR-022**: Ao acionar "Tornar Principal" em uma live secundária, o sistema DEVE trocar as posições entre essa secundária e a principal, sem recarregar a página: a secundária passa a ser a principal e a antiga principal passa a ocupar a posição da secundária.
- **FR-023**: Ao realizar a troca, o sistema DEVE manter a outra live secundária em exibição reproduzindo normalmente, sem interrupção (sem recarregar ou pausar).
- **FR-024**: Após a troca, o chat visível (em foco) DEVE passar a ser o do canal da nova stream principal.

### Key Entities *(include if feature involves data)*

- **Overlay**: contêiner de uma stream em exibição; reúne o header informativo e os controles (OverLayer, mudo e, nas secundárias, "Tornar Principal").
- **OverLayer**: camada transparente sobreposta à área de vídeo que, quando ativa, bloqueia cliques na stream.
- **Stream principal / Live secundária**: posições existentes de exibição; o Overlay as envolve e os controles operam sobre elas.
- **Stream em foco (ativa)**: a stream cujo áudio está desmutado e cujo chat está visível e com o campo de digitação em foco; por padrão é a principal, e uma secundária torna-se o foco temporariamente durante o mouseover.
- **Chat da stream**: painel de conversa de cada live; todos os três são carregados, mas apenas o do stream em foco fica visível.
- **Estado de OverLayer / Estado de mudo**: estado por stream, não persistido entre sessões.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das streams em exibição (principal e secundárias) apresentam o header com o título "Nome - Espectadores" do canal correspondente, sem exibir a categoria.
- **SC-002**: Em 100% das aberturas do hub, cada stream inicia a reprodução automaticamente assim que seu player fica pronto, sem clique do espectador.
- **SC-003**: Em 100% dos casos, apenas o chat do stream em foco fica visível; os chats das demais lives permanecem ocultos.
- **SC-004**: Ao passar o mouse sobre uma live secundária, o áudio, o chat e o foco de digitação migram para aquela live em até 1 segundo, sem exigir clique.
- **SC-005**: Ao retirar o mouse da live secundária, o áudio, o chat e o foco de digitação retornam para a stream principal em até 1 segundo, sem exigir clique.
- **SC-006**: O espectador ativa ou desativa a OverLayer e percebe o bloqueio ou a liberação de cliques naquela stream de forma imediata (sem recarregamento da página).
- **SC-007**: O espectador alterna o som de uma stream e percebe o áudio ligar ou desligar imediatamente, apenas naquela stream.
- **SC-008**: A troca via "Tornar Principal" é refletida na tela em até 2 segundos, sem recarregar a página, e o chat visível passa a ser o da nova principal.
- **SC-009**: Em 100% das trocas via "Tornar Principal", a outra live secundária continua reproduzindo sem interrupção (sem recarregar ou pausar).
- **SC-010**: As informações do header (nome e espectadores) são atualizadas a cada 2 minutos em pelo menos 95% dos ciclos, sem intervenção do espectador.

## Assumptions

- "Pessoas ao vivo" refere-se à contagem de espectadores do canal na Twitch; o título exibido é "Nome - Espectadores" (ex.: "Nasa - 356"), sem a categoria.
- "Nome" no header usa o nome de exibição do canal (displayName); a contagem de espectadores é apresentada como número inteiro, com marcador de "indisponível" quando ausente.
- O estado padrão de áudio é: som ativo na principal e desativado nas secundárias. O comportamento de mouseover/mouseout sobre uma secundária alterna temporariamente a "stream em foco" (áudio + chat + foco), retornando à principal ao sair.
- A interação entre o controle manual "Toggle Mute" e a regra automática de áudio por foco é resolvida assim: a regra por foco define o fluxo padrão, e o toggle manual é o controle explícito por stream do espectador; a precedência fina entre ambos será detalhada no planejamento, sem bloquear esta especificação.
- Passar o mouse sobre a própria stream principal não altera o estado, pois ela já é a stream em foco por padrão.
- "Trocar esta stream com a principal" é interpretado como troca (swap) de posições entre a secundária e a principal; o conjunto de streams em tela não muda, apenas as posições.
- Os estados de OverLayer, mudo e foco são por sessão (não persistem entre sessões).
- A atualização a cada 2 minutos das informações do header acompanha o intervalo de atualização periódica já existente do hub (padrão 2 minutos).
- A OverLayer cobre apenas a área de vídeo; os controles do header permanecem clicáveis.
- Os hintbox (tooltips) dos controles são exibidos em português, alinhados à convenção de mensagens ao usuário do projeto.
- Escopo restrito às streams (principal e secundárias); os cartões do tray de canais seguidos não são alterados por esta funcionalidade.
