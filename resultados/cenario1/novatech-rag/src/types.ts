// ◆ Copilot: gerou a estrutura das 3 interfaces a partir do prompt em português.
export interface DocMetadata {
  docId:       string;
  version:     string;
  dateEmissao: string;
  sourceFile:  string;
  isInformal:  boolean;
  section:     string;
  subsection:  string;
  chunkIndex:  number;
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
