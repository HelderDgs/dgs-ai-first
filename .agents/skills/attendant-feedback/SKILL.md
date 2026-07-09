---
name: attendant-feedback
description: >
  Esta é a documentação autoritativa do domínio Feedback de Atendentes do Assistente NovaTech.
  Cobre o endpoint POST /api/feedback, a validação de payload com Zod (queryId UUID obrigatório,
  rating 1–5 obrigatório, comment opcional, attendantEmail obrigatório mas proibido em logs e
  respostas), a persistência no Azure Cosmos DB via singleton e a regra estrita de PII. Use ao
  trabalhar com feedback de atendente, avaliação de resposta do assistente, rating, queryId,
  attendantEmail, Cosmos DB ou feedback loop de melhoria contínua.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Feedback de Atendentes

> **Maintaining this skill**
>
> Atualize sempre que o comportamento deste domínio mudar: nova regra de validação de payload,
> mudança nos campos obrigatórios ou opcionais, alteração na política de PII, mudança na estrutura
> da resposta ou nova integração externa. Refatorações internas que preservem as regras descritas
> aqui **não** justificam atualização — a skill descreve a decisão, não a estrutura do código.
> Divergência semântica entre skill e código sem decisão registrada que a resolva diretamente
> deve ser escalada para decisão humana — nunca ajuste a skill para combinar com o código nem
> o contrário.

## Visão geral do domínio

O domínio de Feedback de Atendentes permite que os atendentes da NovaTech avaliem a qualidade
das respostas do assistente após cada consulta. Cada avaliação referencia a consulta original
pelo `queryId`, registra um rating numérico obrigatório e um comentário opcional, e é persistida
no Azure Cosmos DB para alimentar o feedback loop de melhoria contínua do assistente.

O domínio depende estritamente do domínio de Consulta ao Assistente: o campo `queryId` do
payload identifica a consulta que está sendo avaliada. O endpoint de feedback não valida a
existência do `queryId` na base de consultas — essa correlação é responsabilidade de processos
analíticos externos, não do endpoint.

## Regras de negócio

### Regra 1 — Validação do payload

O corpo da requisição é validado com schema Zod **strict** (campos extras são rejeitados):

| Campo | Tipo | Obrigatoriedade | Restrições |
|-------|------|-----------------|------------|
| `queryId` | string | Obrigatório | UUID válido (RFC 4122) |
| `rating` | number | Obrigatório | Inteiro, intervalo fechado [1, 5] |
| `comment` | string | Opcional | Máximo 2.000 caracteres após trim |
| `attendantEmail` | string | Obrigatório | E-mail válido |

- Corpo não-JSON retorna `400 INVALID_JSON`.
- Violação de schema retorna `400 VALIDATION_ERROR` com array `issues[]` descrevendo cada
  problema (campos `path` e `message`).
- O schema `.strict()` rejeita campos adicionais sem exceção.

### Regra 2 — Proteção de PII: attendantEmail nunca é logado nem devolvido

`attendantEmail` **nunca** deve aparecer nos logs de aplicação nem no corpo de qualquer resposta
HTTP — de sucesso ou de erro. Esta é uma restrição verificada por testes de integração e tem
precedência sobre qualquer conveniência de depuração.

- O campo é validado (Regra 1) e persistido no Cosmos DB como parte do registro.
- **Nos logs:** somente `feedbackId`, `queryId` e `rating` podem ser registrados em log;
  `attendantEmail` e `comment` são omitidos sem exceção.
- **Nas respostas HTTP:** a resposta de sucesso (201) contém exclusivamente `id` e `accepted`;
  respostas de erro contêm apenas código e mensagem — jamais o e-mail do atendente.

### Regra 3 — Timestamp gerado pelo servidor

Ao persistir o feedback, o servidor acrescenta o campo `timestamp` com o instante UTC da
gravação (ISO 8601). Esse campo não faz parte do payload de entrada e nunca deve ser aceito
do cliente.

### Regra 4 — Persistência no Cosmos DB via singleton

O registro de feedback é salvo no Azure Cosmos DB com as seguintes garantias:

- O `CosmosClient` é instanciado **uma única vez por processo** (singleton lazy); nunca a cada
  requisição. Isso reduz latência e consumo de conexões.
- O Cosmos DB gera o `id` do documento persistido; o endpoint retorna esse `id` ao chamador.
- Em caso de falha de persistência, o endpoint retorna `502 PERSISTENCE_ERROR` sem vazar
  detalhes do erro interno (stack trace, mensagem de exceção) na resposta.

### Regra 5 — Resposta de sucesso: HTTP 201

Persistência bem-sucedida retorna HTTP **201** (não 200) com body:

```json
{ "id": "<string gerada pelo Cosmos DB>", "accepted": true }
```

### Regra 6 — Autenticação obrigatória via function key

O endpoint exige `authLevel: "function"` do Azure Functions v4. Requisições sem function key
válida são rejeitadas pela plataforma antes de atingir o handler de negócio.

## Fluxo e ciclo de vida

O processamento de cada feedback executa as seguintes etapas em sequência estrita:

1. **Parsing do body**: leitura do stream JSON; falha com `400 INVALID_JSON` em JSON malformado.
2. **Validação Zod**: schema strict; falha com `400 VALIDATION_ERROR` e `issues[]`.
3. **Montagem do registro**: campos validados + `timestamp` gerado pelo servidor (ISO 8601).
4. **Persistência no Cosmos DB**: gravação via repositório singleton; falha com `502 PERSISTENCE_ERROR` sem vazar detalhes internos.
5. **Resposta HTTP 201**: body `{ id, accepted: true }`.

Nenhuma etapa emite `attendantEmail` ou `comment` em log ou resposta.

## Entidades e dados

### Contrato da API

```
POST /api/feedback
Auth: function-level key (Azure Functions authLevel: "function")
Content-Type: application/json
```

**Request body:**
```json
{
  "queryId": "uuid",
  "rating": 3,
  "comment": "string (opcional, máx 2000 chars)",
  "attendantEmail": "email-valido@dominio.com"
}
```

**Response 201 — sucesso:**
```json
{ "id": "string", "accepted": true }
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

**Response 502 — falha de persistência:**
```json
{
  "error": {
    "code": "PERSISTENCE_ERROR",
    "message": "string"
  }
}
```

### Tipos de domínio

**`FeedbackRequest`** (payload de entrada, após validação Zod)
```typescript
{
  queryId:        string;   // UUID — identifica a consulta avaliada
  rating:         number;   // inteiro 1–5
  comment?:       string;   // máx 2000 chars após trim
  attendantEmail: string;   // e-mail válido — nunca logado nem devolvido em resposta
}
```

**`FeedbackRecord`** (estrutura persistida no Cosmos DB)
```typescript
{
  queryId:        string;
  rating:         number;
  comment?:       string;
  attendantEmail: string;
  timestamp:      string;   // ISO 8601, gerado pelo servidor
}
```

## Restrições e validações

1. O schema de request é **strict** — campos extras são rejeitados sem exceção.
2. `rating` aceita somente inteiros no intervalo **[1, 5]** (inclusive em ambos os extremos).
3. `queryId` deve ser UUID válido (RFC 4122); strings não-UUID retornam `400 VALIDATION_ERROR`.
4. `comment` é opcional; quando presente, é limitado a **2.000 caracteres** após trim.
5. `attendantEmail` é obrigatório no payload, mas é **proibido em logs e em qualquer resposta HTTP**.
6. `timestamp` é **sempre gerado pelo servidor** — nunca aceito ou sobrescrito pelo payload externo.
7. Detalhes de erros de persistência (stack trace, mensagem de exceção do Cosmos) **não devem vazar** na resposta HTTP.
8. `console.log` é proibido — usar exclusivamente pino com logger de invocação.
9. O `CosmosClient` deve ser instanciado como **singleton**, nunca a cada requisição.

## Variáveis de ambiente do domínio

| Variável | Obrigatoriedade | Padrão | Efeito |
|----------|-----------------|--------|--------|
| `COSMOS_DATABASE_ID` | Opcional | `"novatech"` | Identifica o banco de dados Cosmos DB onde os feedbacks são gravados |
| `COSMOS_FEEDBACK_CONTAINER` | Opcional | `"feedbacks"` | Identifica o container Cosmos DB de destino dos registros de feedback |

`COSMOS_CONNECTION_STRING` é uma variável de infraestrutura (connection string) documentada no
`AGENTS.md` do projeto; sua ausência causa falha imediata na inicialização do cliente Cosmos.

## Integrações e dependências externas

- **Azure Functions v4**: runtime do trigger HTTP; registro com `app.http("feedback", { methods: ["POST"], authLevel: "function", route: "feedback" })`.
- **Azure Cosmos DB**: persistência dos registros de feedback via `CosmosClient` singleton; banco e container identificados pelas variáveis `COSMOS_DATABASE_ID` e `COSMOS_FEEDBACK_CONTAINER`.
- **Zod 3.23+**: validação strict do payload de entrada e tipagem em tempo de compilação.
- **pino**: logging estruturado; nenhum campo de PII incluído nos logs; `console.log` proibido.

## Manutenção

Quando uma mudança no código for **deliberada e com intenção conhecida**, esta skill é
atualizada para refletir o novo comportamento — nunca como reação automática a um diff,
mas como registro da decisão tomada.

Quando skill e código **divergirem semanticamente** sem uma decisão registrada que resolva o
ponto diretamente — por exemplo, se `comment` deixar de ser opcional, se o intervalo de `rating`
mudar, se `attendantEmail` passar a ser logado, ou se a resposta de sucesso deixar de incluir
`accepted: true` — o caso é tratado como **gap** e escalado para decisão humana. Nunca ajuste
a skill para combinar com o código nem o contrário por conta própria.
