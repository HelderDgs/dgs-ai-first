---
name: response-validation
description: >
  Documentação autoritativa do domínio Guardrails e Validação de Respostas do Assistente NovaTech.
  Cobre a validação determinística das respostas do assistente: schema com os campos obrigatórios
  answer, source_document e confidence_score (Zod strict); dois guardrails que bloqueiam respostas
  inválidas ou que violem a política de cargas perigosas (POL-001 §3.2) e as substituem pela
  resposta padrão segura (SAFE_DEFAULT). Use ao implementar ou revisar guardrails de conteúdo,
  validação de structured output, bloqueio de respostas sobre devolução de carga perigosa, ou ao
  tratar falhas de conformidade e registro de rejeições.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Guardrails e Validação de Respostas

> **Manutenção desta skill**
>
> Atualize sempre que o comportamento deste domínio mudar: nova regra de guardrail, novo campo
> obrigatório no schema, mudança na política de cargas perigosas, ou alteração no comportamento da
> resposta padrão segura. Separe dois casos:
>
> - **Mudança deliberada com intenção conhecida** → atualize a skill para refletir o novo comportamento.
> - **Divergência semântica sem decisão registrada** (skill diz X, código faz Y, sem decisão que
>   resolva) → não ajuste de forma autônoma; escale para decisão humana.
>
> Refatorações técnicas que preservam as regras de negócio (renomeações, extração de funções
> auxiliares, reorganização interna) não exigem atualização desta skill.

## Visão geral do domínio

Este domínio garante que todas as respostas do Assistente NovaTech satisfaçam dois requisitos
antes de serem entregues ao atendente:

1. **Conformidade estrutural** — a resposta deve seguir o formato de structured output com todos
   os campos obrigatórios presentes e válidos.
2. **Conformidade de política** — o conteúdo não deve afirmar que cargas perigosas são elegíveis
   para devolução pelo processo padrão, o que contradiz a POL-001.

O domínio opera de forma **determinística**, complementando o comportamento probabilístico do
prompt: enquanto o prompt instrui o modelo a incluir a fonte e a negar a elegibilidade de
devolução de cargas perigosas, este domínio **garante essas restrições por código**. Qualquer
falha em qualquer verificação descarta a resposta original e substitui pela resposta padrão
segura, sem propagar ao atendente uma resposta não-confiável.

## Regras de negócio

### Regra 1 — Schema do structured output

Toda resposta do modelo deve conter exatamente os seguintes campos:

| Campo              | Tipo   | Restrição                          |
|--------------------|--------|------------------------------------|
| `answer`           | string | ao menos 1 caractere               |
| `source_document`  | string | ao menos 1 caractere               |
| `confidence_score` | number | valor entre 0,0 e 1,0 (inclusive)  |

O schema é **strict**: campos adicionais não declarados são recusados. Qualquer desvio — campo
ausente, campo vazio, tipo incorreto ou campo extra — faz a resposta ser rejeitada imediatamente.

### Regra 2 — Guardrail 1: `source_document` obrigatório

Se a validação do schema falhar por qualquer motivo, a resposta é descartada e substituída pela
resposta padrão segura (Regra 4). O motivo da rejeição é registrado em log estruturado (nível
`warn`) com o identificador de guardrail `"schema"` e a descrição dos campos problemáticos.
O campo `source_document` com comprimento zero é tratado como ausente e rejeita a resposta.

### Regra 3 — Guardrail 2: carga perigosa + devolução

Se o campo `answer` de uma resposta estruturalmente válida mencionar simultaneamente:

- **carga perigosa** — variações cobertas: plural, qualquer acentuação e qualquer caixa
  (ex.: "carga perigosa", "CARGAS PERIGOSAS", "cargas perigosàs")
- **devolução / logística reversa** — variações cobertas: "devolução", "devolver",
  "devolvida", "logística reversa" e variantes morfológicas

…então a resposta **deve conter uma negativa explícita** sobre a elegibilidade da devolução.
Se não contiver, a resposta é bloqueada e substituída pela resposta padrão segura.

**Fundamento de negócio (POL-001, seção 3.2):** Cargas perigosas classificadas nas classes 1 a 6
da ANTT (Agência Nacional de Transportes Terrestres), conforme Resolução ANTT nº 5.947/2021,
**não são elegíveis para devolução pelo processo padrão**. Inclui:

| Classe ANTT | Categoria                         |
|-------------|-----------------------------------|
| Classe 1    | Explosivos                        |
| Classe 2    | Gases                             |
| Classe 3    | Líquidos inflamáveis              |
| Classe 4    | Sólidos inflamáveis               |
| Classe 5    | Oxidantes e peróxidos orgânicos   |
| Classe 6    | Substâncias tóxicas e infectantes |

Para essas cargas, o atendente deve encaminhar ao setor de Gestão de Riscos da NovaTech.

**Comportamento de detecção (ordem obrigatória):**

1. O texto é normalizado: remoção de acentos (decomposição NFD) + conversão para minúsculas.
   Esse passo garante que variações tipográficas não contornem o guardrail.
2. A presença de **negativa explícita** é verificada **antes** da verificação de afirmação de
   elegibilidade. Essa ordem é obrigatória para evitar falso positivo em respostas corretas do
   tipo "cargas perigosas não podem ser devolvidas pelo processo padrão".
   - Negativas aceitas: "não podem ser devolvidas", "não é possível devolver", "não são
     elegíveis", "não pode ser solicitada a devolução" e variações morfológicas equivalentes.
   - Se a negativa estiver presente → resposta aceita (guardrail não aciona).
3. Se a negativa estiver ausente:
   - Se a resposta afirmar explicitamente que a devolução é possível (ex.: "pode ser devolvida",
     "devolução é permitida", "é possível devolver"): motivo registrado como
     `"afirma que carga perigosa pode ser devolvida (contradiz POL-001 secao 3.2)"`.
   - Se mencionar ambos os temas mas sem afirmação explícita: motivo registrado como
     `"menciona carga perigosa + devolucao sem a negativa explicita exigida"`.
   - Em ambos os casos: a resposta é bloqueada e substituída pela resposta padrão segura.

O motivo do bloqueio é registrado em log estruturado (nível `warn`) com o identificador de
guardrail `"carga-perigosa-devolucao"`.

### Regra 4 — Resposta padrão segura (SAFE_DEFAULT)

Quando qualquer guardrail é acionado — seja por falha de schema ou por bloqueio de conteúdo —
a resposta original é integralmente descartada e **substituída** pela seguinte resposta padrão:

```json
{
  "answer": "Não consegui produzir uma resposta confiável para essa pergunta. Recomendo escalar ao supervisor.",
  "source_document": "N/A",
  "confidence_score": 0
}
```

A SAFE_DEFAULT nunca é re-validada pelos guardrails. Ela é sempre retornada junto ao motivo de
rejeição (`reason`) e ao indicador de falha (`ok: false`).

### Regra 5 — Ordem obrigatória de processamento

1. Validação do schema (Guardrail 1 / Regra 2)
2. Se o schema passar: verificação de carga perigosa + devolução (Guardrail 2 / Regra 3)
3. Se ambos passarem: resposta aceita (`ok: true`)

A falha em qualquer etapa interrompe o processamento e retorna imediatamente a SAFE_DEFAULT. As
etapas não são executadas em paralelo — o schema deve passar antes de o conteúdo ser avaliado.

## Fluxo e ciclo de vida

**Entrada:** resposta bruta do modelo — tipo não conhecido previamente; pode não seguir estrutura alguma.

**Saída:** resultado discriminado (ver Entidades e dados).

```
Resposta bruta do modelo
        │
        ▼
Validação do schema (Zod strict)
        ├─ Falha → log warn [guardrail: schema]
        │          → retorna SAFE_DEFAULT (ok: false, reason)
        └─ Passa
               │
               ▼
Guardrail de carga perigosa + devolução
        ├─ Bloqueado → log warn [guardrail: carga-perigosa-devolucao]
        │              → retorna SAFE_DEFAULT (ok: false, reason)
        └─ Passa
               │
               ▼
Resposta original retornada (ok: true)
```

## Entidades e dados

### StructuredResponse

Formato de saída obrigatório para as respostas do assistente:

| Campo              | Tipo   | Semântica                                                                     |
|--------------------|--------|-------------------------------------------------------------------------------|
| `answer`           | string | Texto da resposta ao atendente                                                |
| `source_document`  | string | Identificador do documento fonte citado (ex.: `POL-001`, `SLA-2024`, `PROC-042`) |
| `confidence_score` | number | Score de confiança do modelo: `0,0` (mínimo) a `1,0` (máximo)                |

Na SAFE_DEFAULT: `source_document` é `"N/A"` e `confidence_score` é `0`.

### ValidationResult

Tipo discriminado retornado pela função de validação:

- **Aceita:** `{ ok: true; response: StructuredResponse }`
- **Rejeitada:** `{ ok: false; reason: string; response: StructuredResponse }`
  - `reason` descreve o motivo técnico da falha.
  - `response` é sempre a SAFE_DEFAULT quando `ok` é `false`.

## Restrições e validações

1. O schema é **strict** — campos extras não são tolerados, mesmo que inócuos. Essa restrição
   impede que o modelo retorne campos não declarados (ex.: campos de instrução injetados) que
   passariam silenciosamente sem validação strict.
2. `source_document` com comprimento zero é tratado como ausente e rejeita a resposta.
3. `confidence_score` fora do intervalo `[0, 1]` rejeita a resposta.
4. A normalização de texto no Guardrail 2 (remoção de acentos + minúsculas) é obrigatória — sem
   ela, variações tipográficas contornam a detecção.
5. A verificação de negativa explícita deve preceder a verificação de afirmação de elegibilidade —
   inverter essa ordem produz falsos positivos em respostas corretas.
6. Nenhum dado pessoal (PII) deve aparecer nos logs de rejeição — o payload de log contém apenas
   o identificador do guardrail acionado e o motivo técnico da rejeição.

## Integrações e dependências externas

- **Zod 3.23+** — biblioteca de validação de schema; utilizada para validação do structured output
  com schema strict. A versão 3.23+ é necessária para o modo strict e as mensagens de erro
  estruturadas usadas no payload de log.
- **pino** — biblioteca de logging estruturado; os eventos de rejeição são registrados em nível
  `warn`. Os campos de log são: identificador do guardrail acionado e motivo técnico da rejeição.
  Nenhum campo de PII (e-mail, nome, conteúdo da pergunta do atendente) é incluído.
