// ◆ Copilot: sugeriu imports de 'node:fs/promises' e 'node:path' em bloco;
//   padrão __dirname via fileURLToPath sugerido ao detectar ESM (type: module no package.json).
import { readdir, readFile } from 'node:fs/promises';
import { resolve, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChromaClient } from 'chromadb';
import { embed } from './embedder.js';
import { chunkMarkdown } from './chunker.js';
import type { DocMetadata } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// src/ → novatech-rag/ → cenario1/ → resultados/ → dgs-ai-first/ → .docs/cenario1/
const DOCS_DIR  = resolve(__dirname, '../../../../.docs/cenario1');

// ◆ Copilot: sugeriu estrutura Record<string, Pick<DocMetadata,...>> para o registry;
//   campos e valores preenchidos manualmente com base nos documentos do Anexo A.
const REGISTRY: Record<string, Pick<DocMetadata, 'docId' | 'version' | 'dateEmissao' | 'isInformal'>> = {
  'POL-001-politica-devolucao':          { docId: 'POL-001',         version: '3.1',    dateEmissao: '2024-01-15', isInformal: false },
  'PROC-042-frete-especial-v1':          { docId: 'PROC-042',        version: '1.0',    dateEmissao: '2023-03-03', isInformal: false },
  'PROC-042-v2-frete-especial-revisado': { docId: 'PROC-042',        version: '2.0',    dateEmissao: '2023-11-10', isInformal: false },
  'SLA-2024-tabela-sla-clientes':        { docId: 'SLA-2024',        version: '2024.1', dateEmissao: '2024-01-02', isInformal: false },
  'FAQ-atendimento':                     { docId: 'FAQ-Atendimento', version: 'N/C',    dateEmissao: 'N/C',        isInformal: true  },
};

async function main() {
  console.log(`Lendo documentos de: ${DOCS_DIR}\n`);

  // ◆ Copilot: sugeriu getOrCreateCollection com metadata hnsw:space para cosine similarity
  const client     = new ChromaClient({ path: 'http://localhost:8000' });
  const collection = await client.getOrCreateCollection({
    name:     'novatech_docs',
    metadata: { 'hnsw:space': 'cosine' },
  });

  const files = (await readdir(DOCS_DIR))
    .filter(f => extname(f) === '.md' && REGISTRY[basename(f, '.md')]);

  if (files.length === 0) {
    console.error(`Nenhum .md encontrado em: ${DOCS_DIR}`);
    process.exit(1);
  }

  let total = 0;

  for (const filename of files) {
    const stem    = basename(filename, '.md');
    const entry   = REGISTRY[stem];
    const content = await readFile(resolve(DOCS_DIR, filename), 'utf-8');
    const chunks  = chunkMarkdown(content);

    const ids:        string[]                                    = [];
    const embeddings: number[][]                                  = [];
    const documents:  string[]                                    = [];
    const metadatas:  Record<string, string | number | boolean>[] = [];

    // ◆ Copilot: sugeriu estrutura do loop com batch de ids/embeddings/documents/metadatas
    for (let i = 0; i < chunks.length; i++) {
      const { text, section, subsection } = chunks[i];
      const header   = `[${entry.docId} v${entry.version} | ${section}${subsection ? ' — ' + subsection : ''}]`;
      const fullText = `${header}\n${text}`;

      const meta: DocMetadata = {
        ...entry, sourceFile: stem, section, subsection, chunkIndex: i,
      };

      ids.push(`${entry.docId}-v${entry.version}-chunk${i}`);
      embeddings.push(await embed(fullText));
      documents.push(fullText);
      metadatas.push(meta as unknown as Record<string, string | number | boolean>);
    }

    await collection.add({ ids, embeddings, documents, metadatas });
    total += chunks.length;
    console.log(`  ✔  ${filename}  →  ${chunks.length} chunks`);
  }

  const count = await collection.count();
  console.log(`\nTotal: ${count} chunks indexados`);
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exit(1);
}
