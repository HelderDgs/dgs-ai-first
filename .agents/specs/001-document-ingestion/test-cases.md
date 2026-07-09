# Casos de teste: Ingestão de Documentos

## Pré-condições globais

**Testes unitários (TC-5 a TC-10, TC-13, TC-14):**

- Node.js v22 instalado.
- Executar a partir de `resultados/cenario2/novatech-assistant/`.
- `npm install` realizado (dependências instaladas, incluindo Vitest).
- Nenhuma credencial Azure necessária.

**Testes de integração/validação manual (TC-1 a TC-4, TC-11, TC-12, TC-15 a TC-18):**

- Todas as variáveis de ambiente configuradas no ambiente local ou em `.env`:
  - `AZURE_SEARCH_ENDPOINT` — URL do serviço Azure AI Search.
  - `AZURE_SEARCH_KEY` — chave de API com permissão de leitura/escrita.
  - `AZURE_OPENAI_ENDPOINT` — URL do serviço Azure OpenAI.
  - `AZURE_OPENAI_KEY` — chave de API com acesso ao deployment `text-embedding-3-small`.
- Índice `novatech-docs` no Azure AI Search disponível (criado pelo próprio pipeline na primeira execução).
- Executar a partir de `resultados/cenario2/novatech-assistant/`.

---

## Story 1 — Execução do pipeline

> "Como desenvolvedor da NovaTech, quero executar `npm run ingest` a partir de `novatech-assistant/`, para popular o índice do Azure AI Search com os 37 chunks dos 5 documentos do corpus de forma reproduzível."

### TC-1 (obrigatório) — Pipeline conclui com sucesso e registra o total de chunks

1. Garantir que todas as variáveis de ambiente das pré-condições estejam configuradas.
2. Executar `npm run ingest` a partir de `resultados/cenario2/novatech-assistant/`.
3. Aguardar a conclusão do processo.

**Esperado:** o processo termina com exit code `0`; o log pino exibe uma linha de progresso para cada um dos 5 documentos (POL-001, PROC-042 v1, PROC-042 v2, SLA-2024, FAQ-Atendimento) e uma linha de total acumulado; nenhuma linha de `console.log` é emitida.

---

### TC-2 (obrigatório) — Pipeline falha com credenciais inválidas e registra o erro via pino

1. Definir `AZURE_SEARCH_KEY` com um valor inválido (ex.: `"invalid-key"`), mantendo as demais variáveis corretas.
2. Executar `npm run ingest` a partir de `resultados/cenario2/novatech-assistant/`.

**Esperado:** o processo termina com exit code diferente de `0`; a mensagem de erro é registrada exclusivamente via pino (sem nenhum `console.log`); nenhum chunk é indexado no Azure AI Search.

---

### TC-3 (obrigatório) — Variável de ambiente obrigatória ausente encerra o processo no startup

1. Remover (ou não definir) `AZURE_SEARCH_ENDPOINT` do ambiente.
2. Executar `npm run ingest` a partir de `resultados/cenario2/novatech-assistant/`.

**Esperado:** o processo termina imediatamente (antes de tentar qualquer operação de rede) com exit code diferente de `0` e mensagem pino indicando qual variável está ausente; nenhuma etapa do pipeline é iniciada.

---

### TC-4 (recomendado) — Re-execução do pipeline é idempotente (upsert)

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` uma primeira vez e aguardar conclusão (exit code `0`).
3. Anotar o total de documentos no índice `novatech-docs` via portal Azure ou SDK.
4. Executar `npm run ingest` uma segunda vez e aguardar conclusão.
5. Consultar novamente o total de documentos no índice.

**Esperado:** o total de documentos no índice após a segunda execução é idêntico ao da primeira; nenhum chunk é duplicado; os identificadores existentes são atualizados via `mergeOrUpload`, não inseridos novamente.

---

## Story 2 — Chunking semântico

> "Como desenvolvedor da NovaTech, quero que o chunker respeite a estrutura semântica dos documentos Markdown (cabeçalhos `##` e `###`), para que cada chunk corresponda a uma seção coerente de negócio e o cabeçalho contextual de proveniência seja preciso."

### TC-5 (obrigatório) — Chunks derivados de cabeçalhos `##` e `###` têm section/subsection corretos

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com o seguinte conteúdo Markdown mínimo:
   ```markdown
   ## Seção A
   Conteúdo da seção A com mais de trinta caracteres aqui.
   ### Subseção A1
   Conteúdo da subseção A1 com mais de trinta caracteres aqui.
   ## Seção B
   Conteúdo da seção B com mais de trinta caracteres aqui.
   ```
2. Invocar `chunkMarkdown(fixture)`.
3. Inspecionar os chunks retornados.

**Esperado:** são retornados 3 chunks; o primeiro tem `section = "Seção A"` e `subsection = ""`; o segundo tem `section = "Seção A"` e `subsection = "Subseção A1"`; o terceiro tem `section = "Seção B"` e `subsection = ""`.

---

### TC-6 (obrigatório) — Chunks com texto < 30 caracteres após trim são descartados

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com uma seção cujo conteúdo tem menos de 30 caracteres após trim (ex.: `## Nota\nok`).
2. Invocar `chunkMarkdown(fixture)`.

**Esperado:** nenhum chunk é retornado para a seção com texto abaixo do limiar; se houver seções válidas na fixture, somente os chunks dessas seções são retornados.

---

### TC-7 (obrigatório) — Chunk com texto > 1.200 caracteres é subdividido com overlap de 120 caracteres

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com uma única seção (`## Longa`) cujo conteúdo tem 2.500 caracteres (sem tabelas).
2. Invocar `chunkMarkdown(fixture)`.
3. Verificar os sub-chunks retornados.

**Esperado:** são retornados pelo menos 3 sub-chunks; cada sub-chunk tem `section = "Longa"` e `subsection = ""`; o início do segundo sub-chunk coincide com os últimos 120 caracteres do primeiro sub-chunk (overlap); nenhum sub-chunk tem texto < 30 caracteres após trim.

---

### TC-8 (recomendado) — Documento sem cabeçalhos `###` resulta em subsection vazia

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com apenas cabeçalhos `##`, sem nenhum `###`.
2. Invocar `chunkMarkdown(fixture)`.

**Esperado:** todos os chunks retornados têm `subsection = ""`.

---

## Story 3 — Proteção de tabelas Markdown

> "Como desenvolvedor da NovaTech, quero que o splitter de fallback nunca corte o interior de uma tabela Markdown, para preservar a integridade dos dados tabulares dos documentos SLA-2024 e PROC-042."

### TC-9 (obrigatório) — Tabela Markdown não é cortada pelo splitter de fallback

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com uma única seção (`## Tabela`) cujo conteúdo totaliza mais de 1.200 caracteres e contém uma tabela Markdown com pelo menos 5 linhas embutida no meio do texto.
   - Exemplo de estrutura: ~700 chars de texto + tabela de 3 colunas × 5 linhas + ~700 chars de texto.
2. Invocar `chunkMarkdown(fixture)`.
3. Para cada sub-chunk retornado que contenha ao menos uma linha da tabela (`|`), verificar se a tabela está íntegra.

**Esperado:** nenhum sub-chunk contém uma linha de tabela truncada (sem `|` de fechamento); cada sub-chunk que inclui a tabela a recebe integralmente; o conteúdo textual antes e depois da tabela pode ser distribuído em sub-chunks distintos, mas a tabela nunca é partida ao meio.

---

### TC-10 (recomendado) — Splitter de fallback sem tabelas mantém comportamento de overlap normal

1. No arquivo `tests/unit/chunker.test.ts`, criar uma fixture com uma única seção (`## Sem tabela`) cujo conteúdo tem 2.000 caracteres de texto puro (sem nenhum `|`).
2. Invocar `chunkMarkdown(fixture)`.
3. Verificar que os sub-chunks têm overlap de 120 caracteres entre consecutivos.

**Esperado:** o comportamento de subdivisão com overlap é idêntico ao do TC-7; a ativação de `protectTables()` sobre texto sem tabelas não altera o resultado.

---

## Story 4 — Metadados obrigatórios e identificadores

> "Como desenvolvedor da NovaTech, quero que todos os chunks sejam indexados com os 8 campos obrigatórios de `DocMetadata` e identificadores únicos determinísticos, para que o domínio de consulta possa filtrar por `docId`, `version`, `isInformal` e outros campos sem ambiguidade."

### TC-11 (obrigatório) — Todos os 8 campos de DocMetadata presentes em cada chunk indexado

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` (exit code `0`).
3. Via SDK do Azure AI Search ou portal, recuperar um documento arbitrário do índice `novatech-docs`.

**Esperado:** o documento contém exatamente os campos: `id`, `text`, `docId`, `version`, `dateEmissao`, `sourceFile`, `isInformal`, `section`, `subsection`, `chunkIndex`; nenhum dos 8 campos de `DocMetadata` está ausente ou com valor `undefined`.

---

### TC-12 (obrigatório) — `isInformal = true` somente para chunks do FAQ-Atendimento

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` (exit code `0`).
3. Via SDK do Azure AI Search, filtrar os documentos com `isInformal eq true`.
4. Verificar o `docId` de todos os documentos retornados.
5. Filtrar os documentos com `isInformal eq false` e verificar os `docId` retornados.

**Esperado:** todos os documentos com `isInformal = true` têm `docId = "FAQ-Atendimento"`; todos os documentos dos demais `docId` (POL-001, PROC-042, SLA-2024) têm `isInformal = false`.

---

### TC-13 (obrigatório) — Identificador único segue o formato `{docId}-v{version}-chunk{N}`

1. No arquivo `tests/unit/chunker.test.ts` (ou em um teste dedicado do extractor), criar uma fixture que simule o registro canônico para POL-001 (`docId: "POL-001"`, `version: "3.1"`) e invocar a função que gera o identificador para `chunkIndex = 0`.

**Esperado:** o identificador retornado é exatamente `"POL-001-v3.1-chunk0"`, conforme declarado na `spec.md`.

---

### TC-14 (obrigatório) — Cabeçalho contextual gerado corretamente com e sem subsection

1. No arquivo `tests/unit/chunker.test.ts`, criar dois casos:
   - **Caso A**: chunk com `docId = "SLA-2024"`, `version = "2024.1"`, `section = "Prazos"`, `subsection = ""`.
   - **Caso B**: chunk com `docId = "PROC-042"`, `version = "2.0"`, `section = "Cálculo"`, `subsection = "Fator Regional"`.
2. Para cada caso, invocar a função que compõe o texto completo (cabeçalho + conteúdo).

**Esperado:**
- Caso A: o texto inicia com `"[SLA-2024 v2024.1 | Prazos]\n"`.
- Caso B: o texto inicia com `"[PROC-042 v2.0 | Cálculo — Fator Regional]\n"`.

---

### TC-15 (recomendado) — Índice do Azure AI Search usa perfil de similaridade coseno

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` (exit code `0`).
3. Via SDK do Azure AI Search, recuperar a definição do índice `novatech-docs` e inspecionar a configuração de `vectorSearch`.

**Esperado:** a configuração de `vectorSearch` do índice contém um algoritmo do tipo `hnsw` com `metric = "cosine"` e o campo `embedding` referencia esse perfil, conforme declarado em `data-model.md`.

---

## Story 5 — Coexistência das versões do PROC-042

> "Como desenvolvedor da NovaTech, quero que ambas as versões do PROC-042 (v1.0 e v2.0) permaneçam indexadas com identificadores distintos, para que a deduplicação de versões possa ocorrer corretamente na camada de recuperação do domínio de consulta."

### TC-16 (obrigatório) — Ambas as versões do PROC-042 são indexadas após o pipeline

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` (exit code `0`).
3. Via SDK do Azure AI Search, filtrar os documentos do índice `novatech-docs` com `docId eq "PROC-042"`.
4. Extrair os valores únicos do campo `version` nos resultados.

**Esperado:** o conjunto de valores únicos de `version` contém exatamente `"1.0"` e `"2.0"`; nenhuma das versões foi omitida ou sobrescrita.

---

### TC-17 (obrigatório) — Identificadores das duas versões do PROC-042 são distintos

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` (exit code `0`).
3. Via SDK do Azure AI Search, recuperar os documentos com `id` iniciando por `PROC-042-v1.0-chunk` e separadamente os que iniciam por `PROC-042-v2.0-chunk`.

**Esperado:** ambos os conjuntos retornam documentos; os documentos de `v1.0` e `v2.0` têm identificadores completamente distintos (ex.: `PROC-042-v1.0-chunk0` e `PROC-042-v2.0-chunk0` são documentos separados no índice).

---

### TC-18 (recomendado) — Re-execução do pipeline preserva ambas as versões do PROC-042

1. Garantir que as pré-condições de integração estejam satisfeitas.
2. Executar `npm run ingest` uma primeira vez (exit code `0`).
3. Executar `npm run ingest` uma segunda vez (exit code `0`).
4. Via SDK do Azure AI Search, filtrar os documentos com `docId eq "PROC-042"` e extrair os valores únicos de `version`.

**Esperado:** após a segunda execução, o índice ainda contém chunks com `version = "1.0"` e com `version = "2.0"`; o `mergeOrUpload` não remove nem sobrescreve chunks de versão anterior cujo identificador é distinto.
