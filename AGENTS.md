# AGENTS.md — dgs-ai-first

> Constituição do repositório. Todo agente de IA lê este arquivo antes de qualquer tarefa.
> Fonte canônica única — não duplicar convenções em outros arquivos.

---

## Visão geral

**dgs-ai-first** é o repositório de exercícios práticos da **Trilha de Certificação AI First** (Engenharia de Software Agêntica, DGS / DB1 Global Software).

O sistema em construção é o **Assistente NovaTech**: IA conversacional para atendentes de uma empresa fictícia de logística que responde perguntas operacionais com base em documentos indexados (POL-001, PROC-042, SLA-2024, FAQ-atendimento).

**Arquitetura do sistema:**

- Backend serverless: Azure Functions v4 (TypeScript ESM)
- Persistência de feedback: Azure Cosmos DB
- Busca semântica: Azure AI Search (pipeline RAG)
- Frontend: Painel Web em React
- Canal alternativo: Bot Microsoft Teams (`botbuilder`)

Os cenários 1–3 da certificação estão concluídos e avaliados. O repositório de trabalho principal é `resultados/cenario2/novatech-assistant/` (branch `feature/cenario3-dev`); Painel Web e Bot do Teams estão planejados e ainda a implementar.

---

## Stack e tecnologias relevantes

| Camada | Tecnologia | Versão |
|--------|-----------|--------|
| Linguagem | TypeScript strict | 5.x |
| Runtime | Node.js ESM | v22 |
| Backend | Azure Functions | v4 (`@azure/functions` 4.x) |
| Persistência | Azure Cosmos DB | `@azure/cosmos` 4.x |
| Busca semântica | Azure AI Search | SDK v3+ |
| Validação | Zod | 3.23+ |
| Logging | pino | 9.x |
| Testes (backend) | Vitest | 2.x |
| Frontend | React + TanStack Query | — |
| Testes (React) | Vitest + React Testing Library | — |
| Bot | Teams Bot Framework SDK (`botbuilder`) | — |
| MCP servers | 5 servidores, least-privilege | — |
| Protótipo RAG | ChromaDB + @xenova/transformers | cenário 1 apenas |

---

## Estrutura do repositório

```
dgs-ai-first/
├── .agents/                         ← artefatos Clovis CLI (ver seção abaixo)
│   ├── context/                     ← discovery-answers.md, business-input.md
│   ├── maps/                        ← functional-map.md
│   └── skills/                      ← skills de negócio e técnicas (carregadas por demanda)
├── .docs/                           ← enunciados dos exercícios (cenário1–3)
├── resultados/
│   ├── cenario1/novatech-rag/       ← protótipo RAG (ChromaDB + @xenova/transformers)
│   ├── cenario2/
│   │   └── novatech-assistant/      ← repositório de trabalho principal
│   │       ├── src/
│   │       │   ├── functions/       ← handlers Azure Functions (query/, feedback/)
│   │       │   ├── services/        ← response-validator.ts (schema Zod + guardrails)
│   │       │   ├── shared/          ← logger.ts (pino) e utilitários compartilhados
│   │       │   ├── pipeline/        ← ingestão de documentos (placeholder)
│   │       │   ├── web/             ← Painel Web React (placeholder)
│   │       │   └── bot/             ← Bot do Teams (placeholder)
│   │       ├── skills/              ← skills do exercício 2.3 (foundation/domain/artifact)
│   │       ├── specs/               ← specs SDD por domínio
│   │       ├── docs/adr/            ← Architecture Decision Records
│   │       ├── tests/               ← unit/ e integration/ (Vitest)
│   │       ├── .mcp/                ← mcp.example.json → mcp.json (não versionar mcp.json)
│   │       ├── .github/workflows/   ← ci.yml e cd.yml (GitHub Actions)
│   │       ├── package.json
│   │       ├── tsconfig.json
│   │       └── vitest.config.ts
│   └── cenario3/                    ← entregáveis do Cenário 3
└── README.md
```

---

## Convenções arquiteturais

### TypeScript e módulos

- `strict: true` obrigatório em todos os `tsconfig.json`; não desativar flags de strict sem ADR registrada.
- `as any` proibido sem validação Zod precedendo o cast.
- Imports estáticos no topo do arquivo; `require()` dinâmico proibido.
- Módulo ESM (`"type": "module"` no `package.json`).

### Validação

- Zod para toda validação de input e output estruturado.
- Schema de resposta do assistente com `.strict()` — campos extras são rejeitados antes dos guardrails.

### Logging

- `pino` para todo logging estruturado; `console.log` proibido.
- **Nunca logar PII** — `attendantEmail` e dados pessoais equivalentes são explicitamente excluídos dos logs; ausência verificada por testes de integração.

### Segurança e infraestrutura

- `authLevel: "function"` obrigatório para todos os endpoints sensíveis no Azure Functions.
- Clientes de infraestrutura (Cosmos DB, Azure AI Search) instanciados como **singletons**.
- MCP servers configurados com least-privilege (5 servidores); copiar `.mcp/mcp.example.json` → `.mcp/mcp.json` para configurar localmente — `mcp.json` não é versionado.

### RAG e respostas do assistente

- Context budget: **5–12 chunks por query** — derivado do efeito *lost in the middle* (ADR-0002); não aumentar sem nova ADR.
- `source_document` e `confidence_score` são **obrigatórios** em toda resposta; respostas sem `source_document` são rejeitadas pelo `response-validator.ts` e substituídas por mensagem padrão segura, com motivo registrado via pino.
- Deduplicação de versão de documentos feita na camada de dados (`deduplicateByVersion()`), nunca no prompt.
- Guardrail obrigatório: respostas que afirmem elegibilidade de "carga perigosa" para devolução são bloqueadas e substituídas por negativa padrão (POL-001 §3.2).

### Frontend (Painel Web)

- TanStack Query é a **única** fonte de verdade para dados assíncronos; sem Zustand, Redux Toolkit ou Context API para estado global.
- Testes de componentes com Vitest + React Testing Library; sem cobertura E2E (sem Playwright) — decisão humana 2026-07-08.
- Exibir `source_document` e `confidence_score` junto a cada resposta; feedback inline consumindo o endpoint de feedback.
- Idioma da interface: **português brasileiro**.

### Documentação e decisões

- Decisões arquiteturais registradas em ADRs no diretório `docs/adr/` do repositório de trabalho.
- Não manter OpenAPI/Swagger, Postman collections nem Storybook — decisão humana 2026-07-08.

---

## Restrições globais

| Restrição | Evidência |
|-----------|-----------|
| TypeScript strict obrigatório | `tsconfig.json` em `novatech-rag/` e `novatech-assistant/` |
| Zod para toda validação — `as any` proibido | `src/functions/*/validator.ts`, `src/services/response-validator.ts` |
| pino sem PII — `console.log` proibido | `src/shared/logger.ts`; 6 testes de integração verificam ausência de PII |
| `authLevel: "function"` para endpoints sensíveis | `src/functions/feedback/index.ts` |
| Imports estáticos — `require()` dinâmico proibido | Reescrita do módulo de feedback (exercício 3.2) |
| Sem cobertura E2E (Playwright) | Decisão humana 2026-07-08 |

---

## Comandos essenciais

> Executar a partir de `resultados/cenario2/novatech-assistant/`:

```bash
npm install           # instalar dependências
npm run typecheck     # tsc --noEmit (strict); deve retornar exit 0
npm test              # vitest run — 23 testes (7 query + 10 validator + 6 feedback)
npm run lint          # eslint
npm run build         # compilar para dist/
```

> Protótipo RAG (cenário 1) — executar a partir de `resultados/cenario1/novatech-rag/`:

```bash
pip install chromadb
chroma run --path ./chroma_db --port 8000   # em terminal separado
npm install
npm run ingest    # indexa 5 documentos NovaTech (37 chunks)
npm run query     # executa testes de recuperação semântica
```

---

## Estrutura `.agents/`

`.agents/` é o repositório de artefatos do Clovis CLI para este projeto. **Não modificar manualmente** — é atualizado exclusivamente pelo Clovis CLI.

| Subpasta | Conteúdo e papel |
|----------|-----------------|
| `.agents/context/` | `discovery-answers.md` — restrições validadas, decisões cross-cutting e log de decisões humanas. `business-input.md` — material de negócio original e índice de fontes consultadas. |
| `.agents/maps/` | `functional-map.md` — 6 domínios (Ingestão, Consulta, Guardrails, Feedback, Painel Web, Bot do Teams), dependências e ordem de implementação sugerida. |
| `.agents/skills/` | Skills de **negócio** (regras e processos dos domínios NovaTech) e **técnicas** transversais, carregadas por demanda — o frontmatter `description` de cada skill direciona o carregamento pelo agente. |

### Fonte de verdade de domínio

**As skills em `.agents/skills/` são a documentação autoritativa dos domínios do Assistente NovaTech.**
Antes de implementar qualquer regra de negócio, leia as skills relevantes em `.agents/skills/`.
Ao introduzir mudanças em um domínio, mantenha as skills correspondentes atualizadas.
