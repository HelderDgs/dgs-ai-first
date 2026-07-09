---
name: web-panel
description: >
  Esta é a documentação autoritativa do domínio Painel Web do Assistente NovaTech. Cobre a
  interface React para atendentes consultarem o assistente, visualizarem respostas com citação
  de fonte e score de confiança, avaliarem inline via feedback e acessarem o histórico de
  interações da sessão. Use ao trabalhar com Painel Web, frontend React, Vite, React Router,
  TanStack Query, exibição de resposta do assistente, feedback inline, histórico em sessão,
  Vitest, React Testing Library ou integração com os endpoints de consulta e feedback da
  NovaTech.
metadata:
  author: clovis-cli
  type: domain-skill
---

# Painel Web

> **Mantendo esta skill**
>
> Atualize sempre que o comportamento deste domínio mudar: novos componentes ou telas, mudança
> na estratégia de estado ou de roteamento, alteração no contrato com os endpoints do backend,
> nova regra de exibição ou mudança na política de testes. Refatorações internas que preservem
> as regras descritas aqui **não** justificam atualização — a skill descreve a decisão, não a
> estrutura do código. Divergência semântica entre skill e código sem decisão registrada que a
> resolva diretamente deve ser escalada para decisão humana — nunca ajuste a skill para combinar
> com o código nem o contrário.

## Visão geral do domínio

O domínio Painel Web é a interface gráfica do Assistente NovaTech destinada exclusivamente aos
atendentes da empresa. Ele resolve a necessidade de um canal web para que atendentes interajam
com o assistente sem depender do bot do Microsoft Teams.

O domínio oferece quatro capacidades centrais:

1. **Consulta ao assistente** — atendente envia uma pergunta e recebe resposta estruturada.
2. **Exibição de resposta** — resposta exibida obrigatoriamente com citação de fonte e score de confiança.
3. **Feedback inline** — avaliação da resposta submetida diretamente na interface, sem troca de tela.
4. **Histórico de interações** — acesso às consultas e respostas realizadas durante a sessão atual, mantido exclusivamente em cache client-side (TanStack Query); os dados são perdidos ao fechar o navegador e não são persistidos entre sessões.

O domínio não reimplementa lógica de negócio: consome os endpoints de consulta
(`POST /api/query`) e de feedback (`POST /api/feedback`) expostos pelo backend. Toda a
interface é apresentada em **português brasileiro**.

A aplicação é uma **SPA estática** construída com **Vite**, sem renderização no servidor (SSR).
O roteamento é client-side, feito com **React Router**.

**Estado atual de implementação:** o diretório `src/web/` existe com arquivos de scaffold
(estrutura de pastas e `App.tsx` vazio), mas nenhum componente de negócio foi implementado.
A spec SDD em `specs/painel-web/` está vazia — a definição detalhada de requisitos, plano e
tarefas ainda não foi criada.

## Regras de negócio

### Regra 1 — Exibição obrigatória de fonte e score de confiança

Toda resposta do assistente exibida na interface **deve** apresentar, junto ao texto da resposta:

- **Citação de fonte:** campo `sources` da resposta, listando cada item com `documentId` e
  `section` (e, quando presente, `version`).
- **Score de confiança:** valor numérico `confidence` no intervalo [0, 1].

A omissão de qualquer um desses elementos na interface viola o requisito de transparência
do assistente. A ausência inesperada de `sources` ou `confidence` na resposta do backend deve
ser tratada como erro de integração e sinalizada ao atendente, nunca silenciada.

Respostas com `lowConfidence: true` **devem** receber tratamento visual diferenciado (aviso,
ícone ou cor) para sinalizar ao atendente que a resposta requer cautela extra. O limiar de
`confidence` que determina `lowConfidence` é calculado e retornado pelo backend — o frontend
consome o campo `lowConfidence` sem redefinir o critério.

### Regra 2 — Geração de queryId client-side para correlação de feedback

O campo `queryId` (UUID), necessário para vincular um feedback à consulta avaliada, é
**gerado pelo frontend** imediatamente antes de cada chamada a `POST /api/query`:

- O UUID é gerado client-side (RFC 4122 v4) antes da submissão da pergunta.
- O `queryId` **não é enviado** ao endpoint de consulta (`POST /api/query`); permanece
  armazenado no estado do componente durante o ciclo de vida da resposta.
- Quando o atendente submete o feedback, o `queryId` gerado para aquela consulta é incluído
  no payload de `POST /api/feedback`.
- O endpoint de feedback aceita qualquer UUID válido sem validar a existência de uma consulta
  correspondente no backend — a correlação entre feedback e consulta é responsabilidade de
  processos analíticos externos.

### Regra 3 — Feedback inline após cada resposta

Após cada resposta do assistente exibida na interface, o formulário de avaliação é apresentado
**na mesma tela e sem redirecionamento de página**. O formulário de feedback inclui:

| Campo | Tipo | Obrigatoriedade | Observação |
|-------|------|-----------------|------------|
| `rating` | Inteiro 1–5 | Obrigatório | Representado como seletor de estrelas ou equivalente |
| `comment` | Texto livre | Opcional | Máximo 2.000 caracteres |

O campo `attendantEmail` é fornecido pelo mecanismo de autenticação da sessão (não editado
pelo atendente no momento do feedback). O campo `queryId` é preenchido automaticamente com
o UUID gerado client-side para a consulta em questão (ver Regra 2).

A submissão chama `POST /api/feedback`. Em sucesso (HTTP 201), a interface exibe confirmação
visual e desativa o formulário para evitar submissões duplicadas. Em falha, exibe mensagem de
erro em português sem expor detalhes técnicos internos (código de erro, stack trace).

### Regra 4 — Histórico de interações em sessão

O histórico de interações do Painel Web exibe as consultas e respostas realizadas durante a
**sessão atual**, mantido exclusivamente via cache do TanStack Query. Não há endpoint de
backend para persistir ou recuperar o histórico entre sessões:

- Ao fechar o navegador ou encerrar a sessão, os dados são descartados.
- Não há sincronização de histórico entre abas ou dispositivos.
- O histórico é carregado via `useQuery` do TanStack Query, acessando os dados em cache sem
  nova chamada ao backend para resultados já obtidos na sessão.

### Regra 5 — Idioma da interface: português brasileiro

Toda a interface do Painel Web — labels, placeholders, mensagens de erro, mensagens de
carregamento, textos informativos e confirmações — deve estar em **português brasileiro**.
Não há fallback para outro idioma. Respostas do assistente chegam em português brasileiro,
conforme configurado no backend.

### Regra 6 — TanStack Query como única fonte de verdade para dados assíncronos

TanStack Query (`@tanstack/react-query`) é a única biblioteca autorizada para data fetching
e cache de estado de servidor no Painel Web. Todas as chamadas aos endpoints do backend
(consulta, feedback) **devem** ser feitas por meio de hooks do TanStack Query
(`useQuery`, `useMutation`). O histórico de sessão é acessado via cache gerenciado pelo
TanStack Query.

É **proibido**:
- Zustand, Redux Toolkit ou Context API para estado global de servidor.
- Chamadas diretas a `fetch` ou bibliotecas de HTTP fora de wrappers do TanStack Query para
  dados persistidos ou compartilhados entre componentes.

Estado local de UI — abertura de modal, valor de campo de texto antes da submissão, toggle
de visibilidade — pode usar `useState` ou `useReducer` do React sem restrição.

### Regra 7 — Vite como ferramenta de build: SPA estática

A aplicação web é construída com **Vite** como bundler e servidor de desenvolvimento. O
modo de entrega é SPA estática sem SSR:

- Variáveis de ambiente expostas ao código cliente **devem** usar o prefixo `VITE_`
  (ex.: `VITE_API_BASE_URL`). Variáveis sem esse prefixo não são incluídas no bundle.
- O roteamento client-side usa **React Router** — sem roteamento baseado em sistema de
  arquivos nem geração estática por rota.
- O artefato de build (pasta `dist/`) é um conjunto de arquivos estáticos (HTML, JS, CSS)
  deployáveis em Azure Static Web Apps ou CDN sem runtime Node.js.
- O servidor de desenvolvimento (`vite dev`) não é equivalente ao ambiente de produção —
  variáveis de ambiente e comportamento de roteamento devem ser validados no build estático.

## Fluxo e ciclo de vida

### Fluxo principal — consulta e resposta

1. **Geração do queryId:** antes de submeter a pergunta, o frontend gera um UUID v4 client-side
   e o armazena no estado do componente.
2. **Entrada da pergunta:** atendente digita a pergunta no campo de input. O campo `clientTier`
   pode ser informado opcionalmente (enum: `Gold`, `Silver`, `Standard`).
3. **Submissão:** a interface chama `POST /api/query` via TanStack Query `useMutation` com
   `{ question, clientTier? }`. O `queryId` **não é incluído** nesta chamada. Estado de
   carregamento é exibido até a resposta chegar.
4. **Exibição:** a resposta `{ answer, sources, confidence, lowConfidence }` é renderizada,
   incluindo obrigatoriamente as citações de fonte e o score de confiança. Resposta com
   `lowConfidence: true` recebe tratamento visual diferenciado.
5. **Formulário de feedback:** apresentado inline junto à resposta recém-exibida, com o
   `queryId` gerado no passo 1 já associado ao formulário.

### Fluxo de feedback

1. Atendente preenche `rating` (obrigatório) e `comment` (opcional).
2. A interface chama `POST /api/feedback` via TanStack Query `useMutation` com
   `{ queryId, rating, comment?, attendantEmail }`, onde `queryId` é o UUID gerado
   client-side para esta consulta.
3. Em sucesso (HTTP 201), confirmação visual; formulário desativado para evitar resubmissão.
4. Em falha, mensagem de erro amigável em português; formulário permanece disponível para nova
   tentativa.

### Fluxo de histórico de sessão

O histórico de interações da sessão é acessado a partir do cache do TanStack Query, sem
chamadas adicionais ao backend:

1. A lista de consultas realizadas na sessão é recuperada via `useQuery`, lendo o cache
   gerenciado pelo TanStack Query.
2. O histórico é exibido em lista cronológica (ou paginada) na interface.
3. Dados são disponíveis somente enquanto a sessão estiver ativa. Ao fechar o navegador, o
   cache é descartado e o histórico não é recuperável.

## Entidades e dados

### Contratos consumidos do backend

**Consulta ao assistente:**
```
POST /api/query
Content-Type: application/json

Request:
{
  "question":   "string (3–1000 chars)",
  "clientTier": "Gold" | "Silver" | "Standard"   // opcional
}

Response 200:
{
  "answer":        "string",
  "sources":       [{ "documentId": "string", "section": "string", "version": "string?" }],
  "confidence":    number,      // [0, 1]
  "lowConfidence": boolean
}

Response 400: { "error": { "code": "VALIDATION_ERROR | INVALID_JSON", "message": "string", "issues": [...] } }
Response 502: { "error": { "code": "string", "message": "string" } }
```

O `queryId` **não faz parte** do request nem do response de consulta — é gerado
client-side e gerenciado exclusivamente pelo Painel Web (ver Regra 2).

**Feedback de atendente:**
```
POST /api/feedback
Content-Type: application/json

Request:
{
  "queryId":        "uuid",           // gerado client-side pelo Painel Web
  "rating":         1 | 2 | 3 | 4 | 5,
  "comment":        "string (opcional, máx 2000 chars)",
  "attendantEmail": "string (e-mail válido)"
}

Response 201: { "id": "string", "accepted": true }
Response 400: { "error": { "code": "VALIDATION_ERROR | INVALID_JSON", "message": "string", "issues": [...] } }
Response 502: { "error": { "code": "PERSISTENCE_ERROR", "message": "string" } }
```

### Estrutura de diretórios

```
src/web/
  src/
    components/    ← componentes reutilizáveis (ex.: card de resposta, formulário de rating)
    pages/         ← páginas/rotas do React Router
    App.tsx        ← componente raiz com configuração do React Router e QueryClientProvider
  index.html       ← entry point do Vite
  vite.config.ts   ← configuração do Vite (build, alias, plugins)
  package.json     ← dependências específicas do módulo web
```

A decomposição interna de componentes e páginas é detalhada na spec SDD
(`specs/painel-web/`).

## Restrições e validações

1. **TanStack Query obrigatório** para toda chamada ao backend — chamadas diretas a `fetch`
   fora de wrappers TanStack são proibidas para dados de servidor.
2. **Sem estado global adicional** — Zustand, Redux Toolkit e Context API para estado de
   servidor são proibidos; estado local de UI pode usar `useState`/`useReducer`.
3. **Interface em português brasileiro** — sem conteúdo em outro idioma, incluindo mensagens
   de erro e de carregamento.
4. **Exibição obrigatória de fonte e confiança** — toda resposta do assistente deve expor
   `sources` e `confidence`; ausência inesperada desses campos é erro de integração, não
   comportamento silenciado.
5. **Sem exposição de detalhes técnicos ao atendente** — mensagens de erro amigáveis em
   português; stack traces e códigos internos nunca aparecem na interface.
6. **Feedback inline** — formulário de avaliação apresentado junto à resposta, sem
   redirecionamento de página.
7. **Sem resubmissão de feedback** — após submissão bem-sucedida (HTTP 201), o formulário
   é desativado.
8. **Prefixo `VITE_` obrigatório** para variáveis de ambiente expostas ao cliente — variáveis
   sem esse prefixo não são incluídas no bundle pelo Vite.
9. **SPA estática** — nenhuma lógica de SSR deve ser introduzida; o artefato de build é um
   conjunto de arquivos estáticos sem runtime Node.js.
10. **TypeScript strict mode** — obrigatório em todo código do Painel Web, alinhado com
    o `tsconfig.json` do projeto (`strict: true`).
11. **`console.log` proibido** — toda saída de log deve usar o logger pino configurado no
    projeto; esta restrição se estende ao módulo web.

## Variáveis de ambiente do domínio

| Variável | Obrigatoriedade | Efeito |
|----------|-----------------|--------|
| `VITE_API_BASE_URL` | Obrigatória | URL base dos endpoints do backend (`/api/query`, `/api/feedback`). Sem ela, todas as chamadas ao backend falham. Deve ser configurada por ambiente (dev, staging, produção). |

Variáveis sem o prefixo `VITE_` não são incluídas no bundle do Vite e não ficam acessíveis
ao código cliente.

## Estratégia de testes

Testes de componentes usam **Vitest + React Testing Library** (`@testing-library/react`),
adicionados como dependências de desenvolvimento no `package.json` do módulo web.

- Cada componente é testado em isolamento, sem dependências de rede reais.
- TanStack Query deve ser envolvido em `QueryClientProvider` de teste ou mockado via
  interceptors de rede (ex.: `msw`).
- Geração de UUID client-side deve ser mockável nos testes para garantir `queryId`
  previsível na verificação do payload de feedback.
- **Sem testes E2E** — cobertura Playwright foi explicitamente descartada pela decisão
  humana de 2026-07-08. Esta decisão é definitiva e não deve ser revertida sem nova decisão
  registrada.

## Integrações e dependências externas

- **React**: biblioteca de UI do Painel Web; versão a confirmar no `package.json` do módulo web.
- **Vite**: bundler e servidor de desenvolvimento; build produz SPA estática sem SSR.
- **React Router**: roteamento client-side da SPA; sem roteamento baseado em sistema de arquivos.
- **TanStack Query** (`@tanstack/react-query`): data fetching e cache de estado de servidor;
  única camada autorizada para consumir os endpoints do backend e gerenciar o histórico de sessão.
- **Vitest** (`vitest`): runner de testes de componentes; unificado com o runner de backend.
- **React Testing Library** (`@testing-library/react`): testes de componentes em isolamento.
- **`POST /api/query`**: endpoint do domínio de Consulta ao Assistente; fonte primária
  de respostas do assistente exibidas na interface.
- **`POST /api/feedback`**: endpoint do domínio de Feedback de Atendentes; destino das
  avaliações submetidas pelos atendentes via formulário inline.

## Manutenção

Quando uma mudança no código for **deliberada e com intenção conhecida**, esta skill é
atualizada para refletir o novo comportamento — nunca como reação automática a um diff,
mas como registro da decisão tomada.

Quando skill e código **divergirem semanticamente** sem uma decisão registrada que resolva
o ponto diretamente — por exemplo, se o `queryId` deixar de ser gerado client-side e
passar a vir do backend, se o histórico passar a ser persistido entre sessões, se a ferramenta
de build mudar de Vite para outra, se chamadas diretas a `fetch` forem introduzidas fora do
TanStack Query, se alguma tela passar a usar inglês, ou se a exibição de fonte e confiança
deixar de ser obrigatória — o caso é tratado como **gap** e escalado para decisão humana.
Nunca ajuste a skill para combinar com o código nem o contrário por conta própria.
