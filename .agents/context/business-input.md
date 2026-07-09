---
name: business-input
description: Registro do material de negócio fornecido pelo usuário ("projeto de estudos com IA") e índice de proveniência das fontes consultadas na descoberta — README do projeto, configuração Clovis, exercícios do Cenário 3, repositórios de implementação e skill separacao-papeis.
metadata:
  author: clovis-cli
  responsibility: Faithful record of the business material provided by the user and an index of provenance and re-access of that material, organized by source. Stage 2 reopens the original sources from here; it does not classify domains, boundaries, dependencies or confidence level.
---

# Input de Negócio

## Material fornecido pelo usuário

> Texto digitado diretamente pelo usuário no campo de regras de negócio:
>
> **"projeto de estudos com IA"**

Nenhuma URL, caminho de arquivo ou espaço MCP foi citado junto ao texto. Todo o contexto adicional foi obtido pela investigação do diretório de execução.

---

## Índice de fontes consultadas

### Fonte 1 — README do projeto

**Localização:** `C:\Projetos\Source\dgs-ai-first\README.md` (linhas 1–198)

**Proveniência:** Arquivo Markdown no diretório raiz. Contém o contexto completo da trilha de certificação AI First (DGS/DB1), os 3 cenários concluídos com scores, as entregas técnicas por exercício e a estrutura de arquivos.

**Como reabrir:** Leitura direta do arquivo — formato Markdown UTF-8, sem credenciais.

**Trechos relevantes:**
- Linhas 1–8: identificação do projeto (`dgs-ai-first`), papel (Desenvolvedor), participante (`helder.santos@db1.com.br`)
- Linhas 9–77: Cenário 1 — análise de viabilidade, prompt engineering e pipeline RAG (TypeScript + ChromaDB + @xenova/transformers, score 3.0/3.0)
- Linhas 118–144: Cenário 2 — MCP servers, SDD (query endpoint QE-01), skills Foundation→Domain→Artifact (Azure Functions v4 + Zod + pino, 7 testes)
- Linhas 160–197: Cenário 3 — structured output + guardrails, revisão crítica de código gerado por IA (23 testes passando, `tsc` strict exit 0)

---

### Fonte 2 — Configuração do Clovis CLI

**Localização:** `C:\Projetos\Source\dgs-ai-first\.clovis\cli-state.json` (linhas 1–12)

**Proveniência:** Arquivo JSON de estado gerado pelo wizard interativo do Clovis CLI ao configurar o projeto. Define o tipo de sistema, modo de trabalho, escopo e o input de negócio original.

**Como reabrir:** Leitura direta do arquivo JSON, sem credenciais.

**Campos relevantes:**
- `systemType: "frontend"` — tipo de sistema configurado pelo usuário
- `workMode: "greenfield"` — modo de trabalho
- `scope.type: "whole_project"` — escopo completo do projeto
- `businessInput: "projeto de estudos com IA"` — input original preservado

---

### Fonte 3 — Exercícios do Cenário 3

**Localização:** `C:\Projetos\Source\dgs-ai-first\.docs\cenario3\cenario-3-exercicios-fase-governanca.md` (linhas 1–460)

**Proveniência:** Documento de exercícios da fase de Governança e Validação da trilha. Descreve o estado do assistente NovaTech em pré-go-live, os exercícios por papel e os critérios de avaliação para cada role.

**Como reabrir:** Leitura direta do arquivo Markdown, sem credenciais.

**Trechos relevantes:**
- Linhas 20–55: estado do assistente — pipeline RAG funcional, bot Teams em staging, 5 atendentes-piloto, 12% respostas incorretas em testes internos
- Linhas 190–230: Exercício 3.1 do Desenvolvedor — structured output (Zod), 2 guardrails determinísticos, código em `src/services/response-validator.ts`
- Linhas 226–288: Exercício 3.2 do Desenvolvedor — revisão crítica do módulo de feedback gerado por Copilot, reescrita seguindo AGENTS.md

---

### Fonte 4 — Repositório NovaTech Assistant (implementação principal)

**Localização:** `C:\Projetos\Source\dgs-ai-first\resultados\cenario2\novatech-assistant\` (diretório completo)

**Proveniência:** Repositório Git de trabalho criado no Cenário 2 (Anexo D starter), continuado no Cenário 3 (branch `feature/cenario3-dev`). Contém o código TypeScript implementado, specs SDD, skills de IA e configuração MCP.

**Como reabrir:** Navegação direta no diretório. Repositório Git local sem credenciais adicionais.

**Arquivos-chave e sua localização:**

| Arquivo | Conteúdo |
|---------|----------|
| `src/functions/query/handler.ts` | Handler do query endpoint (Azure Functions v4) |
| `src/functions/query/validator.ts` | Validação Zod do request de consulta |
| `src/functions/query/response-builder.ts` | Construção da resposta com citação de fonte |
| `src/services/response-validator.ts` | Schema Zod strict + 2 guardrails determinísticos |
| `src/functions/feedback/handler.ts` | Handler do feedback (pino, sem PII, 201) |
| `src/functions/feedback/repository.ts` | Singleton Cosmos DB para persistência |
| `src/functions/feedback/validator.ts` | Validação Zod do payload de feedback |
| `src/functions/feedback/index.ts` | Registro Azure Functions (`authLevel: "function"`) |
| `src/shared/logger.ts` | Instância pino compartilhada |
| `src/web/` | Placeholder vazio — Painel Web não iniciado |
| `src/bot/` | Placeholder vazio — Bot do Teams não iniciado |
| `src/pipeline/` | Placeholder vazio — pipeline de ingestão de produção |
| `specs/query-endpoint/tasks.md` | 10 tarefas SDD do query endpoint |
| `specs/feedback-api/` | Spec placeholder para a API de feedback |
| `specs/painel-web/` | Spec placeholder para o frontend |
| `specs/pipeline-ingestao/` | Spec placeholder para a ingestão de produção |
| `specs/teams-bot/` | Spec placeholder para o bot do Teams |
| `skills/foundation/typescript-conventions.md` | Convenções TypeScript (DO/DON'T) |
| `skills/domain/react-components.md` | Skill de domínio para componentes React |
| `skills/artifact/create-react-card.md` | Skill artifact para criação de cards React |
| `skills/artifact/create-rag-endpoint.md` | Skill artifact para endpoints RAG |
| `docs/adr/` | Diretório de Architecture Decision Records (adotado) |
| `.mcp/mcp.json` | Configuração MCP com 5 servidores (least-privilege) |
| `AGENTS.md` | Constituição do projeto (template com seções TODO) |
| `tests/unit/response-validator.test.ts` | 10 testes do response-validator |
| `tests/integration/query-endpoint.test.ts` | 7 testes de integração do query endpoint |
| `tests/integration/feedback-endpoint.test.ts` | 6 testes do feedback (PII ausente verificado) |
| `vitest.config.ts` | Configuração do Vitest |
| `tsconfig.json` | TypeScript strict mode |
| `package.json` | Dependências: Azure Functions, Cosmos, Zod 3.23, pino 9, Vitest 2 |

---

### Fonte 5 — Repositório RAG Cenário 1 (protótipo)

**Localização:** `C:\Projetos\Source\dgs-ai-first\resultados\cenario1\novatech-rag\` (diretório completo)

**Proveniência:** Protótipo do pipeline RAG criado no Cenário 1. TypeScript + ChromaDB + @xenova/transformers. Serve como referência para o domínio de Ingestão de Documentos.

**Como reabrir:** Navegação direta. Execução requer `chroma run` (Python 3.12+) e `npm install`.

**Arquivos relevantes:**
- `src/types.ts` — `DocMetadata`, `RetrievedChunk` (tipos do pipeline)
- `src/chunker.ts` — estratégia de chunking semântico por seção Markdown com overlap 10–15%
- `src/embedder.ts` — embedding com `all-MiniLM-L6-v2` (384 dimensões)
- `src/ingest.ts` — ingestão de 37 chunks de 5 documentos NovaTech
- `src/query.ts` — busca semântica + `deduplicateByVersion()` para conflito PROC-042 v1/v2

---

### Fonte 6 — Skill `separacao-papeis`

**Localização:** `C:\Projetos\Source\dgs-ai-first\.claude\skills\separacao-papeis\SKILL.md` (linhas 1–113)

**Proveniência:** Skill Claude Code criada para o projeto, armazenada em `.claude/skills/`. Filtra automaticamente conteúdo de exercícios por papel (Desenvolvedor, Tech Lead, QA, etc.).

**Como reabrir:** Leitura direta do arquivo Markdown, sem credenciais.

**Relevância:** Evidencia que o projeto já mantém skills de IA no diretório `.claude/skills/` como prática estabelecida — complementar às skills em `resultados/cenario2/novatech-assistant/skills/`.
