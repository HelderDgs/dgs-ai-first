# Modelo de dados: Ingestão de Documentos

## Tipos TypeScript

Definidos em `src/pipeline/types.ts`. São as mesmas interfaces do protótipo de cenário 1 (`resultados/cenario1/novatech-rag/src/types.ts`), aqui elevadas ao módulo de produção.

### `DocMetadata`

```typescript
interface DocMetadata {
  docId:       string;   // ex: "POL-001", "PROC-042", "SLA-2024", "FAQ-Atendimento"
  version:     string;   // ex: "3.1", "1.0", "2.0", "2024.1", "N/C"
  dateEmissao: string;   // formato "YYYY-MM-DD" ou "N/C" (documentos sem controle de versão)
  sourceFile:  string;   // nome do arquivo .md sem extensão
  isInformal:  boolean;  // true somente para FAQ-Atendimento
  section:     string;   // título do cabeçalho ## que contém o chunk
  subsection:  string;   // título do cabeçalho ###, ou "" quando ausente
  chunkIndex:  number;   // índice sequencial dentro do documento de origem (começa em 0)
}
```

### `RawChunk`

```typescript
interface RawChunk {
  text:       string;  // texto puro do chunk, sem cabeçalho contextual prefixado
  section:    string;
  subsection: string;
}
```

### `RetrievedChunk`

```typescript
interface RetrievedChunk {
  text:     string;
  metadata: DocMetadata;
  score:    number;  // similaridade coseno normalizada [0, 1]; 1 = idêntico
}
```

`RetrievedChunk` é o tipo de saída consumido pelo domínio `assistant-query` após a busca semântica. É definido aqui porque deriva diretamente dos dados produzidos pelo pipeline de ingestão, mas sua instanciação ocorre no `assistant-query`.

## Registro canônico do corpus

Definido em `src/pipeline/extractor.ts` como constante `CORPUS_REGISTRY`. Corpus fechado — exatamente 5 entradas.

```typescript
const CORPUS_REGISTRY: Record<
  string,
  Pick<DocMetadata, 'docId' | 'version' | 'dateEmissao' | 'isInformal'>
> = {
  'POL-001-politica-devolucao':          { docId: 'POL-001',         version: '3.1',    dateEmissao: '2024-01-15', isInformal: false },
  'PROC-042-frete-especial-v1':          { docId: 'PROC-042',        version: '1.0',    dateEmissao: '2023-03-03', isInformal: false },
  'PROC-042-v2-frete-especial-revisado': { docId: 'PROC-042',        version: '2.0',    dateEmissao: '2023-11-10', isInformal: false },
  'SLA-2024-tabela-sla-clientes':        { docId: 'SLA-2024',        version: '2024.1', dateEmissao: '2024-01-02', isInformal: false },
  'FAQ-atendimento':                     { docId: 'FAQ-Atendimento', version: 'N/C',    dateEmissao: 'N/C',        isInformal: true  },
};
```

A chave é o nome do arquivo Markdown sem extensão, correspondendo aos arquivos em `docs/novatech/`.

## Esquema do índice Azure AI Search

**Nome sugerido do índice:** `novatech-docs`

| Campo | Tipo Edm | Chave | Pesquisável | Filtrável | Recuperável | Notas |
|-------|----------|:-----:|:-----------:|:---------:|:-----------:|-------|
| `id` | `Edm.String` | ✅ | — | — | ✅ | formato `{docId}-v{version}-chunk{N}`, ex: `POL-001-v3.1-chunk0` |
| `text` | `Edm.String` | — | ✅ | — | ✅ | texto com cabeçalho contextual prefixado (base do embedding) |
| `docId` | `Edm.String` | — | — | ✅ | ✅ | usado pela `deduplicateByVersion()` do `assistant-query` |
| `version` | `Edm.String` | — | — | ✅ | ✅ | usado pela `deduplicateByVersion()` |
| `dateEmissao` | `Edm.String` | — | — | ✅ | ✅ | critério de ordenação em `deduplicateByVersion()` |
| `sourceFile` | `Edm.String` | — | — | ✅ | ✅ | |
| `isInformal` | `Edm.Boolean` | — | — | ✅ | ✅ | flag de proveniência informal |
| `section` | `Edm.String` | — | — | ✅ | ✅ | |
| `subsection` | `Edm.String` | — | — | ✅ | ✅ | |
| `chunkIndex` | `Edm.Int32` | — | — | ✅ | ✅ | |
| `embedding` | `Collection(Edm.Single)` | — | ✅ (vetor) | — | — | 1.536 dimensões, perfil coseno |

### Configuração do perfil de busca vetorial

```json
{
  "vectorSearch": {
    "algorithms": [
      {
        "name": "hnsw-cosine",
        "kind": "hnsw",
        "hnswParameters": { "metric": "cosine" }
      }
    ],
    "profiles": [
      {
        "name": "embedding-profile",
        "algorithmConfigurationName": "hnsw-cosine"
      }
    ]
  }
}
```

O campo `embedding` referencia o perfil `embedding-profile` com métrica coseno — requisito da Regra 6 da skill (`SKILL.md` § "Regra 6 — Métrica de similaridade").

### Observações sobre o índice

- O índice é criado/atualizado pelo `indexer.ts` na primeira execução do pipeline; re-execuções usam `mergeOrUpload` (upsert por `id`).
- Os campos `docId`, `version` e `dateEmissao` devem ser filtráveis para que `deduplicateByVersion()` do `assistant-query` possa discriminar versões sem retornar o índice completo.
- O campo `embedding` não é recuperável (valor omitido nas respostas de busca) para reduzir o payload de retorno — somente o `score` é exposto via `RetrievedChunk`.
