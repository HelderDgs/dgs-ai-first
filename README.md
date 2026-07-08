# dgs-ai-first

Repositório de exercícios práticos da **Trilha de Certificação AI First** — Engenharia de Software Agêntica (DGS / DB1 Global Software).

**Papel:** Desenvolvedor | **Participante:** helder.santos@db1.com.br

---

## Cenário 1 — Fase de Entendimento e Contexto

### Resultado da avaliação

> Avaliado em 2026-05-28 usando as skills de correção da trilha (`cenario-1-avaliacao-foundation.md` + `cenario-1-avaliacao-desenvolvedor.md`).

| Exercício | D1 | D2 | D3 | D4 | D5 | Score |
|-----------|:--:|:--:|:--:|:--:|:--:|:-----:|
| 1.1 — Viabilidade técnica com LLM e engenharia de contexto | 3 | 3 | 3 | 3 | 3 | **3.0** |
| 1.2 — Prototipação de prompt com engenharia de contexto | 3 | 3 | 3 | 3 | 3 | **3.0** |
| 1.3 — Pipeline de RAG com ferramentas open-source | 3 | 3 | 3 | 3 | 3 | **3.0** |
| **Média do cenário** | | | | | | **3.0** |

**Classificação: Aprovado com distinção (3.0)**

---

### Exercício 1.1 — Análise de viabilidade técnica

**O que foi entregue:** análise técnica das 4 fontes de dados da NovaTech (PDFs, OCR, Confluence, XLSX) com desafio + impacto + estratégia individualizados; estimativa de tokens com cálculo explícito (~6,2M–6,9M); análise de orçamento de contexto fundamentada no efeito *lost in the middle* (conclusão: 5–12 chunks por query); estratégia de chunking semântico por seção Markdown com overlap de 10–15% e cabeçalho contextual injetado.

**Pontos destacados pela avaliação:**
- Token estimation com show-of-work (fator ×1,33, range justificado para XLSX)
- Limite de k derivado de *lost in the middle*, não de regra arbitrária, com proposta de validação via `precision@k`
- Iteração com Claude gerou 4 correções verificáveis: range XLSX, metadados de versão no pipeline, delta detection, baseline de avaliação

---

### Exercício 1.2 — Prototipação de prompt

**O que foi entregue:** system prompt v1 com identidade, regras, formato e `{chunks}`; mapeamento estático/dinâmico com estimativa de tokens por parte; 3 perguntas testadas no Claude com respostas reais documentadas; análise crítica das falhas; system prompt v2 com 3 novas regras (GEOGRÁFICO, CÁLCULOS PARCIAIS, CONFLITO DE VERSÕES).

**Pontos destacados pela avaliação:**
- Armadilha do exercício identificada corretamente: "carga perigosa → NÃO elegível" (POL-001, seção 3.2); participante explicou o mecanismo, não apenas obteve a resposta certa
- Falha geográfica de v1 (Manaus sem mapeamento explícito para região Norte) identificada como gap não-óbvio
- V2 verificável: melhoria concreta e rastreável ao teste que motivou cada nova regra

---

### Exercício 1.3 — Pipeline de RAG

**O que foi entregue:** pipeline TypeScript completo com ChromaDB (servidor Python) + @xenova/transformers (`all-MiniLM-L6-v2`); ingestão de 37 chunks de 5 documentos; 5 testes com gabarito executados; 3 problemas reais identificados com propostas de correção em código.

**Stack:** TypeScript · Node.js v22 · ChromaDB 1.4.4 (Python) · @xenova/transformers

**Resultados dos testes (output real de `npm run query`):**

| # | Pergunta | Gabarito top-1 | Doc esperado recuperado |
|---|----------|:--------------:|:-----------------------:|
| 1 | Prazo de devolução | ✅ POL-001 (0.6291) | ✅ top-1 |
| 2 | Carga perigosa elegível? | ❌ FAQ domina | ✅ pos.5 (0.4859) |
| 3 | SLA cliente Gold | ✅ SLA-2024 (0.5594) | ✅ top-1 |
| 4 | SLA cliente Platinum | ❌ FAQ domina* | ✅ pos.2 (0.5178) |
| 5 | Frete 600kg Manaus | ❌ empate virtual** | ✅ pos.2 (0.4992) |

> *FAQ item 15 contém a resposta correta ("Platinum não existe"). **Δ score = 0.0002 entre FAQ e PROC-042.

**Problemas identificados:**
1. **Versão conflict PROC-042 v1/v2** — corrigido: `deduplicateByVersion()` em `query.ts`
2. **Tabela Markdown cortada no fallback splitter** — proposta: `protectTables()`/`restoreTables()` em `chunker.ts`
3. **FAQ domina retrieval para linguagem informal** — proposta: reranking com penalidade de 15% para `isInformal`

**Pontos destacados pela avaliação:**
- Deduplicação de versão implementada na camada de dados (não no prompt), com justificativa explícita
- Copilot evidenciado com 5 sessões detalhadas, atribuição linha-a-linha e comentários `// ◆ Copilot:` no código
- Problema 3 (FAQ noise) identificado a partir dos testes reais — não previsto, emergiu da análise crítica dos resultados

---

### Estrutura de entregáveis

```
resultados/cenario1/
├── desenvolvedor.md                    ← análise 1.1, prompts 1.2, docs do pipeline 1.3
├── avaliacao-desenvolvedor.md          ← auto-avaliação com resultados reais dos testes
├── resultado-avaliacao.md              ← avaliação formal com scores D1–D5
└── novatech-rag/
    ├── src/
    │   ├── types.ts
    │   ├── chunker.ts
    │   ├── embedder.ts
    │   ├── ingest.ts
    │   └── query.ts
    ├── package.json
    ├── tsconfig.json
    └── copilot-evidence/
        ├── copilot-chat-log.md         ← 5 sessões de Copilot Chat reconstruídas
        ├── copilot-code-attribution.md ← atribuição linha-a-linha por arquivo
        └── test-run-output.md          ← saída real de npm run ingest + npm run query
```

### Como executar o pipeline

```bash
# 1. Instalar ChromaDB (Python 3.12+)
pip install chromadb

# 2. Subir o servidor ChromaDB
chroma run --path ./resultados/cenario1/novatech-rag/chroma_db --port 8000

# 3. Em outro terminal
cd resultados/cenario1/novatech-rag
npm install
npm run ingest   # indexa os 5 documentos do Anexo A
npm run query    # executa os 5 testes com gabarito
```

---

## Cenário 2 — Fase de Estruturação do Trabalho

> Papel: **Desenvolvedor** — exercícios 2.1 (MCP servers), 2.2 (SDD) e 2.3 (Skills).
> Repositório de trabalho: `resultados/cenario2/novatech-assistant/` (starter do Anexo D, Git local).

### O que foi entregue

| Exercício | Entrega | Evidência real |
|-----------|---------|----------------|
| 2.1 — MCP servers | `.mcp/mcp.json` com least-privilege (2 filesystem: rw de artefatos + ro de fontes), mapeamento e análise de riscos (R1–R4) | Harness `mcp-evidence/mcp-smoke.mjs` dirige os servers via stdio/JSON-RPC: lê doc, recupera chunk POL-001-B (gabarito Anexo B), lê `git_log`; e prova de acesso negado fora do escopo |
| 2.2 — SDD | `plan.md → tasks.md` (10 tasks atômicas); QE-01 implementada (handler + validator Zod, Azure Functions v4, pino) | `tsc --noEmit` strict exit 0 · `vitest` 7/7 |
| 2.3 — Skills | Árvore Foundation→Domain→Artifact + mapeamento criação/consumo por papel; `SKILL.md` de `typescript-conventions` | SKILL.md prescritivo com DO/DON'T e anti-padrões |

### Estrutura de entregáveis

```
resultados/cenario2/
├── desenvolvedor.md                 ← análise 2.1, SDD 2.2, skills 2.3
├── avaliacao-desenvolvedor.md       ← auto-avaliação por critério
└── novatech-assistant/              ← repositório de trabalho (Anexo D)
    ├── .mcp/mcp.json                ← Ex 2.1
    ├── mcp-evidence/                ← Ex 2.1: harness + saída real
    ├── specs/query-endpoint/tasks.md + qe-01-evidence.txt  ← Ex 2.2
    ├── src/functions/query/ + src/shared/logger.ts         ← Ex 2.2 (QE-01)
    ├── tests/integration/query-endpoint.test.ts            ← Ex 2.2
    └── skills/foundation/typescript-conventions.md         ← Ex 2.3
```

### Como reproduzir

```bash
cd resultados/cenario2/novatech-assistant
npm install
pip install mcp-server-git          # fallback do uvx para o git MCP server

node mcp-evidence/mcp-smoke.mjs      # Ex 2.1 — evidência dos MCP servers
npm run typecheck                    # Ex 2.2 — tsc strict (exit 0)
npm test                             # Ex 2.2 — vitest (7 passed)
```

---

## Cenário 3 — Fase de Governança e Validação

> Papel: **Desenvolvedor** — exercícios 3.1 (Harness Engineering) e 3.2 (Revisão Crítica de IA).
> Continua no **mesmo** repositório `resultados/cenario2/novatech-assistant/` (branch `feature/cenario3-dev`);
> a fase reusa os artefatos das fases anteriores. Docs em `.docs/cenario3/`, entregáveis em `resultados/cenario3/`.

### O que foi entregue

| Exercício | Entrega | Evidência real |
|-----------|---------|----------------|
| 3.1 — Structured output + harness de código | Schema Zod `{answer, source_document, confidence_score}` `.strict()` + `response-validator.ts` com 2 guardrails determinísticos (fonte obrigatória; carga perigosa+devolução ⇒ negativa) que bloqueiam e retornam resposta padrão segura | `tsc` strict exit 0 · 10 testes do validator |
| 3.2 — Revisão crítica + reescrita do feedback | Revisão (P1–P8) do módulo gerado por IA + reescrita seguindo AGENTS.md: Zod, pino **sem PII**, imports estáticos, Cosmos singleton, tratamento de erro sem vazar stack, `authLevel` | `tsc` exit 0 · 6 testes feedback; logs comprovam feedback salvo sem e-mail |

Suite completa: **23 testes** (7 query + 10 response-validator + 6 feedback).

### Estrutura de entregáveis

```
resultados/cenario3/
├── desenvolvedor.md              ← análise 3.1 + 3.2
├── avaliacao-desenvolvedor.md    ← auto-avaliação por critério
└── cenario3-evidence.txt         ← saída real de tsc + vitest

resultados/cenario2/novatech-assistant/   (mesmo repo — branch feature/cenario3-dev)
├── src/services/response-validator.ts                              ← Ex 3.1
├── src/functions/feedback/{validator,repository,handler,index}.ts  ← Ex 3.2
├── tests/unit/response-validator.test.ts                           ← Ex 3.1
└── tests/integration/feedback-endpoint.test.ts                     ← Ex 3.2
```

### Como reproduzir

```bash
cd resultados/cenario2/novatech-assistant
npm install
npm run typecheck                    # tsc strict (exit 0)
npm test                             # vitest: 23 passed
```
