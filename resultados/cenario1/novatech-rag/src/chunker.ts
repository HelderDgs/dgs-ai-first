// ◆ Copilot: sugeriu estrutura geral da função com closure `flush` e
//   lógica de fallback com overlap; constantes e threshold (>30) ajustados manualmente.
import type { RawChunk } from './types.js';

const CHUNK_MAX_CHARS = 1_200;
const OVERLAP_CHARS   = 120;

export function chunkMarkdown(content: string): RawChunk[] {
  const lines    = content.split('\n');
  const sections: RawChunk[] = [];
  let section    = '';
  let subsection = '';
  let buffer: string[] = [];

  // ◆ Copilot: padrão de closure flush() sugerido para evitar repetição no loop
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
}
