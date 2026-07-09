---
name: assistant-query
description: >
  Esta é a documentação autoritativa do domínio Consulta ao Assistente do Assistente NovaTech.
  Cobre o endpoint POST /api/query, o pipeline RAG completo (embedding → busca semântica →
  construção de prompt → completion GPT-4o → montagem de resposta estruturada com source_document
  e confidence_score), as regras de validação de input, context budget, deduplicação de versões
  de documentos, tratamento de baixa confiança e integração com o serviço de validação de
  structured output. Use ao trabalhar com consulta ao assistente, query endpoint, perguntas de
  atendentes, geração de resposta, citação de fonte, score de confiança, clientTier, conversationId,
  Azure AI Search, Azure OpenAI, GPT-4o ou pipeline RAG.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Consulta ao Assistente

> **Maintaining this skill**
>
> Atualize sempre que o comportamento deste domínio mudar: nova regra de validação de input,
> mudança no context budget, nova política de retry, alteração no schema de resposta ou mudança
> na integração com os serviços externos. Refatorações internas que preservem as regras descritas
> aqui **não** justificam atualização — a skill descreve a decisão, não a estrutura do código.
> Divergência semântica entre skill e código sem decisão registrada que a resolva diretamente
> deve ser escalada para decisão humana — nunca ajuste a skill para combinar com o código nem
> o contrário.

## Visão geral do domínio

O domínio de Consulta ao Assistente expõe o ponto de entrada principal do Assistente NovaTech:
um endpoint HTTP que recebe perguntas de atendentes, orquestra o pipeline de RAG e devolve
uma resposta estruturada com citação de fonte e score de confiança.

O domínio resolve a necessidade dos atendentes de consultar regras e procedimentos da NovaTech
(fretes, devoluções, SLAs, cargas) sem pesquisa manual em documentos. O assistente responde
apenas com base nos documentos do corpus oficial — nunca inventa informações.

A dependência deste domínio em relação ao domínio de Ingestão de Documentos é estrita: o
pipeline de consulta pressupõe que o índice de chunks esteja disponível e atualizado no
Azure AI Search. O serviço de validação de structured output (domínio Guardrails e Validação
de Respostas) é chamado como etapa obrigatória antes da montagem da resposta final.

**Estado atual de implementação:** a validação de input e o handler stub (QE-01) estão
implementados e testados. O pipeline completo (QE-02 a QE-09) está especificado em tarefas
atômicas e com arquivos de placeholder criados, mas ainda não implementado.

## Regras de negócio

### Regra 1 — Validação de input

O corpo da requisição é validado com schema Zod **strict**:

| Campo | Tipo | Obrigatoriedade | Restrições |
|-------|------|-----------------|------------|
| `question` | string | Obrigatório | 3–1.000 caracteres após trim |
| `clientTier` | enum | Opcional | `"Gold"`, `"Silver"` ou `"Standard"` (conjunto fechado, SLA-2024) |
| `conversationId` | string | Opcional | Deve ser UUID válido; usado para correlação de logs em conversas multi-turno |

- Campos não listados acima são **rejeitados** pelo schema strict, reduzindo a superfície de
  ataque a payloads injetados.
- Corpo não-JSON retorna `400 INVALID_JSON`.
- Violação de schema retorna `400 VALIDATION_ERROR` com array `issues[]` descrevendo cada
  problema (campo e mensagem).
- O conjunto de tiers `clientTier` é **fechado e não extensível** por configuração — o schema
  enumera explicitamente os três valores possíveis, conforme SLA-2024.

### Regra 2 — Embedding da pergunta

A pergunta validada é convertida em vetor de embedding via Azure OpenAI antes da busca:

- Política de retry: backoff exponencial com jitter, máximo 3 tentativas em respostas 429 ou 5xx.
- Timeout configurável via módulo de configuração centralizado.
- Esgotamento do retry lança `UpstreamError`, mapeado para resposta HTTP 502.

### Regra 3 — Recuperação semântica de chunks

A busca no Azure AI Search retorna os **top-5 chunks** por similaridade coseno com o embedding
da pergunta:

- Resultado ordenado por score descendente.
- Cada chunk preserva os metadados: `documentId`, `section`, `version`, `score`.
- Quando não há match, retorna lista vazia — sem erro lançado.
- Os metadados de versão são preservados integralmente para a etapa de context budget
  (Regra 4), onde versões conflitantes são tratadas.

### Regra 4 — Context budget e resolução de versões (ADR-0002 / ADR-0003)

O prompt final é montado respeitando os seguintes limites de tokens:

- **System prompt:** aproximadamente 4.000 tokens (lido de `prompts/system-prompt.md`).
- **Chunks:** aproximadamente 8.000 tokens no total.
- Chunks que excedem o budget são **descartados** — os de maior score são mantidos; os demais
  são eliminados antes da geração.
- O número efetivo de chunks no contexto varia entre **5 e 12** dependendo do tamanho de cada
  chunk.

**Resolução de versões conflitantes (ADR-0003):** quando o conjunto recuperado contém chunks
do mesmo `documentId` em versões distintas, o chunk com a versão mais recente é **priorizado**;
a versão anterior é **sinalizada** no contexto (não silenciada), permitindo ao modelo reconhecer
a existência de versões anteriores sem usá-las como fonte primária.

### Regra 5 — Geração de resposta (completion)

- Modelo: **GPT-4o** via Azure OpenAI.
- O modelo é instruído a responder no formato estruturado JSON:
  `{ answer, source_document, confidence_score }`.
- Parâmetros `max_tokens` e temperatura são definidos via configuração centralizada.
- Política de retry/backoff idêntica à do serviço de embedding (implementação compartilhada,
  não duplicada).
- Esgotamento do retry lança `UpstreamError` (HTTP 502).

### Regra 6 — Validação do structured output e guardrails

A saída bruta do modelo **deve** ser passada pelo serviço de validação de structured output
antes da montagem da resposta final:

- O serviço valida o schema `{ answer, source_document, confidence_score }` com Zod strict.
- Aplica dois guardrails determinísticos:
  1. `source_document` ausente ou vazio → resposta rejeitada, substituída por mensagem padrão segura.
  2. Resposta mencionando "carga perigosa" + "devolução" sem negativa explícita → resposta bloqueada.
- Quando a validação ou um guardrail falha, o motivo é registrado em log e a **resposta padrão
  segura** é devolvida ao atendente: `"Não consegui produzir uma resposta confiável para essa
  pergunta. Recomendo escalar ao supervisor."` com `confidence_score: 0` e `source_document: "N/A"`.

### Regra 7 — Montagem da resposta final

A resposta ao chamador é estruturada no tipo `QueryResponse`:

- 100% das respostas incluem `sources` não-vazio **ou** `lowConfidence: true` com mensagem padrão.
- Quando nenhum chunk é recuperado, a resposta usa a mensagem padrão `"Não encontrei informação
  nos documentos disponíveis."` e `lowConfidence: true`.
- O modelo **nunca** deve inventar valores fora dos chunks fornecidos no contexto.
- O campo `confidence_score` do modelo é mapeado para `confidence` na resposta final; quando
  abaixo de um limiar (a ser definido na implementação de QE-08), `lowConfidence` é `true`.

### Regra 8 — Logging e correlação

- Todas as requisições são logadas com `requestId` derivado do `invocationId` do Azure Functions.
- O `conversationId` (quando presente) habilita correlação de logs em conversas multi-turno.
- A latência total do pipeline é medida e logada.
- Nenhum dado pessoal (PII) deve aparecer nos logs — apenas `questionLength` e `clientTier`.
- Logger exclusivo: pino via `requestLogger(invocationId)`. `console.log` é proibido.

## Fluxo e ciclo de vida

O pipeline da Consulta ao Assistente executa as seguintes etapas em sequência estrita:

1. **Parsing do body**: leitura do stream JSON da requisição; falha com `INVALID_JSON (400)` em JSON malformado.
2. **Validação Zod**: schema strict; falha com `VALIDATION_ERROR (400)` e `issues[]`.
3. **Embedding**: conversão da `question` em vetor via Azure OpenAI.
4. **Busca semântica**: recuperação dos top-5 chunks do Azure AI Search.
5. **Context budget**: seleção dos chunks que cabem no budget (~8K tokens), descartando os de menor score; resolução de versões conflitantes.
6. **Montagem do prompt**: system prompt (~4K tokens) + chunks selecionados.
7. **Completion**: geração pelo GPT-4o em formato JSON estruturado.
8. **Validação de structured output**: chamada ao serviço de guardrails; substituição por mensagem padrão em falha.
9. **Montagem de `QueryResponse`**: mapeamento dos campos do structured output para o tipo de resposta final.
10. **Resposta HTTP 200** com `QueryResponse`.

Erros de upstream (etapas 3 e 7) resultam em `UpstreamError` → HTTP 502 com estrutura de erro padrão. Erros de schema na saída do modelo (etapa 8) resultam na resposta padrão segura (HTTP 200 com conteúdo de fallback), **não** em erro HTTP.

## Entidades e dados

### Contrato da API

```
POST /api/query
Auth: function-level key (Azure Functions authLevel: "function")
Content-Type: application/json
```

**Request body:**
```json
{
  "question": "string (3–1000 chars)",
  "clientTier": "Gold | Silver | Standard  (opcional)",
  "conversationId": "uuid (opcional)"
}
```

**Response 200 — sucesso:**
```json
{
  "answer": "string",
  "sources": [
    { "documentId": "string", "section": "string", "version": "string (opcional)" }
  ],
  "confidence": 0.85,
  "lowConfidence": false
}
```

**Response 400 — erro de validação:**
```json
{
  "error": {
    "code": "VALIDATION_ERROR | INVALID_JSON",
    "message": "string",
    "issues": [{ "path": "string", "message": "string" }]
  }
}
```

### Tipos de domínio

**`QueryRequest`**
```typescript
{
  question:        string;        // 3–1000 chars, trimmed
  clientTier?:     ClientTier;
  conversationId?: string;        // UUID
}
```

**`ClientTier`**
```typescript
"Gold" | "Silver" | "Standard"   // conjunto fechado — SLA-2024
```

**`QueryResponse`**
```typescript
{
  answer:        string;
  sources:       Source[];
  confidence:    number;          // [0, 1]
  lowConfidence: boolean;
}
```

**`Source`**
```typescript
{
  documentId: string;
  section:    string;
  version?:   string;
}
```

**`RetrievedChunk`** (saída do Azure AI Search, entrada do context budget)
```typescript
{
  text:     string;
  metadata: DocMetadata;   // ver skill do domínio de Ingestão de Documentos
  score:    number;        // similaridade coseno [0, 1]
}
```

**Schema de structured output do modelo** (validado por Zod strict antes do mapeamento):
```typescript
{
  answer:           string;   // mínimo 1 char
  source_document:  string;   // mínimo 1 char — obrigatório
  confidence_score: number;   // [0, 1]
}
```

### Hierarquia de erros internos

| Tipo | Status HTTP | Descrição |
|------|-------------|-----------|
| `ValidationError` | 400 | Input inválido (schema Zod) |
| `UpstreamError` | 502 | Falha em serviço externo (Azure OpenAI, Azure AI Search) após retries |
| `NotFoundError` | 404 | Recurso não encontrado |
| Desconhecido | 500 | Erros não previstos — stack trace não vazado na resposta |

## Restrições e validações

1. O schema de request é **strict** — campos extras são rejeitados sem exceção.
2. O conjunto de valores de `clientTier` é **fechado**: apenas `Gold`, `Silver` e `Standard`
   são aceitos; nenhuma outra string é válida, independente de configuração.
3. `question` deve ter entre **3 e 1.000 caracteres** após trim. Strings abaixo de 3 ou acima
   de 1.000 caracteres retornam 400.
4. Retry máximo: **3 tentativas** nos serviços de embedding e completion em erros 429/5xx;
   falha após exaustão → `UpstreamError`.
5. O modelo **não deve inventar** valores fora dos chunks fornecidos — guardrail aplicado
   deterministicamente na etapa 8 do fluxo.
6. Stack traces de erros externos **não devem vazar** na resposta HTTP.
7. `console.log` é proibido — usar pino com `requestLogger`.
8. **PII proibido em logs**: apenas `questionLength` e `clientTier` podem ser logados da
   requisição; o texto completo da `question` e o `conversationId` não devem aparecer em nível
   `warn` ou `error`.

## Integrações e dependências externas

- **Azure Functions v4**: runtime do trigger HTTP; registro com `app.http("query", { methods: ["POST"], authLevel: "function", route: "query" })`.
- **Azure AI Search**: recuperação semântica dos top-5 chunks por similaridade coseno; índice produzido pelo domínio de Ingestão de Documentos.
- **Azure OpenAI** (endpoint de embedding): conversão da pergunta em vetor para busca semântica.
- **Azure OpenAI** (endpoint de completion, modelo GPT-4o): geração da resposta estruturada.

## Manutenção

Quando uma mudança no código for **deliberada e com intenção conhecida**, esta skill é
atualizada para refletir o novo comportamento — nunca como reação automática a um diff,
mas como registro da decisão tomada.

Quando skill e código **divergirem semanticamente** sem uma decisão registrada que resolva o
ponto diretamente — por exemplo, se o código passar a aceitar um quarto valor de `clientTier`
sem atualização da skill, ou se o número de chunks recuperados mudar sem revisão do context
budget — o caso é tratado como **gap** e escalado para decisão humana. Nunca ajuste a skill
para combinar com o código nem o contrário por conta própria.
