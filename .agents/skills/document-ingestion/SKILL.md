---
name: document-ingestion
description: >
  Esta é a documentação autoritativa do domínio Ingestão de Documentos do Assistente NovaTech. Cobre o pipeline de chunking semântico por seção Markdown, embedding com Azure OpenAI text-embedding-3-small, indexação no Azure AI Search, gestão dos metadados de versão e deduplicação de versões conflitantes (PROC-042 v1/v2). Use ao trabalhar com ingestão de documentos, pipeline RAG, chunking, embedding, corpus documental, Azure AI Search, processamento de POL-001, PROC-042, SLA-2024, FAQ-atendimento ou deduplicação de versões.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Ingestão de Documentos

> **Maintaining this skill**
>
> Atualize sempre que o comportamento deste domínio mudar: nova estratégia de chunking, novo campo em `DocMetadata`, novo documento incorporado ao corpus ou mudança na regra de deduplicação. Refatorações internas que preservem as regras descritas aqui **não** justificam atualização — a skill descreve a decisão, não a estrutura do código. Divergência semântica entre skill e código sem decisão registrada que a resolva diretamente deve ser escalada para decisão humana — nunca ajuste a skill para combinar com o código nem o contrário.

## Visão geral do domínio

O domínio de Ingestão de Documentos transforma o corpus documental de negócio da NovaTech em chunks semânticos com metadados de versão, gera embeddings e indexa o resultado em um armazenamento vetorial para recuperação eficiente pelo pipeline de RAG. É a camada fundacional do Assistente NovaTech: o índice produzido por este domínio é o único insumo que os domínios de consulta e validação consomem para responder às perguntas dos atendentes.

O pipeline é **offline e batch** — executado antes de qualquer consulta e re-executado sempre que o corpus for atualizado. Não existe componente de ingestão em tempo de requisição.

## Corpus de documentos

O corpus é composto pelos **5 documentos** de negócio da NovaTech, todos no formato Markdown, armazenados no diretório estático `docs/novatech/` do repositório:

| Identificador | Versão | Data de emissão | Classificação |
|---------------|--------|-----------------|---------------|
| POL-001 | 3.1 | 2024-01-15 | Normativo — uso obrigatório pelo atendimento |
| PROC-042 | 1.0 | 2023-03-03 | Procedimento — sem indicação formal de obsolescência |
| PROC-042 | 2.0 | 2023-11-10 | Procedimento revisado — sem indicação de que substitui v1 |
| SLA-2024 | 2024.1 | 2024-01-02 | Contratual |
| FAQ-Atendimento | N/C | N/C | Informal — não validado por Compliance ou Operações |

**Coexistência de versões do PROC-042:** os dois documentos PROC-042 compartilham o mesmo `docId`, mas possuem multiplicadores regionais, fatores de peso e prazos de entrega distintos. Nenhuma versão está marcada como obsoleta na base documental. Ambas as versões são indexadas; o conflito é resolvido na camada de recuperação pela Regra de Deduplicação (Regra 3, abaixo).

**FAQ-Atendimento:** criado organicamente pelo time de atendimento sem controle formal de versão ou revisão por Compliance. Pode conter informações desatualizadas ou divergentes dos documentos normativos. Todos os chunks derivados deste documento recebem `isInformal: true`.

O corpus é **fechado**: somente esses 5 documentos compõem a base. A inclusão de novos documentos requer atualização explícita do registro do pipeline antes de qualquer re-ingestão.

## Regras de negócio

### Regra 1 — Chunking semântico por seção Markdown

Os documentos são divididos respeitando a estrutura semântica do Markdown:

- A quebra primária ocorre em cabeçalhos de nível 2 (`##`); a quebra secundária, em cabeçalhos de nível 3 (`###`). Cada novo cabeçalho encerra o chunk em formação e inicia um novo.
- Chunks com menos de **30 caracteres** após trim são descartados.
- Chunks que excedem **1.200 caracteres** são subdivididos por um splitter de fallback com overlap de **120 caracteres** (~10%), preservando os metadados `section` e `subsection` do chunk original.

Parâmetros fixos:
- `CHUNK_MAX_CHARS` = 1.200
- `OVERLAP_CHARS` = 120
- Tamanho mínimo para manter = 30 caracteres

**Proteção de tabelas no splitter de fallback:** antes de aplicar o split por posição de caractere, blocos de tabela Markdown devem ser identificados e tratados como unidades atômicas — o corte nunca deve cair no interior de uma tabela. A implementação segue o padrão `protectTables()` / `restoreTables()`: as tabelas são substituídas por marcadores antes do split e restauradas em seguida, garantindo que cada sub-chunk que contenha uma tabela a receba íntegra. Esta proteção deve estar ativa na implementação de produção.

### Regra 2 — Cabeçalho contextual por chunk

Antes da geração do embedding, cada chunk recebe um cabeçalho contextual prefixado ao texto:

```
[{docId} v{version} | {section} — {subsection}]
```

Quando o chunk não possui `subsection`, o formato é:

```
[{docId} v{version} | {section}]
```

O embedding é gerado sobre o texto completo (cabeçalho + conteúdo do chunk), garantindo que o vetor carregue contexto de proveniência do documento.

### Regra 3 — Deduplicação de versões (pós-recuperação, não pré-indexação)

Quando o índice contém chunks do mesmo `docId` em versões distintas, a deduplicação **deve ocorrer após a recuperação**, na camada de dados — nunca no prompt do modelo e nunca removendo versões do índice.

Algoritmo obrigatório:
1. Para cada `docId` presente nos chunks recuperados, identificar qual versão possui o `dateEmissao` mais recente.
2. Reter apenas os chunks cuja `version` corresponda à versão mais recente do respectivo `docId`.
3. Descartar os chunks das versões mais antigas da resposta; eles permanecem no índice para rastreabilidade.

Essa regra existe porque a base documental contém PROC-042 v1 (2023-03-03) e PROC-042 v2 (2023-11-10) com valores conflitantes sem hierarquia formal — resolver o conflito no prompt tornaria o comportamento não-determinístico.

### Regra 4 — Metadados obrigatórios por chunk

Cada chunk indexado deve carregar os seguintes metadados na estrutura `DocMetadata`:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `docId` | string | Identificador canônico do documento (ex: `POL-001`, `PROC-042`, `SLA-2024`, `FAQ-Atendimento`) |
| `version` | string | Versão do documento; `N/C` para documentos sem controle de versão |
| `dateEmissao` | string | Data de emissão no formato `YYYY-MM-DD`; `N/C` para documentos sem controle |
| `sourceFile` | string | Nome do arquivo de origem sem extensão |
| `isInformal` | boolean | `true` somente para documentos não validados formalmente; `false` para normativos e contratuais |
| `section` | string | Título do cabeçalho `##` que contém o chunk |
| `subsection` | string | Título do cabeçalho `###` que contém o chunk; string vazia quando ausente |
| `chunkIndex` | number | Índice sequencial do chunk dentro do documento de origem |

### Regra 5 — Identificador único de chunk

O identificador de cada chunk indexado segue o formato:

```
{docId}-v{version}-chunk{chunkIndex}
```

Exemplos: `POL-001-v3.1-chunk0`, `PROC-042-v2.0-chunk3`.

### Regra 6 — Métrica de similaridade

O índice deve usar **similaridade coseno**. Os scores de similaridade são representados no intervalo `[0, 1]`, onde valores mais altos indicam maior relevância semântica. O valor é calculado como `1 - distância_coseno`.

## Fluxo de ingestão

As etapas abaixo devem ser executadas em ordem estrita:

1. **Extração**: leitura dos arquivos `.md` do diretório estático `docs/novatech/`; somente os arquivos registrados no corpus canônico são processados (ver tabela na seção "Corpus de documentos").
2. **Chunkagem**: aplicação da estratégia semântica com proteção de tabelas (Regra 1); resultado são objetos `RawChunk`.
3. **Enriquecimento**: prefixação do cabeçalho contextual (Regra 2) ao texto de cada `RawChunk`.
4. **Embedding**: geração do vetor de cada chunk enriquecido usando **Azure OpenAI text-embedding-3-small** (1536 dimensões).
5. **Indexação**: persistência dos vetores, textos e metadados completos (Regra 4) no Azure AI Search, com os identificadores únicos (Regra 5).

Resultado esperado do protótipo validado: **37 chunks** a partir dos 5 documentos.

## Entidades e estrutura de dados

### `DocMetadata`

```typescript
interface DocMetadata {
  docId:       string;
  version:     string;
  dateEmissao: string;
  sourceFile:  string;
  isInformal:  boolean;
  section:     string;
  subsection:  string;
  chunkIndex:  number;
}
```

### `RawChunk`

```typescript
interface RawChunk {
  text:       string;
  section:    string;
  subsection: string;
}
```

### `RetrievedChunk`

```typescript
interface RetrievedChunk {
  text:     string;
  metadata: DocMetadata;
  score:    number;   // similaridade coseno normalizada [0, 1]
}
```

## Restrições e validações

1. O modelo de embedding é **Azure OpenAI text-embedding-3-small** (1536 dimensões). O modelo `@xenova/transformers` usado no protótipo não deve ser replicado em produção.
2. O armazenamento vetorial de produção é **Azure AI Search** — ChromaDB foi usado apenas no protótipo.
3. Chunks com menos de 30 caracteres **devem ser descartados** antes da indexação.
4. O campo `isInformal` não bloqueia a indexação, mas deve ser preservado fielmente nos metadados de todos os chunks derivados do documento.
5. O corpus é **fechado e explícito**: somente os 5 documentos listados compõem a base. A adição de novos documentos deve ser deliberada e registrada no registro canônico do pipeline.
6. A métrica de similaridade usada no índice deve ser **coseno**.
7. A proteção de tabelas Markdown (Regra 1) **deve estar ativa** na implementação de produção — o splitter de fallback sem proteção de tabelas não é aceitável.

## Integrações e dependências externas

- **Azure AI Search**: armazenamento vetorial de produção para indexação e recuperação semântica dos chunks; substitui o ChromaDB do protótipo.
- **Azure OpenAI** (endpoint `text-embedding-3-small`): serviço de geração de embeddings para produção; substitui o `@xenova/transformers` do protótipo.
