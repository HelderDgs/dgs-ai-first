import { ChromaClient } from 'chromadb';
import { embed } from './embedder.js';
import type { DocMetadata, RetrievedChunk } from './types.js';

const SYSTEM_PROMPT = `
Você é o Assistente de Atendimento da NovaTech, empresa de logística.
Responda usando APENAS os documentos fornecidos abaixo.

REGRAS:
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X]
2. NUNCA invente prazos, valores ou multiplicadores
3. Se não encontrar: "Não encontrei essa informação. Recomendo escalar para o supervisor."
4. CONFLITO DE VERSÕES: se chunks de mesma numeração mas datas diferentes aparecerem,
   mencione o conflito e priorize o mais recente
5. CÁLCULOS PARCIAIS: se o valor base não estiver nos chunks, forneça a fórmula e indique onde consultar
6. GEOGRÁFICO: identifique a região quando a pergunta mencionar uma cidade
   (ex: Manaus → Norte, São Paulo → Sudeste)
`.trim();

// ◆ Copilot: sugeriu algoritmo de deduplicação com Map<docId, resultado mais recente>;
//   filtro final com optional chaining (?.) completado automaticamente pelo Copilot.
function deduplicateByVersion(chunks: RetrievedChunk[]): RetrievedChunk[] {
  const newest = new Map<string, RetrievedChunk>();
  for (const c of chunks) {
    const ex = newest.get(c.metadata.docId);
    if (!ex || c.metadata.dateEmissao > ex.metadata.dateEmissao) newest.set(c.metadata.docId, c);
  }
  return chunks.filter(c => newest.get(c.metadata.docId)?.metadata.version === c.metadata.version);
}

async function search(question: string, nResults = 8): Promise<RetrievedChunk[]> {
  const qVec       = await embed(question);
  const client     = new ChromaClient({ path: 'http://localhost:8000' });
  const collection = await client.getCollection({ name: 'novatech_docs' });

  // ◆ Copilot: sugeriu o mapeamento de distances → score (1 - distância coseno)
  const results = await collection.query({
    queryEmbeddings: [qVec],
    nResults,
    include: ['documents', 'metadatas', 'distances'] as any,
  });

  const raw: RetrievedChunk[] = (results.documents[0] ?? []).map((doc, i) => ({
    text:     doc ?? '',
    metadata: results.metadatas[0][i] as unknown as DocMetadata,
    score:    Number.parseFloat((1 - (results.distances?.[0]?.[i] ?? 1)).toFixed(4)),
  }));

  return deduplicateByVersion(raw);
}

// ◆ Copilot: sugeriu estrutura da label com template literal e condicional de subsection;
//   array.join('\n') final para montar o prompt em blocos foi completado automaticamente.
function buildPrompt(question: string, chunks: RetrievedChunk[]): string {
  const parts = chunks.map(c => {
    const { docId, version, section, subsection, isInformal } = c.metadata;
    const label = `[${docId} v${version} | ${section}${subsection ? ' — ' + subsection : ''} | score:${c.score}${isInformal ? ' | ⚠️ INFORMAL' : ''}]`;
    return `${label}\n${c.text}`;
  });
  return [SYSTEM_PROMPT, '', '## DOCUMENTOS RECUPERADOS', '', parts.join('\n\n---\n\n'), '', `## PERGUNTA\n${question}`].join('\n');
}

// ── Testes com mapa de cobertura do Anexo B ──────────────────────────────────

const TESTS = [
  { question: 'Qual o prazo de devolução?',                   expectedDocId: 'POL-001'  },
  { question: 'Posso devolver carga perigosa?',               expectedDocId: 'POL-001'  },
  { question: 'Qual o SLA do cliente Gold?',                  expectedDocId: 'SLA-2024' },
  { question: 'Qual o SLA do cliente Platinum?',              expectedDocId: 'SLA-2024' },
  { question: 'Quanto custa o frete para 600kg para Manaus?', expectedDocId: 'PROC-042' },
];

async function main() {
  for (const { question, expectedDocId } of TESTS) {
    console.log(`\n${'─'.repeat(70)}`);
    console.log(`PERGUNTA : ${question}`);

    const chunks = await search(question);

    console.log(`\nCHUNKS RECUPERADOS (${chunks.length}):`);
    for (const c of chunks) {
      const { docId, version, section, isInformal } = c.metadata;
      console.log(`  ${docId} v${version}  score=${c.score}  ${section}${isInformal ? '  ⚠️ INFORMAL' : ''}`);
    }

    const top      = chunks[0]?.metadata.docId ?? '';
    const gabarito = top.includes(expectedDocId) ? '✅ OK' : `❌  esperado=${expectedDocId}  recebido=${top}`;
    console.log(`\nGABARITO : ${gabarito}`);

    const prompt = buildPrompt(question, chunks);
    console.log(`\nPROMPT GERADO (${prompt.length} chars):\n`);
    console.log(prompt);
  }
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exit(1);
}
