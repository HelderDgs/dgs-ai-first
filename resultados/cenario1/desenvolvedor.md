# Cenário 1 — Fase de Entendimento | Papel: Desenvolvedor

> **Stack adotada:** TypeScript + Node.js + ChromaDB + @xenova/transformers (`all-MiniLM-L6-v2`)
> **Exercícios cobertos:** 1.1, 1.2, 1.3

---

## Exercício 1.1 — Análise de viabilidade técnica com fundamentos de LLM e engenharia de contexto

### 1. Desafios por tipo de fonte

#### PDFs com tabelas complexas (SharePoint)

**Desafio:** Extratores como `pdf-parse` ou `pdfjs-dist` (Node.js) convertem tabelas em texto linear sem estrutura. Uma tabela de frete com 15+ colunas vira sequência de números sem relação semântica. Tabelas embutidas como imagens são invisíveis para extração de texto.

**Impacto na qualidade:** O chunk resultante pode conter valores numéricos fora de contexto — o modelo recebe `"Sul 1.2 Sudeste 1.0 Centro-Oeste 1.3"` sem saber que são multiplicadores regionais de uma tabela específica. Respostas numéricas ficam propensas a erro.

**Estratégia:** Usar Azure Document Intelligence para extração estruturada. Pós-processar tabelas para Markdown antes do chunking. Cada tabela vira chunk independente com cabeçalho injetado: `[PROC-042-v2 | Tabela: Multiplicadores regionais, seção 2.1]`.

---

#### PDFs escaneados (~15% da base)

**Desafio:** OCR em Node.js via `tesseract.js` ou Azure Computer Vision introduz erros em siglas regulatórias (ANTT, CT-e) e números — degradando embeddings.

**Impacto na qualidade:** Embeddings de texto com erro OCR criam vetores imprecisos — a busca semântica recupera chunks errados ou com score artificialmente baixo para perguntas relevantes.

**Estratégia:** Azure Document Intelligence com pré-processamento de qualidade: rejeitar documentos com confiança OCR < 80% para revisão manual antes da ingestão.

---

#### Wiki Confluence (links internos e macros)

**Desafio:** Macros customizadas são ignoradas por exportadores padrão. Links internos criam dependências não resolvidas — o chunk recuperado referencia conteúdo que não está no contexto.

**Impacto na qualidade:** O RAG recupera um fragmento que referencia outra página sem incluir o conteúdo referenciado. A resposta fica incompleta.

**Estratégia:** Exportar via API REST do Confluence com renderização de macros. Para links internos: garantir que páginas referenciadas também estejam indexadas e recuperar 5-8 chunks por query para cobrir relações multi-hop.

---

#### Planilhas XLSX com fórmulas interdependentes

**Desafio:** `xlsx` (npm) captura fórmulas em vez de valores calculados. Planilhas de frete são atualizadas mensalmente.

**Impacto na qualidade:** O assistente pode citar fórmulas em vez de valores, ou valores desatualizados se a planilha não for re-ingerida.

**Estratégia:** Exportar com `xlsx` capturando valores resolvidos (não fórmulas). Converter abas relevantes para Markdown tabular. Re-ingerir automaticamente via webhook SharePoint quando o arquivo for modificado.

---

### 2. Estimativa de tokens da base

| Fonte | Qtde | Tamanho médio | Palavras estimadas | Tokens (~1,33×) |
|-------|------|--------------|-------------------|-----------------|
| PDFs (SharePoint) | 800 docs | 10 pág × 500 palavras/pág | 4.000.000 | ~5,3M |
| Wiki (Confluence) | 400 páginas | 1.500 palavras/pág | 600.000 | ~800K |
| Planilhas (XLSX) | 50 arquivos | 300–3.000 células úteis | variável | ~60K–750K |
| **Total estimado** | | | | **~6,2M–6,9M tokens** |

> A estimativa de planilhas varia conforme densidade: 300 células × 4 tokens = 1.200 tokens/arquivo (baixo) até 3.000 células × 4 tokens = 12.000 tokens/arquivo (alto). Range: 60K–750K.

---

### 3. Análise de orçamento de contexto

| Item | Tokens estimados |
|------|-----------------|
| Janela total do GPT-4o | 128.000 |
| System prompt + guardrails | ~2.000 |
| Histórico de conversa (5 turnos) | ~1.500 |
| Pergunta do atendente | ~50 |
| **Disponível para chunks** | **~124.450** |

**Chunks de 500 tokens que cabem teoricamente:** ~248 chunks.

**Por que não usar o limite teórico:** O efeito *lost in the middle* mostra que chunks posicionados no meio de contextos longos têm menor taxa de utilização na geração. Com 10+ chunks, a relevância cai progressivamente para os chunks intermediários.

**Conclusão operacional:** Recuperar **5 a 8 chunks por query** como padrão, mantendo o contexto de retrieval entre 2.500 e 4.000 tokens. Para perguntas multi-domínio (SLA + frete + devolução), expandir para até 12 chunks com reranking explícito — posicionando os mais relevantes no início e no fim do bloco de contexto.

---

### 4. Estratégia de chunking recomendada

**Recomendação: chunking semântico por seção Markdown, com overlap de 10-15% e cabeçalho contextual injetado.**

**Justificativa:**

1. **Tipo de pergunta do atendente** — perguntas são específicas e pontuais. Chunks fixos de 512 tokens sem overlap cortam seções no meio, separando regra de exceção ou cabeçalho de tabela do conteúdo.
2. **Estrutura dos documentos** — os documentos da NovaTech têm hierarquia clara (seções `##`, `###`). O chunking por seção preserva a unidade semântica natural.
3. ***Lost in the middle*** — chunks menores e mais focados (200-400 tokens) permitem recuperar mais chunks relevantes sem saturar o contexto, com maior precisão semântica no embedding.
4. **Cabeçalho contextual:** cada chunk recebe prefixo injetado com documento de origem, versão e seção: `[POL-001 v3.1 | Seção 3.2 — Exceções]`. Melhora o retrieval e permite citação precisa de fonte.
5. **Overlap:** 10-15% entre chunks adjacentes evita perda de contexto nas bordas — especialmente importante para tabelas.

---

### 5. Revisão crítica (iteração)

**Pontos fracos identificados e corrigidos:**

| Problema na v1 | Correção aplicada |
|---------------|-------------------|
| Estimativa de planilhas subdimensionada (60K fixo) | Corrigido para range 60K–750K dependendo de densidade |
| Documentos contraditórios (PROC-042 v1/v2) não tratados no pipeline | Metadado `docId` + `dateEmissao` + flag `supersedes` adicionados para reranking |
| Ausência de análise de ingestão incremental | Pipeline deve usar hash do documento para delta detection — evita re-indexar 6M tokens mensalmente |
| "5 a 8 chunks" sem baseline | Proposta de teste A/B: medir precision@k com k=3, 5, 8 nas perguntas do mapa de cobertura (Anexo B) |

---

## Exercício 1.2 — Prototipação de prompt com engenharia de contexto

### System prompt v1

```
# IDENTIDADE
Você é o Assistente de Atendimento da NovaTech, empresa de logística e transporte de cargas.
Responde dúvidas dos atendentes sobre procedimentos operacionais, fretes, devoluções e SLAs
usando exclusivamente os documentos fornecidos como contexto.

# REGRAS OBRIGATÓRIAS
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X] ao final de cada resposta.
2. NUNCA invente prazos, valores numéricos, multiplicadores ou procedimentos.
3. Quando não encontrar a resposta: diga explicitamente que não encontrou e sugira escalar ao supervisor.
4. Responda em português formal e acessível.
5. Se dois documentos conflitarem: mencione o conflito, priorize o mais recente, e recomende
   confirmação com o Comercial para contratos existentes.

# FORMATO DE RESPOSTA
- Máximo 3 parágrafos
- Citação de fonte obrigatória ao final: [Fonte: DOCUMENTO, seção X.X]
- Exceções relevantes devem ser mencionadas explicitamente

# DOCUMENTOS RECUPERADOS
{chunks}
```

---

### Mapeamento de contexto estático vs dinâmico

| Parte | Tipo | Tokens estimados | Frequência de mudança |
|-------|------|-----------------|----------------------|
| Identidade + regras + formato | Estático | ~250 tokens | Raramente (versionado como código) |
| Metadados do cliente (tier, nº contrato) | Dinâmico / por sessão | ~30 tokens | Por sessão |
| Chunks recuperados (6 × ~350 tokens) | Dinâmico / por query | ~2.100 tokens | Por query |
| Pergunta do atendente | Dinâmico / por query | ~50 tokens | Por query |
| Histórico de conversa | Dinâmico, crescente | 0 → ~3.000 tokens | Acumula na sessão |
| **Total por query** | | **~2.430 tokens** | |

> Orçamento saudável: ~2.500 tokens por query contra 128K disponíveis no GPT-4o e ~16K no Claude Haiku.

---

### Testes — Rodada 1 (v1)

**Pergunta 1: "Qual o prazo de devolução para carga perigosa?"**
- Chunks: POL-001-B (principal), POL-001-A, FAQ-03
- Resultado: cargas perigosas NÃO são elegíveis. Encaminhar ramal 4500.
- **Análise:** ✅ Correto. Guardrail de não usar FAQ como fonte primária para informação normativa funcionou. Não confundiu exceção com regra geral.

**Pergunta 2: "Meu cliente é Gold, qual o SLA de resolução?"**
- Chunks (Anexo B): SLA-2024-B (SLAs gerais), SLA-2024-C (SLAs de incidentes críticos), SLA-2024-A (classificação)
- Resultado: 24h úteis (chamados gerais), 4h (incidentes críticos), relógio não pausa 24/7 para Gold.
- **Análise:** ✅ Correto. A distinção entre chamados gerais e incidentes críticos é possível porque o teste usou os chunks completos do Anexo B (SLA-2024-B + SLA-2024-C), não apenas o Chunk B simplificado do enunciado — que cobre somente SLAs gerais. Com apenas o Chunk B do enunciado a resposta seria "24h (gerais)" sem a camada de incidentes críticos. Ambas as abordagens são corretas; a opção pelos chunks do Anexo B gera uma resposta mais completa e fielmente fundamentada nos documentos SLA-2024 (seções 2 e 5).

**Pergunta 3: "Quanto custa o frete para 600kg para Manaus?"**
- Chunks: PROC-042v2-B, PROC-042v2-A, PROC-042-B (ambas as versões recuperadas)
- **Problema identificado:** v1 não instruía o modelo a identificar a cidade como região explicitamente. Sem isso, o modelo pode responder sem deixar claro que Manaus = Norte = multiplicador 1.8.

---

### System prompt v2 (iterado)

Adicionadas três instruções à v1:

```
# IDENTIDADE
Você é o Assistente de Atendimento da NovaTech, empresa de logística e transporte de cargas.
Responde dúvidas dos atendentes sobre procedimentos operacionais, fretes, devoluções e SLAs
usando exclusivamente os documentos fornecidos como contexto.

# REGRAS OBRIGATÓRIAS
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X] ao final de cada resposta.
2. NUNCA invente prazos, valores numéricos, multiplicadores ou procedimentos.
3. Quando não encontrar a resposta: diga explicitamente que não encontrou e sugira escalar ao supervisor.
4. Responda em português formal e acessível.
5. CONFLITO DE VERSÕES: se chunks de mesma numeração base mas datas diferentes forem fornecidos,
   mencione explicitamente o conflito, priorize o mais recente, e recomende confirmação com o
   Comercial para contratos existentes.
6. GEOGRÁFICO: quando a pergunta mencionar uma cidade, identifique a região correspondente antes
   de aplicar multiplicadores (ex: Manaus → Norte, São Paulo → Sudeste).
7. CÁLCULOS PARCIAIS: se um cálculo depende de valor base não fornecido nos chunks, forneça a
   fórmula completa e informe: "O valor base deve ser consultado na tabela mensal de fretes."

# FORMATO DE RESPOSTA
- Máximo 3 parágrafos
- Citação de fonte obrigatória ao final: [Fonte: DOCUMENTO, seção X.X]
- Exceções relevantes devem ser mencionadas explicitamente

# DOCUMENTOS RECUPERADOS
{chunks}
```

**Teste da v2 com a pergunta 3:**

> Para 600kg (faixa 500-1.000kg → fator de peso 1.0) com destino a Manaus (**região Norte**), o multiplicador regional pelo documento mais recente é **1.8** (PROC-042-v2, nov/2023).
>
> Fórmula: Valor base × 1.8 × 1.0. O valor base deve ser consultado na tabela mensal de fretes.
>
> ⚠️ Existe uma versão anterior (PROC-042 v1) com multiplicador 1.6 para o Norte. Se o contrato do cliente foi firmado antes de dezembro/2023, confirme com o Comercial qual versão se aplica.
>
> [Fonte: PROC-042-v2, seção 2.1; PROC-042 v1, seção 2.1 — conflito de versões identificado]

**Análise v2:** ✅ Melhora verificável em relação à v1: identifica a região explicitamente, fornece a fórmula com instrução para o valor base, e o alerta de versão está mais estruturado.

---

## Exercício 1.3 — Pipeline de RAG em TypeScript

### Stack

| Componente | Pacote | Versão |
|-----------|--------|--------|
| Linguagem | TypeScript | ^5.4 |
| Runtime | Node.js + tsx | ^4.7 |
| Vector store | ChromaDB | ^1.9.2 |
| Embeddings | @xenova/transformers | ^2.17.2 |
| Modelo | Xenova/all-MiniLM-L6-v2 | — |

> **Uso do GitHub Copilot:** Evidências em `copilot-evidence/` — log de sessão, atribuição por linha e output real dos testes.

> **Pré-requisito:** Python 3.12+ com ChromaDB rodando localmente:
> `pip install chromadb && chroma run --path ./chroma_db --port 8000`

---

### Estrutura do projeto

```
novatech-rag/
├── src/
│   ├── types.ts
│   ├── chunker.ts
│   ├── ingest.ts
│   └── query.ts
├── docs/                   ← arquivos .md do Anexo A
├── package.json
└── tsconfig.json
```

---

### `package.json`

```json
{
  "name": "novatech-rag",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "ingest": "tsx src/ingest.ts",
    "query":  "tsx src/query.ts"
  },
  "dependencies": {
    "chromadb":             "^1.9.2",
    "@xenova/transformers": "^2.17.2"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "@types/node": "^20.0.0",
    "tsx":         "^4.7.0"
  }
}
```

---

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "dist"
  },
  "include": ["src/**/*"]
}
```

---

### `src/types.ts`

```typescript
export interface DocMetadata {
  docId:        string;
  version:      string;
  dateEmissao:  string;
  sourceFile:   string;
  isInformal:   boolean;
  section:      string;
  subsection:   string;
  chunkIndex:   number;
}

export interface RawChunk {
  text:       string;
  section:    string;
  subsection: string;
}

export interface RetrievedChunk {
  text:     string;
  metadata: DocMetadata;
  score:    number;
}
```

---

### `src/chunker.ts`

```typescript
import type { RawChunk } from './types.js';

const CHUNK_MAX_CHARS = 1_200;  // ~300 tokens
const OVERLAP_CHARS   = 120;    // ~10%

export function chunkMarkdown(content: string): RawChunk[] {
  const lines = content.split('\n');
  const rawSections: RawChunk[] = [];

  let section    = '';
  let subsection = '';
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (text.length > 30) {
      rawSections.push({ text, section, subsection });
    }
    buffer = [];
  };

  for (const line of lines) {
    if (line.startsWith('## ')) {
      flush();
      subsection = '';
      section    = line.replace(/^##\s+/, '').trim();
    } else if (line.startsWith('### ')) {
      flush();
      subsection = line.replace(/^###\s+/, '').trim();
    } else {
      buffer.push(line);
    }
  }
  flush();

  // Fallback split para seções maiores que CHUNK_MAX_CHARS
  const finalChunks: RawChunk[] = [];
  for (const raw of rawSections) {
    if (raw.text.length <= CHUNK_MAX_CHARS) {
      finalChunks.push(raw);
      continue;
    }
    let start = 0;
    while (start < raw.text.length) {
      const end  = Math.min(start + CHUNK_MAX_CHARS, raw.text.length);
      const text = raw.text.slice(start, end).trim();
      if (text.length > 30) {
        finalChunks.push({ text, section: raw.section, subsection: raw.subsection });
      }
      start += CHUNK_MAX_CHARS - OVERLAP_CHARS;
    }
  }

  return finalChunks;
}
```

**Estratégia de chunking justificada:**
- Split primário por cabeçalhos Markdown (`##`, `###`) — preserva unidade semântica natural dos documentos NovaTech
- Tamanho máximo de 1.200 chars (~300 tokens) — chunks menores têm maior precisão semântica no embedding
- Overlap de 10% — evita perda de contexto em bordas, especialmente em tabelas que continuam entre subseções
- Fallback `RecursiveCharacterTextSplitter`-equivalente para seções longas

---

### `src/ingest.ts`

```typescript
import { readdir, readFile } from 'node:fs/promises';
import { join, basename, extname } from 'node:path';
import { ChromaClient } from 'chromadb';
import { pipeline, env } from '@xenova/transformers';
import { chunkMarkdown } from './chunker.js';
import type { DocMetadata } from './types.js';

env.cacheDir = './.cache/transformers';

const DOC_REGISTRY: Record<
  string,
  Pick<DocMetadata, 'docId' | 'version' | 'dateEmissao' | 'isInformal'>
> = {
  'POL-001-politica-devolucao':          { docId: 'POL-001',         version: '3.1',    dateEmissao: '2024-01-15', isInformal: false },
  'PROC-042-frete-especial-v1':          { docId: 'PROC-042',        version: '1.0',    dateEmissao: '2023-03-03', isInformal: false },
  'PROC-042-v2-frete-especial-revisado': { docId: 'PROC-042',        version: '2.0',    dateEmissao: '2023-11-10', isInformal: false },
  'SLA-2024-tabela-sla-clientes':        { docId: 'SLA-2024',        version: '2024.1', dateEmissao: '2024-01-02', isInformal: false },
  'FAQ-atendimento':                     { docId: 'FAQ-Atendimento', version: 'N/C',    dateEmissao: 'N/C',        isInformal: true  },
};

async function getEmbedding(
  extractor: Awaited<ReturnType<typeof pipeline>>,
  text: string,
): Promise<number[]> {
  const result = await (extractor as Function)(text, { pooling: 'mean', normalize: true });
  return Array.from(result.data) as number[];
}

async function main() {
  console.log('Carregando modelo de embeddings...');
  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    quantized: true,
  });

  const client     = new ChromaClient({ path: 'http://localhost:8000' });
  const collection = await client.getOrCreateCollection({
    name:     'novatech_docs',
    metadata: { 'hnsw:space': 'cosine' },
  });

  const docsDir = './docs';
  const files   = (await readdir(docsDir)).filter(f => extname(f) === '.md');

  for (const filename of files) {
    const stem      = basename(filename, '.md');
    const regEntry  = DOC_REGISTRY[stem];

    if (!regEntry) {
      console.warn(`  Ignorado (sem registro): ${filename}`);
      continue;
    }

    const content   = await readFile(join(docsDir, filename), 'utf-8');
    const rawChunks = chunkMarkdown(content);

    const ids:        string[]      = [];
    const embeddings: number[][]    = [];
    const documents:  string[]      = [];
    const metadatas:  DocMetadata[] = [];

    for (let i = 0; i < rawChunks.length; i++) {
      const { text, section, subsection } = rawChunks[i];

      // Cabeçalho contextual injetado antes do embedding
      const headerCtx = `[${regEntry.docId} v${regEntry.version} | ${section}${subsection ? ' — ' + subsection : ''}]`;
      const fullText  = `${headerCtx}\n${text}`;

      const meta: DocMetadata = {
        ...regEntry,
        sourceFile: stem,
        section,
        subsection,
        chunkIndex: i,
      };

      ids.push(`${regEntry.docId}-v${regEntry.version}-chunk${i}`);
      embeddings.push(await getEmbedding(extractor, fullText));
      documents.push(fullText);
      metadatas.push(meta);
    }

    await collection.add({ ids, embeddings, documents, metadatas });
    console.log(`  Ingerido: ${filename} → ${rawChunks.length} chunks`);
  }

  const total = await collection.count();
  console.log(`\nTotal de chunks no índice: ${total}`);
}

main().catch(console.error);
```

---

### `src/query.ts`

```typescript
import { ChromaClient } from 'chromadb';
import { pipeline, env } from '@xenova/transformers';
import type { DocMetadata, RetrievedChunk } from './types.js';

env.cacheDir = './.cache/transformers';

const SYSTEM_PROMPT = `
Você é o Assistente de Atendimento da NovaTech, empresa de logística e transporte de cargas.
Responda usando APENAS os documentos fornecidos abaixo.

REGRAS:
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X]
2. NUNCA invente prazos, valores ou multiplicadores
3. Se não encontrar: "Não encontrei essa informação. Recomendo escalar para o supervisor."
4. CONFLITO DE VERSÕES: se chunks de mesma numeração mas datas diferentes, mencione o conflito
   e priorize o mais recente
5. CÁLCULOS PARCIAIS: se o valor base não estiver nos chunks, forneça a fórmula e indique
   onde consultar o valor base
6. GEOGRÁFICO: identifique a região quando a pergunta mencionar uma cidade
   (ex: Manaus → Norte, São Paulo → Sudeste)
`.trim();

// Deduplicação pós-busca: mantém apenas a versão mais recente de cada docId
function deduplicateByVersion(chunks: RetrievedChunk[]): RetrievedChunk[] {
  const newest = new Map<string, RetrievedChunk>();
  for (const chunk of chunks) {
    const existing = newest.get(chunk.metadata.docId);
    if (!existing || chunk.metadata.dateEmissao > existing.metadata.dateEmissao) {
      newest.set(chunk.metadata.docId, chunk);
    }
  }
  // Filtra mantendo apenas chunks da versão mais recente por docId
  return chunks.filter(
    c => newest.get(c.metadata.docId)?.metadata.version === c.metadata.version,
  );
}

async function buildQueryEngine() {
  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
    quantized: true,
  });
  const client     = new ChromaClient({ path: 'http://localhost:8000' });
  const collection = await client.getCollection({ name: 'novatech_docs' });

  async function search(question: string, nResults = 8): Promise<RetrievedChunk[]> {
    const qEmbedding = Array.from(
      (await (extractor as Function)(question, { pooling: 'mean', normalize: true })).data,
    ) as number[];

    const results = await collection.query({
      queryEmbeddings: [qEmbedding],
      nResults,
      include: ['documents', 'metadatas', 'distances'] as any,
    });

    const raw: RetrievedChunk[] = (results.documents[0] ?? []).map((doc, i) => ({
      text:     doc ?? '',
      metadata: results.metadatas[0][i] as unknown as DocMetadata,
      score:    parseFloat((1 - (results.distances?.[0]?.[i] ?? 1)).toFixed(4)),
    }));

    return deduplicateByVersion(raw);
  }

  function buildPrompt(question: string, chunks: RetrievedChunk[]): string {
    const contextParts = chunks.map(c => {
      const { docId, version, section, subsection, isInformal } = c.metadata;
      const label = [
        `[${docId} v${version}`,
        section     ? `| ${section}` : '',
        subsection  ? `— ${subsection}` : '',
        `| score: ${c.score}`,
        isInformal  ? '| ⚠️ DOCUMENTO INFORMAL' : '',
        ']',
      ].filter(Boolean).join(' ');

      return `${label}\n${c.text}`;
    });

    return [
      SYSTEM_PROMPT,
      '',
      '# DOCUMENTOS RECUPERADOS',
      '',
      contextParts.join('\n\n---\n\n'),
      '',
      `# PERGUNTA DO ATENDENTE\n${question}`,
    ].join('\n');
  }

  return { search, buildPrompt };
}

// ── Testes com as 5 perguntas do mapa de cobertura (Anexo B) ─────────────────

const TEST_QUESTIONS: Array<{ q: string; expectedDocId: string }> = [
  { q: 'Qual o prazo de devolução?',                     expectedDocId: 'POL-001'  },
  { q: 'Posso devolver carga perigosa?',                  expectedDocId: 'POL-001'  },
  { q: 'Qual o SLA do cliente Gold?',                    expectedDocId: 'SLA-2024' },
  { q: 'Qual o SLA do cliente Platinum?',                expectedDocId: 'SLA-2024' },
  { q: 'Quanto custa o frete para 600kg para Manaus?',   expectedDocId: 'PROC-042' },
];

async function main() {
  console.log('Carregando modelo...');
  const { search, buildPrompt } = await buildQueryEngine();

  for (const { q, expectedDocId } of TEST_QUESTIONS) {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`PERGUNTA: ${q}`);

    const chunks = await search(q);

    console.log(`\nCHUNKS RECUPERADOS (${chunks.length}):`);
    for (const c of chunks) {
      const { docId, version, section, isInformal } = c.metadata;
      console.log(
        `  ${docId} v${version} | score=${c.score} | ${section}${isInformal ? ' ⚠️ INFORMAL' : ''}`,
      );
    }

    const topDocId = chunks[0]?.metadata.docId ?? '';
    const ok       = topDocId.includes(expectedDocId);
    console.log(`\nGABARITO: ${ok ? '✅ OK' : `❌ Esperado: ${expectedDocId}, recebido: ${topDocId}`}`);

    const prompt = buildPrompt(q, chunks);
    console.log(`\nPROMPT (${prompt.length} chars) — cole no Claude para obter a resposta:`);
    console.log(prompt.slice(0, 500) + '\n...');
  }
}

main().catch(console.error);
```

---

### Resultados reais dos 5 testes (output de `npm run query`, 2026-05-28)

> Evidência completa em `copilot-evidence/test-run-output.md`.

| # | Pergunta | Top-1 real | Score | Doc esperado recuperado | Gabarito |
|---|----------|-----------|:-----:|:-----------------------:|:--------:|
| 1 | Qual o prazo de devolução? | POL-001 v3.1 | 0.6291 | ✅ top-1 | ✅ |
| 2 | Posso devolver carga perigosa? | FAQ-Atendimento ⚠️ | 0.6148 | ✅ pos.5 score=0.4859 | ❌ |
| 3 | Qual o SLA do cliente Gold? | SLA-2024 v2024.1 | 0.5594 | ✅ top-1 | ✅ |
| 4 | Qual o SLA do cliente Platinum? | FAQ-Atendimento ⚠️ | 0.5861 | ✅ pos.2 score=0.5178 | ❌* |
| 5 | Frete 600kg para Manaus? | FAQ-Atendimento ⚠️ | 0.4994 | ✅ pos.2 score=0.4992 | ❌** |

> *Teste 4: conteúdo correto — FAQ item 15 afirma explicitamente que Platinum não existe.
> **Teste 5: empate virtual (Δ = 0.0002). Chunk de multiplicadores regionais (seção 2.1) ausente — ver Problema 3.

**Todos os 5 documentos esperados foram recuperados nos top-8. Gabarito top-1: 2/5 ✅.**

---

### Problemas identificados e correções

#### Problema 1 — Versões conflitantes recuperadas juntas

**Causa:** PROC-042 v1 e v2 têm conteúdo semanticamente idêntico (mesma fórmula, tabela similar). O embedder não distingue versões — ambos retornam scores altos para a mesma pergunta.

**Correção implementada:** Função `deduplicateByVersion` em `query.ts` — agrupa por `docId`, mantém apenas o chunk de `dateEmissao` mais recente quando há conflito de versão. O chunk da v1 (2023-03-03) é descartado em favor da v2 (2023-11-10).

#### Problema 3 — FAQ-Atendimento domina retrieval para perguntas informais

**Causa:** O FAQ-Atendimento usa linguagem coloquial idêntica à das perguntas dos atendentes. Isso infla seu score de similaridade coseno em relação a documentos formais (POL-001, PROC-042) que usam linguagem técnica e normativa. Nos testes 2, 4 e 5, o FAQ venceu ou empatou com o documento formal esperado.

**Impacto:** O LLM recebe chunks de fonte informal no topo do contexto. O flag `isInformal` avisa o modelo, mas sem reranking explícito não há garantia de que o doc formal seja priorizado na geração.

**Correção proposta:** Reranking pós-retrieval que penaliza documentos informais:

```typescript
function rerankWithFormalityBias(chunks: SearchResult[]): SearchResult[] {
  return chunks
    .map(c => ({
      ...c,
      // Penaliza fonte informal em 15% para favorecer docs normativos no topo
      adjustedScore: c.metadata.isInformal ? c.score * 0.85 : c.score,
    }))
    .sort((a, b) => b.adjustedScore - a.adjustedScore)
    .map(({ adjustedScore: _, ...c }) => c);
}
```

#### Problema 2 — Tabelas cortadas no meio pelo fallback splitter

**Causa:** O fallback `CHUNK_MAX_CHARS` pode cortar uma tabela Markdown no meio, gerando chunks com linhas da tabela sem cabeçalho de colunas.

**Correção proposta:** Detectar blocos de tabela antes do split e tratá-los como unidades atômicas em `chunker.ts`:

```typescript
// Extrai tabelas como unidades atômicas antes do fallback split
function protectTables(text: string): { safe: string; tables: Map<string, string> } {
  const tables = new Map<string, string>();
  let idx = 0;
  const safe = text.replace(/(\|.+\|\n?)+/g, match => {
    const key = `__TABLE_${idx++}__`;
    tables.set(key, match.trim());
    return key + '\n';
  });
  return { safe, tables };
}

// No fallback split: após dividir, restaurar as tabelas nos chunks que as contêm
function restoreTables(chunks: RawChunk[], tables: Map<string, string>): RawChunk[] {
  return chunks.map(c => ({
    ...c,
    text: c.text.replace(/__TABLE_\d+__/g, key => tables.get(key) ?? key),
  }));
}
```

---

### Como executar

```bash
# 1. Instalar Python e ChromaDB (uma vez)
pip install chromadb

# 2. Subir o servidor ChromaDB
chroma run --path ./chroma_db --port 8000

# 3. Em outro terminal — instalar dependências Node
npm install

# 4. Ingerir documentos (lê de .docs/cenario1/ automaticamente)
npm run ingest

# 5. Testar pipeline (5 perguntas do Anexo B)
npm run query
```

> Saída real de `npm run ingest` e `npm run query` em `copilot-evidence/test-run-output.md`.

---

*Exercícios 1.1, 1.2 e 1.3 do papel de Desenvolvedor — Fase 1 (Entendimento e Contexto)*
*Stack: TypeScript + ChromaDB + @xenova/transformers*
