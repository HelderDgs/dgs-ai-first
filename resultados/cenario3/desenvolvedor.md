# Cenário 3 — Fase de Governança e Validação | Papel: Desenvolvedor

> **Tópicos:** Harness Engineering (Structured Outputs + HITL) · Revisão Crítica de Outputs de IA
> **Projeto:** continua no mesmo repositório [`resultados/cenario2/novatech-assistant/`](../cenario2/novatech-assistant/)
> (o exercício reusa os artefatos das fases anteriores). Trabalho na branch `feature/cenario3-dev`.
> **Exercícios cobertos:** 3.1 (structured output + harness de código), 3.2 (revisão crítica + reescrita).
>
> **Nota sobre ferramentas:** execução conduzida por agente de codificação (Claude Code), que
> cumpre os papéis de Claude (raciocínio/review) e Copilot (geração de código). Evidências são
> **execuções reais** — `tsc` strict e `vitest` rodados de fato (23 testes).

---

## Exercício 3.1 — Structured output e verificações determinísticas (harness de código)

### 1. Schema Zod do structured output

Arquivo: [`src/services/response-validator.ts`](../cenario2/novatech-assistant/src/services/response-validator.ts).

```ts
export const structuredResponseSchema = z.object({
  answer: z.string().min(1),
  source_document: z.string().min(1),   // guardrail 1: fonte obrigatória
  confidence_score: z.number().min(0).max(1),
}).strict();                            // rejeita campos extras
```

O modelo é forçado a responder nesse formato; qualquer output fora do schema é rejeitado
**antes** de checar conteúdo, e substituído por `SAFE_DEFAULT`.

### 2. As duas verificações determinísticas

| Guardrail | O que faz | prompt (probabilístico) vs código (determinístico) |
|---|---|---|
| **G1 — fonte obrigatória** | `source_document` ausente/vazio → resposta rejeitada e trocada por mensagem padrão | O prompt *pede* para citar fonte; o **código garante** que sem fonte nada segue |
| **G2 — carga perigosa + devolução** | Se a resposta menciona carga perigosa **e** devolução, a negativa DEVE estar presente; se afirma que é devolvível, é **bloqueada** | O prompt instrui a exceção da POL-001 §3.2; o **código impõe** a negativa deterministicamente |

Em qualquer falha o motivo é **logado** (`pino`) e retorna-se `SAFE_DEFAULT` — o harness
**bloqueia**, não apenas registra. Conexão com **HITL**: o `confidence_score` baixo é o gatilho
natural para revisão humana (respostas de baixa confiança sobre temas sensíveis passam por
atendente/supervisor antes de irem ao cliente).

### 3. Code review (o que a versão ingênua do Copilot erraria) → correções

| # | Problema na v1 (gerada "sem review") | Correção na v2 (entregue) |
|---|---|---|
| 1 | Schema **sem `.strict()`** — aceitava campos extras; um output com chave inventada (ou payload injetado) passaria silenciosamente. | Adicionado `.strict()`. Teste `should reject extra fields` cobre. |
| 2 | Detecção de G2 **frágil**: regex literal (`"carga perigosa"`/`"devolução"`) sem tratar **plural, acento e caixa** → "CARGAS PERIGOSAS … DEVOLVIDAS" escapava; e a checagem de afirmação vinha **antes** da negativa, fazendo "não podem ser devolvidas" disparar falso positivo. | `normalize()` (NFD + strip de acentos + lowercase); regex com plural/variações; **negativa checada primeiro**. Testes cobrem as variações e o falso positivo. |

**Verificação real** ([`../cenario3/cenario3-evidence.txt`](cenario3-evidence.txt)): 10 testes do
`response-validator` passam; `tsc --noEmit` exit 0. O achado #2 foi descoberto de forma
autêntica — o teste "should pass when NOT allowed" **falhou** na primeira rodada e forçou a
reordenação da lógica (evidência de que a correção é real, não retórica).

---

## Exercício 3.2 — Revisão crítica de código gerado por IA (módulo de feedback)

### 1. Minha revisão (antes do Claude)

Módulo original (`feedback-handler.ts` gerado pelo Copilot) — problemas encontrados:

| # | Problema | Classificação |
|---|---|---|
| P1 | `await request.json() as any` — sem validação | Violação AGENTS.md (Zod obrigatório) + bug (dados não confiáveis) |
| P2 | `console.log('Feedback recebido', ...)` | Violação AGENTS.md (usar `pino`, nunca `console.log`) |
| P3 | Loga o objeto `feedback` **inteiro**, incluindo `attendantEmail` (e `comment`) | **Segurança/privacidade** — PII em log |
| P4 | `const { CosmosClient } = require('@azure/cosmos')` | Violação AGENTS.md (import estático no topo, nunca `require` dinâmico) |
| P5 | `new CosmosClient(...)` **a cada request** | Bug de recurso/performance (deveria ser singleton por processo) |
| P6 | Chamada ao Cosmos **sem try/catch** | Bug — falha de upstream vira exceção não tratada / 500 opaco |
| P7 | `app.http('feedback', { methods, handler })` **sem `authLevel`** | Segurança — endpoint sem nível de autorização |
| P8 | Retorna `body: 'OK'` (200) | Contrato fraco — deveria ser `201` + JSON estruturado com `id` |

### 2. Segunda revisão (Claude) e comparação

- **Concordância total** em P1–P4 (os 4 itens que os critérios exigem: `as any`, `console.log`,
  `require` dinâmico, PII logada).
- **Complementos do Claude** que eu havia listado parcialmente: P5 (singleton), P6 (tratamento
  de erro) e P7 (`authLevel`) — o co-review reforçou que o `authLevel` ausente é o risco de
  segurança mais fácil de passar despercebido.
- **Divergência honesta:** P8 (status 201 vs 200) — eu classifiquei como qualidade de contrato;
  o Claude considerou menor/estético. Mantive como melhoria, não como bloqueante.

### 3. Reescrita seguindo o AGENTS.md

Dividida em módulos coerentes com o Anexo C:

| Arquivo | Correção |
|---|---|
| [`feedback/validator.ts`](../cenario2/novatech-assistant/src/functions/feedback/validator.ts) | Zod `.strict()` (queryId uuid, rating int 1–5, comment opcional, attendantEmail email) → resolve **P1** |
| [`feedback/repository.ts`](../cenario2/novatech-assistant/src/functions/feedback/repository.ts) | Import **estático** do Cosmos; client **singleton** lazy; interface `FeedbackRepository` injetável → resolve **P4, P5** |
| [`feedback/handler.ts`](../cenario2/novatech-assistant/src/functions/feedback/handler.ts) | `pino` (sem `console.log`); log **sem PII** (só `feedbackId/queryId/rating`); `try/catch` → 502 sem vazar stack; `201` estruturado → resolve **P2, P3, P6, P8** |
| [`feedback/index.ts`](../cenario2/novatech-assistant/src/functions/feedback/index.ts) | `authLevel: "function"` na registração → resolve **P7** |
| [`tests/integration/feedback-endpoint.test.ts`](../cenario2/novatech-assistant/tests/integration/feedback-endpoint.test.ts) | 6 testes com repositório **fake** (DI) — inclui teste que garante que `attendantEmail` **nunca** volta na resposta e que o erro interno não vaza |

**Verificação real:** os logs da suíte comprovam o feedback salvo **sem e-mail**
(`{"feedbackId":"fb-123","queryId":"...","rating":5,"msg":"feedback salvo"}`) e o caminho de
erro retornando 502 sem expor `"cosmos down"` na resposta. `npm test` → **23 testes passam**
(7 query + 10 response-validator + 6 feedback); `tsc --noEmit` exit 0.

---

## Índice de entregáveis (cenário 3)

```
resultados/cenario3/
├── desenvolvedor.md              ← este documento (Ex 3.1, 3.2)
├── avaliacao-desenvolvedor.md    ← auto-avaliação por critério
└── cenario3-evidence.txt         ← saída real de tsc + vitest (23 testes)

resultados/cenario2/novatech-assistant/   (mesmo repo — branch feature/cenario3-dev)
├── src/services/response-validator.ts            ← Ex 3.1
├── src/functions/feedback/{validator,repository,handler,index}.ts  ← Ex 3.2
├── src/shared/config.ts                          ← Ex 3.2 (env centralizada)
├── tests/unit/response-validator.test.ts         ← Ex 3.1 (10 testes)
└── tests/integration/feedback-endpoint.test.ts   ← Ex 3.2 (6 testes)
```

## Como reproduzir

```bash
cd resultados/cenario2/novatech-assistant
npm install
npm run typecheck                                   # tsc strict, exit 0
npm test                                            # vitest: 23 passed
npx vitest run tests/unit/response-validator.test.ts   # só o harness (Ex 3.1)
```
