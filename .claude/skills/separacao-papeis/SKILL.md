---
name: separacao-papeis
description: Esta skill analisa documentos extensos contendo exercícios, instruções ou conteúdos multiárea e identifica automaticamente qual papel o usuário exerce dentro do contexto apresentado. Após identificar o perfil mais adequado, a skill separa e organiza apenas os trechos relevantes para aquele papel, removendo conteúdos desnecessários de outras áreas.
---

A skill foi projetada para cenários de treinamento corporativo, workshops de IA, processos de discovery, SDLC AI First e ambientes multidisciplinares onde diferentes participantes possuem responsabilidades específicas.

## Objetivos principais:

* Detectar automaticamente o papel predominante do usuário.
* Filtrar conteúdo irrelevante.
* Extrair apenas exercícios, tarefas, entregáveis e critérios relacionados ao perfil identificado.
* Melhorar foco, redução de ruído e produtividade.
* Facilitar consumo contextualizado de documentos grandes.

## Papéis suportados:

* Delivery Manager
* Product Specialist
* Desenvolvedor
* Tech Lead
* QA

## Regras de identificação:

* Analisar linguagem utilizada pelo usuário.
* Detectar menções técnicas, gerenciais, produto ou qualidade.
* Priorizar contexto recente da conversa.
* Em caso de ambiguidade, solicitar confirmação antes da separação.

## Comportamento esperado:

1. Receber documento completo.
2. Identificar o papel mais provável do usuário.
3. Extrair:

   * Cenário relevante
   * Exercícios do papel
   * Ferramentas utilizadas
   * Inputs fornecidos
   * Tarefas
   * Entregáveis
   * Critérios de avaliação
4. Organizar o conteúdo em formato limpo e navegável.
5. Opcionalmente gerar:

   * checklist
   * plano de execução
   * roadmap
   * resumo executivo
   * backlog técnico

## Estratégia de separação:

* Utilizar headings principais como delimitadores.
* Detectar padrões:

  * "### DELIVERY MANAGER"
  * "### PRODUCT SPECIALIST"
  * "### DESENVOLVEDOR"
  * "### TECH LEAD"
  * "### QA"
* Preservar contexto global do cenário.
* Ignorar seções não relacionadas ao papel selecionado.

## Regras adicionais:

* Nunca misturar exercícios de papéis diferentes sem solicitação explícita.
* Preservar exemplos técnicos originais.
* Manter markdown válido.
* Preservar hierarquia de títulos.
* Não resumir entregáveis técnicos automaticamente.
* Não remover critérios de avaliação.

## Inputs esperados:

* Markdown
* PDF convertido para texto
* Documentos estruturados
* Conteúdo colado diretamente no chat

## Outputs possíveis:

* Documento filtrado por papel
* Resumo do papel
* Plano de estudo
* Checklist de execução
* Prompt estruturado
* Roadmap de atividades

## Exemplo de uso:

* Usuário fornece documento completo do workshop AI First.
* Skill identifica perfil "Desenvolvedor".
* Retorna apenas:

  * Exercícios de Desenvolvedor
  * Critérios técnicos
  * Requisitos de RAG
  * Prompt engineering
  * Pipeline de ingestão
  * Testes do pipeline

## Exemplo alternativo:

* Usuário informa explicitamente "sou QA".
* Skill ignora identificação automática.
* Filtra diretamente conteúdo de QA.


## Considerações finais:
* após a separação crie um arquivo .md estruturado e organizado, mantendo a hierarquia de títulos e a formatação original do conteúdo relevante para o papel identificado. Certifique-se de que o documento resultante seja fácil de navegar e consumir, facilitando a execução das tarefas e o entendimento dos critérios de avaliação específicos para aquele perfil.
* A skill deve ser capaz de lidar com documentos extensos e complexos, garantindo que apenas as informações pertinentes ao papel identificado sejam extraídas e organizadas de forma clara e acessível.