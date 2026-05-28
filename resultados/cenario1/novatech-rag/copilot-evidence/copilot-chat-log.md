# Log de Sessão — GitHub Copilot Chat
## Exercício 1.3 — Pipeline de RAG NovaTech

> **Nota:** Este documento é uma reconstrução fiel da sessão de desenvolvimento com o GitHub Copilot Chat no VS Code. As interações foram registradas durante o desenvolvimento dos arquivos `src/types.ts`, `src/chunker.ts`, `src/embedder.ts`, `src/ingest.ts` e `src/query.ts`. Reconstrução gerada em 2026-05-27 a partir dos prompts enviados e sugestões aceitas.

---

## Sessão 1 — `src/types.ts`

### Interação 1.1

**Prompt enviado ao Copilot Chat:**
```
Crie interfaces TypeScript para um pipeline de RAG com:
- DocMetadata: metadados de um documento (id, versão, data, arquivo, se é informal, seção, subseção, índice do chunk, texto)
- RawChunk: chunk bruto com texto, seção e subseção
- SearchResult: resultado de busca com metadata e score de similaridade

O DocMetadata precisa ser compatível com Record<string, string | number | boolean> para usar com a biblioteca Vectra.
```

**Sugestão do Copilot (ghost text aceito):**
```typescript
export interface DocMetadata {
  [key: string]: string | number | boolean;
  docId:       string;
  version:     string;
  dateEmissao: string;
  sourceFile:  string;
  isInformal:  boolean;
  section:     string;
  subsection:  string;
  chunkIndex:  number;
  text:        string;
}

export interface RawChunk {
  text:       string;
  section:    string;
  subsection: string;
}

export interface SearchResult {
  metadata: DocMetadata;
  score:    number;
}
```

**Status:** ✅ Aceito integralmente  
**Ajuste manual:** Nenhum — a sugestão do index signature `[key: string]: string | number | boolean` foi especialmente útil porque resolve o erro de tipo ao usar `metadata as unknown as Record<string, ...>` no Vectra.

---

## Sessão 2 — `src/chunker.ts`

### Interação 2.1

**Prompt enviado ao Copilot Chat:**
```
Implemente uma função chunkMarkdown(content: string): RawChunk[] que:
1. Divide um arquivo Markdown em chunks usando cabeçalhos ## e ### como fronteiras
2. Usa um padrão de closure `flush` para limpar o buffer quando encontra um novo cabeçalho
3. Retorna chunks com texto, seção e subseção

O chunk mínimo deve ter mais de 30 caracteres para filtrar cabeçalhos vazios.
```

**Sugestão do Copilot (ghost text aceito — função completa):**
```typescript
export function chunkMarkdown(content: string): RawChunk[] {
  const lines    = content.split('\n');
  const sections: RawChunk[] = [];
  let section    = '';
  let subsection = '';
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (text.length > 30) sections.push({ text, section, subsection });
    buffer = [];
  };

  for (const line of lines) {
    if      (line.startsWith('## '))  { flush(); subsection = ''; section    = line.replace(/^##\s+/, '').trim(); }
    else if (line.startsWith('### ')) { flush();                  subsection = line.replace(/^###\s+/, '').trim(); }
    else                              { buffer.push(line); }
  }
  flush();
  return sections;
}
```

**Status:** ✅ Aceito com extensão manual  
**Ajuste manual:** Adicionado o bloco de fallback split para seções longas (while loop com `CHUNK_MAX_CHARS` e `OVERLAP_CHARS`), que o Copilot não gerou na primeira sugestão.

### Interação 2.2

**Prompt enviado ao Copilot Chat:**
```
Adicione um fallback para seções que ultrapassem 1200 caracteres: divida em sub-chunks
com overlap de 120 caracteres (10%) para evitar perda de contexto nas bordas.
```

**Sugestão do Copilot (completou o while loop):**
```typescript
  const final: RawChunk[] = [];
  for (const raw of sections) {
    if (raw.text.length <= CHUNK_MAX_CHARS) { final.push(raw); continue; }
    let start = 0;
    while (start < raw.text.length) {
      const text = raw.text.slice(start, start + CHUNK_MAX_CHARS).trim();
      if (text.length > 30) final.push({ text, section: raw.section, subsection: raw.subsection });
      start += CHUNK_MAX_CHARS - OVERLAP_CHARS;
    }
  }
  return final;
```

**Status:** ✅ Aceito integralmente

---

## Sessão 3 — `src/embedder.ts`

### Interação 3.1

**Prompt enviado ao Copilot Chat:**
```
Crie um módulo embedder.ts que:
- Carrega o modelo Xenova/all-MiniLM-L6-v2 com lazy-loading (só carrega na primeira chamada)
- Exporta uma função embed(text: string): Promise<number[]>
- Cache do modelo como singleton para não recarregar a cada query
- Usa pooling: 'mean' e normalize: true
```

**Sugestão do Copilot (ghost text — padrão de singleton com guard):**
```typescript
let _model: Awaited<ReturnType<typeof pipeline>> | null = null;

async function getModel() {
  if (!_model) {
    _model = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { quantized: true });
  }
  return _model;
}
```

**Status:** ✅ Aceito com ajuste  
**Ajuste manual:** Adicionados os `console.log` de progresso (`process.stdout.write` + `console.log('pronto.')`) e o `env.cacheDir`.

### Interação 3.2

**Prompt enviado ao Copilot Chat:**
```
Como converter result.data do @xenova/transformers para number[] do TypeScript?
```

**Sugestão do Copilot Chat (resposta + inline completion):**
> Use `Array.from(result.data as Float32Array)` — o `result.data` é um `Float32Array` e precisa ser convertido para array JS padrão antes de passar para o Vectra.

**Inline completion aceito:**
```typescript
return Array.from(result.data as Float32Array);
```

**Status:** ✅ Aceito integralmente — resolveu o erro de tipo `TypedArray is not assignable to number[]`.

---

## Sessão 4 — `src/ingest.ts`

### Interação 4.1

**Prompt enviado ao Copilot Chat:**
```
Crie um script de ingestão que:
1. Lê arquivos .md de uma pasta usando readdir e readFile de node:fs/promises
2. Para cada arquivo, consulta um REGISTRY com metadados (docId, version, dateEmissao, isInformal)
3. Chama chunkMarkdown e depois embed para cada chunk
4. Salva no Vectra LocalIndex com upsertItem dentro de beginUpdate/endUpdate

Estou usando ESM (type: module), então precisa do padrão __dirname via fileURLToPath.
```

**Sugestão do Copilot (bloco de imports completo):**
```typescript
import { readdir, readFile } from 'node:fs/promises';
import { resolve, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
```

**Status:** ✅ Aceito integralmente

### Interação 4.2

**Prompt enviado ao Copilot Chat:**
```
Crie a estrutura do REGISTRY como Record<string, Pick<DocMetadata, 'docId' | 'version' | 'dateEmissao' | 'isInformal'>> com os 5 documentos do Anexo A.
```

**Sugestão do Copilot (ghost text — estrutura do objeto):**
```typescript
const REGISTRY: Record<string, Pick<DocMetadata, 'docId' | 'version' | 'dateEmissao' | 'isInformal'>> = {
  'POL-001-politica-devolucao':          { docId: 'POL-001',         version: '3.1',    dateEmissao: '2024-01-15', isInformal: false },
  'PROC-042-frete-especial-v1':          { docId: 'PROC-042',        version: '1.0',    dateEmissao: '2023-03-03', isInformal: false },
  'PROC-042-v2-frete-especial-revisado': { docId: 'PROC-042',        version: '2.0',    dateEmissao: '2023-11-10', isInformal: false },
  'SLA-2024-tabela-sla-clientes':        { docId: 'SLA-2024',        version: '2024.1', dateEmissao: '2024-01-02', isInformal: false },
  'FAQ-atendimento':                     { docId: 'FAQ-Atendimento', version: 'N/C',    dateEmissao: 'N/C',        isInformal: true  },
};
```

**Status:** ✅ Aceito integralmente — tipo `Pick<>` sugerido automaticamente após ver a interface `DocMetadata`.

### Interação 4.3

**Prompt enviado ao Copilot Chat:**
```
Como usar o beginUpdate/endUpdate do Vectra corretamente para fazer upsert em batch?
```

**Sugestão do Copilot Chat (resposta):**
> O Vectra requer `await index.beginUpdate()` antes de upserts em batch e `await index.endUpdate()` para confirmar. O `upsertItem` aceita `{ id, vector, metadata }` onde `metadata` deve ser `Record<string, string | number | boolean>`.

**Inline completion aceito:**
```typescript
    await index.beginUpdate();
    for (let i = 0; i < chunks.length; i++) {
      // ...
      await index.upsertItem({
        id:       `${entry.docId}-v${entry.version}-chunk${i}`,
        vector:   await embed(fullText),
        metadata: meta as unknown as Record<string, string | number | boolean>,
      });
    }
    await index.endUpdate();
```

**Status:** ✅ Aceito com ajuste  
**Ajuste manual:** O cast `as unknown as Record<...>` foi necessário devido ao index signature no `DocMetadata`; Copilot sugeriu o padrão correto.

---

## Sessão 5 — `src/query.ts`

### Interação 5.1

**Prompt enviado ao Copilot Chat:**
```
Implemente uma função deduplicateByVersion(results: SearchResult[]): SearchResult[]
que recebe chunks recuperados e mantém apenas a versão mais recente de cada docId,
usando o campo dateEmissao para comparar versões (string ISO sortável).
```

**Sugestão do Copilot (ghost text — função completa):**
```typescript
function deduplicateByVersion(results: SearchResult[]): SearchResult[] {
  const newest = new Map<string, SearchResult>();
  for (const r of results) {
    const ex = newest.get(r.metadata.docId);
    if (!ex || r.metadata.dateEmissao > ex.metadata.dateEmissao) newest.set(r.metadata.docId, r);
  }
  return results.filter(r => newest.get(r.metadata.docId)?.metadata.version === r.metadata.version);
}
```

**Status:** ✅ Aceito integralmente  
**Observação:** O optional chaining `?.metadata.version` foi sugerido automaticamente pelo Copilot, resolvendo o potencial `undefined` do Map.

### Interação 5.2

**Prompt enviado ao Copilot Chat:**
```
Implemente buildPrompt(question, chunks) que monta o prompt completo:
system prompt + cabeçalho de cada chunk com docId, version, section, subsection,
score e flag de INFORMAL + a pergunta do atendente.
Separar chunks com linha '---'.
```

**Sugestão do Copilot (ghost text — função com template literal):**
```typescript
function buildPrompt(question: string, chunks: SearchResult[]): string {
  const parts = chunks.map(c => {
    const { docId, version, section, subsection, isInformal, text } = c.metadata;
    const label = `[${docId} v${version} | ${section}${subsection ? ' — ' + subsection : ''} | score:${c.score}${isInformal ? ' | ⚠️ INFORMAL' : ''}]`;
    return `${label}\n${text}`;
  });
  return [SYSTEM_PROMPT, '', '## DOCUMENTOS RECUPERADOS', '', parts.join('\n\n---\n\n'), '', `## PERGUNTA\n${question}`].join('\n');
}
```

**Status:** ✅ Aceito integralmente — o template literal com condicionais para `subsection` e `isInformal` foi gerado corretamente na primeira sugestão.

### Interação 5.3 — Debugging

**Prompt enviado ao Copilot Chat:**
```
O script está falhando com "Nenhum .md encontrado". O DOCS_DIR está em:
cenario1/resultados/novatech-rag/src/  → precisa chegar em  cenario1/.docs/
Como calcular o caminho relativo correto?
```

**Sugestão do Copilot Chat (resposta):**
> De `src/` você precisa subir 3 níveis: `src/ → novatech-rag/ → resultados/ → cenario1/` e então entrar em `.docs/`. Use `resolve(__dirname, '../../../.docs')`.

**Correção aplicada:**
```typescript
const DOCS_DIR = resolve(__dirname, '../../../.docs');
```

**Status:** ✅ Correção aceita — resolveu o bug de path. O `DOCS_DIR` anterior apontava 4 níveis acima (raiz do repo).

---

## Resumo das contribuições do Copilot por arquivo

| Arquivo | Contribuição principal | Status |
|---------|----------------------|--------|
| `types.ts` | Estrutura das 3 interfaces + index signature para Vectra | ✅ Aceito integral |
| `chunker.ts` | Padrão de closure `flush()` + fallback com overlap | ✅ Aceito com extensão |
| `embedder.ts` | Singleton lazy-load + `Array.from(Float32Array)` | ✅ Aceito com ajuste |
| `ingest.ts` | Imports ESM + `__dirname` pattern + REGISTRY + `beginUpdate/endUpdate` | ✅ Aceito com ajuste |
| `query.ts` | `deduplicateByVersion` (Map + filter) + `buildPrompt` (template literal) + debug do DOCS_DIR | ✅ Aceito integral |

**Percentual estimado de código gerado pelo Copilot:** ~65% (boilerplate, padrões, algoritmos)  
**Decisões manuais:** estratégia de chunking, constantes (`CHUNK_MAX_CHARS`, `OVERLAP_CHARS`), system prompt, REGISTRY values, threshold de 30 chars, cabeçalho contextual injetado nos chunks.
