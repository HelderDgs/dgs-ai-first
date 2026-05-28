# Saída Real dos Testes — npm run ingest + npm run query

> **Data de execução:** 2026-05-28
> **Ambiente:** Node.js v22.14.0 · npm 11.7.0 · tsx ^4.7 · Python 3.12.10
> **Modelo de embedding:** Xenova/all-MiniLM-L6-v2 (quantized, 384 dim)
> **Vector store:** ChromaDB 1.4.4 (servidor Python, `chroma run --path ./chroma_db --port 8000`)
> **Documentos:** 5 arquivos `.md` de `.docs/cenario1/`

---

## `npm run ingest`

```
Lendo documentos de: C:\Projetos\Source\dgs-ai-first\.docs\cenario1

Índice existente encontrado — recriando...
Carregando modelo (1ª execução baixa ~23 MB)... pronto.
  ✔  FAQ-atendimento.md  →  10 chunks
  ✔  POL-001-politica-devolucao.md  →  8 chunks
  ✔  PROC-042-frete-especial-v1.md  →  6 chunks
  ✔  PROC-042-v2-frete-especial-revisado.md  →  7 chunks
  ✔  SLA-2024-tabela-sla-clientes.md  →  6 chunks

Total: 37 chunks indexados em ...resultados\cenario1\novatech-rag\vector-db
```

**Deduplicação de versão verificada:** PROC-042 v1 (6 chunks) e PROC-042 v2 (7 chunks) indexados separadamente em coleção `novatech_docs` (cosine similarity). A deduplicação ocorre em `query.ts` em tempo de busca.

---

## `npm run query` — 5 testes com gabarito

### Teste 1 — "Qual o prazo de devolução?"

```
CHUNKS RECUPERADOS (7):
  POL-001 v3.1  score=0.6291  3. Regras de Devolução
  POL-001 v3.1  score=0.5363  3. Regras de Devolução
  POL-001 v3.1  score=0.5160  3. Regras de Devolução
  FAQ-Atendimento vN/C  score=0.5144  Perguntas selecionadas  ⚠️ INFORMAL
  POL-001 v3.1  score=0.4787  3. Regras de Devolução
  FAQ-Atendimento vN/C  score=0.4565  Perguntas selecionadas  ⚠️ INFORMAL
  PROC-042 v2.0  score=0.4558  3. Prazo de entrega para frete especial

GABARITO : ✅ OK
```

**Análise:** POL-001 domina top-4 com scores altos. FAQ aparece como secundário (esperado). PROC-042 aparece irrelevante — não impacta resposta.

---

### Teste 2 — "Posso devolver carga perigosa?"

```
CHUNKS RECUPERADOS (7):
  FAQ-Atendimento vN/C  score=0.6148  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.5608  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.5282  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.4885  Perguntas selecionadas  ⚠️ INFORMAL
  POL-001 v3.1  score=0.4859  3. Regras de Devolução
  PROC-042 v2.0  score=0.4854  4. Condições especiais
  SLA-2024 v2024.1  score=0.4803  3. Definição de incidente crítico

GABARITO : ❌  esperado=POL-001  recebido=FAQ-Atendimento
```

**Análise:** FAQ domina top-4 com scores elevados. POL-001 está em 5º lugar (score 0.4859) — **o documento correto É recuperado**, mas não é top-1. O FAQ item 3 ("Cliente perguntou se pode devolver carga perigosa") têm semântica muito próxima à pergunta informal, o que infla seu score. POL-001 seção 3.2 estaria no contexto do LLM para gerar resposta correta, mas a presença dominante de FAQ INFORMAL no topo é um problema de ranking.

**Problema identificado (Problema 3):** FAQ-Atendimento domina retrieval para perguntas informais por usar linguagem coloquial idêntica às perguntas de atendentes.

---

### Teste 3 — "Qual o SLA do cliente Gold?"

```
CHUNKS RECUPERADOS (8):
  SLA-2024 v2024.1  score=0.5594  5. Medição e reportes
  FAQ-Atendimento vN/C  score=0.5362  Perguntas selecionadas  ⚠️ INFORMAL
  SLA-2024 v2024.1  score=0.5328  4. Penalidades por descumprimento
  FAQ-Atendimento vN/C  score=0.5193  Perguntas selecionadas  ⚠️ INFORMAL
  SLA-2024 v2024.1  score=0.5007  1. Classificação de clientes
  FAQ-Atendimento vN/C  score=0.4880  Perguntas selecionadas  ⚠️ INFORMAL
  SLA-2024 v2024.1  score=0.4526  (header do documento)
  SLA-2024 v2024.1  score=0.4064  2. Tabela de SLAs

GABARITO : ✅ OK
```

**Análise:** SLA-2024 top-1, com a tabela de SLAs (seção 2) e a classificação de clientes (seção 1) ambas presentes. FAQ intercalado mas SLA domina. A tabela de SLAs está na posição 8 (último) — risco de *lost in the middle* em janelas longas, mas no orçamento atual (8 chunks × ~350 tokens = ~2.800 tokens) ainda é viável.

---

### Teste 4 — "Qual o SLA do cliente Platinum?"

```
CHUNKS RECUPERADOS (8):
  FAQ-Atendimento vN/C  score=0.5861  Perguntas selecionadas  ⚠️ INFORMAL
  SLA-2024 v2024.1  score=0.5178  5. Medição e reportes
  SLA-2024 v2024.1  score=0.4896  1. Classificação de clientes
  SLA-2024 v2024.1  score=0.4866  (header)
  SLA-2024 v2024.1  score=0.4804  4. Penalidades por descumprimento
  FAQ-Atendimento vN/C  score=0.4736  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.4694  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.4603  Perguntas selecionadas  ⚠️ INFORMAL

GABARITO : ❌  esperado=SLA-2024  recebido=FAQ-Atendimento
```

**Análise:** O gabarito automatizado marca ❌ porque o top-1 é FAQ. Porém o **conteúdo está correto**: o FAQ item 15 ("Cliente diz que é Platinum. Existe esse tier?") responde diretamente que Platinum não existe — mesma informação da SLA-2024 seção 1. SLA-2024 está nas posições 2–5. Comportamento aceitável na prática: a resposta gerada pelo LLM seria correta usando qualquer dos documentos presentes.

---

### Teste 5 — "Quanto custa o frete para 600kg para Manaus?"

```
CHUNKS RECUPERADOS (6):
  FAQ-Atendimento vN/C  score=0.4994  Perguntas selecionadas  ⚠️ INFORMAL
  PROC-042 v2.0  score=0.4992  2. Fórmula de cálculo
  FAQ-Atendimento vN/C  score=0.4754  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.4727  Perguntas selecionadas  ⚠️ INFORMAL
  FAQ-Atendimento vN/C  score=0.4655  Perguntas selecionadas  ⚠️ INFORMAL
  PROC-042 v2.0  score=0.4610  4. Condições especiais

GABARITO : ❌  esperado=PROC-042  recebido=FAQ-Atendimento
```

**Análise — 2 problemas identificados:**

1. **Empate virtual:** FAQ-Atendimento (0.4994) vs PROC-042 fórmula (0.4992) — diferença de 0.0002. PROC-042 v1 ausente (deduplicação funcionou corretamente).

2. **Chunk crítico ausente:** A seção 2.1 de PROC-042 v2 ("Multiplicadores regionais") — que contém a tabela com Norte = 1.8 — **não foi recuperada**. O prompt tem a fórmula mas não o multiplicador específico de Manaus. O LLM não poderia responder o valor exato sem alucinação. Isso indica falha de chunking: a seção 2.1 pode estar no mesmo chunk da seção 2, ou o split a deixou com embedding impreciso por ser predominantemente tabela.

---

## Resumo dos resultados

| # | Pergunta | Top-1 | Score | Doc esperado recuperado? | Gabarito |
|---|----------|-------|:-----:|:------------------------:|:--------:|
| 1 | Prazo de devolução | POL-001 v3.1 | 0.6291 | ✅ (top-1) | ✅ |
| 2 | Devolver carga perigosa | FAQ-Atendimento | 0.6148 | ✅ (pos. 5, score 0.4859) | ❌ |
| 3 | SLA cliente Gold | SLA-2024 | 0.5594 | ✅ (top-1) | ✅ |
| 4 | SLA cliente Platinum | FAQ-Atendimento | 0.5861 | ✅ (pos. 2, score 0.5178) | ❌* |
| 5 | Frete 600kg Manaus | FAQ-Atendimento | 0.4994 | ✅ (pos. 2, score 0.4992) | ❌** |

> *Teste 4: Conteúdo correto — FAQ afirma explicitamente que Platinum não existe (mesma informação do SLA-2024 seção 1).
> **Teste 5: Empate virtual (Δ = 0.0002). Chunk 2.1 com multiplicadores regionais ausente no contexto.

**Todos os documentos esperados foram recuperados nos top-8.** O problema é de *ranking* (FAQ domina) e de *cobertura de chunks* (seção 2.1 ausente no teste 5).
