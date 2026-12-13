# Lume

**Da planilha ao painel interativo, em português.** Lume é o nome provisório de um app web para quem controla um negócio no Excel e quer analisar os resultados sem montar gráficos manualmente.

> Em planejamento. Há uma configuração inicial de dependências, mas ainda não há uma aplicação executável, banco provisionado ou login ativo.

## Uma pergunta para testar a ideia

Uma lojista anota vendas e despesas todo mês. Ela quer saber quanto sobrou em março e comparar o resultado com fevereiro. Ao abrir seu arquivo, ela confere quais colunas representam o período, as vendas e as despesas. O Lume calcula o resultado e atualiza o painel quando ela muda o filtro.

| Mês | Vendas | Despesas | Resultado esperado |
| --- | ---: | ---: | ---: |
| Janeiro | R$ 20.000 | R$ 12.000 | R$ 8.000 |
| Fevereiro | R$ 30.000 | R$ 15.000 | R$ 15.000 |
| Março | R$ 40.000 | R$ 18.000 | R$ 22.000 |
| **Trimestre** | **R$ 90.000** | **R$ 45.000** | **R$ 45.000** |

Neste exemplo, as despesas cobrem todos os custos. O resultado de março supera o de fevereiro em R$ 7.000. A primeira versão deve permitir conferir as linhas que explicam cada total.

## Decisões em discussão

- **Produto** — painel próprio no navegador, inspirado no uso do Power BI. A exportação para o formato PBIX fica fora do escopo inicial.
- **Privacidade** — proposta de ler a planilha no dispositivo e sincronizar só a configuração do painel. Para atualizar ou reabrir uma análise, o usuário seleciona o arquivo novamente.
- **Tecnologia** — React com TypeScript e Vite, gráficos em Recharts, PostgreSQL gerenciado pelo Supabase e autenticação por código enviado por e-mail.
- **Inteligência artificial** — a ideia inclui perguntas em português sobre os dados. Primeiro vamos validar os cálculos e os filtros. O envio de informações a um modelo externo exige uma decisão separada.

## Documentação

1. [Produto e critérios de aceitação](docs/produto.md) descreve o fluxo da primeira versão e como testá-lo.
2. [Arquitetura, dados e autenticação](docs/arquitetura.md) explica as escolhas propostas, as alternativas e os limites de acesso.

## Próximo teste

Validar com uma pessoa que já usa planilhas se ela consegue responder à pergunta sobre março e se aceitaria selecionar o arquivo novamente. Essa segunda resposta orienta a decisão de armazenar planilhas na nuvem.
