# Plan: Ingestão de Documentos

## Stack e estrutura

Backend TypeScript ESM (`"type": "module"`, Node.js v22) seguindo as convenções de `AGENTS.md`. O módulo de ingestão vive integralmente em `src/pipeline/` dentro de `resultados/cenario2/novatech-assistant/`, aproveitando os 4 arquivos placeholder já presentes. Dois novos arquivos são adicionados ao módulo: `types.ts` e `ingest.ts`.

Os 5 documentos Markdown do corpus são adicionados ao diretório `docs/novatech/` na raiz de `novatech-assistant/`.

**Novas dependências** não presentes no `package.json` atual:

| Pacote | Tipo | Versão | Motivo |
|--------|------|--------|--------|
| `@azure/search-documents` | produção | `^12.x` | SDK oficial Azure AI Search (v3+ — `AGENTS.md`) |
| `@azure/openai` | produção | `^2.x` | SDK oficial Azure OpenAI — embeddings text-embedding-3-small |
| `tsx` | devDependency | `^4.x` | Executor do script `npm run ingest` sem build intermediário |

Proveniência de cada decisão em [`research.md`](./research.md).

## Decisões técnicas

- **Azure AI Search SDK (`@azure/search-documents` v12)**: SDK v3+ declarado sem reserva em `AGENTS.md`. Detalhes em `research.md`.
- **Azure OpenAI SDK (`@azure/openai` v2)**: SDK oficial Microsoft para o endpoint `text-embedding-3-small`; consistente com o stack Azure-first do projeto. Detalhes em `research.md`.
- **`tsx` como executor do script de ingestão**: `npm run ingest` → `tsx src/pipeline/ingest.ts`; mesma abordagem do protótipo de cenário 1. Detalhes em `research.md`.
- **Pipeline como script Node, não Azure Function**: a skill define o domínio como "offline e batch — executado antes de qualquer consulta; não existe componente de ingestão em tempo de requisição". O entrypoint `ingest.ts` é um script Node direto, não exporta handlers `@azure/functions`.
- **Semântica upsert (mergeOrUpload)**: as re-execuções do pipeline são idempotentes — os chunks são atualizados pelo identificador, sem duplicar documentos no índice.
- **Proteção de tabelas Markdown**: `protectTables()` substitui blocos de tabela por tokens antes do splitter de fallback; `restoreTables()` restaura depois. Sem essa proteção, o corte por posição de caractere fragmenta linhas de tabela — viola a Restrição 7 da skill.
- **Singleton de clientes Azure**: padrão `let cachedClient` com lazy-init, idêntico ao de `src/functions/feedback/repository.ts`. Os clientes de `AzureSearchIndexerClient` e `AzureKeyCredential` são instanciados uma vez por processo.
- **Configuração de ambiente**: variáveis `AZURE_SEARCH_ENDPOINT`, `AZURE_SEARCH_KEY`, `AZURE_OPENAI_ENDPOINT` e `AZURE_OPENAI_KEY` lidas via `requireEnv()` seguindo o padrão de `src/shared/config.ts`; falha imediata no startup se ausentes.
- **Logging**: exclusivamente pino — sem nenhum `console.log` (restrição global do projeto; o protótipo de cenário 1 viola essa restrição e não deve ser copiado).

## Modelo de dados

Interfaces TypeScript (`DocMetadata`, `RawChunk`, `RetrievedChunk`) e esquema do índice Azure AI Search (campos, tipos Edm, flags filtrável/pesquisável, perfil vetorial coseno).

Detalhes em [`data-model.md`](./data-model.md).

## Contratos externos

Não aplicável — este domínio não expõe endpoint HTTP nem emite eventos formalizados. O contrato de consumo pelo domínio `assistant-query` é o esquema do índice Azure AI Search (campos filtráveis, dimensão do vetor 1.536, métrica coseno), descrito em `data-model.md`.

Arquivos em `contracts/` não são gerados: **dispensado** — o esquema do índice já está em `data-model.md`; não há API REST nem eventos assíncronos publicados por este domínio.

## Interface

Não aplicável — domínio puramente batch, sem UI. Arquivo `ui/` não gerado: **dispensado**.

## Estratégia de testes

| Nível | Escopo | Infra necessária | Observação |
|-------|--------|-----------------|------------|
| **Unitário** | `chunker.ts` — chunking semântico, descarte < 30 chars, overlap de 120 chars, `protectTables()` com fixture estática | Vitest (já instalado) — sem credenciais Azure | Incluído nas tarefas de implementação do chunker |
| **Integração** | Pipeline completo → Azure AI Search real | Credenciais Azure obrigatórias | Fora do escopo automatizado desta spec; validação via `npm run ingest` em ambiente configurado |
| **E2E** | — | — | Fora de escopo (sem Playwright — decisão humana 2026-07-08) |

Infra nova introduzida por esta spec: nenhuma — Vitest já está instalado e configurado em `vitest.config.ts`.

Os módulos `embedder.ts` e `indexer.ts` dependem de credenciais Azure e não recebem testes unitários automáticos nesta spec; sua cobertura ocorre na validação manual do pipeline.

## Artefatos opcionais

| Artefato | Decisão |
|----------|---------|
| `data-model.md` | **Gerado** — esquema do índice Azure AI Search (campos Edm, perfil vetorial, flags) não cabe em seção curta e é referência obrigatória para o domínio `assistant-query`. |
| `research.md` | **Gerado** — três decisões de dependência externas ao código atual (`@azure/search-documents`, `@azure/openai`, `tsx`) requerem rastreabilidade de confirmação. |
| `contracts/` | **Dispensado** — sem API REST nem eventos; o contrato de consumo está em `data-model.md`. |
| `ui/` | **Dispensado** — domínio batch sem interface. |

## Impacto na documentação autoritativa

Sem impacto. A skill `.agents/skills/document-ingestion/SKILL.md` já documenta o comportamento-alvo com exatidão; a implementação segue a skill sem deriva intencional. Nenhuma tarefa de atualização de documentação é gerada.
