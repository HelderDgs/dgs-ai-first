# Avaliação — Cenário 2 | Papel: Desenvolvedor

> **Legenda de status:** `[✅]` Atendido · `[⚠️]` Parcialmente atendido · `[❌]` Não atendido
> Referência dos entregáveis: [`desenvolvedor.md`](desenvolvedor.md) e o repositório
> [`novatech-assistant/`](novatech-assistant/).

---

## Exercício 2.1 — Configuração e uso real de MCP servers

> **📋 TAREFA:** mapear necessidades → reference servers locais/gratuitos; escrever
> `.mcp/mcp.json` com least privilege (fontes de negócio read-only); **subir os servers e
> comprovar uso** (ler doc, recuperar chunk, ler git); identificar 2+ riscos com mitigação.

### 📦 Entregáveis

| Entregável | Onde |
|---|---|
| Mapeamento necessidade → server | `desenvolvedor.md` §2.1.1 (tabela) |
| `.mcp/mcp.json` final | [`novatech-assistant/.mcp/mcp.json`](novatech-assistant/.mcp/mcp.json) |
| Harness + evidência de execução | [`mcp-evidence/mcp-smoke.mjs`](novatech-assistant/mcp-evidence/mcp-smoke.mjs) · [`mcp-smoke-output.txt`](novatech-assistant/mcp-evidence/mcp-smoke-output.txt) |
| Análise de riscos | `desenvolvedor.md` §2.1.4 (R1–R4) |

### ✅ Critérios de avaliação

- `[✅]` **Só servers locais/gratuitos** — `filesystem`, `git`, `memory`, `everything`
  (reference servers via `npx`/`python -m`). Nenhum serviço pago/externo.
- `[✅]` **Least privilege concreto** — dois `filesystem` servers (rw de artefatos, ro de
  fontes); raiz do repo nunca servida; justificativa por server. **Provado**: leitura de
  fonte de negócio pelo server rw retorna *Access denied*.
- `[✅]` **Evidência real de uso** — harness dirige os servers via stdio/JSON-RPC e captura
  (a) listar+ler doc, (b) recuperar chunk POL-001-B (bate com o gabarito do Anexo B),
  (c) `git_log`/`git_status`. Saída real em `mcp-smoke-output.txt`.
- `[✅]` **Riscos específicos ao setup local** — R1 exposição de segredos por escopo amplo,
  R2 escrita/commit sem gate, R3 prompt injection via conteúdo lido, R4 memória persistente;
  todas com mitigação acionável.

**Score sugerido: 3.0**

---

## Exercício 2.2 — Implementação de spec com Spec Driven Development

> **📋 TAREFA:** converter `plan.md` em `tasks.md` atômico; implementar a 1ª task (setup do
> endpoint + validação); revisar criticamente com 2+ ajustes reais.

### 📦 Entregáveis

| Entregável | Onde |
|---|---|
| `tasks.md` atômico (10 tasks) | [`specs/query-endpoint/tasks.md`](novatech-assistant/specs/query-endpoint/tasks.md) |
| Código da QE-01 | `handler.ts`, `validator.ts`, `index.ts`, `logger.ts` |
| Testes | [`tests/integration/query-endpoint.test.ts`](novatech-assistant/tests/integration/query-endpoint.test.ts) (7 testes) |
| Evidência build+test | [`qe-01-evidence.txt`](novatech-assistant/specs/query-endpoint/qe-01-evidence.txt) |
| Revisão crítica | `desenvolvedor.md` §2.2.3 (3 ajustes) |

### ✅ Critérios de avaliação

- `[✅]` **Tasks atômicas** — cada QE-NN tem ID, critérios de aceite verificáveis, dependências
  e estimativa; QE-01 é implementável/testável sem as tasks de serviços Azure.
- `[✅]` **Critérios de aceite verificáveis** — ex.: "body sem `question` → 400 com
  `issues[]`"; não há critério vago tipo "funcionar".
- `[✅]` **Código funcional e no padrão do plan** — TypeScript strict, Zod, Azure Functions v4,
  pino; `tsc --noEmit` exit 0 e `vitest` 7/7 (evidência real).
- `[✅]` **Revisão crítica com problemas reais** — correlation-id vs `invocationId`, resposta
  200 ainda é stub sem `source_document`, ausência de teto de bytes no body. Nenhum problema
  inventado; todos rastreáveis ao código entregue.

**Score sugerido: 3.0**

---

## Exercício 2.3 — Definição de estratégia de skills do projeto

> **📋 TAREFA:** definir a árvore Foundation→Domain→Artifact; mapear criação/consumo/frequência
> por papel; criar o SKILL.md da Foundation mais importante (base das demais).

### 📦 Entregáveis

| Entregável | Onde |
|---|---|
| Árvore de skills | `desenvolvedor.md` §2.3.1 |
| Mapeamento criação/consumo/frequência | `desenvolvedor.md` §2.3.2 (tabela) |
| SKILL.md Foundation | [`skills/foundation/typescript-conventions.md`](novatech-assistant/skills/foundation/typescript-conventions.md) |

### ✅ Critérios de avaliação

- `[✅]` **Árvore coerente** — 3 níveis; nenhuma skill órfã; Artifact compõe Foundation+Domain.
- `[✅]` **Criação/consumo com visão de time** — QA autora `testing-patterns` e
  `create-integration-test`; Tech Lead autora convenções e endpoint pattern.
- `[✅]` **SKILL.md concreto e prescritivo** — 10 regras, DO/DON'T com código real, anti-padrões
  que o Copilot realmente gera, dependências e critérios de maturidade.
- `[✅]` **Anti-padrões úteis** — `any` implícito, import sem `.js`, `export default`, `enum` de
  string, `JSON.parse` sem Zod, `catch` que engole erro, números mágicos.

**Score sugerido: 3.0**

---

## Resumo

| Exercício | Entregáveis | Evidência real | Score |
|-----------|:-----------:|:--------------:|:-----:|
| 2.1 — MCP servers | ✅ | servers dirigidos via stdio + least-privilege provado | **3.0** |
| 2.2 — SDD | ✅ | `tsc` strict + `vitest` 7/7 | **3.0** |
| 2.3 — Skills | ✅ | SKILL.md prescritivo com DO/DON'T | **3.0** |
| **Média** | | | **3.0** |
