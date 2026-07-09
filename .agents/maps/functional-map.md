---
name: functional-map
description: Mapa de domínios funcionais do Assistente NovaTech (dgs-ai-first): 6 contextos delimitados — Ingestão de Documentos (médio), Consulta ao Assistente (alto), Guardrails e Validação (alto), Feedback de Atendentes (alto), Painel Web (médio, TanStack Query + Vitest+RTL) e Bot do Teams (médio, incluído por decisão humana). Todos os gaps resolvidos. Ordem de implementação sugerida incluída.
metadata:
  author: clovis-cli
  responsibility: Map of identification of the business domains (bounded contexts), their boundaries, dependencies and suggested implementation order. Index of domains for skill generation and the spec-driven flow; it does not detail business rules nor duplicate the cross-cutting decisions, which live in the discovery-answers.md.
---

# Mapa Funcional — Assistente NovaTech

## Domínios identificados

---

### 1. Ingestão de Documentos

**Objetivo de negócio:** Processar os documentos da NovaTech (POL-001, PROC-042 v1 e v2, SLA-2024, FAQ-atendimento e outros), dividir em chunks semânticos e indexá-los no Azure AI Search para recuperação eficiente pelo pipeline de RAG.

**Evidência no código:**
- Protótipo funcional: `resultados/cenario1/novatech-rag/src/` — `chunker.ts`, `embedder.ts`, `ingest.ts`, `query.ts` (ChromaDB + @xenova/transformers, 37 chunks de 5 documentos, testes reais documentados)
- Placeholder de produção: `resultados/cenario2/novatech-assistant/src/pipeline/` (vazio)
- Spec placeholder: `resultados/cenario2/novatech-assistant/specs/pipeline-ingestao/` (vazio)

**Dependências:** nenhuma

**Dependências externas relevantes:** `@xenova/transformers` (protótipo — não usar na produção), Azure AI Search (produção), Azure Blob Storage (fonte potencial dos documentos)

**Regras inferidas:**
- PROC-042 v1 e v2 coexistem na base — deduplicação por versão obrigatória na camada de dados (não no prompt); implementada como `deduplicateByVersion()` em `query.ts` do protótipo
- Tabelas Markdown não devem ser cortadas no meio de linhas pelo splitter de fallback; proposta `protectTables()` documentada no README (não implementada)

**Confiança:** médio — protótipo completo com ChromaDB; versão de produção com Azure AI Search é apenas placeholder

---

### 2. Consulta ao Assistente

**Objetivo de negócio:** Receber perguntas de atendentes via HTTP POST, recuperar os chunks mais relevantes do índice de documentos, construir um prompt contextualizado e retornar uma resposta estruturada com citação de fonte e score de confiança.

**Evidência no código:**
- Implementado: `resultados/cenario2/novatech-assistant/src/functions/query/` — `handler.ts`, `validator.ts`, `response-builder.ts`, `index.ts`
- Spec SDD concluída: `resultados/cenario2/novatech-assistant/specs/query-endpoint/tasks.md` (10 tarefas atômicas; QE-01 implementada e testada)
- Skill artifact: `resultados/cenario2/novatech-assistant/skills/artifact/create-rag-endpoint.md`
- Testes de integração: `tests/integration/query-endpoint.test.ts` (7 testes passando)

**Dependências:** document-ingestion (depende do índice de documentos disponível no Azure AI Search)

**Dependências externas relevantes:** Azure Functions v4, Azure AI Search, Azure OpenAI (ou Claude API para geração), Zod

**Regras inferidas:** Respostas DEVEM incluir `source_document` e `confidence_score` (campos obrigatórios do structured output). Context budget: 5–12 chunks por query, derivado do efeito *lost in the middle* (ADR-0002, cenário 1).

**Confiança:** alto — implementado com 7 testes de integração passando

---

### 3. Guardrails e Validação de Respostas

**Objetivo de negócio:** Garantir que as respostas do assistente sigam o formato estruturado obrigatório (Zod strict) e respeitem as políticas da NovaTech, aplicando verificações determinísticas que complementam o comportamento probabilístico do prompt.

**Evidência no código:**
- Implementado: `resultados/cenario2/novatech-assistant/src/services/response-validator.ts` — schema Zod `.strict()` para `{ answer, source_document, confidence_score }` + 2 guardrails determinísticos
- Testes unitários: `tests/unit/response-validator.test.ts` (10 testes passando)
- Referência de negócio: POL-001 §3.2 — cargas perigosas (classes 1–6 ANTT) não elegíveis para devolução pelo processo padrão

**Dependências:** assistant-query

**Dependências externas relevantes:** Zod 3.23+

**Regras inferidas:**
- Guardrail 1: toda resposta DEVE ter `source_document` preenchido — se ausente, resposta rejeitada e substituída por mensagem padrão segura; motivo registrado em log via pino
- Guardrail 2: respostas que mencionam "carga perigosa" + "devolução" afirmando elegibilidade são bloqueadas e substituídas por negativa padrão
- Schema com `.strict()` — campos extras não permitidos, rejeitados antes da aplicação dos guardrails

**Confiança:** alto — implementado com 10 testes unitários; regras de negócio rastreáveis à POL-001 §3.2

---

### 4. Feedback de Atendentes

**Objetivo de negócio:** Capturar a avaliação dos atendentes sobre as respostas do assistente (rating, comentário, referência ao queryId), armazenar no Cosmos DB e viabilizar o feedback loop para melhoria contínua do assistente.

**Evidência no código:**
- Implementado: `resultados/cenario2/novatech-assistant/src/functions/feedback/` — `validator.ts`, `repository.ts` (singleton `CosmosClient`), `handler.ts` (pino, sem PII, status 201), `index.ts` (`authLevel: "function"`)
- Testes de integração: `tests/integration/feedback-endpoint.test.ts` (6 testes passando; inclui verificação de que `attendantEmail` não aparece nos logs)
- Spec placeholder: `resultados/cenario2/novatech-assistant/specs/feedback-api/` (vazio — spec não formalizada)

**Dependências:** assistant-query (o payload de feedback referencia `queryId`)

**Dependências externas relevantes:** Azure Functions v4, Azure Cosmos DB, Zod, pino

**Regras inferidas:**
- `attendantEmail` NÃO deve ser logado (dado pessoal — PII); verificado por teste de integração
- `queryId` e `rating` são obrigatórios; `comment` é opcional
- Resposta de sucesso: HTTP 201 (não 200) com body `{ id: string }`

**Confiança:** alto — implementado com 6 testes de integração passando; conformidade de PII verificada por teste

---

### 5. Painel Web

**Objetivo de negócio:** Interface frontend React para os atendentes da NovaTech interagirem com o assistente — enviar perguntas, visualizar respostas com citação de fonte e score de confiança, avaliar respostas inline (feedback) e acessar histórico de interações.

**Evidência no código:**
- Placeholder de código: `resultados/cenario2/novatech-assistant/src/web/` (vazio)
- Spec placeholder: `resultados/cenario2/novatech-assistant/specs/painel-web/` (vazio)
- Skills de IA que indicam stack React planejada: `skills/domain/react-components.md`, `skills/artifact/create-react-card.md`
- System type "frontend" configurado no Clovis (`.clovis/cli-state.json`)

**Dependências:** assistant-query, attendant-feedback

**Dependências externas relevantes:** React, Vite ou Next.js (não especificado — a decidir na spec), **TanStack Query** (data fetching e cache de estado de servidor — decisão humana gap-state-management), **Vitest + React Testing Library** (`@testing-library/react` — decisão humana gap-frontend-testing)

**Regras inferidas:**
- TanStack Query é a única fonte de verdade para dados assíncronos; sem Zustand, Redux ou Context API para estado global
- Testes de componentes com Vitest + React Testing Library (sem cobertura E2E — sem Playwright)
- Exibir `source_document` e `confidence_score` junto a cada resposta (campos obrigatórios do structured output)
- Feedback inline após cada resposta, consumindo o endpoint de feedback
- Idioma da interface: português brasileiro

**Confiança:** médio — domínio claramente planejado (skills + placeholders + systemType "frontend"); sem código implementado

---

### 6. Bot do Teams

**Objetivo de negócio:** Integrar o assistente NovaTech ao Microsoft Teams, permitindo que atendentes enviem perguntas via chat do Teams e recebam respostas sem precisar acessar o Painel Web. Canal alternativo ao frontend web para os atendentes-piloto.

**Evidência no código:**
- Placeholder de código: `resultados/cenario2/novatech-assistant/src/bot/` (vazio)
- Spec placeholder: `resultados/cenario2/novatech-assistant/specs/teams-bot/` (vazio)
- Cenário 3 menciona "5 atendentes-piloto" acessando o assistente via bot do Teams em staging

**Decisão humana:** gap-teams-bot respondido em 2026-07-08 — incluir como domínio a desenvolver, criar spec e skill específicos

**Dependências:** assistant-query

**Dependências externas relevantes:** Teams Bot Framework SDK (`botbuilder`), Azure Bot Service, Azure AD (registro e autenticação do bot), Azure Functions v4 (hosting do webhook)

**Regras inferidas:**
- Consume o endpoint `assistant-query` — não reimplementa lógica de RAG; bot é apenas um canal de entrega
- Respostas bloqueadas pelo `response-validation` (guardrails) devem ser respeitadas — o bot não expõe respostas substituídas como respostas originais
- Idioma das respostas: português brasileiro (consistente com o restante do sistema)

**Confiança:** médio — domínio confirmado por decisão humana; sem código implementado; spec a ser criada no Stage 2

---

## Ordem de implementação sugerida

| Ordem | Domínio | Slug | Justificativa |
|-------|---------|------|--------------|
| 0 | Ingestão de Documentos | document-ingestion | Fundação do pipeline RAG; protótipo existe, versão de produção (Azure AI Search) a construir |
| 1 | Consulta ao Assistente | assistant-query | Core do assistente; parcialmente implementado (QE-01 apenas); depende da ingestão |
| 2 | Guardrails e Validação | response-validation | Qualidade e conformidade das respostas; depende do query endpoint estar funcional |
| 3 | Feedback de Atendentes | attendant-feedback | Coleta de dados para melhoria contínua; depende do query endpoint (referencia queryId) |
| 4 | Painel Web | web-panel | Frontend React a ser construído do zero; depende dos endpoints de consulta e feedback |
| 5 | Bot do Teams | teams-bot | Canal alternativo ao frontend; depende apenas do query endpoint; sem código ou spec existentes |
