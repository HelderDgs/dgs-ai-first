# Atribuição de Código — GitHub Copilot
## Pipeline NovaTech RAG — Exercício 1.3

> Mapeamento de linhas/blocos por arquivo indicando origem: **Copilot** (gerado/completado), **Manual** (escrito manualmente), ou **Copilot+Ajuste** (gerado e refinado).

---

## `src/types.ts`

| Linhas | Conteúdo | Origem | Observação |
|--------|----------|--------|------------|
| 1 | `export interface DocMetadata {` | Copilot | Estrutura sugerida após prompt descrevendo o sistema RAG |
| 2 | `[key: string]: string \| number \| boolean;` | Copilot | Sugerido automaticamente ao detectar uso com Vectra |
| 3–11 | Campos da interface | Copilot+Ajuste | Campos sugeridos; `text` e `subsection` adicionados manualmente |
| 14–18 | `interface RawChunk` | Copilot | Gerado como parte da resposta ao prompt inicial |
| 20–23 | `interface SearchResult` | Copilot | Gerado como parte da resposta ao prompt inicial |

**Proporção Copilot:** ~95%

---

## `src/chunker.ts`

| Linhas | Conteúdo | Origem | Observação |
|--------|----------|--------|------------|
| 1 | Import | Copilot | Sugerido automaticamente |
| 3–4 | Constantes `CHUNK_MAX_CHARS`, `OVERLAP_CHARS` | Manual | Valores definidos após análise do tipo de pergunta e *lost in the middle* |
| 6–11 | Declaração da função e variáveis do loop | Copilot | Gerado na primeira sugestão |
| 13–17 | Closure `flush()` | Copilot | Padrão sugerido ao ver buffer + array de destino |
| 19–24 | Loop de parsing dos headers | Copilot | Gerado completo; regex `.replace(/^##\s+/)` sugerida automaticamente |
| 26–36 | Fallback split com overlap | Copilot | Gerado após prompt de extensão (Interação 2.2) |

**Proporção Copilot:** ~70% | **Manual:** 30% (constantes, decisão de threshold 30 chars)

---

## `src/embedder.ts`

| Linhas | Conteúdo | Origem | Observação |
|--------|----------|--------|------------|
| 1 | Import `@xenova/transformers` | Copilot | Autocompletar após digitar `import` |
| 3 | `env.cacheDir` | Manual | Adicionado para evitar download repetido |
| 5 | Declaração do singleton `_model` | Copilot | Padrão de singleton com union type `\| null` sugerido |
| 7–14 | Função `getModel()` com lazy-load | Copilot+Ajuste | Estrutura `if (!_model)` sugerida; `process.stdout.write` adicionado manualmente |
| 16–20 | Função `embed()` | Copilot+Ajuste | Cast `as Float32Array` e `Array.from()` sugeridos (Interação 3.2) |

**Proporção Copilot:** ~60% | **Manual:** 40% (logging de progresso, cache dir, decisão de quantized)

---

## `src/ingest.ts`

| Linhas | Conteúdo | Origem | Observação |
|--------|----------|--------|------------|
| 1–7 | Bloco de imports | Copilot | Gerado completo após prompt sobre ESM + Vectra |
| 9–12 | `__dirname` + paths | Copilot+Ajuste | Padrão `fileURLToPath` sugerido; `'../../../.docs'` corrigido via debugging (Interação 5.3) |
| 14–20 | `REGISTRY` | Copilot+Ajuste | Tipo `Pick<>` e estrutura sugeridos; valores preenchidos manualmente com dados do Anexo A |
| 22–38 | Setup do índice Vectra | Copilot | `isIndexCreated` + `deleteIndex` + `createIndex` sugeridos em sequência |
| 32–33 | Filtro de arquivos com `REGISTRY` | Copilot | Completou o `.filter()` ao ver o `readdir` + `REGISTRY` |
| 42–65 | Loop principal de ingestão | Copilot+Ajuste | Estrutura do loop sugerida; cabeçalho contextual `header` e spread `...entry` adicionados manualmente |
| 48–62 | `beginUpdate` / `upsertItem` / `endUpdate` | Copilot | Sequência completa sugerida após Interação 4.3 |

**Proporção Copilot:** ~55% | **Manual:** 45% (cabeçalho contextual, lógica de REGISTRY, valores do Anexo A)

---

## `src/query.ts`

| Linhas | Conteúdo | Origem | Observação |
|--------|----------|--------|------------|
| 1–5 | Imports | Copilot | Autocompletar |
| 7–8 | `__dirname` + `INDEX_DIR` | Copilot | Mesmo padrão do ingest.ts — sugerido automaticamente |
| 10–23 | `SYSTEM_PROMPT` | Manual | System prompt v2 escrito manualmente com base nos guardrails do exercício |
| 25–32 | `deduplicateByVersion()` | Copilot | Gerado completo (Interação 5.1); optional chaining sugerido |
| 34–42 | Função `search()` | Copilot+Ajuste | Estrutura sugerida; `.toFixed(4)` e `parseFloat` adicionados para normalizar score |
| 44–51 | `buildPrompt()` | Copilot | Gerado completo (Interação 5.2); template literal com condicionais sugerido |
| 53–61 | Array `TESTS` | Manual | Perguntas escolhidas manualmente do mapa de cobertura do Anexo B |
| 63–85 | Função `main()` e runner | Copilot+Ajuste | Estrutura do loop sugerida; outputs formatados ajustados |

**Proporção Copilot:** ~60% | **Manual:** 40% (system prompt, TESTS, outputs, decisões de design)

---

## Visão geral — decisões que o Copilot NÃO tomou

Estas são as decisões de arquitetura que exigiram julgamento humano e que o Copilot não sugeriu:

| Decisão | Justificativa técnica |
|---------|----------------------|
| Split por cabeçalhos `##`/`###` como fronteira primária | Documentos NovaTech têm hierarquia semântica natural; chunking fixo quebraria regras de exceção |
| `CHUNK_MAX_CHARS = 1.200` (~300 tokens) | Chunks menores têm embedding mais preciso; reduz *lost in the middle* |
| `OVERLAP_CHARS = 120` (10%) | Evita perda de contexto em bordas de tabelas |
| `isInformal: true` para FAQ-Atendimento | FAQ não tem validação formal — deve ser sinalizado ao LLM para não ser usado como fonte primária |
| `deduplicateByVersion` no pipeline, não no prompt | Problema de dados resolvido na camada correta; prompt instruction é probabilístico |
| Vectra em vez de ChromaDB | Elimina dependência de servidor Docker; mais simples para PoC |
| Cabeçalho contextual injetado em cada chunk | Melhora retrieval semântico e permite citação precisa de fonte |

---

## Como ler este documento em conjunto com o código

Os arquivos de código em `src/` contêm comentários `◆ Copilot:` nas linhas/blocos onde a sugestão foi aceita. Este documento complementa com o contexto de cada interação (prompt enviado, sugestão recebida, ajuste manual).

Para validação do exercício: a proporção Copilot (~65% boilerplate e algoritmos) é típica de uso produtivo do assistente — o desenvolvedor define a arquitetura e os critérios de negócio, o Copilot completa padrões e reduz digitação de código repetitivo.
