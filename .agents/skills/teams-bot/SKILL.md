---
name: teams-bot
description: >
  Esta é a documentação autoritativa do domínio Bot do Teams do Assistente NovaTech. Cobre a
  integração do assistente com o Microsoft Teams via Teams Bot Framework SDK (botbuilder) e Azure
  Bot Service, o fluxo de delegação de consultas ao query endpoint, as Adaptive Cards de resposta
  e de feedback inline, o lookup de clientTier via Azure AD e o respeito obrigatório a guardrails.
  Use ao trabalhar com bot do Teams, Teams, botbuilder, Azure Bot Service, Azure AD, adaptive card,
  feedback inline, clientTier, canal alternativo, webhook, atendente-piloto ou integração Teams.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Bot do Teams

> **Maintaining this skill**
>
> Atualize sempre que o comportamento deste domínio mudar: nova regra de interação com o Teams,
> mudança no fluxo de delegação ao query endpoint, alteração na especificação das Adaptive Cards,
> mudança na política de guardrails no canal Teams, mudança no mecanismo de lookup de `clientTier`
> via Azure AD, ou nova dependência externa. Refatorações internas que preservem as regras descritas
> aqui **não** justificam atualização — a skill descreve a decisão, não a estrutura do código.
> Divergência semântica entre skill e código sem decisão registrada que a resolva diretamente
> deve ser escalada para decisão humana — nunca ajuste a skill para combinar com o código nem o
> contrário.

## Visão geral do domínio

O Bot do Teams é o canal alternativo ao Painel Web para que atendentes da NovaTech interajam com
o Assistente NovaTech. Em vez de acessar a interface web, os atendentes enviam perguntas
diretamente no chat do Microsoft Teams e recebem respostas formatadas como Adaptive Cards, com
suporte a avaliação inline da resposta, sem precisar sair do workspace.

Este domínio atua exclusivamente como adaptador de canal: recebe mensagens do Teams, delega a
consulta ao endpoint de Consulta ao Assistente e formata a resposta de volta ao Teams. Toda a
inteligência do assistente — pipeline RAG, guardrails, validação de structured output — é
executada pelo domínio de Consulta ao Assistente; o bot não reimplementa nenhuma dessas lógicas.

**Estado atual de implementação:** domínio confirmado por decisão humana (2026-07-08). Em staging,
com 5 atendentes-piloto respondendo perguntas de teste. Código e spec ainda a implementar.

## Regras de negócio

### Regra 1 — Canal de entrega, não de inteligência

O bot é estritamente um adaptador de canal. Toda lógica de RAG, seleção de chunks, construção
de prompt, geração de resposta e aplicação de guardrails é delegada ao endpoint `POST /api/query`.
O bot não deve reimplementar nenhuma dessas responsabilidades.

### Regra 2 — Respeito obrigatório aos guardrails

Quando o endpoint `POST /api/query` retorna a resposta de fallback seguro (ativada por guardrail
bloqueado — `source_document` ausente ou resposta afirmando devolução de carga perigosa), o bot
**deve** exibir essa resposta de fallback ao atendente como a resposta final. O bot não pode
expor ao atendente a resposta original que foi bloqueada nem tentar reformulá-la. O bot consome
o resultado já processado pelos guardrails — não toma decisões sobre bloquear ou liberar
respostas.

### Regra 3 — Idioma das respostas

Todas as respostas enviadas aos atendentes no canal Teams devem estar em português brasileiro,
consistente com o restante do sistema NovaTech.

### Regra 4 — Sinalização de baixa confiança

Quando a `QueryResponse` retornada pelo endpoint tiver `lowConfidence: true`, o response-card
deve comunicar visualmente esse estado ao atendente — por indicador ou mensagem de aviso explícita
no card — para que o atendente possa decidir escalar ao supervisor antes de repassar a resposta
ao cliente.

### Regra 5 — Lookup de clientTier via Azure AD

Antes de chamar o endpoint de consulta, o bot consulta o perfil do usuário no Azure AD/Teams
para determinar o `clientTier` do atendente (`"Gold"`, `"Silver"` ou `"Standard"`). Quando o
tier é identificado com um valor pertencente ao conjunto fechado, ele é incluído no payload da
chamada a `POST /api/query`. Quando o tier não está disponível no perfil ou não corresponde a
nenhum dos três valores válidos, a chamada prossegue sem `clientTier`.

### Regra 6 — Captura de feedback inline

Após cada resposta do assistente, o bot apresenta ao atendente um feedback-card integrado ao
response-card, com input de rating numérico no intervalo **[1, 5]** (obrigatório para
submissão), campo de comentário textual (opcional) e botão de envio.

Ao submeter o feedback-card, o bot chama `POST /api/feedback` com
`{ queryId, rating, comment?, attendantEmail }`:

- `attendantEmail` é obtido do perfil do atendente no Azure AD/Teams e incluído no payload para
  persistência no Cosmos DB, mas **nunca** aparece em logs — mesma regra de PII do endpoint de
  feedback.
- `queryId` é extraído da `QueryResponse` quando o endpoint de consulta o fornecer, ou gerado
  pelo bot como UUID se o campo não estiver presente na resposta.

## Fluxo e ciclo de vida

O fluxo de uma interação no canal Teams segue as etapas abaixo em sequência:

1. O atendente envia uma mensagem de texto no chat do Microsoft Teams.
2. O Azure Bot Service autentica a atividade (`Activity`) e a roteia ao webhook do bot,
   hospedado no Azure Functions v4.
3. O bot extrai a pergunta do atendente da propriedade `text` da atividade recebida.
4. O bot consulta o perfil do atendente no Azure AD/Teams para obter o `clientTier` (opcional).
5. O bot chama `POST /api/query` com `{ question, clientTier?, conversationId? }` — o ID de
   conversa do Teams é mapeado ao campo `conversationId` para correlação de logs em conversas
   multi-turno.
6. O bot recebe a `QueryResponse` com guardrails já aplicados pelo domínio de Consulta ao
   Assistente.
7. O bot renderiza um response-card exibindo `answer`, lista de fontes (`sources`) e indicador
   de confiança (incluindo alerta visual quando `lowConfidence: true`).
8. O response-card inclui o feedback-card integrado, com input de rating (1–5), campo de
   comentário opcional e botão de envio.
9. Quando o atendente submete o feedback-card, o bot chama `POST /api/feedback` com
   `{ queryId, rating, comment?, attendantEmail }` — `attendantEmail` obtido do perfil Teams,
   nunca logado.

## Entidades e dados

### Payload enviado ao endpoint de consulta

```json
{
  "question":       "string (3–1000 chars)",
  "clientTier":     "Gold | Silver | Standard  (opcional — lido do perfil Azure AD)",
  "conversationId": "uuid (opcional) — ID de conversa do Teams"
}
```

### Payload recebido do endpoint de consulta

```json
{
  "answer":        "string",
  "sources":       [{ "documentId": "string", "section": "string", "version": "string (opcional)" }],
  "confidence":    0.85,
  "lowConfidence": false
}
```

### Payload enviado ao endpoint de feedback

```json
{
  "queryId":        "uuid — extraído da QueryResponse ou gerado pelo bot",
  "rating":         3,
  "comment":        "string (opcional)",
  "attendantEmail": "string — obtido do perfil Teams, persistido no Cosmos DB, nunca logado"
}
```

### Adaptive Cards

**response-card** — renderizada após cada resposta do assistente:

| Campo | Origem | Comportamento |
|-------|--------|---------------|
| Resposta | `QueryResponse.answer` | Texto principal da resposta ao atendente |
| Fontes | `QueryResponse.sources` | Lista de documentos consultados (`documentId` + `section`) |
| Indicador de confiança | `QueryResponse.lowConfidence` | Alerta visual exibido quando `true`; oculto quando `false` |
| Seção de feedback | — | feedback-card integrado (ver abaixo) |

**feedback-card** — integrado ao response-card, exibido junto à resposta:

| Campo | Tipo | Obrigatoriedade |
|-------|------|-----------------|
| Rating | Input numérico [1–5] | Obrigatório para submissão |
| Comentário | Texto livre | Opcional |
| Botão de envio | Ação de submissão | — |

## Restrições e validações

1. O bot não reimplementa RAG, embeddings, busca semântica, guardrails nem validação de
   structured output — essas responsabilidades pertencem integralmente ao domínio de Consulta
   ao Assistente.
2. `attendantEmail` — obtido do perfil Azure AD/Teams — não deve ser logado em hipótese alguma,
   consistente com a política de PII do domínio de Feedback de Atendentes.
3. O texto completo da pergunta (`question`) não deve ser logado em nível `warn` ou `error`,
   conforme política de PII do endpoint de consulta.
4. `console.log` é proibido; usar pino para logging estruturado.
5. Imports estáticos no topo — `require()` dinâmico é proibido.
6. TypeScript strict mode é obrigatório.
7. O bot não substitui, filtra nem reformula a resposta recebida do endpoint de consulta —
   exibe sempre o que o endpoint entrega, incluindo fallbacks de guardrail.
8. O `clientTier` incluído na chamada ao query endpoint deve ser estritamente um dos três
   valores do conjunto fechado (`"Gold"`, `"Silver"`, `"Standard"`); valores lidos do perfil
   Azure AD que não pertençam ao conjunto são descartados e o campo é omitido da chamada.

## Integrações e dependências externas

- **Teams Bot Framework SDK (`botbuilder`)**: SDK oficial para receber atividades do Teams
  (`Activity`) e enviar respostas — Adaptive Cards ou texto simples.
- **Azure Bot Service**: canal de registro e roteamento — autentica as requisições originadas
  pelo Teams e entrega as atividades ao webhook do bot.
- **Azure AD**: registro da identidade do aplicativo bot (App Registration), autenticação do
  bot perante o Azure Bot Service, leitura do perfil do atendente para determinar `clientTier`
  e obter `attendantEmail`.
- **Azure Functions v4**: hospedagem do webhook HTTP que recebe as atividades roteadas pelo
  Azure Bot Service; segue o padrão de hosting dos demais endpoints do projeto.
- **Endpoint `POST /api/query`** (domínio Consulta ao Assistente): único ponto de delegação de
  consultas ao assistente — o bot não bypassa este endpoint em hipótese alguma.
- **Endpoint `POST /api/feedback`** (domínio Feedback de Atendentes): recebe a avaliação inline
  do atendente após cada resposta; exige function key válida (`authLevel: "function"`).

## Manutenção

Quando uma mudança no código for **deliberada e com intenção conhecida**, esta skill é
atualizada para refletir o novo comportamento — nunca como reação automática a um diff,
mas como registro da decisão tomada.

Quando skill e código **divergirem semanticamente** sem uma decisão registrada que resolva o
ponto diretamente — por exemplo, se o bot passar a reimplementar lógica de RAG, se um Adaptive
Card exibir campos diferentes dos documentados, se a política de PII para `attendantEmail` for
alterada no canal Teams, se o mecanismo de lookup de `clientTier` mudar, ou se o feedback-card
deixar de ser integrado ao response-card — o caso é tratado como **gap** e escalado para decisão
humana. Nunca ajuste a skill para combinar com o código nem o contrário por conta própria.
