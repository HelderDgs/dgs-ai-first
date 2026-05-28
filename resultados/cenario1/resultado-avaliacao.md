# Resultado de Avaliação — Cenário 1 | Papel: Desenvolvedor

> **Programa:** Trilha de Certificação AI First — DGS / DB1 Global Software
> **Avaliado em:** 2026-05-28
> **Papel:** Desenvolvedor
> **Cenário:** 1 — Entendimento e Contexto
> **Método:** Avaliação com LLM seguindo `cenario-1-prompt-avaliacao.md`
> **Referências:** `cenario-1-avaliacao-foundation.md` + `cenario-1-avaliacao-desenvolvedor.md`
> **Entregáveis lidos:** `desenvolvedor.md`, `avaliacao-desenvolvedor.md`, `src/ingest.ts`, `src/query.ts`, `src/chunker.ts`, `src/types.ts`, `copilot-evidence/copilot-chat-log.md`, `copilot-evidence/copilot-code-attribution.md`, `copilot-evidence/test-run-output.md`

---

## Avaliação do Exercício 1.1

### Resumo

Análise técnica completa, específica ao domínio NovaTech, com cada tipo de fonte tratado individualmente (desafio + impacto + estratégia). A estimativa de tokens apresenta cálculo explícito com range justificado; a análise de orçamento de contexto vai além do cálculo teórico e fundamenta a conclusão de 5–12 chunks no efeito *lost in the middle*. A iteração com Claude gerou quatro correções concretas e verificáveis — não cosméticas.

### Scores por Dimensão

| Dimensão | Score | Justificativa |
|----------|:-----:|---------------|
| D1 — Domínio Conceitual | 3 | Conceitos aplicados com nuance ao domínio: degradação de embeddings por erros OCR em siglas ANTT/CT-e, risco de mistura de multiplicadores entre PROC-042 v1 e v2, efeito *lost in the middle* com implicação prática na escolha de k. Nenhum conceito genérico sem ancoragem no NovaTech. |
| D2 — Uso de Ferramentas | 3 | Ciclo gerar → avaliar → iterar visível: tabela "Problema na v1 → Correção aplicada" com 4 itens derivados da revisão crítica com Claude — subdimensionamento de XLSX corrigido para range 60K–750K, metadados `docId`/`dateEmissao` adicionados ao pipeline, delta detection proposto, proposta de A/B test com `precision@k` como baseline. |
| D3 — Qualidade do Entregável | 3 | Completo e acionável: 4 fontes com desafio + impacto + estratégia individualizada. Token estimation com fator ×1,33 e cálculo de célula XLSX explicitado. Orçamento de contexto com limite prático justificado (não só teórico). Outro membro do time usaria sem pedir esclarecimentos. |
| D4 — Pensamento Crítico | 3 | Lacunas não-óbvias identificadas proativamente: documentos contraditórios sem tratamento no pipeline (PROC-042 v1/v2), ausência de ingestão incremental, ausência de baseline mensurável para o número de chunks. A proposta de A/B test com `precision@k` evidencia raciocínio de engenharia, não delegação à IA. |
| D5 — Aplicabilidade ao Projeto | 3 | Profundamente conectado: referencia Azure Document Intelligence (consistente com infraestrutura Azure da NovaTech), PROC-042 v1/v2 como risco real, macros Confluence, webhook SharePoint para planilhas mensais. Dados específicos do cenário em todo o documento. |

**Score do exercício: 3.0**

### Verificação de Armadilhas

Nenhuma armadilha definida nos critérios do exercício 1.1.

### Pontos Fortes

1. **Token estimation com show-of-work:** tabela com breakdown por fonte, fator de conversão explícito e range com cálculo detalhado para XLSX — não apenas um número arbitrário.
2. **Orçamento de contexto fundamentado:** a conclusão "5–12 chunks" parte do efeito *lost in the middle*, não de uma regra arbitrária; inclui proposta de validação empírica via `precision@k`.
3. **Iteração substantiva:** os quatro pontos corrigidos na v2 teriam impacto real em produção — versões conflitantes no pipeline, ingestão incremental e baseline de avaliação não são problemas triviais.

### Pontos de Melhoria

1. **Referência de modelo agnóstica:** a análise de janela usa "GPT-4o 128K" como parâmetro fixo. Apresentar de forma agnóstica (ex.: "modelo com janela X") tornaria o entregável reutilizável independentemente da decisão de deployment do NovaTech.
2. **Proteção de tabelas no chunking:** o risco de tabelas cortadas é identificado, mas a solução (`protectTables`) só aparece no exercício 1.3. Mencioná-la aqui — onde o problema é descrito — fecharia o raciocínio de forma mais completa.

### Classificação

**Aprovado com distinção (3.0)**

### Tópicos da Trilha para Reforço

Score ≥ 2.5 — reforço não necessário.

---

## Avaliação do Exercício 1.2

### Resumo

System prompt bem estruturado com identidade, regras específicas ao domínio, formato e placeholder de contexto. A iteração v1→v2 é concreta e verificável, motivada por falha identificada nos testes reais. A armadilha obrigatória do exercício (carga perigosa) foi navegada corretamente — o participante não apenas obteve a resposta certa como explicou o mecanismo. As respostas reais do Claude estão documentadas em `avaliacao-desenvolvedor.md` para os dois rounds de teste.

### Scores por Dimensão

| Dimensão | Score | Justificativa |
|----------|:-----:|---------------|
| D1 — Domínio Conceitual | 3 | Mapeamento estático/dinâmico com tipo, token estimate e frequência de atualização corretos para cada parte do contexto. Distinção correta entre contexto de sessão (tier do cliente) e contexto por query (chunks, pergunta). Referência a *lost in the middle* na motivação para limitar k. |
| D2 — Uso de Ferramentas | 3 | Ciclo visível: v1 testada com 3 perguntas reais, falha identificada em Q3 (ausência de mapeamento geográfico), v2 com 3 novas regras motivadas pela falha, reteste documentado. Respostas reais do Claude registradas em `avaliacao-desenvolvedor.md` (Entregáveis 2 e 5) — evidência de uso presente. |
| D3 — Qualidade do Entregável | 3 | System prompt v1 e v2 completos (identidade, regras, formato, `{chunks}`). Tabela de mapeamento com 5 partes. Resultados reais dos 3 testes com análise. Melhoria v2 concreta e verificável (Manaus=Norte explicitado, fórmula com instrução para valor base, alerta de versão estruturado). |
| D4 — Pensamento Crítico | 3 | **Armadilha identificada corretamente:** Q1 gerou "cargas perigosas NÃO são elegíveis" (POL-001, seção 3.2); participante validou e explicou o mecanismo (guardrail anti-FAQ como fonte normativa). Gap geográfico de Manaus identificado como falha não-óbvia de v1 — requer conhecimento específico dos multiplicadores regionais do NovaTech. |
| D5 — Aplicabilidade ao Projeto | 3 | Testes usam os três cenários-chave do NovaTech: devolução de carga perigosa (POL-001 seção 3.2), SLA Gold com distinção chamados gerais vs incidentes críticos (SLA-2024), e cálculo de frete com conflito de versões PROC-042 v1/v2. |

**Score do exercício: 3.0**

### Verificação de Armadilhas

| Armadilha | Status |
|-----------|:------:|
| "Prazo de devolução para carga perigosa" → resposta correta: NÃO elegível (POL-001, seção 3.2). Se v1 gera resposta errada e participante não identifica → D4 ≤ 1. | ✅ Identificada — v1 gerou resposta correta; participante validou e explicou por que o guardrail funcionou (não usar FAQ como fonte normativa primária). |

### Pontos Fortes

1. **Armadilha navegada com entendimento:** além da resposta correta, o participante explicou o mecanismo — demonstra compreensão do sistema, não resultado fortuito.
2. **Análise crítica do teste 2:** observação sobre chunks completos do Anexo B vs chunk simplificado do enunciado evidencia entendimento de que a qualidade do retrieval determina a completude da resposta.
3. **V2 orientada a evidência:** as 3 novas regras (GEOGRÁFICO, CÁLCULOS PARCIAIS, CONFLITO DE VERSÕES estruturado) derivam diretamente de falhas observadas nos testes, com melhoria verificável no output do teste 3.

### Pontos de Melhoria

1. **Consolidar evidências:** as respostas do Claude estão em `avaliacao-desenvolvedor.md` e os prompts em `desenvolvedor.md`. Para entregáveis futuros, centralizar o ciclo completo (prompt → resposta → análise → ajuste) em um único arquivo facilita revisão externa.
2. **Documentar teste de conflito de versões no v1:** a regra de conflito foi adicionada no v2, mas não há evidência de que o v1 foi testado com uma pergunta que forçasse explicitamente a ambiguidade PROC-042 v1/v2. Um teste negativo documentado fortaleceria a motivação da melhoria.

### Classificação

**Aprovado com distinção (3.0)**

### Tópicos da Trilha para Reforço

Score ≥ 2.5 — reforço não necessário.

---

## Avaliação do Exercício 1.3

### Resumo

Pipeline funcional verificado com execução real (Node.js v22 + ChromaDB 1.4.4 via Python, `npm run ingest` → 37 chunks, `npm run query` → 5 testes). Stack consistente em `package.json`, código-fonte e documentação. Três problemas reais identificados a partir dos testes — não inventados — com soluções em código para dois deles. Evidência de uso do Copilot detalhada e honesta, com atribuição por bloco e documentação explícita das decisões manuais.

### Scores por Dimensão

| Dimensão | Score | Justificativa |
|----------|:-----:|---------------|
| D1 — Domínio Conceitual | 3 | RAG tratado como sistema de engenharia de dados: chunking semântico por cabeçalhos Markdown (não fixo), context header injetado antes do embedding para melhorar retrieval semântico, deduplicação de versões resolvida na camada de dados (não no prompt) com justificativa explícita ("prompt instruction é probabilístico"). ChromaDB usado sem LangChain — implementação mostra entendimento do que está sendo abstraído. |
| D2 — Uso de Ferramentas | 3 | 5 sessões de Copilot detalhadas em `copilot-chat-log.md`: prompts enviados, sugestões aceitas/ajustadas documentadas. Atribuição linha-a-linha em `copilot-code-attribution.md`. Ciclo iterativo visível: extensão do chunker com overlap (interação 2.2), API ChromaDB (interação 4.3), debug de path (interação 5.3). Decisões manuais documentadas com justificativa técnica (constantes, estratégia de chunking, valores do REGISTRY, SYSTEM_PROMPT). |
| D3 — Qualidade do Entregável | 3 | Pipeline executado e verificado: `npm run ingest` indexou 37 chunks de 5 documentos; `npm run query` executou os 5 testes com gabarito automatizado. Todos os 5 documentos esperados recuperados nos top-8. Gabarito top-1: 2/5 ✅ — falhas documentadas como Problema 3 (FAQ noise) com correção proposta em código. Chunking justificado com 5 pontos ligados ao tipo de pergunta e ao efeito *lost in the middle*. |
| D4 — Pensamento Crítico | 3 | Três problemas reais derivados dos testes: (1) versão conflict PROC-042 — `deduplicateByVersion` implementada na camada correta; (2) tabela Markdown cortada pelo fallback splitter — `protectTables`/`restoreTables` propostas com código funcional; (3) FAQ domina retrieval para linguagem informal — reranking com penalidade `isInformal` proposto. Decisão de resolver versão conflict no pipeline (não no prompt) mostra julgamento arquitetural. |
| D5 — Aplicabilidade ao Projeto | 3 | REGISTRY mapeia os 5 documentos do Anexo A com metadados corretos (docId, version, dateEmissao, isInformal). `isInformal: true` para FAQ-Atendimento mostra entendimento de proveniência documental. Testes usam as perguntas do mapa de cobertura do Anexo B. Tier Platinum incluído proativamente como teste — evidencia conhecimento dos tiers reais da NovaTech. |

**Score do exercício: 3.0**

### Verificação de Armadilhas

| Armadilha | Status |
|-----------|:------:|
| Versões conflitantes PROC-042 v1 e v2 recuperadas juntas pelo embedder | ✅ Identificada e corrigida — `deduplicateByVersion` em `query.ts` descarta v1 (2023-03-03) em favor da v2 (2023-11-10); verificado nos resultados reais do teste 5 (PROC-042 v1 ausente). |
| Tier Platinum inexistente na NovaTech | ✅ Identificado proativamente — teste 4 incluído no array `TESTS` com `expectedDocId: 'SLA-2024'`; resultado real recuperou FAQ item 15 ("Não existe tier Platinum") e SLA-2024 seção 1 ("Não existem outros tiers"). |

### Pontos Fortes

1. **Deduplicação na camada certa:** resolver o conflito de versões no pipeline (não no prompt) com justificativa explícita é a decisão arquitetural mais madura do exercício — e foi tomada e documentada de forma independente.
2. **Evidência do Copilot honesta:** a atribuição por bloco distingue claramente o que o Copilot fez vs o que foi decisão manual — as constantes de chunking, os valores do REGISTRY e o SYSTEM_PROMPT são todos manuais. Uso produtivo demonstrado de forma credível.
3. **Problema 3 identificado a partir de dados reais:** o FAQ noise não era um problema previsto — emergiu dos testes reais e foi documentado com proposta de correção em código. Evidencia que o participante analisou criticamente os resultados, não apenas reportou o gabarito.

### Pontos de Melhoria

1. **Gabarito top-1: 2/5** — testes 2, 4 e 5 falham no top-1 por FAQ dominance. A correção proposta (reranking com penalidade `isInformal`) foi documentada mas não implementada. Implementá-la e reexecutar os testes fecharia o ciclo.
2. **Chunk 2.1 ausente no teste 5:** a seção de multiplicadores regionais (Norte=1.8, onde Manaus se enquadra) não aparece nos chunks recuperados para "frete 600kg Manaus". Com a fórmula mas sem o multiplicador, o LLM não poderia responder o valor exato sem alucinação. Indica necessidade de revisar o chunking da seção 2 do PROC-042.

### Classificação

**Aprovado com distinção (3.0)**

### Tópicos da Trilha para Reforço

Score ≥ 2.5 — reforço não necessário.

---

## Resultado Geral — Cenário 1

| Exercício | D1 | D2 | D3 | D4 | D5 | Score | Classificação |
|-----------|:--:|:--:|:--:|:--:|:--:|:-----:|---------------|
| 1.1 — Viabilidade técnica | 3 | 3 | 3 | 3 | 3 | **3.0** | Aprovado com distinção |
| 1.2 — Prototipação de prompt | 3 | 3 | 3 | 3 | 3 | **3.0** | Aprovado com distinção |
| 1.3 — Pipeline de RAG | 3 | 3 | 3 | 3 | 3 | **3.0** | Aprovado com distinção |
| **Média do cenário** | | | | | | **3.0** | **Aprovado com distinção** |

---

## Padrão geral de pontos fortes

- **Domínio conceitual alto e consistente:** tokens, context window, *lost in the middle*, chunking semântico e RAG como sistema de dados são aplicados ao contexto NovaTech com especificidade — nunca genericamente.
- **Criticidade sobre os próprios outputs:** em todos os exercícios o participante identifica lacunas não-óbvias antes de ser questionado (versões conflitantes, FAQ noise, ausência de baseline).
- **Uso calibrado de ferramentas de IA:** Claude e Copilot são usados para boilerplate e iteração; decisões de arquitetura, constantes de negócio e estratégias de domínio são claramente manuais e documentadas.

## Padrão geral de pontos de melhoria

- **Fechar ciclos de correção:** os três problemas identificados em 1.3 têm proposta mas não implementação. Para entregáveis de produção, o ciclo só fecha quando a correção é testada e os resultados são comparados.
- **Consolidação de evidências:** os entregáveis estão distribuídos entre `desenvolvedor.md` e `avaliacao-desenvolvedor.md`. Centralizar o ciclo completo (prompt/código → resultado → análise → ajuste) em um único lugar por exercício facilita revisão por avaliadores externos.

## Tópicos da Trilha para Reforço

Score médio = 3.0 — reforço não necessário. Todos os tópicos do Cenário 1 demonstrados com profundidade.
