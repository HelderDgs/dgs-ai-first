# Spec: Ingestão de Documentos

## Visão geral

Implementação do pipeline batch offline de ingestão de documentos do Assistente NovaTech em produção: chunking semântico por seção Markdown com proteção de tabelas, geração de embeddings via Azure OpenAI text-embedding-3-small e indexação no Azure AI Search com metadados completos de versão.

## Domínio

- Slug: `document-ingestion`
- Skill: [`.agents/skills/document-ingestion/SKILL.md`](../../skills/document-ingestion/SKILL.md)

## Estado atual do código

O diretório `resultados/cenario2/novatech-assistant/src/pipeline/` contém 4 arquivos placeholder vazios (1 linha cada, sem implementação):

- `chunker.ts` — vazio
- `embedder.ts` — vazio
- `extractor.ts` — vazio
- `indexer.ts` — vazio

Não existe `src/pipeline/types.ts` nem `src/pipeline/ingest.ts` na base de produção.
O diretório `docs/novatech/` (corpus de documentos) não existe em `novatech-assistant/`.

O protótipo funcional reside em `resultados/cenario1/novatech-rag/src/` (ChromaDB + `@xenova/transformers`, 37 chunks validados), mas usa dependências proibidas em produção — serve apenas como referência lógica, não como código a migrar diretamente.

## Escopo

**In:**

- Pipeline batch de extração dos 5 documentos Markdown do corpus NovaTech a partir de `docs/novatech/`.
- Chunking semântico por seção Markdown (quebra em `##` e `###`) com descarte de chunks < 30 caracteres.
- Splitter de fallback com overlap de 120 caracteres para chunks > 1.200 caracteres, com proteção de tabelas Markdown (`protectTables()`/`restoreTables()`).
- Enriquecimento de chunks com cabeçalho contextual de proveniência antes do embedding.
- Geração de embeddings via Azure OpenAI text-embedding-3-small (1.536 dimensões).
- Indexação no Azure AI Search com os 8 campos obrigatórios de `DocMetadata` e identificadores únicos no formato `{docId}-v{version}-chunk{chunkIndex}`.
- Coexistência de ambas as versões do PROC-042 (v1.0 e v2.0) no índice — nenhuma substitui a outra.
- Script de entrada `npm run ingest` que executa o pipeline em ordem estrita e registra progresso via pino.

**Out:**

- Recuperação semântica de chunks em tempo de requisição — domínio `assistant-query`.
- Deduplicação de versões do PROC-042 na camada de resposta — domínio `assistant-query` (`deduplicateByVersion()`).
- Endpoint HTTP para consultas — domínio `assistant-query`.
- Guardrails e validação de respostas — domínio `response-validation`.
- Armazenamento de feedback — domínio `attendant-feedback`.
- Interface web para atendentes — domínio `web-panel`.

## Boundary de domínio

**O que esta spec implementa:**

- Tipos `DocMetadata`, `RawChunk`, `RetrievedChunk` → `src/pipeline/types.ts`
- Módulo `src/pipeline/extractor.ts` — leitura dos arquivos `.md` de `docs/novatech/` segundo o registro canônico dos 5 documentos
- Módulo `src/pipeline/chunker.ts` — chunking semântico com `protectTables()`/`restoreTables()` e splitter de fallback
- Módulo `src/pipeline/embedder.ts` — cliente singleton Azure OpenAI (text-embedding-3-small, 1.536 dims), sem `@xenova/transformers`
- Módulo `src/pipeline/indexer.ts` — cliente singleton Azure AI Search, indexação com similaridade coseno
- Orquestrador `src/pipeline/ingest.ts` — executa as 5 etapas do pipeline em ordem estrita (extração → chunking → enriquecimento → embedding → indexação)
- Diretório `docs/novatech/` com os 5 arquivos Markdown do corpus NovaTech
- Testes unitários do chunker (chunks semânticos, descarte, proteção de tabelas, overlap)
- Script npm `ingest` registrado em `package.json`

**Pertence a outros domínios (cross-domain, não vira tarefa aqui):**

- Função `deduplicateByVersion()` → domínio `assistant-query`
- Endpoint `POST /query` → domínio `assistant-query`
- Schema Zod de resposta e guardrails → domínio `response-validation`
- Endpoint `POST /feedback` → domínio `attendant-feedback`

## User stories

1. Como desenvolvedor da NovaTech, quero executar `npm run ingest` a partir de `novatech-assistant/`, para popular o índice do Azure AI Search com os 37 chunks dos 5 documentos do corpus de forma reproduzível.

2. Como desenvolvedor da NovaTech, quero que o chunker respeite a estrutura semântica dos documentos Markdown (cabeçalhos `##` e `###`), para que cada chunk corresponda a uma seção coerente de negócio e o cabeçalho contextual de proveniência seja preciso.

3. Como desenvolvedor da NovaTech, quero que o splitter de fallback nunca corte o interior de uma tabela Markdown, para preservar a integridade dos dados tabulares dos documentos SLA-2024 e PROC-042.

4. Como desenvolvedor da NovaTech, quero que todos os chunks sejam indexados com os 8 campos obrigatórios de `DocMetadata` e identificadores únicos determinísticos, para que o domínio de consulta possa filtrar por `docId`, `version`, `isInformal` e outros campos sem ambiguidade.

5. Como desenvolvedor da NovaTech, quero que ambas as versões do PROC-042 (v1.0 e v2.0) permaneçam indexadas com identificadores distintos, para que a deduplicação de versões possa ocorrer corretamente na camada de recuperação do domínio de consulta.

## Critérios de aceitação

**Story 1 — Execução do pipeline:**

- Dado que `AZURE_SEARCH_ENDPOINT`, `AZURE_SEARCH_KEY`, `AZURE_OPENAI_ENDPOINT` e `AZURE_OPENAI_KEY` estejam configurados, quando `npm run ingest` for executado, então o processo termina com exit code 0 e o log pino registra o total de chunks indexados por documento e o total acumulado.
- Dado uma falha de autenticação no Azure AI Search, quando `npm run ingest` for executado, então o processo termina com exit code ≠ 0 e o erro é registrado via pino — sem nenhum `console.log`.
- O pipeline executa as etapas em ordem estrita: extração → chunking → enriquecimento → embedding → indexação; não há ingestão parcial silenciosa.

**Story 2 — Chunking semântico:**

- Dado qualquer documento do corpus, quando processado pelo chunker, então cada chunk pertence a exatamente um contexto `section` (cabeçalho `##`) e opcionalmente a um `subsection` (cabeçalho `###`).
- Chunks com texto < 30 caracteres após trim são descartados e não chegam ao indexador.
- Chunks com texto > 1.200 caracteres são subdivididos com overlap de 120 caracteres; cada sub-chunk mantém os valores de `section` e `subsection` do chunk original.

**Story 3 — Proteção de tabelas Markdown:**

- Dado um chunk que excede 1.200 caracteres e contém uma ou mais tabelas Markdown, quando o splitter de fallback (`protectTables()`/`restoreTables()`) é aplicado, então nenhum corte ocorre no interior de uma linha de tabela — cada sub-chunk que contenha uma tabela a recebe íntegra.
- A proteção é verificável por teste unitário com fixture de texto que contenha tabela Markdown embutida e comprimento superior a `CHUNK_MAX_CHARS`.

**Story 4 — Metadados obrigatórios e identificadores:**

- Cada chunk indexado contém exatamente os 8 campos de `DocMetadata`: `docId`, `version`, `dateEmissao`, `sourceFile`, `isInformal`, `section`, `subsection`, `chunkIndex`.
- `isInformal` é `true` somente para chunks derivados do `FAQ-Atendimento`; `false` para POL-001, PROC-042 (v1 e v2) e SLA-2024.
- O identificador único segue o formato `{docId}-v{version}-chunk{chunkIndex}` (ex: `POL-001-v3.1-chunk0`).
- O embedding é gerado sobre o texto completo: cabeçalho contextual prefixado + conteúdo do chunk. Cabeçalho sem `subsection`: `[{docId} v{version} | {section}]`; com `subsection`: `[{docId} v{version} | {section} — {subsection}]`.
- O índice do Azure AI Search usa similaridade coseno.

**Story 5 — Coexistência das versões do PROC-042:**

- Após a execução do pipeline, o índice contém chunks com `docId: "PROC-042"` e `version: "1.0"` E chunks com `docId: "PROC-042"` e `version: "2.0"` como documentos separados.
- Os identificadores únicos das duas versões são distintos: `PROC-042-v1.0-chunk{N}` vs `PROC-042-v2.0-chunk{N}`.
- A re-execução do pipeline (upsert) não remove nem sobrescreve chunks de versões anteriores com identificadores distintos.

## Dependências cross-domínio

- **`assistant-query`** — consome o índice produzido por este domínio via SDK do Azure AI Search; a função `deduplicateByVersion()` reside nesse domínio e resolve o conflito PROC-042 v1/v2 na camada de recuperação (pós-indexação, pós-recuperação, nunca no prompt).
- **Azure AI Search** (externo) — armazenamento vetorial de produção; o pipeline cria/atualiza o índice com similaridade coseno.
- **Azure OpenAI** (externo) — endpoint `text-embedding-3-small` (1.536 dims) para geração dos vetores; substitui o `@xenova/transformers` do protótipo.

## Riscos e observações

- O diretório `docs/novatech/` não existe na base de produção — os 5 arquivos Markdown do corpus devem ser criados como parte da implementação deste domínio; o conteúdo deve refletir fielmente os documentos do protótipo (cenário 1).
- O `chunker.ts` do protótipo (cenário 1) não implementa `protectTables()` — a implementação de produção deve incluí-la obrigatoriamente; a omissão viola a Restrição 7 da skill.
- Os testes unitários do chunker não dependem de credenciais Azure e devem ser implementados com fixtures estáticas em `tests/unit/`.
- Os singletons dos clientes Azure (`AzureSearchClient`, `AzureOpenAIClient`) devem seguir o padrão já estabelecido em `src/functions/feedback/repository.ts`.
- O protótipo usa `console.log` extensivamente — a implementação de produção deve usar exclusivamente pino (restrição global do projeto).
