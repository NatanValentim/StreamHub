<!--
Sync Impact Report
==================
Version change: 1.1.0 -> 1.2.0
Modified principles: N/A (nenhum princípio existente renomeado ou removido)
Added sections:
  - Publicação (Rotina de Publish): modelo de ambientes (develop/homol/prod) e
    sequência obrigatória de publicação por feature.
Removed sections: N/A
Deferred TODOs:
  - RATIFICATION_DATE: data original de ratificação desconhecida; pendente de confirmação.
    TODO(RATIFICATION_DATE): confirmar a data original de adoção.
  - Pipeline de CI/CD e deploy em homol: ainda não há servidor configurado; a rotina
    prevê a extensão para pipeline + deploy quando a infraestrutura estiver disponível.
-->

# Hub de Streams Constitution

## Core Principles

### I. Desenvolvimento Guiado por Requisitos

Todo o código do projeto MUST residir no diretório correspondente ao seu tipo:

- **Front-end**: código do front-end MUST residir em `src/`.
- **Server-side**: código do servidor MUST residir em `server/` (código em `server/src/`, dados em
  `server/data/`).

Nenhuma alteração pode existir fora desses diretórios sem justificativa registrada no plano. Cada
entrega MUST rastrear-se a um identificador de requisito da especificação (ex.: RF, RN, CA), de forma
que qualquer artefato possa ser auditado contra o que foi pedido. Esta rastreabilidade é
não-negociável: precede qualquer otimização de velocidade.

### II. Arquitetura em Camadas

Endpoints (controladores/handlers HTTP) MUST NOT acessar o banco de dados diretamente; o acesso a
dados MUST ocorrer sempre via serviço de aplicação. Regra de negócio MUST NOT viver em endpoints nem
em handlers HTTP — ela pertence à camada de serviço de aplicação. Esta separação garante testabilidade
unitária das regras e evita acoplamento entre transporte e domínio.

### III. Testes como Portão de Qualidade (NÃO-NEGOCIÁVEL)

Toda regra de negócio MUST ter teste unitário. Todo endpoint MUST ter pelo menos um teste de
integração de caminho feliz. Testes são escritos antes ou junto da implementação da regra; uma
implementação considerada "pronta" sem os testes exigidos MUST ser rejeitada na revisão. Erros de
validação MUST retornar HTTP 400 com corpo no formato ProblemDetails.

### IV. Disciplina de Dependências

Nenhuma dependência nova entra no projeto sem justificativa escrita no plano. A justificativa MUST
explicar por que a funcionalidade não pode ser atendida com o que já existe. Dependências devem ser
mantidas ao mínimo necessário (YAGNI); adicionar complexidade exige razão registrada.

### V. Persistência em SQLite

A persistência de dados MUST usar SQLite. Acesso ao banco MUST passar pela camada de serviço de
aplicação (ver Princípio II). Esquema e migrações MUST ser versionados no repositório.

### VI. Stack Padronizada

O projeto usa Angular 22 e Node. Os testes são escritos e executados com Jest. Introduzir outra stack,
framework de UI, banco ou runner de testes exige emenda a esta constituição ou justificativa aprovada
no plano.

### VII. Convenções de Código e Idioma

Nomes de classes e de arquivos MUST ser em inglês. Mensagens de erro exibidas ao usuário MUST ser em
português. Commits MUST seguir o formato `tipo(escopo) [requisito]: descrição` e incluir o identificador do
requisito associado.

## Additional Constraints

- **Plataforma (MVP)**: o produto opera exclusivamente com a plataforma Twitch; integrações com outras
  plataformas (Kick, YouTube, etc.) estão fora de escopo no MVP.
- **Segurança/Autenticação**: o acesso ao hub e a visualização de streams exigem usuário autenticado
  via OAuth da Twitch.
- **Resiliência a APIs externas**: chamadas à API da Twitch em caso de falha (rate limit 429 ou
  timeout) MUST aplicar retry com backoff e refletir estado "indisponível" na UI, respeitando o
  intervalo de atualização configurável (padrão 2 minutos) para não sobrecarregar a API.

## Development Workflow & Quality Gates

- Nenhum plano pode contradizer esta constituição; em caso de conflito, o plano MUST ser alterado.
- Toda revisão de PR MUST verificar conformidade com os Princípios I-VII (rastreabilidade,
  separação de camadas, testes, dependências, stack, idioma e formato de commit).
- Um PR não pode ser aprovado se a regra de negócio entregue não tiver teste unitário ou se um
  endpoint novo não tiver teste de integração de caminho feliz.
- Complexidade adicional introduzida sem justificativa registrada no plano MUST ser recusada.

## Publicação (Rotina de Publish)

O projeto mantém três ambientes, cada um alinhado a um ramo Git dedicado:

- **`develop`** (local): desenvolvimento ativo. É aqui que as features são integradas e validadas
  localmente antes de qualquer publicação.
- **`homol`** (remoto): homologação/staging. Recebe apenas o que passou pela rotina de publish e
  pelos portões de qualidade.
- **`prod`** (remoto): produção. Recebe apenas o que foi validado em `homol`; nenhum trabalho é feito
  diretamente em `prod`.

A cada nova feature implementada e aprovada, a **Rotina de Publish** MUST ser executada nesta ordem:

1. **Testes**: rodar a suíte completa (SPA e ProductAPI) — `npm test` e `cd server && npm test` — e
   exigir que passem (ver Princípio III).
2. **Commit**: registrar a mudança seguindo o formato de commit do Princípio VII, incluindo o
   identificador do requisito associado.
3. **Pull**: sincronizar com o remoto (`git pull`) antes de publicar, para integrar alterações
   concorrentes.
4. **Push**: enviar a mudança para o remoto (`git push`).

Quando a pipeline de CI/CD e o servidor de homologação estiverem configurados (ainda pendentes), a
rotina MUST ser estendida, após o push, com:

5. **Pipeline**: executar a pipeline de CI automaticamente sobre o ramo publicado.
6. **Deploy em homol**: publicar no ambiente de homologação e validar antes de qualquer promoção a
   `prod`.

## Governance

Esta constituição tem precedência sobre as demais práticas do projeto. Emendas MUST ser feitas em
commit separado do trabalho de feature, descrevendo a mudança e seu impacto nos artefatos existentes.
Mudanças de princípio, de stack ou de regra de qualidade exigem decisão explícita do mantenedor do
projeto. A versão segue SemVer: MAJOR para remoção/redefinição incompatível de princípios, MINOR para
novo princípio ou orientação materialmente ampliada, PATCH para esclarecimentos sem mudança de
semântica. Todas as revisões de PR e planos MUST verificar conformidade com a versão vigente.

**Version**: 1.2.0 | **Ratified**: TODO(RATIFICATION_DATE) | **Last Amended**: 2026-12-13
