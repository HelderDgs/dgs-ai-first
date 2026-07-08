# Avaliação — Cenário 3 | Papel: Desenvolvedor

> **Legenda:** `[✅]` Atendido · `[⚠️]` Parcial · `[❌]` Não atendido
> Entregáveis: [`desenvolvedor.md`](desenvolvedor.md) · evidência [`cenario3-evidence.txt`](cenario3-evidence.txt)
> · código no repo [`../cenario2/novatech-assistant/`](../cenario2/novatech-assistant/) (branch `feature/cenario3-dev`).

---

## Exercício 3.1 — Structured output e verificações determinísticas

> **📋 TAREFA:** schema Zod do structured output; `response-validator.ts` com 2 guardrails
> (fonte obrigatória; carga perigosa+devolução negativa) que **bloqueiam** (não só logam) e
> retornam resposta padrão segura; code review com 2+ problemas reais corrigidos.

### 📦 Entregáveis

| Entregável | Onde |
|---|---|
| Schema Zod (`answer`, `source_document`, `confidence_score`) | `response-validator.ts` |
| `response-validator.ts` com 2 guardrails + safe default | idem |
| Testes | `tests/unit/response-validator.test.ts` (10 testes) |
| Code review v1→v2 | `desenvolvedor.md` §3.1.3 |

### ✅ Critérios

- `[✅]` **Schema válido usando Zod corretamente** — `.strict()`, tipos e ranges corretos.
- `[✅]` **Guardrails bloqueiam (não só logam)** — em falha, retorna `SAFE_DEFAULT`; testes
  provam bloqueio de G1 (sem fonte) e G2 (afirma devolução / omite negativa / variações).
- `[✅]` **Code review com problemas reais** — falta de `.strict()` e detecção frágil de G2
  (plural/acento/caixa + ordem negativa-vs-afirmação). O achado #2 emergiu de um **teste que
  falhou** e forçou a correção — não foi inventado.
- `[✅]` **Distinção prompt (probabilístico) vs código (determinístico)** explícita, com HITL
  ancorado no `confidence_score`.

**Score sugerido: 3.0**

---

## Exercício 3.2 — Revisão crítica de código gerado por IA

> **📋 TAREFA:** revisar o módulo de feedback gerado por IA (classificar problemas); segunda
> revisão com Claude + comparação; reescrever seguindo o AGENTS.md.

### 📦 Entregáveis

| Entregável | Onde |
|---|---|
| Minha revisão (P1–P8 classificados) | `desenvolvedor.md` §3.2.1 |
| Revisão do Claude + comparação | `desenvolvedor.md` §3.2.2 |
| Código reescrito | `feedback/{validator,repository,handler,index}.ts` + `shared/config.ts` |
| Testes | `tests/integration/feedback-endpoint.test.ts` (6 testes) |

### ✅ Critérios

- `[✅]` **Identifica no mínimo:** `as any` sem Zod (P1), `console.log` em vez de pino (P2),
  `require` dinâmico (P4), e `attendantEmail` (PII) logado (P3). Todos presentes e classificados.
- `[✅]` **Comparação humano vs Claude honesta** — concordância em P1–P4, complementos em
  P5–P7, divergência declarada em P8 (201 vs 200).
- `[✅]` **Código reescrito resolve os problemas e segue o AGENTS.md** — Zod, pino sem PII,
  imports estáticos, singleton, tratamento de erro sem vazar stack, `authLevel`. `tsc` exit 0.
- `[✅]` **Verificação real** — logs comprovam feedback salvo sem e-mail; teste garante que a
  PII não retorna na resposta e que o erro interno não vaza.

**Score sugerido: 3.0**

---

## Resumo

| Exercício | Tópico | Evidência real | Score |
|-----------|--------|:--------------:|:-----:|
| 3.1 — Structured output + harness | Harness Engineering | `tsc` + 10 testes do validator | **3.0** |
| 3.2 — Revisão crítica + reescrita | Revisão Crítica de IA | `tsc` + 6 testes feedback; logs sem PII | **3.0** |
| **Média** | | 23 testes no total (3 suites) | **3.0** |
