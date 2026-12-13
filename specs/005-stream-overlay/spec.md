# Feature Specification: Overlay das Streams (Overlay e OverLayer)

**Feature Branch**: `005-stream-overlay`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "# Stream overlay — Cada Stream (principal e secundárias) deve estar dentro de um componente chamado Overlay. Este componente deve: ter um header alinhado à esquerda com 'Nome, Categoria - Espectadores' (ex.: 'Nasa, Just Chatting - 500'); alinhado à direita, botões sem texto e com ícone e hintbox — Toggle OverLayer (ativar ou desativar a OverLayer), Toggle Mute (ativar ou desativar o som da stream) e, somente para lives secundárias, 'Tornar Principal' (troca esta stream com a principal). OverLayer: componente que sobrepõe a stream, impedindo que o usuário clique na stream com o cursor."

Complementos: (1) User Story 1 — o header deve também atualizar as 3 informações (nome, categoria, espectadores) a cada 2 minutos; (2) User Story 4 — IMPORTANTE: a outra live secundária não deve ser interrompida durante a troca.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Overlay com header identificando cada stream (Priority: P1)

O espectador, ao abrir o hub, vê cada stream — a principal e cada uma das até duas lives secundárias — dentro de um contêiner próprio que, no topo, exibe à esquerda o texto "Nome, Categoria - Espectadores" (por exemplo, "Nasa, Just Chatting - 500"). Assim ele identifica de imediato qual canal está em cada posição, o que está sendo transmitido e quantas pessoas assistem. Essas três informações são mantidas atualizadas a cada 2 minutos.

**Why this priority**: É a fundação da funcionalidade — o Overlay e seu header dão identidade e contexto a cada stream e suportam todos os demais controles (OverLayer, mudo e troca). Sem ele, nenhum dos outros botões tem onde existir.

**Independent Test**: Com o hub aberto e ao menos uma stream em exibição, cada stream apresenta um header à esquerda com nome, categoria e espectadores — verificável isoladamente, sem depender dos botões.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado com uma stream principal em exibição, **When** ele observa o topo da stream, **Then** vê o header à esquerda com "Nome, Categoria - Espectadores" daquele canal (ex.: "Nasa, Just Chatting - 500").
2. **Given** lives secundárias em exibição, **When** o espectador observa cada uma, **Then** cada secundária também apresenta o header com os dados do seu próprio canal.
3. **Given** um canal cuja categoria ou contagem de espectadores está indisponível, **When** o header é renderizado, **Then** o valor indisponível é substituído por um marcador de "indisponível" sem quebrar o layout.
4. **Given** o hub aberto com streams em exibição, **When** decorrem 2 minutos, **Then** as três informações do header (nome, categoria e espectadores) de cada stream são atualizadas para os valores mais recentes.

---

### User Story 2 - Ativar e desativar a OverLayer por stream (Priority: P1)

O espectador pode ligar ou desligar, para cada stream individualmente, uma camada transparente (OverLayer) que fica sobre a área de vídeo e impede que o cursor clique na stream. Com a OverLayer ativa, cliques não atingem o player; ao desativá-la, o espectador volta a poder interagir com a stream normalmente.

**Why this priority**: É o controle central da funcionalidade descrita — proteger a stream de cliques acidentais — e entrega valor sozinho, independentemente do mudo e da troca de streams.

**Independent Test**: Com uma stream em exibição, o espectador ativa a OverLayer e percebe que cliques sobre o vídeo não surtem efeito; ao desativá-la, volta a clicar no player — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream com a OverLayer ativa, **When** o espectador tenta clicar na área de vídeo, **Then** o clique não atinge a stream (nenhuma interação do player é acionada).
2. **Given** uma stream com a OverLayer ativa, **When** o espectador aciona "Toggle OverLayer", **Then** a OverLayer é desativada e ele passa a interagir com a stream normalmente.
3. **Given** uma stream com a OverLayer desativada, **When** o espectador aciona novamente "Toggle OverLayer", **Then** a OverLayer volta a bloquear os cliques.
4. **Given** duas streams em exibição, **When** o espectador desativa a OverLayer de apenas uma delas, **Then** somente aquela stream fica clicável; as demais permanecem bloqueadas.

---

### User Story 3 - Ativar e desativar o som por stream (Priority: P2)

O espectador pode ligar ou desligar o som de cada stream de forma independente, usando o botão de mudo do Overlay. Isso vale tanto para a stream principal quanto para as secundárias.

**Why this priority**: Complementa o controle sobre a experiência de áudio; o hub já é útil com o mudo padrão, e este botão dá ao espectador o controle fino de qual stream ouvir.

**Independent Test**: Com uma stream em exibição, o espectador aciona o botão de mudo e percebe o áudio alternar entre ligado e desligado naquela stream — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream com som ativo, **When** o espectador aciona "Toggle Mute", **Then** o som daquela stream é desativado.
2. **Given** uma stream sem som, **When** o espectador aciona novamente "Toggle Mute", **Then** o som daquela stream é reativado.
3. **Given** a stream principal e uma secundária em exibição, **When** o espectador altera o mudo de apenas uma delas, **Then** o som da outra stream não é afetado.

---

### User Story 4 - Tornar uma live secundária a principal (Priority: P2)

O espectador pode, em uma live secundária, acionar o botão "Tornar Principal" para trocar aquela stream de posição com a stream principal: a secundária passa a ocupar o destaque (maior, com som) e a antiga principal passa a ocupar a posição da secundária (menor, sem som), sem recarregar a página. Durante a troca, a outra live secundária continua reproduzindo normalmente, sem interrupção. O chat passa a acompanhar a nova stream principal.

**Why this priority**: É a interação mais sofisticada e só faz sentido nas secundárias; depende das posições de principal/secundária já existentes, mas entrega valor perceptível de forma isolada.

**Independent Test**: Com uma stream principal e uma secundária em exibição, o espectador aciona "Tornar Principal" na secundária e vê as duas trocarem de posição sem recarregar a página, com o chat seguindo a nova principal — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** uma stream principal e uma live secundária em exibição, **When** o espectador aciona "Tornar Principal" na secundária, **Then** a secundária passa a ser a principal (maior e com som) e a antiga principal ocupa a posição da secundária (menor e sem som), sem recarregar a página.
2. **Given** a troca realizada, **When** o espectador observa o painel de chat, **Then** o chat exibe o chat do canal da nova stream principal.
3. **Given** a stream principal em exibição, **When** o espectador observa seus controles, **Then** o botão "Tornar Principal" não é exibido nela (aparece apenas nas secundárias).
4. **Given** duas lives secundárias em exibição, **When** o espectador aciona "Tornar Principal" em uma delas, **Then** a outra live secundária continua reproduzindo sem interrupção (não recarrega nem pausa).

---

### Edge Cases

- **Categoria ou espectadores indisponíveis**: o header exibe um marcador de "indisponível" (ex.: "—") no lugar do valor ausente, sem quebrar o layout.
- **Stream principal offline**: o header continua identificando o canal, mas a contagem de espectadores é apresentada como indisponível/zero; os controles de OverLayer e mudo permanecem disponíveis ou são desabilitados conforme o estado offline.
- **Menos de duas lives secundárias**: o Overlay é renderizado apenas para as streams efetivamente em exibição.
- **Acionamentos sucessivos rápidos** (OverLayer ou mudo): prevalece a última ação, sem estado inconsistente.
- **"Tornar Principal" com a principal offline (retida)**: a troca não é aplicada (botão desabilitado ou sem efeito), preservando o bloqueio da stream offline.
- **Troca com duas secundárias em exibição**: a outra live secundária não é recarregada nem pausada durante a troca de posições.
- **Atualização periódica do header**: as três informações do header são atualizadas a cada 2 minutos sem interromper a reprodução nem resetar os estados de OverLayer e mudo de cada stream.

## Requirements *(mandatory)*

### Functional Requirements

**Overlay e header**

- **FR-001**: O sistema DEVE envolver cada stream em exibição — a principal e cada live secundária — em um contêiner único (Overlay).
- **FR-002**: O Overlay DEVE exibir, alinhado à esquerda, um header com o texto "Nome, Categoria - Espectadores" (ex.: "Nasa, Just Chatting - 500"), usando o nome de exibição do canal, a categoria da transmissão e a contagem de espectadores.
- **FR-003**: Quando a categoria ou a contagem de espectadores estiver indisponível, o header DEVE exibir um marcador de "indisponível" no lugar do valor, sem quebrar o layout.
- **FR-004**: O sistema DEVE atualizar as três informações do header (nome, categoria e espectadores) a cada 2 minutos, em sincronia com a atualização periódica do hub.
- **FR-005**: O Overlay DEVE exibir, alinhados à direita, botões sem texto, representados por ícone e acompanhados de hintbox (dica/tooltip) descritiva da ação.

**OverLayer**

- **FR-006**: O Overlay DEVE oferecer um controle "Toggle OverLayer" que ativa ou desativa a OverLayer daquela stream.
- **FR-007**: A OverLayer DEVE ser uma camada que sobrepõe a área de vídeo da stream; quando ativa, DEVE impedir que o usuário clique na stream com o cursor, bloqueando a interação com o player.
- **FR-008**: Quando a OverLayer é desativada, o usuário DEVE poder interagir com a stream (player) normalmente.
- **FR-009**: O estado da OverLayer DEVE ser independente por stream; alterar a OverLayer de uma stream NÃO DEVE afetar as demais.

**Mudo**

- **FR-010**: O Overlay DEVE oferecer um controle "Toggle Mute" que ativa ou desativa o som daquela stream.
- **FR-011**: O estado de mudo DEVE ser independente por stream; alterar o som de uma stream NÃO DEVE afetar as demais.
- **FR-016**: Ao ativar ou desativar o som de uma stream, o player daquela stream NÃO DEVE ser recarregado nem interrompido — a mudança de volume DEVE ser aplicada em tempo real, preservando a reprodução (sem reiniciar/pausar o stream).

**Troca de principal**

- **FR-012**: Somente nas lives secundárias, o Overlay DEVE exibir um controle "Tornar Principal"; esse controle NÃO DEVE ser exibido na stream principal.
- **FR-013**: Ao acionar "Tornar Principal" em uma live secundária, o sistema DEVE trocar as posições entre essa secundária e a principal, sem recarregar a página: a secundária passa a ser a principal e a antiga principal passa a ocupar a posição da secundária.
- **FR-014**: Ao realizar a troca, o sistema DEVE manter a outra live secundária em exibição reproduzindo normalmente, sem interrupção (sem recarregar ou pausar).
- **FR-015**: Após a troca, o painel de chat DEVE passar a exibir o chat do canal da nova stream principal.

### Key Entities *(include if feature involves data)*

- **Overlay**: contêiner de uma stream em exibição; reúne o header informativo e os controles (OverLayer, mudo e, nas secundárias, "Tornar Principal").
- **OverLayer**: camada transparente sobreposta à área de vídeo que, quando ativa, bloqueia cliques na stream.
- **Stream principal / Live secundária**: posições existentes de exibição; o Overlay as envolve e os controles operam sobre elas.
- **Categoria**: categoria/jogo da transmissão na Twitch (ex.: "Just Chatting"); dado novo exibido no header.
- **Estado de OverLayer / Estado de mudo**: estado por stream, não persistido entre sessões.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das streams em exibição (principal e secundárias) apresentam o header com nome, categoria e espectadores do canal correspondente.
- **SC-002**: O espectador ativa ou desativa a OverLayer e percebe o bloqueio ou a liberação de cliques naquela stream de forma imediata (sem recarregamento da página).
- **SC-003**: O espectador alterna o som de uma stream e percebe o áudio ligar ou desligar imediatamente, apenas naquela stream.
- **SC-004**: A troca via "Tornar Principal" é refletida na tela em até 2 segundos, sem recarregar a página.
- **SC-005**: Em 100% das trocas via "Tornar Principal", o painel de chat passa a exibir o chat do canal da nova stream principal.
- **SC-006**: As três informações do header (nome, categoria e espectadores) são atualizadas a cada 2 minutos em pelo menos 95% dos ciclos, sem intervenção do espectador.
- **SC-007**: Em 100% das trocas via "Tornar Principal", a outra live secundária continua reproduzindo sem interrupção (sem recarregar ou pausar).

## Assumptions

- "Categoria" refere-se à categoria/jogo da Twitch que o canal está transmitindo (ex.: "Just Chatting"). A exibição desse dado depende de a ProductAPI passar a fornecê-lo (dependência registrada).
- "Nome" no header usa o nome de exibição do canal (displayName), e "Espectadores" usa a contagem de espectadores já disponível; o formato exibido é o número inteiro (ex.: "500"), com marcador de indisponível quando ausente.
- O estado padrão é: OverLayer ativa (bloqueando cliques) em todas as streams; som ativo na principal e desativado nas secundárias — coerente com o comportamento atual de secundárias sempre mudas.
- "Trocar esta stream com a principal" é interpretado como troca (swap) de posições entre a secundária e a principal; o conjunto de streams em tela não muda, apenas as posições.
- Os estados de OverLayer e de mudo são por stream e por sessão (não persistem entre sessões).
- A atualização a cada 2 minutos das três informações do header acompanha o intervalo de atualização periódica já existente do hub (padrão 2 minutos).
- A OverLayer cobre apenas a área de vídeo; os controles do header permanecem clicáveis.
- Os hintbox (tooltips) dos controles são exibidos em português, alinhados à convenção de mensagens ao usuário do projeto.
- Escopo restrito às streams (principal e secundárias); os cartões do tray de canais seguidos não são alterados por esta funcionalidade.
