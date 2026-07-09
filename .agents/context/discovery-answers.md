---
name: discovery-answers
description: Contexto de descoberta do projeto dgs-ai-first com todos os gaps resolvidos. Stack validada inclui TypeScript strict, Zod, pino, Vitest (backend + Vitest+RTL para React), Azure Functions v4, Cosmos DB e TanStack Query para o frontend. Decisão de não manter docs adicionais além de ADRs e skills de IA. Log de 4 decisões humanas incorporadas (estado frontend, testes React, documentação e Bot do Teams).
metadata:
  author: clovis-cli
  responsibility: Durable memory of the functional-discovery context and decisions: objective, scope, declared restrictions, validated cross-cutting decisions (with destination), documentation forms to maintain and the log of human decisions resolved in the gap loop. Source re-read by the following stages; its restrictions take precedence over later inferences.
---

# Respostas de Descoberta

## Objetivo

Mapear os domínios funcionais do projeto **dgs-ai-first** — repositório da Trilha de Certificação AI First (Engenharia de Software Agêntica, DGS/DB1 Global Software) — para orientar a geração de specs, planos e tarefas pelo Clovis CLI nas etapas seguintes.

O sistema em construção é o **Assistente NovaTech**: IA conversacional para atendentes da NovaTech (empresa fictícia de logística). Arquitetura: backend serverless (Azure Functions v4) + frontend web React + bot Microsoft Teams. O projeto evoluiu ao longo de 3 cenários de certificação; os cenários 1–3 já estão concluídos e avaliados.

## Escopo

- **Tipo de sistema:** frontend (configurado pelo usuário no Clovis wizard; fonte: `.clovis/cli-state.json`)
- **Modo:** greenfield
- **Abrangência:** projeto completo (`whole_project`)
- **Repositório de trabalho principal:** `resultados/cenario2/novatech-assistant/` (branch `feature/cenario3-dev`)
- **Papel do desenvolvedor na trilha:** Desenvolvedor (foco nos exercícios técnicos de cada cenário)

## Restrições declaradas pelo usuário

Nenhuma.

## Restrições inferidas (evidências diretas no código)

Estas restrições têm prioridade sobre inferências posteriores dos estágios seguintes:

- **TypeScript strict mode obrigatório** — `tsconfig.json` com `strict: true` em `novatech-rag/` e `novatech-assistant/`
- **Nunca usar `console.log`; usar pino** — evidência: `src/shared/logger.ts`, reescrita do módulo de feedback (exercício 3.2)
- **Nunca logar dados pessoais (PII)** — `attendantEmail` explicitamente excluído dos logs; verificado por 6 testes de integração
- **Zod para toda validação de input e output** — proibido `as any` sem validação Zod; evidência: `src/functions/query/validator.ts`, `src/services/response-validator.ts`, `src/functions/feedback/validator.ts`
- **Imports estáticos no topo** — `require()` dinâmico proibido; evidência: reescrita do módulo de feedback
- **`authLevel: "function"` para endpoints sensíveis** — evidência: `src/functions/feedback/index.ts`

## Formas de documentação identificadas

| Forma | Status | Evidência / Decisão |
|-------|--------|---------------------|
| **ADRs (Architecture Decision Records)** | Adotada | `docs/adr/` (diretório criado); ADR-0002 referenciada no cenário 3 |
| **Skills de IA (Foundation→Domain→Artifact)** | Adotada | `skills/foundation/`, `skills/domain/`, `skills/artifact/` (exercício 2.3) |
| **Skills Claude Code (`.claude/skills/`)** | Adotada | `.claude/skills/separacao-papeis/SKILL.md` |
| **OpenAPI/Swagger** | Não manter | Decisão humana — gap-documentation-forms (2026-07-08) |
| **Postman collections** | Não manter | Decisão humana — gap-documentation-forms (2026-07-08) |
| **Storybook** | Não manter | Decisão humana — gap-documentation-forms (2026-07-08) |

## Decisões cross-cutting validadas

| Decisão | Evidência | Destino no Stage 2 |
|---------|-----------|-------------------|
| TypeScript strict mode | `tsconfig.json` (ambos os packages) | Convenção em `AGENTS.md` |
| Zod para validação de inputs e outputs estruturados | `src/functions/query/validator.ts`, `src/services/response-validator.ts`, `src/functions/feedback/validator.ts` | Convenção em `AGENTS.md` |
| pino para logging estruturado (sem PII) | `src/shared/logger.ts`; 6 testes de integração verificando ausência de PII | Convenção em `AGENTS.md` |
| Vitest para testes de backend (unit + integration) | `vitest.config.ts`; 23 testes passando | Convenção em `AGENTS.md` |
| **Vitest + React Testing Library para testes de componentes React** | Decisão humana — gap-frontend-testing (2026-07-08) | Convenção em `AGENTS.md` |
| **TanStack Query para data fetching do frontend (estado de servidor como única fonte de verdade)** | Decisão humana — gap-state-management (2026-07-08) | Convenção em `AGENTS.md` |
| **Sem biblioteca de estado client-side adicional (sem Zustand, sem Redux)** | Decisão humana — gap-state-management (2026-07-08) | Convenção em `AGENTS.md` |
| **Não manter OpenAPI, Postman collections nem Storybook** | Decisão humana — gap-documentation-forms (2026-07-08) | Registrado aqui; sem technical skills de documentação no Stage 2 |
| Azure Functions v4 para endpoints serverless | `src/functions/query/`, `src/functions/feedback/`, `package.json` | Convenção em `AGENTS.md` |
| Azure Cosmos DB para persistência | `src/functions/feedback/repository.ts` (singleton `CosmosClient`) | Convenção em `AGENTS.md` |
| Azure AI Search para recuperação semântica | `src/services/search.ts` (parcialmente implementado) | Convenção em `AGENTS.md` |
| Singleton pattern para clientes de infra (Cosmos, Search) | `src/functions/feedback/repository.ts` | Convenção em `AGENTS.md` |
| MCP servers com least-privilege (5 servidores) | `.mcp/mcp.json` | Convenção em `AGENTS.md` |
| ADRs para decisões arquiteturais | `docs/adr/` (estrutura presente) | Registrado aqui; não abre gap |
| Skill tree Foundation→Domain→Artifact | `skills/foundation/`, `skills/domain/`, `skills/artifact/` | Convenção em `AGENTS.md` |
| Context budget 5–12 chunks por query | ADR-0002 (cenário 1), efeito *lost in the middle* | Domínio `assistant-query` no `functional-map.md` |
| Deduplicação de versão de documentos no pipeline | `src/query.ts` — `deduplicateByVersion()` para PROC-042 v1/v2 | Domínio `document-ingestion` no `functional-map.md` |

## Log de decisões humanas

### gap-state-management — Gerenciamento de estado do Painel Web
- **O que era:** ausência de evidência de biblioteca de gerenciamento de estado para o frontend React
- **Decidido em:** 2026-07-08
- **Decisão:** TanStack Query apenas — estado de servidor como única fonte de verdade; sem Zustand, Redux Toolkit ou Context API para estado global adicional
- **Efeito:** Painel Web usa TanStack Query para todos os dados assíncronos (consultas ao assistente, histórico, submissão de feedback); sem camada de estado client-side global além do cache gerenciado pelo TanStack Query

---

### gap-frontend-testing — Estratégia de testes do Painel Web
- **O que era:** estratégia de testes para componentes React não definida; backend já usava Vitest
- **Decidido em:** 2026-07-08
- **Decisão:** Vitest + React Testing Library — testes de componentes em isolamento; sem Playwright (sem cobertura E2E)
- **Efeito:** Stack de testes unificada em Vitest para todo o projeto (backend unit/integration + componentes React); adicionar `@testing-library/react` como dependência de desenvolvimento no `package.json` de `novatech-assistant`

---

### gap-documentation-forms — Documentação adicional além de ADRs e skills
- **O que era:** OpenAPI/Swagger, Postman collections e Storybook não adotados; decisão pendente
- **Decidido em:** 2026-07-08
- **Decisão:** Não manter documentação adicional além de ADRs (`docs/adr/`) e skills de IA (Foundation→Domain→Artifact)
- **Efeito:** Sem technical skills de documentação no Stage 2; endpoints Azure Functions são documentados pelas specs SDD e pelas skills artifact; componentes React são documentados pelas skills domain/artifact existentes

---

### gap-teams-bot — Escopo do Bot do Teams
- **O que era:** placeholder `src/bot/` e `specs/teams-bot/` sem código ou spec; confiança baixa para incluir como domínio sem confirmação humana
- **Decidido em:** 2026-07-08
- **Decisão:** Incluir como domínio a desenvolver — criar spec e skill específicos para o Teams Bot Framework SDK
- **Efeito:** Bot do Teams adicionado ao `functional-map.md` como domínio de ordem 5, dependente de `assistant-query`
