# Feature Specification: Hub de Streams (Multistream Interativo da Twitch)

**Feature Branch**: `001-stream-hub`

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "specs/spec.md — os atuais multistreams/multitwitch estão defasados e não têm features interativas; objetivo é permitir assistir uma stream principal e acompanhar outras em uma página interativa, com login Twitch, tray de canais seguidos, duas lives secundárias, troca de stream principal sem recarregar a página e chat da stream principal."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Login com a Twitch e acesso ao hub (Priority: P1)

Como espectador, quero entrar no hub usando minha conta da Twitch para que o sistema conheça os canais que eu sigo.

**Why this priority**: Sem autenticação não existe hub (FR-002). É o portão de entrada de todo o produto e habilita todas as demais histórias — sem ela nenhum valor é entregue.

**Independent Test**: Testável isoladamente com um espectador sem sessão: ao iniciar o login e autorizar o acesso, ele entra no hub. Entrega valor autônomo ao garantir acesso seguro e personalizado.

**Acceptance Scenarios**:

1. **Given** um espectador sem sessão, **When** ele inicia o login com a Twitch e autoriza o acesso, **Then** ele entra no hub e vê a sua lista de canais seguidos.
2. **Given** um espectador que nega ou cancela a autorização, **When** ele é retornado ao produto, **Then** ele permanece fora do hub e é orientado a tentar novamente.

---

### User Story 2 - Assistir uma stream principal oficial (Priority: P1)

Como espectador autenticado, quero assistir uma stream em um player principal na página para acompanhar o canal em destaque.

**Why this priority**: É a proposta central do produto — ver a live. Sem o player principal não há hub, apenas uma lista de canais.

**Independent Test**: Testável isoladamente com um espectador autenticado e um canal ao vivo: a stream aparece no player principal em tamanho maior na página e reproduz.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado, **When** ele abre um canal ao vivo, **Then** a stream é exibida no player principal em destaque na página.
2. **Given** o hub aberto com uma stream principal, **When** o canal sai do ar durante a sessão, **Then** o player indica o estado "offline" e o canal não pode ser promovido novamente até voltar ao ar.

---

### User Story 3 - Tray de canais seguidos com indicador "AO VIVO" (Priority: P2)

Como espectador, quero ver miniaturas dos demais canais que eu sigo ao lado esquerdo da stream principal, com selo "AO VIVO" nos que estão transmitindo, para saber o que está acontecendo sem sair da página.

**Why this priority**: É o diferencial interativo em relação aos multistreams defasados: dá contexto sobre os outros canais. Depende da lista de canais seguidos (P1), mas entrega valor perceptível isoladamente.

**Independent Test**: Testável isoladamente com um espectador autenticado que segue canais: as miniaturas dos demais canais aparecem à esquerda, com selo "AO VIVO" apenas nos que transmitem, e atualizam-se no intervalo configurado.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado com canais seguidos, **When** ele abre o hub, **Then** os demais canais aparecem como miniaturas no tray à esquerda, com selo "AO VIVO" apenas nos que transmitem.
2. **Given** o hub aberto com o tray preenchido, **When** decorre o intervalo configurado (padrão 2 minutos), **Then** as miniaturas e os selos "AO VIVO" do tray são atualizados.
3. **Given** um canal do tray que está ao vivo, **When** ele fica offline, **Then** a miniatura perde o selo "AO VIVO" e não pode ser promovida a principal.
4. **Given** o sistema com o tray exibido, **When** uma miniatura não tem imagem disponível, **Then** é exibido um placeholder visual no lugar.
5. **Given** o espectador que não segue nenhum canal, **When** ele abre o hub, **Then** o tray fica vazio e o sistema orienta a seguir canais na Twitch.

---

### User Story 4 - Trocar a stream principal sem recarregar a página (Priority: P2)

Como espectador, quero clicar em uma miniatura de canal ao vivo para que ele passe a ser a stream principal, mantendo o que o canal anterior exibia disponível no tray.

**Why this priority**: É a interação que diferencia o hub de um multistream estático. Depende do tray (P2) e do player (P1) para ser demonstrada.

**Independent Test**: Testável isoladamente com o hub aberto mostrando player e tray: ao clicar em uma miniatura de canal ao vivo, o canal vira a stream principal sem recarregar a página e o canal anterior volta ao tray.

**Acceptance Scenarios**:

1. **Given** um espectador com uma stream principal em exibição, **When** ele clica na miniatura de outro canal ao vivo, **Then** esse canal passa a ser a stream principal sem recarregar a página, e o canal anterior volta ao tray.
2. **Given** um espectador trocando de stream, **When** ele clica rapidamente em várias miniaturas em sequência, **Then** a última interação prevalece e nenhum estado inconsistente é exibido.

---

### User Story 5 - Duas lives secundárias abaixo da principal (Priority: P3)

Como espectador, quero ter dois outros canais ao vivo exibidos abaixo da live principal para acompanhar três canais ao mesmo tempo.

**Why this priority**: Amplia o valor do multistream, mas o hub já é útil apenas com a stream principal e o tray. Pode ser entregue depois sem bloquear o MVP inicial.

**Independent Test**: Testável isoladamente com o hub aberto: duas streams secundárias aparecem abaixo da principal, mudas e em baixa qualidade; no máximo duas posições secundárias existem.

**Acceptance Scenarios**:

1. **Given** um espectador com canais seguidos ao vivo, **When** ele abre o hub, **Then** até duas lives secundárias são exibidas abaixo da live principal.
2. **Given** as lives secundárias carregadas, **When** o player secundário é exibido, **Then** ele está sem som e em baixa qualidade (360p).

---

### User Story 6 - Chat da stream principal (Priority: P3)

Como espectador, quero ver o chat da stream principal ao lado direito do player para acompanhar a conversa do canal em destaque.

**Why this priority**: Completa a experiência, mas o hub já entrega a visualização das lives sem o chat. Agrega valor sem ser bloqueante para o MVP.

**Independent Test**: Testável isoladamente com uma stream principal em exibição: o chat daquele canal aparece à direita do player e acompanha a troca de stream principal.

**Acceptance Scenarios**:

1. **Given** um espectador com uma stream principal em exibição, **When** ele abre o hub, **Then** o chat desse canal é exibido à direita do player.
2. **Given** um espectador que troca a stream principal para outro canal ao vivo, **When** ele clica na miniatura, **Then** o chat é atualizado para o chat do novo canal.
3. **Given** um canal com o chat desativado ou indisponível, **When** a stream principal é desse canal, **Then** o painel de chat exibe um estado vazio.

---

### Edge Cases

- **CE01** — A stream principal sai do ar durante a sessão: o player indica offline e o canal não pode ser promovido novamente até voltar ao ar.
- **CE02** — Canal do tray fica offline: a miniatura perde o selo "AO VIVO" e não pode ser promovida a principal.
- **CE03** — Espectador não segue nenhum canal: tray vazio, com orientação para seguir canais na Twitch.
- **CE04** — Espectador segue apenas um canal: tray vazio e apenas a stream principal é exibida.
- **CE05** — Thumbnail indisponível ou inválida: exibir placeholder visual.
- **CE06** — Falha da fonte de dados da Twitch (rate limit 429 ou timeout): aplicar retry com backoff e indicar estado "indisponível" no tray.
- **CE07** — Sessão expirada ou token inválido: redirecionar o espectador para o fluxo de login.
- **CE08** — Trocas sucessivas rápidas de stream principal: a última interação prevalece, sem estado inconsistente.
- **CE09** — Canal com chat desativado ou indisponível: exibir estado vazio no painel de chat.
- **CE10** — Falha ao carregar o chat: indicar erro e permitir nova tentativa.
- **CE11** — Troca rápida de stream: o chat acompanha a última stream selecionada, sem duplicar painéis de chat.

## Requirements *(mandatory)*

### Functional Requirements

**Autenticação e acesso**

- **FR-001**: O sistema MUST permitir que o espectador faça login usando sua conta da Twitch.
- **FR-002**: O sistema MUST exigir que o espectador esteja autenticado para acessar o hub e visualizar qualquer stream.
- **FR-003**: O sistema MUST redirecionar o espectador para o fluxo de login quando a sessão expirar ou o token for inválido.

**Canais e tray**

- **FR-004**: O sistema MUST importar e exibir a lista de canais que o espectador segue na Twitch.
- **FR-005**: O sistema MUST exibir miniaturas dos demais canais seguidos em um tray no lado esquerdo da stream principal.
- **FR-006**: O sistema MUST indicar visualmente, por meio de um selo "AO VIVO", quais canais do tray estão transmitindo no momento.
- **FR-007**: O sistema MUST atualizar as miniaturas e os selos "AO VIVO" do tray periodicamente, com intervalo configurável e padrão de 2 minutos.
- **FR-008**: O sistema MUST exibir um placeholder visual quando a miniatura de um canal estiver indisponível ou inválida.
- **FR-009**: O sistema MUST exibir estado vazio no tray e orientar o espectador a seguir canais na Twitch quando ele não seguir nenhum canal.
- **FR-010**: O sistema MUST indicar estado "indisponível" no tray e aplicar retry com backoff quando a fonte de dados da Twitch falhar (rate limit 429 ou timeout).

**Stream principal**

- **FR-011**: O sistema MUST exibir a stream principal em tamanho maior na página, em um player incorporado oficial da Twitch.
- **FR-012**: O sistema MUST permitir apenas um canal na posição de stream principal por vez.
- **FR-013**: O sistema MUST permitir que apenas canais ao vivo sejam promovidos a stream principal.
- **FR-014**: O sistema MUST permitir que o espectador troque a stream principal ao clicar na miniatura de um canal ao vivo, sem recarregar a página.
- **FR-015**: O sistema MUST devolver o canal que era principal para o tray após uma troca, desde que ele continue ao vivo.
- **FR-016**: O sistema MUST considerar apenas a última interação do espectador em caso de trocas sucessivas rápidas.
- **FR-017**: O sistema MUST indicar estado offline no player quando o canal em exibição sair do ar, mantendo-o impedido de ser promovido novamente até voltar ao ar.

**Streams secundárias**

- **FR-018**: O sistema MUST permitir no máximo dois canais nas posições de lives secundárias, exibidas abaixo da stream principal.
- **FR-019**: O sistema MUST exibir as lives secundárias sem som e em baixa qualidade (360p) ao carregar a página.

**Chat**

- **FR-021**: O sistema MUST exibir o chat da Twitch da stream principal, posicionado no lado direito do player, por meio do embed oficial da Twitch.
- **FR-022**: O sistema MUST manter o chat sempre sincronizado com a stream principal atual, atualizando-o na troca de canal.
- **FR-023**: O sistema MUST garantir que exista apenas um painel de chat ativo, mesmo em trocas rápidas de stream.
- **FR-024**: O sistema MUST exibir estado vazio no painel de chat quando o canal tiver o chat desativado ou indisponível.
- **FR-025**: O sistema MUST indicar erro e permitir nova tentativa quando o chat falhar ao carregar.
- **FR-026**: O sistema MUST operar exclusivamente com a plataforma Twitch no MVP.

### Key Entities *(include if feature involves data)*

- **Espectador**: usuário autenticado da Twitch; possui identidade na Twitch, sessão e a lista de canais seguidos.
- **Canal**: canal da Twitch seguido pelo espectador; possui nome, thumbnail, estado ao vivo/offline e título/atividade atual quando ao vivo.
- **Lista de canais seguidos**: conjunto de canais importados da Twitch que compõe o tray.
- **Stream principal**: canal correntemente em destaque, único por sessão de visualização.
- **Lives secundárias**: até dois canais em exibição abaixo da principal, mudos e em baixa qualidade.
- **Chat**: painel de chat da Twitch associado ao canal da stream principal.
- **Configuração de atualização**: intervalo de atualização das miniaturas (padrão 2 minutos).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um espectador consegue concluir o login com a Twitch e entrar no hub com a sua lista de canais seguidos visível em até 60 segundos a partir do início do login.
- **SC-002**: 90% dos espectadores autenticados que abrem o hub veem a stream principal reproduzindo em até 5 segundos após a seleção de um canal ao vivo.
- **SC-003**: Uma troca de stream principal é refletida na tela em até 2 segundos após o clique, sem recarregamento da página.
- **SC-004**: 95% das aberturas do hub exibem o tray com miniaturas e selos "AO VIVO" corretos para os canais seguidos do espectador.
- **SC-005**: O chat exibido corresponde ao canal da stream principal em 100% das trocas observadas, sem duplicação de painéis de chat.
- **SC-006**: As miniaturas e os selos "AO VIVO" do tray são atualizados no intervalo configurado em pelo menos 95% dos ciclos, sem intervenção do espectador.
- **SC-007**: Nenhum acesso ao hub ou a qualquer stream ocorre sem autenticação (100% de bloqueio de sessões não autenticadas).

## Assumptions

- O espectador possui conta ativa na Twitch e autoriza o acesso do hub aos dados de canais seguidos.
- A origem dos dados de negócio (login/sessão, canais seguidos, status ao vivo, thumbnail e disponibilidade de chat) é a **ProductAPI**, API REST/JSON que encapsula o provedor de vídeo Twitch; apenas os embeds de player e chat usam o iframe oficial da Twitch no client.
- A Twitch permite a incorporação oficial de player e chat dos canais seguidos; canais que bloqueiam incorporação exibem estados de erro tratados como offline/indisponível.
- O intervalo padrão de atualização do tray é de 2 minutos e pode ser configurável; valores menores aumentam o risco de rate limit.
- "Demais canais" no tray excluem o canal em exibição como principal; canais offline aparecem sem selo "AO VIVO", mas não são promovíveis.
- Em caso de conflito de escolha, o hub seleciona automaticamente quais canais ao vivo ocupam as lives secundárias ao carregar a página, priorizando a lista de canais seguidos ao vivo.
- A lista de canais seguidos é importada da Twitch na abertura do hub e refrescada no mesmo intervalo das miniaturas.
- Envio de mensagens no chat, chat agregado, watch party, layouts personalizáveis, outras plataformas e aplicativos nativos/PWA estão fora de escopo do MVP.
