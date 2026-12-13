# Feature Specification: ProductAPI (Server)

**Feature Branch**: `003-productapi-server`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Crie a especificação para o server."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autenticar o espectador via Twitch (Priority: P1)

O servidor (ProductAPI) intermedeia o login via Twitch: quando o espectador clica em "Entrar com a
Twitch" no hub, o servidor conduz a autorização na Twitch, conclui a autenticação e estabelece uma
sessão, mantendo as credenciais sensíveis longe do aplicativo.

**Why this priority**: Sem autenticação, nenhum outro recurso do hub é acessível; é o portão de
entrada do produto.

**Independent Test**: Um espectador sem sessão clica em login, autoriza na Twitch e recebe uma sessão
válida — testável isoladamente.

**Acceptance Scenarios**:

1. **Given** um espectador sem sessão, **When** ele inicia o login, **Then** é conduzido à autorização na Twitch.
2. **Given** a autorização concedida na Twitch, **When** o espectador retorna, **Then** o servidor estabelece uma sessão e o hub reconhece o espectador.
3. **Given** a autorização negada ou cancelada, **When** o espectador retorna, **Then** permanece não autenticado e recebe orientação clara em português.

---

### User Story 2 - Manter e proteger a sessão (Priority: P1)

O servidor mantém a sessão do espectador, valida cada acesso a dados protegidos, expira sessões antigas
e encerra a sessão ativamente no logout.

**Why this priority**: A sessão é o que protege o acesso ao hub; sem validação e revogação confiáveis,
o produto fica inseguro.

**Independent Test**: Sessão expirada ou revogada é recusada; logout encerra a sessão — testável sem a
Twitch.

**Acceptance Scenarios**:

1. **Given** uma sessão válida, **When** o hub acessa dados protegidos, **Then** o servidor reconhece o espectador.
2. **Given** uma sessão expirada ou revogada, **When** o hub acessa dados protegidos, **Then** o servidor recusa e exige novo login.
3. **Given** um espectador autenticado, **When** ele faz logout, **Then** a sessão é encerrada e o acesso protegido é negado.

---

### User Story 3 - Fornecer os canais seguidos e o status ao vivo (Priority: P2)

O servidor obtém, em nome do espectador autenticado, os canais que ele segue e o status ao vivo de cada
canal, entregando-os ao hub.

**Why this priority**: É o conteúdo principal do hub; depende da autenticação (US1/US2), mas entrega
valor direto ao espectador.

**Independent Test**: Um espectador autenticado vê seus canais seguidos e o status ao vivo de um canal.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado, **When** ele abre o hub, **Then** vê os canais que segue.
2. **Given** um canal específico, **When** o hub consulta o status, **Then** recebe se está ao vivo e as informações relacionadas.
3. **Given** uma lista vazia de seguidos, **When** o espectador abre o hub, **Then** recebe uma orientação de que ainda não segue canais.

---

### User Story 4 - Fornecer disponibilidade de chat e dados públicos (Priority: P2)

O servidor fornece a disponibilidade de chat de um canal e acessa dados públicos da Twitch (streams e
categorias) mesmo sem usuário autenticado, usando uma credencial própria mantida exclusivamente no
servidor.

**Why this priority**: Complementa o hub (chat) e viabiliza conteúdos públicos; é independente das
histórias anteriores.

**Independent Test**: Consulta a disponibilidade de chat de um canal e a listagem de conteúdo público
sem exigir login.

**Acceptance Scenarios**:

1. **Given** um canal, **When** o hub consulta a disponibilidade de chat, **Then** recebe se o chat está disponível, desabilitado ou indisponível.
2. **Given** nenhum usuário autenticado, **When** o hub consulta conteúdo público da Twitch, **Then** recebe os dados sem exigir login.

---

### Edge Cases

- Twitch indisponível (timeout ou falha): o servidor informa o erro em português e permite nova tentativa.
- Limite de requisições da Twitch: o servidor tenta novamente com recuo antes de reportar.
- Credencial da Twitch revogada antes do vencimento (senha alterada, app desconectado): tratar como sessão inválida.
- Retorno de autorização inválido (parâmetros ausentes ou incompatíveis): tratar como falha, sem conceder acesso.
- Canal não encontrado: informar que o canal não existe.
- Lista de canais seguidos vazia: exibir estado vazio com orientação.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O servidor MUST intermediar a autenticação do espectador via Twitch, mantendo credenciais sensíveis exclusivamente no servidor.
- **FR-002**: O servidor MUST conduzir o espectador à autorização na Twitch ao iniciar o login.
- **FR-003**: O servidor MUST concluir a autenticação e estabelecer uma sessão quando a Twitch devolve a autorização concedida.
- **FR-004**: O servidor MUST manter o espectador não autenticado quando a autorização for negada ou cancelada, informando o motivo em português.
- **FR-005**: O servidor MUST criar e manter uma sessão de validade limitada para cada espectador autenticado.
- **FR-006**: O servidor MUST validar a sessão a cada acesso a dados protegidos e recusar o acesso sem sessão válida.
- **FR-007**: O servidor MUST encerrar a sessão quando o espectador solicitar logout.
- **FR-008**: O servidor MUST renovar silenciosamente a sessão de um espectador ainda ativo, evitando novo login desnecessário.
- **FR-009**: O servidor MUST fornecer os canais seguidos pelo espectador autenticado.
- **FR-010**: O servidor MUST fornecer o status ao vivo de um canal.
- **FR-011**: O servidor MUST fornecer a disponibilidade de chat de um canal.
- **FR-012**: O servidor MUST obter e manter uma credencial de aplicação para acessar dados públicos da Twitch sem contexto de usuário.
- **FR-013**: O servidor MUST responder em português e permitir nova tentativa quando a Twitch estiver indisponível ou impuser limite de requisições.

### Key Entities *(include if feature involves data)*

- **Espectador**: usuário autenticado no hub por meio da conta da Twitch; possui identidade na Twitch e uma sessão.
- **Sessão**: estado autenticado do espectador, com validade limitada; pode expirar ou ser revogada no logout.
- **Canal**: canal da Twitch seguido ou consultado, com nome, miniatura, status ao vivo e disponibilidade de chat.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um espectador conclui o login via Twitch e entra no hub em até 60 segundos a partir do clique no botão.
- **SC-002**: 100% dos acessos a dados protegidos exigem sessão válida.
- **SC-003**: Em 100% dos casos de negação ou cancelamento, o espectador permanece não autenticado e recebe orientação clara.
- **SC-004**: Em 100% dos casos de sessão expirada ou revogada, o acesso é recusado e o espectador é levado a novo login.
- **SC-005**: Os dados do hub (seguidos, status ao vivo, chat) são entregues em até 3 segundos em condições normais, com nova tentativa em falha.

## Assumptions

- A autenticação usa o fluxo OAuth da Twitch (código de autorização); o hub não solicita credenciais de senha ao espectador.
- O espectador possui conta ativa na Twitch e autoriza o acesso aos dados necessários (ex.: canais seguidos).
- O alvo é a autenticação real na Twitch.
- A persistência das sessões é responsabilidade do servidor; o hub recebe apenas dados não sensíveis da sessão.
- As mensagens de erro exibidas ao espectador estão em português.
- Logout e gerenciamento de sessão estão incluídos neste escopo (diferente da especificação de login, que os havia adiado).
