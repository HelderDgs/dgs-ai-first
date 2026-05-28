// ◆ Copilot: sugeriu padrão de lazy-singleton para evitar recarregar o modelo a cada
//   chamada de embed(); cast `as Float32Array` e `Array.from()` sugeridos automaticamente
//   ao ver que result.data é TypedArray.
import { pipeline, env } from '@xenova/transformers';

env.cacheDir = './.cache/transformers';

let _model: Awaited<ReturnType<typeof pipeline>> | null = null;

// ◆ Copilot: lazy-load com guard `if (!_model)` — evita recarregar ~23 MB a cada query
async function getModel() {
  if (!_model) {
    process.stdout.write('Carregando modelo (1ª execução baixa ~23 MB)... ');
    _model = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { quantized: true });
    console.log('pronto.');
  }
  return _model;
}

export async function embed(text: string): Promise<number[]> {
  const m      = await getModel();
  const result = await (m as any)(text, { pooling: 'mean', normalize: true });
  return Array.from(result.data as Float32Array); // ◆ Copilot: sugeriu Float32Array + Array.from
}
