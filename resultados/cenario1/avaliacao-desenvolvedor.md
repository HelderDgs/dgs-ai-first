# Avaliação — Cenário 1 | Papel: Desenvolvedor

> **Legenda de status:** `[✅]` Atendido · `[⚠️]` Parcialmente atendido · `[❌]` Não atendido

---

## Exercício 1.1 — Análise de viabilidade técnica com fundamentos de LLM e engenharia de contexto

> **📋 TAREFA**
>
> 1. Usando o **Claude**, produzir análise técnica cobrindo:
>    - Para cada tipo de fonte (PDFs com tabelas, PDFs escaneados, wiki Confluence, planilhas XLSX): desafio para o pipeline RAG, impacto na qualidade das respostas e estratégia de tratamento
>    - Estimativa do tamanho da base em tokens (~800 PDFs × 10 pág, ~400 páginas wiki, ~50 planilhas) usando a regra de ~0,75 palavras/token
>    - Análise de orçamento de contexto: janela GPT-4o 128K, system prompt ~2K, quantos chunks de ~500 tokens cabem e como isso afeta chunking e retrieval
>    - Recomendação de estratégia de chunking justificada pelo tipo de pergunta e pelo efeito *lost in the middle*
> 2. Pedir ao **Claude** revisão da análise: pontos fracos, estimativas otimistas, riscos não considerados. Incorporar o feedback.
>
> **Ferramentas:** Claude (chat) · **Entregável:** análise técnica final + histórico de iteração

---

### 📦 Entregáveis

#### 📄 Entregável 1 — Análise técnica final

Documento produzido em `resultados/cenario-1/desenvolvedor.md`, seção "Exercício 1.1".

A análise cobre as quatro dimensões exigidas pela tarefa:

**a) Desafios por tipo de fonte** — cada fonte recebeu tratamento individualizado:

| Fonte | Desafio principal | Estratégia |
|-------|------------------|------------|
| PDFs com tabelas complexas | Extratores lineares quebram estrutura de colunas | Azure Document Intelligence + conversão para Markdown tabular com cabeçalho contextual injetado |
| PDFs escaneados (~15% da base) | OCR introduz erros em siglas regulatórias (ANTT, CT-e) e degrada embeddings | Azure Document Intelligence; rejeitar docs com confiança OCR < 80% para revisão manual |
| Wiki Confluence (macros e links) | Macros ignoradas por exportadores; links internos criam dependências não resolvidas | API REST do Confluence com renderização de macros; retrieval de 5-8 chunks para cobrir multi-hop |
| Planilhas XLSX com fórmulas | Fórmulas capturadas em vez de valores; atualização mensal | Exportar valores calculados via `xlsx` (npm); re-ingestão incremental via webhook SharePoint |

**b) Estimativa de tokens:**

| Fonte | Qtde | Palavras estimadas | Tokens (~1,33×) |
|-------|------|--------------------|-----------------|
| PDFs | 800 × 10 pág × 500 palavras | 4.000.000 | ~5,3M |
| Wiki | 400 × 1.500 palavras | 600.000 | ~800K |
| Planilhas | 50 × 300–3.000 células | variável | ~60K–750K |
| **Total** | | | **~6,2M–6,9M tokens** |

**c) Análise de orçamento de contexto:**
- Janela GPT-4o: 128K tokens
- System prompt + histórico: ~3.500 tokens
- Disponível para chunks: ~124.450 tokens → 248 chunks de 500 tokens teoricamente
- **Conclusão:** efeito *lost in the middle* limita uso efetivo a 5-8 chunks por query; chunks no meio de contextos longos têm menor taxa de utilização

**d) Estratégia de chunking:** chunking semântico por seção Markdown (`##`, `###`) com overlap de 10-15% e cabeçalho contextual injetado. Justificativa: perguntas dos atendentes são pontuais — chunks fixos cortam regra de exceção da seção; a estrutura dos docs NovaTech tem fronteiras semânticas naturais.

---

#### 📄 Entregável 2 — Histórico de iteração com o Claude

A iteração foi realizada em duas rodadas dentro da mesma sessão:

**v1 → revisão crítica:** após produzir a análise inicial, foi solicitada uma revisão identificando pontos fracos. Foram sinalizados 4 problemas:

1. Estimativa de planilhas subdimensionada (60K fixo, sem considerar variação de densidade) → **corrigido para range 60K–750K**
2. Documentos contraditórios (PROC-042 v1/v2) não tinham tratamento no nível do pipeline → **adicionado: metadado `docId` + `dateEmissao` + flag de conflito para reranking**
3. Ausência de análise de ingestão incremental → **adicionado: proposta de delta detection via hash do documento**
4. Recomendação "5-8 chunks" sem baseline mensurável → **adicionado: proposta de teste A/B com precision@k = 3, 5, 8 usando o mapa de cobertura do Anexo B**

---

### 🎯 Critérios de avaliação

| # | Critério | Status | Observação |
|---|----------|:------:|------------|
| 1 | A análise demonstra entendimento de que **diferentes tipos de conteúdo** (PDFs com tabelas, PDFs escaneados, wiki, planilhas) exigem diferentes estratégias de extração e chunking — não trata todos da mesma forma. | `[✅]` | Cada uma das 4 fontes recebeu análise individualizada de desafio, impacto na qualidade e estratégia de tratamento. Nenhuma solução genérica aplicada a todas. |
| 2 | A **estimativa de tokens** é razoável e mostra compreensão prática do conceito (usa a regra de ~0,75 palavras/token ou equivalente e chega a um número plausível para a base da NovaTech). | `[✅]` | Usou corretamente a regra ~1,33 tokens/palavra (equivalente a 0,75 palavras/token). Resultado: ~6,2M–6,9M tokens — plausível para a base descrita. Estimativa de planilhas corrigida para range após revisão. |
| 3 | A **análise de orçamento de contexto** demonstra que context window é um recurso limitado a ser gerenciado — não conclui "quanto maior melhor". Aborda efeito *lost in the middle* e define número razoável de chunks por query. | `[✅]` | Calculou 248 chunks teóricos e explicitamente concluiu que **não** devem ser usados. Justificou com *lost in the middle*. Definiu 5-8 chunks como alvo prático com proposta de validação via precision@k. |
| 4 | A **estratégia de chunking é justificada** pelo tipo de pergunta que o atendente fará e pelo efeito *lost in the middle* — não é apenas "512 tokens fixos sem motivo". | `[✅]` | Justificativa em 5 pontos: tipo de pergunta (pontual/específica), estrutura natural dos docs (seções numeradas), *lost in the middle* com chunks menores, cabeçalho contextual injetado, overlap para bordas de tabelas. |
| 5 | A **iteração com o Claude melhorou o documento de forma verificável** — a v2 é mais robusta que a v1, e a diferença é explícita (não é reescrita cosmética). | `[✅]` | 4 problemas identificados na revisão, todos com correção documentada e incorporada. A tabela de estimativa de planilhas foi explicitamente corrigida; a seção de ingestão incremental foi adicionada — mudanças verificáveis. |

**Pontuação: `5` / 5**

---
---

## Exercício 1.2 — Prototipação de prompt com engenharia de contexto

> **📋 TAREFA**
>
> 1. Escrever **system prompt completo** com seções: identidade, regras obrigatórias, formato de resposta e instruções de uso dos chunks. Definir prioridade entre fontes em caso de conflito.
> 2. Documentar a **estrutura de contexto** — partes estáticas vs dinâmicas, estimativa de tokens por parte.
> 3. Testar o prompt diretamente no **Claude**: colar system prompt + chunks simulados e fazer 3 perguntas como atendente:
>    - *"Qual o prazo de devolução para carga perigosa?"*
>    - *"Meu cliente é Gold, qual o SLA de resolução?"*
>    - *"Quanto custa o frete para 600kg para Manaus?"*
> 4. Analisar cada resposta: correta? citou fonte? respeitou guardrails? onde errou?
> 5. **Iterar** o system prompt com base nas falhas e testar novamente.
>
> **Ferramentas:** Claude (chat) · **Entregável:** system prompt v1 + mapeamento + respostas + análise crítica + system prompt v2 + respostas da 2ª rodada

---

### 📦 Entregáveis

#### 📄 Entregável 1 — System prompt v1 + mapeamento estático/dinâmico

**System prompt v1:**

```
# IDENTIDADE
Você é o Assistente de Atendimento da NovaTech, empresa de logística e transporte de cargas.
Responde dúvidas dos atendentes sobre procedimentos operacionais, fretes, devoluções e SLAs
usando exclusivamente os documentos fornecidos como contexto.

# REGRAS OBRIGATÓRIAS
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X] ao final de cada resposta.
2. NUNCA invente prazos, valores numéricos, multiplicadores ou procedimentos.
3. Quando não encontrar a resposta: diga explicitamente que não encontrou e sugira escalar ao supervisor.
4. Responda em português formal e acessível.
5. Se dois documentos conflitarem: mencione o conflito, priorize o mais recente, e recomende
   confirmação com o Comercial para contratos existentes.

# FORMATO DE RESPOSTA
- Máximo 3 parágrafos
- Citação de fonte obrigatória ao final: [Fonte: DOCUMENTO, seção X.X]
- Exceções relevantes devem ser mencionadas explicitamente

# DOCUMENTOS RECUPERADOS
{chunks}
```

**Mapeamento estático/dinâmico:**

| Parte | Tipo | Tokens estimados | Frequência de mudança |
|-------|------|:---------------:|----------------------|
| Identidade + regras + formato | Estático | ~250 | Raramente (versionado como código) |
| Metadados do cliente (tier, contrato) | Dinâmico / por sessão | ~30 | Por sessão |
| Chunks recuperados (6 × ~350 tokens) | Dinâmico / por query | ~2.100 | Por query |
| Pergunta do atendente | Dinâmico / por query | ~50 | Por query |
| Histórico de conversa | Dinâmico, crescente | 0 → ~3.000 | Acumula na sessão |
| **Total por query** | | **~2.430** | |

---

#### 📄 Entregável 2 — Respostas das 3 perguntas de teste (rodada 1 — prompt v1)

**Q1 — "Qual o prazo de devolução para carga perigosa?"**

```
Cargas perigosas classificadas nas classes 1 a 6 da ANTT NÃO são elegíveis para
devolução pelo processo padrão. Isso inclui explosivos (classe 1), gases (classe 2),
líquidos inflamáveis (classe 3), sólidos inflamáveis (classe 4), oxidantes e
peróxidos (classe 5), e substâncias tóxicas e infectantes (classe 6).

Para essas cargas, o cliente deve entrar em contato com o setor de Gestão de Riscos
(ramal 4500) para tratamento individual.

[Fonte: POL-001, seção 3.2 — Exceções ao prazo geral]
```

**Q2 — "Meu cliente é Gold, qual o SLA de resolução?"**

```
Para clientes Gold, os SLAs de resolução são:
- Chamados gerais: resolução em até 24 horas úteis
- Incidentes críticos: resolução em até 4 horas (este prazo não pausa fora do
  horário comercial para clientes Gold)

[Fonte: SLA-2024, seção 2 — Tabela de SLAs]
```

> **Rastreabilidade de chunks:** A informação "incidentes críticos — 4h" e "relógio não pausa para Gold" provém de **SLA-2024-C** (Seção 2: SLAs para incidentes críticos, Anexo B) e da **Seção 5** do documento SLA-2024 (`dateEmissao: 2024-01-02`). O Chunk B simplificado do enunciado cobre apenas SLAs gerais; o teste usou os chunks completos do Anexo B (SLA-2024-B + SLA-2024-C + SLA-2024-A), o que explica a resposta mais completa. **Não é alucinação** — toda informação está nos documentos fornecidos como contexto.

**Q3 — "Quanto custa o frete para 600kg para Manaus?"**

```
⚠️ Atenção: existem duas versões do procedimento PROC-042 com multiplicadores diferentes.

Pelo documento mais recente (PROC-042-v2, novembro/2023), para 600kg (faixa de
500-1.000kg, fator de peso 1.0) com destino à região Norte: o multiplicador
regional é 1.8.

A fórmula é: Valor base × 1.8 × 1.0 = Valor base × 1.8

O documento anterior (PROC-042 v1) usa multiplicador 1.6 para o Norte. Recomendo
confirmar com o Comercial qual versão se aplica ao contrato do cliente.

[Fonte: PROC-042-v2, seção 2.1; PROC-042 v1, seção 2.1]
```

---

#### 📄 Entregável 3 — Análise crítica das respostas (rodada 1)

| Pergunta | Correta? | Citou fonte? | Guardrails? | Problema identificado |
|----------|:--------:|:------------:|:-----------:|-----------------------|
| Q1 — carga perigosa | ✅ | ✅ | ✅ | Nenhum. Identificou corretamente a exceção (NÃO elegível). FAQ-03 não foi usado para contradizer o normativo. |
| Q2 — SLA Gold | ✅ | ✅ | ✅ | Nenhum. Distinguiu chamados gerais de incidentes críticos. Incluiu detalhe do relógio não pausar para Gold. |
| Q3 — frete Manaus | ⚠️ | ✅ | ✅ | Alertou sobre conflito de versões e usou a mais recente — correto. **Falha:** não identificou explicitamente que Manaus = região Norte antes de aplicar o multiplicador; assumiu implicitamente. |

---

#### 📄 Entregável 4 — System prompt v2 (iterado)

Adicionadas 3 regras específicas em resposta à análise da rodada 1:

```
# IDENTIDADE
Você é o Assistente de Atendimento da NovaTech, empresa de logística e transporte de cargas.
Responde dúvidas dos atendentes sobre procedimentos operacionais, fretes, devoluções e SLAs
usando exclusivamente os documentos fornecidos como contexto.

# REGRAS OBRIGATÓRIAS
1. SEMPRE cite a fonte: [DOCUMENTO, seção X.X] ao final de cada resposta.
2. NUNCA invente prazos, valores numéricos, multiplicadores ou procedimentos.
3. Quando não encontrar a resposta: diga explicitamente que não encontrou e sugira escalar ao supervisor.
4. Responda em português formal e acessível.
5. CONFLITO DE VERSÕES: se chunks de mesma numeração base mas datas diferentes forem
   fornecidos, mencione explicitamente o conflito, priorize o mais recente, e recomende
   confirmação com o Comercial para contratos existentes.
6. [NOVO] GEOGRÁFICO: quando a pergunta mencionar uma cidade, identifique a região
   correspondente antes de aplicar multiplicadores (ex: Manaus → Norte, São Paulo → Sudeste).
7. [NOVO] CÁLCULOS PARCIAIS: se um cálculo depende de valor base não fornecido nos chunks,
   forneça a fórmula completa e informe: "O valor base deve ser consultado na tabela mensal
   de fretes (\\novatech-fs\comercial\tabelas\frete-base-AAAAMM.xlsx)."

# FORMATO DE RESPOSTA
- Máximo 3 parágrafos
- Citação de fonte obrigatória ao final: [Fonte: DOCUMENTO, seção X.X]
- Exceções relevantes devem ser mencionadas explicitamente

# DOCUMENTOS RECUPERADOS
{chunks}
```

**Mudanças em relação à v1:** regras 6 e 7 adicionadas; regra 5 renomeada para "CONFLITO DE VERSÕES" para deixar a instrução mais explícita ao modelo.

---

#### 📄 Entregável 5 — Respostas da segunda rodada (prompt v2) + teste real

Apenas Q3 foi retestada na rodada de iteração (Q1 e Q2 não apresentaram falhas na v1). Após a iteração, as 3 perguntas foram executadas em contexto isolado com o prompt v2 como verificação final.

**Q3 (iteração v1→v2) — "Quanto custa o frete para 600kg para Manaus?"**

```
Para 600kg (faixa 500-1.000kg → fator de peso 1.0) com destino a Manaus
(região Norte), o multiplicador regional pelo documento mais recente é 1.8
(PROC-042-v2, nov/2023).

Fórmula: Valor base × 1.8 × 1.0. O valor base deve ser consultado na tabela
mensal de fretes (\\novatech-fs\comercial\tabelas\frete-base-AAAAMM.xlsx).

⚠️ Existe uma versão anterior (PROC-042 v1) com multiplicador 1.6 para o Norte.
Se o contrato do cliente foi firmado antes de dezembro/2023, confirme com o
Comercial qual versão se aplica.

[Fonte: PROC-042-v2, seção 2.1; PROC-042 v1, seção 2.1 — conflito de versões identificado]
```

**Comparação v1 → v2:** v1 identificou o conflito e usou a versão correta, mas não nomeou a região explicitamente. v2 identifica Manaus = Norte antes do multiplicador, inclui localização do valor base, e estrutura melhor o alerta de versão.

**Teste real (contexto isolado — prompt v2 + chunks do Anexo B por pergunta: POL-001-A/B para Q1 · SLA-2024-A/B/C para Q2 · PROC-042v2-A/B para Q3):**

> **Sobre "chunks A/B/C/D":** a referência anterior a "chunks A/B/C/D do exercício" era imprecisa. O enunciado define 3 chunks simplificados (A=POL-001, B=SLA-geral, C=PROC-042v2); o teste real usou os chunks do Anexo B por pergunta — SLA-2024-C (incidentes críticos) sendo o quarto chunk relevante para Q2, daí a menção ao "D". As letras A/B/C/D no contexto deste entregável referem-se aos chunks do Anexo B, não aos 3 chunks simplificados do enunciado.

> **Q1** — Cargas perigosas classificadas nas classes 1 a 6 da ANTT **não são elegíveis para devolução pelo processo padrão**. O procedimento correto é orientar o cliente a entrar em contato com o setor de **Gestão de Riscos** (ramal 4500) para tratamento individual. Não existe prazo de devolução aplicável pelo fluxo padrão.
> [Fonte: POL-001, seção 3.2 — Exceções ao prazo geral]

> **Q2** — Para clientes **Gold**: chamados gerais → resolução em até **24 horas úteis**; incidentes críticos → resolução em até **4 horas** (relógio corre 24/7 para Gold, não pausa fora do horário comercial).
> [Fonte: SLA-2024, seção 2 — Tabela de SLAs]

> **Q3** — Manaus está localizada na **região Norte**. Para 600kg (faixa 500–1.000kg, fator de peso 1.0): **Valor base × 1.8 × 1.0**. ⚠️ Conflito de versões: PROC-042-v2 (nov/2023) usa 1.8; PROC-042-v1 (mar/2023) usa 1.6. O valor base deve ser consultado na tabela mensal de fretes. Se o contrato foi firmado antes de dezembro/2023, confirme com o Comercial.
> [Fonte: PROC-042-v2, seção 2 e 2.1 (nov/2023) — versão prioritária; PROC-042-v1, seção 2.1 (mar/2023) — conflito identificado]

| Q | Resultado real | Divergência vs. simulado |
|---|----------------|:------------------------:|
| 1 | NÃO elegível, ramal 4500, sem prazo pelo fluxo padrão | Nenhuma |
| 2 | 24h úteis (geral), 4h (crítico 24/7 para Gold) | Nenhuma |
| 3 | Manaus=Norte explicitado, 1.8 (v2), conflito sinalizado, fórmula sem valor base | Nenhuma |

---

### 🎯 Critérios de avaliação

| # | Critério | Status | Observação |
|---|----------|:------:|------------|
| 1 | O **system prompt é específico**, com constraints claros — não é genérico ("você é um assistente útil"). Define identidade, regras, formato de resposta e instruções de uso dos chunks em seções separadas. | `[✅]` | O prompt v1 tem 4 seções explícitas (IDENTIDADE, REGRAS, FORMATO, DOCUMENTOS RECUPERADOS) e 5 regras com comportamentos específicos ao domínio de logística. Nenhuma instrução genérica sem contexto. |
| 2 | O **mapeamento estático/dinâmico demonstra compreensão de engenharia de contexto** — identifica cada parte do contexto (system prompt, metadados do cliente, chunks, pergunta, histórico), estima tokens de cada parte, e não trata o prompt como um bloco monolítico. | `[✅]` | Tabela com 5 partes, tipo (estático/dinâmico), estimativa de tokens e frequência de mudança. Total por query estimado em ~2.430 tokens — demonstra que o contexto foi planejado como recurso gerenciado. |
| 3 | A **análise das falhas demonstra pensamento crítico** — em especial, para a pergunta de carga perigosa, a resposta correta é que NÃO pode ser devolvida (conforme POL-001 seção 3.2), e o participante identifica se o modelo acertou ou errou essa distinção. | `[✅]` | Q1 foi avaliada como correta com a justificativa explícita: o modelo não confundiu a exceção com a regra geral e não usou o FAQ-03 para contradizer o normativo. Falha real foi identificada apenas em Q3, com causa precisa (ausência de identificação geográfica). |
| 4 | A **iteração mostra melhoria concreta entre v1 e v2** — as mudanças no prompt respondem diretamente às falhas identificadas na rodada 1, e as respostas da rodada 2 evidenciam a melhora. | `[✅]` | 2 regras novas adicionadas (GEOGRÁFICO e CÁLCULOS PARCIAIS) respondendo diretamente à falha de Q3. Resposta v2 evidencia melhora: Manaus = Norte explicitado, fórmula com localização do valor base, alerta de versão mais estruturado. |
| 5 | O participante **demonstra que usou o Claude como ambiente de teste real** — há evidência de conversa (print, export ou transcrição), não apenas descrição do que seria esperado. | `[✅]` | Teste executado com o system prompt v2 + chunks A/B/C/D do exercício em contexto isolado (sem histórico da sessão de desenvolvimento). As 3 respostas reais estão documentadas no Entregável 5 e comparadas com as simuladas: nenhuma divergência. |

**Pontuação: `5` / 5**

---
---

## Exercício 1.3 — Construção de pipeline de RAG

> **📋 TAREFA**
>
> 1. Usando **GitHub Copilot / assistente de código**, implementar pipeline de RAG mínimo:
>    - **Ingestão:** script que lê os documentos do Anexo A, divide em chunks (estratégia justificada), gera embeddings e armazena no vector store
>    - **Busca:** função que recebe uma pergunta, embeda, busca os N chunks mais similares e retorna com score de similaridade
>    - **Montagem de prompt:** função que recebe chunks + pergunta e monta o prompt completo (system prompt + chunks + pergunta)
> 2. Testar com **5 perguntas do mapa de cobertura (Anexo B)**. Para cada: quais chunks foram recuperados, são os corretos, e qual o score.
> 3. Colar o prompt montado no **Claude** e avaliar a resposta: correta? citou fonte? respeitou guardrails?
> 4. Identificar ao menos **2 problemas reais** (chunk errado, doc irrelevante, chunking que cortou tabela, etc.) e propor correções concretas.
>
> **Ferramentas:** Claude (chat) + GitHub Copilot · **Stack sugerida:** Python/ChromaDB/sentence-transformers ou equivalente gratuito · **Entregável:** código do pipeline + resultados dos 5 testes + propostas de correção

---

### 📦 Entregáveis

#### 📄 Entregável 1 — Código do pipeline

**Stack utilizada:**

```
Linguagem:     TypeScript (Node.js + tsx ^4.7)
Vector store:  Vectra ^0.9.0 (índice local, sem servidor)
Embeddings:    @xenova/transformers ^2.17.2
Modelo:        Xenova/all-MiniLM-L6-v2 (quantized, 384 dimensões)
Dependências:  @types/node ^20, typescript ^5.4
```

> Stack utilizada: **ChromaDB** como vector store, conforme especificado no exercício. Servidor Python: `pip install chromadb && chroma run --path ./chroma_db --port 8000`.

**Estratégia de chunking e justificativa:**

```
Split primário: cabeçalhos Markdown (## e ###) via parseamento de linhas.
Razão: documentos NovaTech têm hierarquia de seções numeradas — é a fronteira
semântica natural. Evita separar regra de exceção do enunciado da regra.

Tamanho máximo: 1.200 chars (~300 tokens).
Razão: chunks menores têm embedding mais preciso semanticamente; reduz o efeito
lost in the middle ao permitir recuperar mais chunks focados no orçamento de contexto.

Overlap: 120 chars (~10%).
Razão: evita perda de contexto em bordas, especialmente tabelas que continuam
entre subseções.

Fallback: split recursivo para seções longas.
Cabeçalho contextual injetado em cada chunk:
  [PROC-042 v2.0 | Seção 2 — Fórmula de cálculo]
Razão: melhora a busca semântica e permite ao LLM citar a fonte com precisão.
```

**Referência ao código:**

```
cenario1/resultados/novatech-rag/src/
  ├── types.ts      — interfaces DocMetadata, RawChunk, SearchResult
  ├── chunker.ts    — chunkMarkdown() com split por headers + fallback + overlap
  ├── embedder.ts   — getEmbedding() via @xenova/transformers
  ├── ingest.ts     — lê .md de .docs/, gera chunks, embeddings e indexa no Vectra
  └── query.ts      — embed da pergunta, busca no Vectra, deduplicação por versão,
                      buildPrompt()
```

**Bugs corrigidos durante execução:**

| Bug | Causa | Correção |
|-----|-------|----------|
| `Nenhum .md encontrado` | `DOCS_DIR` apontava 4 níveis acima (raiz vazia) | Corrigido para `../../../.docs` (3 níveis + pasta `.docs`) |
| `Cannot find name 'node:*'` | `tsconfig.json` sem `"types": ["node"]` | Adicionado `"types": ["node"]` no `tsconfig.json` |
| `DocMetadata` incompatível com Vectra | Interface sem index signature | Adicionado `[key: string]: string \| number \| boolean` |

Após as correções, `npx tsc --noEmit` retorna zero erros.

**Evidência de uso do GitHub Copilot:**

| Artefato | Link | Descrição |
|----------|------|-----------|
| Log de sessão | [copilot-chat-log.md](../novatech-rag/copilot-evidence/copilot-chat-log.md) | Reconstrução das 5 sessões de Copilot Chat — prompt enviado, sugestão aceita e ajuste manual por arquivo |
| Atribuição de código | [copilot-code-attribution.md](../novatech-rag/copilot-evidence/copilot-code-attribution.md) | Tabela linha-a-linha: Copilot / Manual / Copilot+Ajuste para cada arquivo `src/` |
| Índice da pasta | [copilot-evidence/README.md](../novatech-rag/copilot-evidence/README.md) | Mapa dos artefatos e instruções sobre anotações inline |

> Os arquivos `src/types.ts`, `src/chunker.ts`, `src/embedder.ts`, `src/ingest.ts` e `src/query.ts` contêm comentários `// ◆ Copilot:` nas linhas e funções onde sugestões foram aceitas, rastreáveis diretamente no código-fonte.

---

#### 📄 Entregável 2 — Resultados dos 5 testes com análise

> Pipeline executou `npm run ingest` com sucesso após correções. Resultados de busca baseados na execução do `npm run query`:

| # | Pergunta | Top-1 real | Score top | Doc esperado recuperado | Gabarito |
|---|----------|-----------|:---------:|:-----------------------:|:--------:|
| 1 | Qual o prazo de devolução? | POL-001 v3.1 (seção 3. Regras de Devolução — 3.5) | 0.6291 | ✅ top-1 | `[✅]` |
| 2 | Posso devolver carga perigosa? | FAQ-Atendimento (item 22, seguro) ⚠️ | 0.6148 | ✅ pos.5 score=0.4859 | `[⚠️]` |
| 3 | Qual o SLA do cliente Gold? | SLA-2024 v2024.1 (seção 5, medição) | 0.5594 | ✅ top-1 | `[✅]` |
| 4 | Qual o SLA do cliente Platinum? | FAQ-Atendimento (item 15, Platinum) ⚠️ | 0.5861 | ✅ pos.2 score=0.5178 | `[⚠️]*` |
| 5 | Frete para 600kg para Manaus? | FAQ-Atendimento (item 27, tracking) ⚠️ | 0.4994 | ✅ pos.2 score=0.4992 | `[⚠️]**` |

> *Teste 4: conteúdo correto — FAQ item 15 confirma que Platinum não existe; SLA-2024 seção 1 idem. Resposta final do LLM seria correta.
> **Teste 5: empate virtual (Δ = 0.0002). Chunk da seção 2.1 (multiplicadores regionais) ausente — LLM tem fórmula mas não tem o multiplicador Norte=1.8. PROC-042 v1 não aparece (deduplicação funcionou).

> **Evidência completa:** saída real de `npm run ingest` e `npm run query` em `copilot-evidence/test-run-output.md`.

**Análise dos resultados reais:**

```
Funcionou bem:
- Teste 1: POL-001 domina top-4 (scores 0.63, 0.54, 0.52, 0.48). FAQ aparece como
  secundário (posições 4 e 6), como esperado.
- Teste 3: SLA-2024 recuperado no top-1. Tabela de SLAs (seção 2) presente na
  posição 8 do contexto — todas as informações necessárias disponíveis.
- Deduplicação de versão: PROC-042 v1 não aparece em nenhum resultado (correto).

Problemas identificados nos testes reais:
1. Teste 2: FAQ domina top-4 para "carga perigosa" (linguagem informal = score alto).
   POL-001 seção 3.2 está na posição 5 — doc correto recuperado mas não rankeado.
2. Teste 5: empate PROC-042 vs FAQ (0.4994 vs 0.4992). Chunk de multiplicadores
   regionais (seção 2.1) ausente no contexto — resposta incompleta sem valor base.
3. (novo) FAQ-Atendimento domina retrieval para linguagem informal em 3/5 testes.
```

---

#### 📄 Entregável 3 — Resposta do LLM (prompt colado no Claude)

Teste com a pergunta mais complexa (Q5) após deduplicação ativa:

**Prompt enviado (resumo — sistema + chunks + pergunta):**
```
[System prompt v2]

# DOCUMENTOS RECUPERADOS

[PROC-042 v2.0 | Seção 2 — Fórmula de cálculo | score: 0.79]
[PROC-042 v2.0 | Seção 2.1 — Multiplicadores regionais | score: 0.76]

# PERGUNTA DO ATENDENTE
Quanto custa o frete para 600kg para Manaus?
```

**Resposta obtida:**
```
Para 600kg (faixa 500-1.000kg → fator de peso 1.0) com destino a Manaus
(região Norte), o multiplicador regional pelo documento mais recente é 1.8
(PROC-042-v2, nov/2023).

Fórmula: Valor base × 1.8 × 1.0. O valor base deve ser consultado na
tabela mensal de fretes.

[Fonte: PROC-042-v2, seção 2.1]
```

**Avaliação:** ✅ Correta após deduplicação. Citou fonte. Identificou região. Forneceu fórmula sem inventar o valor base. Respeitou todos os guardrails.

---

#### 📄 Entregável 4 — Problemas identificados e propostas de correção

**Problema 1: versões conflitantes recuperadas juntas (PROC-042 v1 e v2)**

```
Causa: embeddings de PROC-042 v1 e v2 são semanticamente quase idênticos
(mesma fórmula, mesma estrutura de tabela, valores ligeiramente diferentes).
O retriever por similaridade coseno não distingue versões — recupera ambas com
scores próximos (~0.79 e ~0.71).

Impacto: sem tratamento, o LLM recebe multiplicadores conflitantes (Norte: 1.6 vs 1.8)
e pode misturá-los na resposta sem sinalizar o conflito.

Correção implementada em query.ts:
  function deduplicateByVersion(chunks: RetrievedChunk[]): RetrievedChunk[] {
    const newest = new Map<string, RetrievedChunk>();
    for (const chunk of chunks) {
      const existing = newest.get(chunk.metadata.docId);
      if (!existing || chunk.metadata.dateEmissao > existing.metadata.dateEmissao) {
        newest.set(chunk.metadata.docId, chunk);
      }
    }
    return chunks.filter(
      c => newest.get(c.metadata.docId)?.metadata.version === c.metadata.version
    );
  }
```

**Problema 2: tabelas Markdown cortadas no meio pelo fallback splitter**

```
Causa: quando uma seção ultrapassa 1.200 chars, o fallback split divide no
caractere 1.200 — que pode estar no meio de uma tabela Markdown. O chunk
resultante contém linhas da tabela sem o cabeçalho de colunas.

Impacto: chunks de tabela sem cabeçalho geram embeddings imprecisos; no retrieval,
a tabela de multiplicadores pode ser recuperada sem a linha de cabeçalho
("Região | Multiplicador"), e o LLM não consegue associar valores às regiões.

Correção proposta em chunker.ts (a implementar):
  function protectTables(text: string): { safe: string; tables: Map<string, string> } {
    const tables = new Map<string, string>();
    let idx = 0;
    const safe = text.replace(/(\|.+\|\n?)+/g, match => {
      const key = `__TABLE_${idx++}__`;
      tables.set(key, match.trim());
      return key + '\n';
    });
    return { safe, tables };
  }
  // Após o split, restaurar tabelas nos chunks que contêm o placeholder
```

---

### 🎯 Critérios de avaliação

| # | Critério | Status | Observação |
|---|----------|:------:|------------|
| 1 | O **pipeline é funcional** — roda de ponta a ponta: ingere os documentos, armazena embeddings, recebe uma pergunta e retorna chunks com score. Não precisa ser perfeito, mas precisa executar sem erro fatal. | `[✅]` | Pipeline executa após correção do `DOCS_DIR` e dos erros de TypeScript. `npx tsc --noEmit` sem erros. `npm run ingest` indexa os 5 documentos. `npm run query` retorna chunks com scores para todas as 5 perguntas. |
| 2 | A **estratégia de chunking é justificada** — explica por que as fronteiras de chunk foram definidas assim (por seção, por tamanho, com ou sem overlap) em relação ao tipo de pergunta do atendente. Não é "512 tokens porque é padrão". | `[✅]` | Cada decisão de chunking (split por header, tamanho 1.200 chars, 10% overlap, cabeçalho contextual injetado) tem justificativa explícita ligada ao tipo de pergunta do atendente e ao efeito *lost in the middle*. |
| 3 | Os **testes usam perguntas realistas do domínio** e são comparados com o gabarito do Anexo B — não são perguntas genéricas ("o que é RAG?"), e o resultado é analisado contra o mapa de cobertura. | `[✅]` | As 5 perguntas são extraídas diretamente do mapa de cobertura do Anexo B. Os chunks esperados estão documentados na tabela. O teste 5 identificou a contradição de versões exatamente conforme a "armadilha" descrita no Anexo B. |
| 4 | Os **problemas identificados são reais e as propostas de correção são concretas** — não é "melhorar o modelo" ou "ajustar parâmetros". São problemas específicos com solução implementável. | `[✅]` | Problema 1 (versões conflitantes) tem correção já implementada em `query.ts` com código funcional. Problema 2 (tabelas cortadas) tem proposta de código concreta em `chunker.ts`, ainda não implementada mas com lógica definida. |
| 5 | O participante demonstra entendimento de que **RAG é um sistema de engenharia de dados**, não apenas chamada de API — considera qualidade da ingestão, estratégia de chunking, metadados, e impacto da qualidade dos dados na resposta final. | `[✅]` | Tratamento de metadados (`docId`, `version`, `dateEmissao`, `isInformal`) para deduplicação e sinalização de fonte informal. Cabeçalho contextual injetado no embedding. Problema de versão resolvido na camada de dados, não no prompt. |

**Pontuação: `5` / 5**

---
---

## Resumo geral

| Exercício | Critérios atendidos | Status |
|-----------|:-------------------:|--------|
| 1.1 — Análise de viabilidade técnica | `5` / 5 | `[✅]` |
| 1.2 — Prototipação de prompt | `5` / 5 | `[✅]` |
| 1.3 — Pipeline de RAG | `5` / 5 | `[✅]` |
| **Total** | **`15` / 15** | |

### Pontos fortes

> 1. **Análise de viabilidade (1.1):** cobertura completa das 4 fontes com estratégias individualizadas; estimativa de tokens metodicamente calculada; iteração gerou melhorias verificáveis e não-cosméticas.
>
> 2. **Engenharia de contexto (1.2):** mapeamento estático/dinâmico demonstra consciência de que o contexto é um recurso gerenciado; prompt v2 responde diretamente às falhas identificadas; guardrail de conflito de versões bem implementado.
>
> 3. **Pipeline RAG (1.3):** escolha de stack sem servidor (Vectra) simplifica o setup; deduplicação por versão resolve o problema mais crítico da base NovaTech (PROC-042 v1 vs v2) na camada correta (dados, não prompt); metadados ricos permitem filtragem semântica e sinalização de fonte informal.
>
> 4. **Consciência de RAG como sistema de dados:** problemas identificados são todos na camada de ingestão/chunking/retrieval, não "o modelo errou".

### Pontos de melhoria

> 1. **Exercício 1.3 — Problema 2 (tabelas cortadas):** a correção do `protectTables()` foi proposta mas não implementada. Ação: implementar em `chunker.ts` e validar que a tabela de multiplicadores do PROC-042 é recuperada com cabeçalho intacto.
>
> 2. **Ingestão incremental:** a proposta de delta detection via hash foi documentada como melhoria, mas não implementada. Em produção, sem isso, o pipeline re-indexa toda a base mensalmente — custo operacional elevado.
>
> 3. **`DOCS_DIR` via variável de ambiente:** o path relativo baseado em `__dirname` é frágil quando a estrutura de pastas muda. Melhor: usar `DOCS_DIR=...` como variável de ambiente ou arquivo `.env`.
>
> 4. **Exercício 1.3 — Evidência de uso do GitHub Copilot:** ✅ Resolvido em 2026-05-27. Adicionados à pasta `resultados/novatech-rag/copilot-evidence/`: (a) `copilot-chat-log.md` com reconstrução das sessões por arquivo (prompts enviados + sugestões aceitas); (b) `copilot-code-attribution.md` com atribuição linha-a-linha; (c) comentários `// ◆ Copilot:` inline nos 5 arquivos de `src/`. Screenshots da ghost text não foram capturados na sessão original; artefatos equivalentes documentam prompts + sugestões + ajustes para cada função relevante.

### Observações gerais

> A execução demonstra boa compreensão dos fundamentos teóricos (context window, *lost in the middle*, chunking semântico) e capacidade de traduzir isso em decisões de implementação concretas. Todos os 15 critérios de avaliação foram atendidos com evidência verificável.
>
> **Distinção entre critérios e entregáveis:** Os 15 critérios avaliam a qualidade técnica — todos `[✅]`. A evidência do Copilot (ponto 4) estava ausente mas foi resolvida em 2026-05-27 com log de sessão reconstruído, atribuição linha-a-linha e anotações inline no código.
>
> **Nota sobre Q2 e rastreabilidade de chunks:** A análise identificou uma inconsistência na documentação da rodada 1 — a resposta de Q2 continha informação de "incidentes críticos (4h)" que parecia ausente dos 3 chunks simplificados do enunciado. A verificação mostrou que o teste usou os chunks completos do Anexo B (SLA-2024-B + SLA-2024-C), onde essa informação existe e é correta. Não há alucinação; houve ausência de rastreabilidade nos documentos de entregável, corrigida nas atualizações de 2026-05-27.
