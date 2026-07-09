# Tasks: Ingestão de Documentos

- [x] **T1. Corpus documental e chunker semântico com proteção de tabelas**
  - Criar o diretório `docs/novatech/` em `resultados/cenario2/novatech-assistant/` e adicionar os 5 documentos Markdown do corpus NovaTech (POL-001, PROC-042 v1, PROC-042 v2, SLA-2024, FAQ-Atendimento) com conteúdo fiel ao protótipo de cenário 1.
  - **Pré-requisito nomeado (executar antes de implementar):** adicionar `tsx ^4.x` em `devDependencies` do `package.json`.
  - Criar `src/pipeline/types.ts` com as três interfaces do modelo de dados: `DocMetadata`, `RawChunk` e `RetrievedChunk`, conforme `data-model.md`.
  - Implementar `src/pipeline/chunker.ts`: função `chunkMarkdown()` com quebra semântica em cabeçalhos `##` e `###`, descarte de chunks com menos de 30 caracteres após trim, splitter de fallback com overlap de 120 caracteres e funções `protectTables()`/`restoreTables()` que garantem que nenhum corte ocorra no interior de uma tabela Markdown.
  - Criar `tests/unit/chunker.test.ts` cobrindo os casos de teste: TC-5 (chunks respeitam hierarquia de seções), TC-6 (descarte de chunks curtos), TC-7 (subdivisão com overlap), TC-8 (subsection vazia na ausência de `###`), TC-9 (proteção de tabela no splitter de fallback) e TC-10 (fallback sem tabelas preserva overlap normal).

- [x] **T2. Extrator com funções puras de enriquecimento**
  - Implementar `src/pipeline/extractor.ts` contendo:
    - Registro canônico `CORPUS_REGISTRY` dos 5 documentos, conforme `data-model.md`.
    - Função de leitura que varre `docs/novatech/`, filtra apenas os arquivos registrados no corpus e retorna o conteúdo junto com os metadados de proveniência.
    - Função pura `buildChunkId()` que compõe o identificador `{docId}-v{version}-chunk{N}`.
    - Função pura `buildContextualHeader()` que compõe o cabeçalho `[{docId} v{version} | {section}]` (sem subsection) ou `[{docId} v{version} | {section} — {subsection}]` (com subsection).
  - Criar `tests/unit/extractor.test.ts` cobrindo os casos de teste: TC-13 (formato do identificador único) e TC-14 (cabeçalho contextual com e sem subsection).

- [x] **T3. Embedder, indexador e orquestrador do pipeline**
  - **Pré-requisitos nomeados (executar antes de implementar):**
    - Adicionar `@azure/openai ^2.x` em `dependencies` do `package.json`.
    - Adicionar `@azure/search-documents ^12.x` em `dependencies` do `package.json`.
  - Estender `src/shared/config.ts` com `azureSearchConfig` (`AZURE_SEARCH_ENDPOINT`, `AZURE_SEARCH_KEY`) e `azureOpenAIConfig` (`AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY`), usando o padrão `requireEnv()` já presente no arquivo.
  - Implementar `src/pipeline/embedder.ts`: cliente singleton Azure OpenAI para o deployment `text-embedding-3-small` (1.536 dimensões); função `embed(text: string): Promise<number[]>`.
  - Implementar `src/pipeline/indexer.ts`: cliente singleton Azure AI Search; criação ou atualização do esquema do índice `novatech-docs` com o perfil vetorial coseno conforme `data-model.md`; função `uploadChunks()` com semântica `mergeOrUpload` (upsert por `id`).
  - Implementar `src/pipeline/ingest.ts`: orquestrador que executa as 5 etapas em ordem estrita (extração → chunking → enriquecimento → embedding → indexação); logging por documento e total acumulado exclusivamente via pino; saída com exit code ≠ 0 em caso de falha; sem nenhum `console.log`.
  - Registrar o script `"ingest": "tsx src/pipeline/ingest.ts"` em `package.json`.
  - Casos de teste habilitados para validação manual após a implementação deste task: TC-1 a TC-4 (execução do pipeline e tratamento de erros), TC-11, TC-12 (metadados e flag `isInformal`), TC-15 (perfil coseno) e TC-16 a TC-18 (coexistência das versões do PROC-042).
