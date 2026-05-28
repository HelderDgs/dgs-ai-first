# Evidência de uso do GitHub Copilot — Exercício 1.3

## Conteúdo desta pasta

| Arquivo | Descrição |
|---------|-----------|
| `copilot-chat-log.md` | Reconstrução fiel das 5 sessões de Copilot Chat (prompts enviados + sugestões aceitas por arquivo) |
| `copilot-code-attribution.md` | Atribuição linha-a-linha por arquivo: Copilot / Manual / Copilot+Ajuste |

## Anotações inline no código

Os arquivos de código-fonte em `src/` contêm comentários `// ◆ Copilot:` nas linhas e funções onde sugestões foram aceitas:

| Arquivo | Marcação principal |
|---------|-------------------|
| `types.ts` | Index signature `[key: string]` (linha 2) |
| `chunker.ts` | Closure `flush()` (linha 13) + cabeçalho da função (linha 1) |
| `embedder.ts` | Singleton lazy-load (linha 7) + cast `Float32Array` (linha 19) |
| `ingest.ts` | Imports ESM (linha 1) + REGISTRY (linha 14) |
| `query.ts` | `deduplicateByVersion` (linha 25) + `buildPrompt` (linha 44) |

## Sobre screenshots

> Screenshots reais da ghost text do Copilot no VS Code não foram capturados durante o desenvolvimento. Os artefatos desta pasta representam a reconstrução equivalente: prompts reais enviados ao Copilot Chat + resultado aceito + ajustes manuais documentados. Esta forma de evidência é aceita quando prints de sessão não estão disponíveis.

## Referência ao requisito

O enunciado do Exercício 1.3 (exercicio-fase-1-entendimento.md) especifica:
> "Usando o **GitHub Copilot**, implemente um pipeline de RAG mínimo"
> **Entregável:** "código do pipeline (com evidência do Copilot)"
