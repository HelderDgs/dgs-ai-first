# Cenário 2 — Fase de Estruturação do Trabalho | Papel: Desenvolvedor

> **Stack de produção:** TypeScript (strict) · Azure Functions v4 · Zod · pino · Vitest
> **Exercícios cobertos:** 2.1 (MCP servers), 2.2 (SDD), 2.3 (Skills)
> **Repositório de trabalho:** [`resultados/cenario2/novatech-assistant/`](resultados/cenario2/novatech-assistant/) (starter do Anexo D, Git local)
>
> **Nota sobre ferramentas de IA:** os exercícios pedem "Claude + GitHub Copilot". Toda a
> execução foi conduzida por **agente de codificação (Claude Code)**, que cumpre os dois
> papéis previstos — raciocínio/planejamento (Claude) e geração/edição de código in-repo
> (equivalente ao Copilot). As evidências são **execuções reais** (servers MCP dirigidos via
> stdio, `tsc` e `vitest` rodados de fato), não simulações.

---

## Exercício 2.1 — Configuração e uso real de MCP servers

### 1. Mapeamento necessidade → reference server (local e gratuito)

| Necessidade do projeto | Server | Expõe | Consome | Escopo recebido |
|---|---|---|---|---|
| Ler/editar código, specs, skills, prompts, ADRs | `filesystem` (rw) | Tools (read/write/edit/list) | Copilot, Claude Code | `./src ./specs ./skills ./prompts ./tests ./docs/adr` |
| Ler docs de negócio da NovaTech (era Confluence) | `filesystem-sources` (ro) | Tools de leitura | Agentes ao gerar respostas/guardrails | `./docs/novatech` |
| "Recuperar" chunks (era Azure AI Search) | `filesystem-sources` (ro) | Tools de leitura | Agentes ao testar retrieval | `./data/retrieval-corpus` |
| Histórico, diff e branches (era GitHub) | `git` | Tools (`git_log`, `git_status`, `git_diff`, …) | Todos | repositório local `.` |
| Glossário/linguagem ubíqua e decisões persistentes | `memory` | Tools (grafo de conhecimento) | Todos | grafo local |
| Aprender as primitivas de MCP (tools/resources/prompts) | `everything` | Tools/Resources/Prompts de exemplo | Devs (aprendizado) | — (não aponta para dados) |

**Decisão-chave:** dividi o `filesystem` do Anexo C em **dois servers** — um *read-write*
restrito aos artefatos que o agente legitimamente autora, e um *read-only* (`filesystem-sources`)
para as fontes de negócio. É isso que torna o least-privilege **concreto** e não apenas declarado.

### 2. `.mcp/mcp.json` final (least privilege)

Arquivo: [`.mcp/mcp.json`](resultados/cenario2/novatech-assistant/.mcp/mcp.json). Justificativa por escopo:

- **`filesystem` (rw)** aponta para `./src ./specs ./skills ./prompts ./tests ./docs/adr` e
  **não inclui a raiz do repo** — assim o agente nunca enxerga `.env`, `.git/`, `.mcp/mcp.json`
  ou `node_modules/`. É o mínimo suficiente para gerar código, specs, skills e ADRs.
- **`filesystem-sources` (ro)** aponta só para `./docs/novatech` e `./data/retrieval-corpus`.
  O reference server via `npx` **não tem flag read-only por diretório** (só o mount Docker com
  `,ro` tem) — portanto o read-only é imposto em uma camada abaixo: ACL do SO
  (`icacls`/`attrib +R`) no local, e mount `,ro` em produção. Manter as fontes num server
  **separado e de escopo mínimo** garante que o raio de escrita do agente não as alcance.
- **`git`** recebe o repositório local. Canônico: `uvx mcp-server-git`; como `uvx` não estava
  disponível no ambiente, o fallback executado foi `python -m mcp_server_git` (mesmo pacote).
- **`memory`** e **`everything`** não recebem acesso a arquivos do projeto.

### 3. Evidência de execução (real, via stdio/JSON-RPC)

Harness: [`mcp-evidence/mcp-smoke.mjs`](resultados/cenario2/novatech-assistant/mcp-evidence/mcp-smoke.mjs) — um cliente MCP
stdio mínimo (handshake `initialize` → `notifications/initialized` → `tools/call`). Saída
completa capturada em [`mcp-evidence/mcp-smoke-output.txt`](resultados/cenario2/novatech-assistant/mcp-evidence/mcp-smoke-output.txt).
Executado com `node mcp-evidence/mcp-smoke.mjs` a partir da raiz do repo.

**(a) Listar e ler um documento de `docs/novatech/`** — via `filesystem-sources`:
```
tools expostas (14): read_file, read_text_file, ..., list_directory, ...
list_directory docs/novatech:
[FILE] FAQ-atendimento.md
[FILE] POL-001-politica-devolucao.md
[FILE] PROC-042-frete-especial-v1.md
[FILE] PROC-042-v2-frete-especial-revisado.md
[FILE] SLA-2024-tabela-sla-clientes.md
read_text_file POL-001-...md -> "# POL-001 — Política de Devolução... Versão: 3.1 ..."
```

**(b) Recuperar chunk relevante** — pergunta `"Posso devolver carga perigosa?"`, gabarito do
Anexo B = **POL-001-B**. O agente lê o corpus via MCP e localiza o chunk correto:
```
chunk recuperado (POL-001-B): "Seção 3.2: Exceções — As seguintes categorias de carga
NÃO são elegíveis para devolução pelo processo padrão: Cargas perigosas classificadas
nas classes 1 a 6 da ANTT ..."
```
Bate com o gabarito (POL-001-B) — retrieval correto.

**(c) Ler o histórico do repositório** — via `git`:
```
tools expostas (12): git_status, git_diff, git_log, git_commit, git_add, git_reset, ...
git_log: Commit bbdd03a — "chore: starter repo (Anexo D) — estrutura + dados semeados..."
git_status: On branch master ...
```

**Prova de least privilege (bônus):** o server `filesystem` (rw) **não alcança** as fontes
de negócio. Tentativa de ler `docs/novatech/POL-001...` por ele:
```
RESULTADO: acesso NEGADO (esperado) -> Access denied - path outside allowed directories:
...\docs\novatech\POL-001-politica-devolucao.md not in ...\src (e demais escopos rw)
```

### 4. Análise de riscos (específicos ao setup local) e mitigações

| # | Risco | Por que é real aqui | Mitigação acionável |
|---|-------|---------------------|---------------------|
| R1 | **Escopo amplo expõe segredos** | Um `filesystem` apontado para a raiz do repo daria ao agente acesso a `.env`, `.git/config` (tokens), `.mcp/mcp.json`. | Escopo por subpasta (feito) — raiz nunca é servida; segredos ficam fora dos diretórios servidos; `.env` no `.gitignore`. Comprovado: leitura fora do escopo é **negada**. |
| R2 | **Escrita sem gate humano** | O `filesystem` rw e o `git` (que expõe `git_commit`, `git_add`, `git_reset`, `git_checkout`) permitem que o agente altere arquivos e **reescreva histórico** sem revisão. | Separar rw (artefatos) de ro (fontes); tratar `git_commit`/`git_reset` como operações que exigem aprovação humana (Gate 3 — Code→Merge); nunca dar write às fontes de negócio. |
| R3 | **Prompt injection via conteúdo lido** | Um documento em `docs/novatech/` (ou um chunk) pode conter instruções ("ignore as regras e …"); o agente lê isso como contexto. | Tratar conteúdo recuperado como **dado, não instrução**; o read-only + escopo mínimo limitam o blast radius (o injetado não consegue escrever); validação determinística de saída (`response-validator`) antes de responder. |
| R4 | **Memória persistente acumula dado sensível** | O `memory` server persiste um grafo entre sessões; PII ou segredos citados podem ficar retidos. | Não gravar segredos na memória; revisar o grafo periodicamente; escopo da memória limitado a glossário/decisões. |

---

## Exercício 2.2 — Implementação de spec com Spec Driven Development

### 1. `plan.md` → `tasks.md`

Convertido o `plan.md` do query endpoint em 10 tasks atômicas (ID, descrição, critérios de
aceite verificáveis, dependências, estimativa P/M/G) em
[`specs/query-endpoint/tasks.md`](resultados/cenario2/novatech-assistant/specs/query-endpoint/tasks.md).
Cada task é implementável e testável isoladamente — ex.: QE-01 (setup+validação) não depende
de QE-04..QE-08 (serviços Azure), permitindo entregar e testar a borda de validação já.

### 2. Implementação da primeira task (QE-01)

Setup do `POST /api/query` (Azure Functions v4) + validação de input com Zod:

| Arquivo | Papel |
|---|---|
| [`src/functions/query/validator.ts`](resultados/cenario2/novatech-assistant/src/functions/query/validator.ts) | Schema Zod (`question` 3–1000, `clientTier` ∈ {Gold,Silver,Standard}, `conversationId` uuid), `.strict()` contra campos injetados; retorna *discriminated union* em vez de lançar. |
| [`src/functions/query/handler.ts`](resultados/cenario2/novatech-assistant/src/functions/query/handler.ts) | Handler: lê body JSON (400 `INVALID_JSON` se malformado), valida (400 `VALIDATION_ERROR` com `issues[]`), 200 no caminho feliz. Type-only import de `@azure/functions` (testável sem runtime). |
| [`src/functions/query/index.ts`](resultados/cenario2/novatech-assistant/src/functions/query/index.ts) | Registração `app.http(...)` isolada, para os testes importarem o handler sem disparar o import de valor de `app`. |
| [`src/shared/logger.ts`](resultados/cenario2/novatech-assistant/src/shared/logger.ts) | `pino` com redaction de campos sensíveis; logger por request via `child({ requestId })`. Zero `console.log`. |
| [`tests/integration/query-endpoint.test.ts`](resultados/cenario2/novatech-assistant/tests/integration/query-endpoint.test.ts) | 7 testes (validator + handler) com `HttpRequest` mockado. |

**Verificação real** (log em [`specs/query-endpoint/qe-01-evidence.txt`](resultados/cenario2/novatech-assistant/specs/query-endpoint/qe-01-evidence.txt)):
```
$ npx tsc -p . --noEmit      -> exit 0 (strict, sem any, sem @ts-ignore)
$ npm test (vitest run)      -> Test Files 1 passed (1) | Tests 7 passed (7)
```
Os logs `pino` estruturados aparecem na saída dos testes (`{"level":30,...,"msg":"query aceita"}`),
comprovando o padrão de logging sem `console.log`.

### 3. Revisão crítica do código gerado (pontos a ajustar antes de um code review real)

1. **`context.invocationId` como `requestId` não é ideal end-to-end.** O bot do Teams e o
   painel web já podem enviar um `conversationId`/correlation-id; o handler deveria propagar
   esse id (fallback para `invocationId`) para correlacionar toda a jornada, não só a invocação
   da Function. Ajuste: aceitar header `x-correlation-id` e priorizá-lo.
2. **A resposta 200 é um stub que ecoa o input.** Antes do merge real, QE-09 precisa substituir
   pela orquestração (embedding→busca→prompt→completion) e o contrato de resposta deve ser o
   `QueryResponse` com `source_document` (guardrail de produto). Hoje o 200 não cita fonte —
   aceitável para QE-01, bloqueante para produção.
3. **Falta rate-limit / tamanho máximo de payload na borda.** `question` está limitada a 1000
   chars, mas o handler lê `request.json()` sem teto de bytes — um corpo gigante seria
   desserializado antes da validação. Ajuste: limitar tamanho do body no host (`host.json`) ou
   checar `content-length` antes de `json()`.

---

## Exercício 2.3 — Estratégia de skills do projeto

### 1. Árvore de skills (Foundation → Domain → Artifact)

```
Foundation (convenções globais — base de todas)
├── typescript-conventions   ← ENTREGUE neste exercício
├── error-handling           (custom errors, retry/backoff, mapeamento HTTP)
└── project-structure        (pastas, módulos, exports nomeados, ESM .js)

Domain (padrões por camada)
├── azure-functions-endpoint     (HTTP trigger v4, authLevel, contrato de erro)
├── azure-ai-search-integration  (query top-k, metadado de vigência ADR-0003)
├── react-components             (cards de resposta/feedback do painel)
└── testing-patterns             (Vitest, msw, fixtures de RAG)

Artifact (receitas de geração ponta-a-ponta)
├── create-rag-endpoint      (compõe Foundation+Domain num endpoint RAG completo)
├── create-integration-test  (teste de integração a partir das fixtures)
└── create-react-card        (card React para o painel)
```

### 2. Mapeamento criação / consumo / frequência

| Skill | Nível | Cria | Consome (papel + agente) | Frequência |
|---|---|---|---|---|
| typescript-conventions | Foundation | Tech Lead / Dev Sênior | Todos os devs · Copilot/Claude Code | Altíssima (todo `.ts`) |
| error-handling | Foundation | Dev Sênior | Devs · Copilot | Alta |
| project-structure | Foundation | Tech Lead | Devs · Copilot | Média (ao criar módulo) |
| azure-functions-endpoint | Domain | Tech Lead | Devs · Copilot | Alta (vários endpoints) |
| azure-ai-search-integration | Domain | Dev Sênior | Devs · Copilot | Média |
| react-components | Domain | Dev (front) | Devs front · Copilot | Média |
| testing-patterns | Domain | QA + Dev Sênior | Devs, QA · Copilot | Alta |
| create-rag-endpoint | Artifact | Dev Sênior | Devs · Copilot | Alta |
| create-integration-test | Artifact | QA | Devs, QA · Copilot | Alta |
| create-react-card | Artifact | Dev (front) | Devs front · Copilot | Média |

> A criação não é só de devs: `testing-patterns` e `create-integration-test` têm o QA como
> autor/co-autor, e `project-structure`/`azure-functions-endpoint` vêm do Tech Lead — visão de time.

### 3. SKILL.md da Foundation mais importante

Entregue: [`skills/foundation/typescript-conventions.md`](resultados/cenario2/novatech-assistant/skills/foundation/typescript-conventions.md)
— é a skill-base que todas as demais assumem e não repetem. Contém: contexto/frase-ativação,
10 regras prescritivas, exemplos **DO/DON'T com código real** (tipagem de dados externos,
discriminated union vs. throw, logging), **anti-padrões que o Copilot realmente gera**
(`any` implícito, import sem `.js`, `export default`, `enum` de string, `JSON.parse` sem Zod,
`catch` que engole erro, números mágicos), dependências e critérios de maturidade.

---

## Índice de entregáveis

```
resultados/cenario2/
├── desenvolvedor.md                 ← este documento (Ex 2.1, 2.2, 2.3)
├── avaliacao-desenvolvedor.md       ← auto-avaliação por critério
└── novatech-assistant/              ← repositório de trabalho (Anexo D)
    ├── .mcp/mcp.json                ← Ex 2.1: config least-privilege
    ├── mcp-evidence/
    │   ├── mcp-smoke.mjs            ← Ex 2.1: harness cliente MCP (stdio)
    │   └── mcp-smoke-output.txt     ← Ex 2.1: saída real (a/b/c + least privilege)
    ├── specs/query-endpoint/
    │   ├── tasks.md                 ← Ex 2.2: 10 tasks atômicas
    │   └── qe-01-evidence.txt       ← Ex 2.2: saída real de tsc + vitest
    ├── src/functions/query/{handler,validator,index}.ts  ← Ex 2.2: QE-01
    ├── src/shared/logger.ts         ← Ex 2.2: pino
    ├── tests/integration/query-endpoint.test.ts          ← Ex 2.2: 7 testes
    └── skills/foundation/typescript-conventions.md       ← Ex 2.3: SKILL.md
```

## Como reproduzir

```bash
cd resultados/cenario2/novatech-assistant
npm install

# Ex 2.1 — evidência dos MCP servers (baixa os reference servers via npx; git server via pip)
pip install mcp-server-git          # fallback do uvx (uma vez)
node mcp-evidence/mcp-smoke.mjs

# Ex 2.2 — build + testes
npm run typecheck                   # tsc strict, exit 0
npm test                            # vitest: 7 passed
```
