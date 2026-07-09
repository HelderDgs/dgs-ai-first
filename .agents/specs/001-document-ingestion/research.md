# Research: Ingestão de Documentos

## SDK Azure AI Search — `@azure/search-documents`

**Contexto.** O pipeline de ingestão precisa de um cliente TypeScript para criar índices, fazer upsert de documentos com vetores e executar buscas semânticas no Azure AI Search.

**Alternativas:**

- **`@azure/search-documents`** — SDK oficial Microsoft para Azure AI Search; suporta busca vetorial, operações de índice e upload em batch; tipagem TypeScript completa; integração nativa com credenciais Azure (`AzureKeyCredential`, `DefaultAzureCredential`).
- **Chamadas REST diretas** — sem dependência extra, mas sem tipagem, sem tratamento de retry automático e com verbosidade elevada para operações de batch.

**Decisão:** `@azure/search-documents` (versão `^12.x`).

**Base de confirmação:** declarado SEM reserva em `AGENTS.md` (tabela Stack, linha "Busca semântica | Azure AI Search | SDK v3+"). A versão `^12.x` é a corrente do SDK v3+ no momento da spec.

**Consequências:** nova dependência de produção adicionada em `package.json`; singleton segue o padrão de `repository.ts`.

---

## SDK Azure OpenAI — `@azure/openai`

**Contexto.** O pipeline precisa chamar o endpoint `text-embedding-3-small` do Azure OpenAI para gerar vetores de 1.536 dimensões.

**Alternativas:**

- **`@azure/openai`** — SDK oficial Microsoft para Azure OpenAI; integração nativa com Azure AD e chaves de API; suporta embeddings e completions; consistente com o stack Azure-first do projeto.
- **`openai` (SDK da OpenAI Inc.)** — funciona com Azure OpenAI via configuração de `baseURL` e `apiVersion`; menos verboso para chamadas diretas, mas requer configuração manual do endpoint Azure e não segue a convenção `@azure/*` do projeto.

**Decisão:** `@azure/openai` (versão `^2.x`).

**Base de confirmação:** a skill do domínio (`SKILL.md` § "Integrações e dependências externas") e `AGENTS.md` nomeiam "Azure OpenAI" como serviço SEM reserva. O stack do projeto é consistentemente Azure-first (`@azure/cosmos`, `@azure/functions`, `@azure/search-documents`); `@azure/openai` segue a mesma convenção de pacote sem introduzir um padrão divergente.

**Consequências:** nova dependência de produção adicionada em `package.json`.

---

## Executor do script de ingestão — `tsx`

**Contexto.** O script `npm run ingest` precisa executar `src/pipeline/ingest.ts` diretamente sem um build step intermediário. O projeto tem `"type": "module"` e TypeScript strict, o que torna a execução direta de `.ts` via `node` não trivial.

**Alternativas:**

- **`tsx`** — executor TypeScript/ESM baseado em esbuild; `tsx src/pipeline/ingest.ts` funciona sem configuração adicional; mesma abordagem do protótipo de cenário 1 (`"ingest": "tsx src/ingest.ts"`).
- **`node dist/pipeline/ingest.js` (pós-build)** — requer executar `npm run build` antes de cada ingestão; mais adequado para deploy em produção, mais trabalhoso para desenvolvimento iterativo.
- **`node --experimental-transform-types`** — flag experimental do Node 22; suporta TypeScript nativo, mas a flag é experimental e pode mudar entre versões minor.

**Decisão:** `tsx` (versão `^4.x` como devDependency).

**Base de confirmação:** já adotado no cenário 1 (`resultados/cenario1/novatech-rag/package.json`, `devDependencies.tsx: "^4.7.0"`) para o mesmo padrão de script de ingestão. Precedente estabelecido no projeto sem reserva; `tsx` é devDependency — sem impacto na produção.

**Consequências:** `tsx` adicionado como devDependency em `package.json`; script `"ingest": "tsx src/pipeline/ingest.ts"` registrado em `scripts`.

---

## Pipeline como script Node, não Azure Function

**Contexto.** O pipeline de ingestão poderia ser implementado como uma Azure Function (HTTP trigger ou timer trigger) ou como script offline.

**Alternativas:**

- **Script offline (`tsx src/pipeline/ingest.ts`)** — execução manual ou em CI/CD; sem overhead de deploy de Function; simples de depurar e re-executar localmente.
- **Azure Function com timer trigger** — execução agendada pela infraestrutura Azure; maior complexidade de deploy e configuração de CRON.
- **Azure Function com HTTP trigger** — aciona sob demanda via HTTP; adiciona superfície de API desnecessária para uma operação administrativa.

**Decisão:** script offline.

**Base de confirmação:** a skill define explicitamente — *"O pipeline é **offline e batch** — executado antes de qualquer consulta e re-executado sempre que o corpus for atualizado. Não existe componente de ingestão em tempo de requisição."* (`SKILL.md` § "Visão geral do domínio").

**Consequências:** `ingest.ts` é um entrypoint Node direto; não importa `@azure/functions` nem exporta handlers. A execução em CI/CD é responsabilidade de configuração de pipeline, fora do escopo desta spec.
