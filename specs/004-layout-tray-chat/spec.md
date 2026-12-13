# Feature Specification: Layout, Tray e Chat do Hub

**Feature Branch**: `004-layout-tray-chat`

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "Novas funcionalidades de interface do hub — (Layout) limitar a altura da
página à tela sem scroll vertical, renomear o header para COMUNITY HUB, manter apenas o 1º
mat-toolbar movendo 'Conectado como {user}' para o toolbar superior e remover o segundo mat-toolbar;
(Tray) limitar o tray a 8 itens com paginação de próximo/anterior, solicitar a thumbnail com
largura/altura próximas de 88x50 arredondado para cima, exibir os canais ao vivo em primeiro lugar e
manter 'Anterior'/'Próximo' desabilitados na primeira/última página; (Chat) altura de 100% da página
sem ultrapassar o tamanho da página."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Página sem rolagem e cabeçalho consolidado (Priority: P1)

O espectador abre o hub e encontra uma interface que ocupa exatamente a altura da tela, sem barra de
rolagem vertical. No topo há um único cabeçalho com a marca "COMUNITY HUB" e, à direita, a
identificação "Conectado como {usuário}" com o nome de exibição do espectador autenticado. A segunda
barra que antes separava o título da lista de canais deixa de existir, concentrando as informações no
cabeçalho superior.

**Why this priority**: O layout define a moldura de toda a experiência do hub; sem ele, a interface
transborda a tela e as demais mudanças (tray e chat) não se sustentam.

**Independent Test**: Ao entrar no hub autenticado, a página ocupa a altura da tela sem rolagem
vertical, exibe "COMUNITY HUB" e "Conectado como {usuário}" em um único cabeçalho — verificável
isoladamente.

**Acceptance Scenarios**:

1. **Given** um espectador autenticado, **When** ele abre o hub, **Then** a página ocupa a altura da
   janela e não apresenta rolagem vertical.
2. **Given** o hub aberto, **When** o espectador observa o topo, **Then** vê a marca "COMUNITY HUB" em
   uma única barra superior.
3. **Given** um espectador autenticado, **When** ele observa o cabeçalho, **Then** vê "Conectado como
   {seu nome de exibição}".
4. **Given** o hub aberto, **When** o espectador observa a interface, **Then** não existe uma segunda
   barra separada abaixo do cabeçalho superior.

---

### User Story 2 - Tray paginado com canais ao vivo primeiro (Priority: P2)

O espectador com vários canais seguidos vê o tray com os canais ao vivo em primeiro lugar, organizado
em páginas de até 8 canais. Abaixo da lista, controles "Anterior" e "Próximo" permitem navegar entre as
páginas, garantindo acesso a todos os canais sem alongar a página. O botão "Anterior" fica desabilitado
na primeira página e "Próximo" na última. As miniaturas são solicitadas com largura e altura adequadas
ao cartão.

**Why this priority**: Com o limite de altura da página (US1), o tray precisa de paginação para exibir
muitos canais sem estourar a tela; entregar os canais ao vivo em primeiro lugar destaca o que o
espectador quer ver de imediato.

**Independent Test**: Um espectador que segue canais ao vivo e offline vê os ao vivo primeiro e, seguindo
mais de 8 canais, navega por todas as páginas do tray com os controles de paginação, vendo as miniaturas
corretamente dimensionadas — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** um espectador que segue canais ao vivo e offline, **When** ele abre o hub, **Then** os
   canais ao vivo aparecem antes dos canais offline na lista do tray.
2. **Given** um espectador que segue mais de 8 canais, **When** ele abre o hub, **Then** o tray exibe
   no máximo 8 cartões de canal.
3. **Given** mais de 8 canais seguidos, **When** o espectador está na primeira página, **Then** o botão
   "Anterior" está desabilitado.
4. **Given** mais de 8 canais seguidos, **When** o espectador está na última página, **Then** o botão
   "Próximo" está desabilitado.
5. **Given** mais de 8 canais seguidos, **When** o espectador clica em "Próximo", **Then** vê a página
   seguinte com os próximos canais.
6. **Given** o espectador está em uma página posterior, **When** ele clica em "Anterior", **Then**
   retorna à página anterior.
7. **Given** um cartão de canal, **When** ele é renderizado, **Then** sua miniatura é solicitada com
   largura e altura definidas (por padrão a menor resolução que atende a 88×50).

---

### User Story 3 - Chat ocupando toda a altura disponível (Priority: P2)

O chat da transmissão principal ocupa toda a altura disponível da página, do topo da área de conteúdo
até a base, respeitando o espaço do cabeçalho (header) sem invadi-lo, e sem transbordar a área visível
nem criar rolagem vertical.

**Why this priority**: Ajusta a experiência do chat para aproveitar a tela dentro do novo layout sem
rolagem; é independente do tray e complementa a US1.

**Independent Test**: Com uma transmissão ao vivo selecionada, o painel de chat preenche toda a altura
da página sem ultrapassar a área visível — verificável isoladamente.

**Acceptance Scenarios**:

1. **Given** um espectador com uma transmissão ao vivo selecionada, **When** ele observa o chat, **Then**
   o painel ocupa 100% da altura disponível da página, abaixo do cabeçalho, sem invadi-lo.
2. **Given** o hub aberto, **When** o chat é renderizado, **Then** ele não ultrapassa a altura da
   página nem gera rolagem vertical.

---

### Edge Cases

- **Ordenação do tray**: os canais ao vivo aparecem antes dos offline; dentro de cada grupo, a ordem
  relativa original é preservada.
- **Tray com exatamente 8 canais**: exibe uma única página; os controles de paginação ficam
  desabilitados ou não são exibidos.
- **Tray com quantidade não múltipla de 8** (ex.: 10 canais): a última página exibe os 2 canais
  restantes.
- **Tray vazio**: mantém o estado "Nenhum canal seguido" e não apresenta paginação.
- **Limites da paginação**: "Anterior" fica desabilitado na primeira página e "Próximo" na última.
- **Atualização do tray com paginação ativa**: após um refresh, a página atualmente visualizada
  permanece consistente (sem canais duplicados ou saltados), mantendo a ordenação ao vivo primeiro.
- **Espectador não autenticado**: "Conectado como {usuário}" não é exibido no cabeçalho.
- **Miniatura nula ou inválida**: mantém o placeholder sem quebrar o layout do cartão.
- **Janela de altura reduzida**: o conteúdo se ajusta à tela sem rolagem vertical, sem o chat
  transbordar a área visível nem invadir o cabeçalho.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A página do hub DEVE limitar sua altura à altura da janela (viewport) e NÃO DEVE
  apresentar rolagem vertical na página como um todo.
- **FR-002**: O cabeçalho DEVE exibir a marca "COMUNITY HUB" em substituição ao texto anterior.
- **FR-003**: O cabeçalho DEVE conter uma única barra superior, consolidando as informações da
  interface.
- **FR-004**: O cabeçalho DEVE exibir "Conectado como {usuário}" com o nome de exibição do espectador
  autenticado; quando não houver espectador autenticado, essa informação NÃO DEVE ser exibida.
- **FR-005**: A segunda barra (toolbar) da página do hub DEVE ser removida.
- **FR-006**: O tray DEVE exibir os canais ao vivo antes dos canais offline (canais ao vivo em primeiro
  lugar na lista).
- **FR-007**: O tray DEVE exibir no máximo 8 canais por página.
- **FR-008**: Quando houver mais de 8 canais seguidos, controles de paginação "Anterior" e "Próximo"
  DEVEM ser exibidos abaixo do tray.
- **FR-009**: Os controles de paginação DEVEM navegar entre páginas de 8 canais; "Anterior" DEVE ficar
  desabilitado na primeira página e "Próximo" na última página.
- **FR-010**: As miniaturas dos canais DEVEM ser solicitadas informando largura e altura; por padrão, a
  resolução DEVE ser a menor disponível que seja pelo menos 88×50 (arredondada para cima, ou seja,
  160×90).
- **FR-011**: O chat DEVE ocupar 100% da altura disponível da página, respeitando o espaço ocupado
  pelo cabeçalho (header) e sem invadi-lo.
- **FR-012**: O chat NÃO DEVE ultrapassar a altura da página nem gerar rolagem vertical.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em resoluções de desktop comuns (ex.: 1920×1080 e 1366×768), a página do hub não exibe
  barra de rolagem vertical.
- **SC-002**: O cabeçalho exibe "COMUNITY HUB" e, quando autenticado, "Conectado como {usuário}" em
  uma única barra superior.
- **SC-003**: Na lista do tray, todos os canais ao vivo aparecem antes dos canais offline.
- **SC-004**: Com mais de 8 canais seguidos, o espectador consegue acessar todos os canais navegando
  pelas páginas do tray, sem nenhum canal inacessível.
- **SC-005**: O chat preenche toda a altura disponível da página sem estender o conteúdo para além da
  área visível.

## Assumptions

- A marca do cabeçalho usa a grafia exata "COMUNITY HUB" conforme solicitado (possível intenção
  "COMMUNITY HUB" — eventual correção seria apenas do texto exibido).
- O título "Canais seguidos" que ocupava a segunda barra é removido junto com ela, não sendo realocado
  para outra região.
- A resolução de miniatura "arredondada para cima" a partir de 88×50 corresponde a 160×90, a menor
  resolução padrão de miniatura que atende ou excede 88×50, preservando a proporção 16:9.
- O tamanho de página do tray (8) é fixo e não configurável pelo espectador.
- Dentro do tray, a ordenação "ao vivo primeiro" preserva a ordem relativa original dos canais dentro
  de cada grupo (ao vivo e offline).
- "Sem rolagem vertical na página" aplica-se à página do hub como um todo; o chat incorporado e a lista
  paginada do tray gerenciam seu próprio conteúdo sem estender a página.
- A definição de largura/altura da miniatura (padrão 160×90) aplica-se aos cartões do tray; as demais
  áreas de exibição (streams) não são alteradas neste escopo.
