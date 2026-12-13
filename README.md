# Lirio

**Da planilha ao painel interativo, em português.** Lirio é o nome provisório de um app web para quem controla um negócio no Excel e quer analisar os resultados sem montar gráficos manualmente.

> Em planejamento. Há uma configuração inicial de dependências, mas ainda não há uma aplicação executável, banco provisionado ou login ativo.

## Uma pergunta para testar a ideia

Uma lojista anota vendas e despesas todo mês. Ela quer saber quanto sobrou em março e comparar o resultado com fevereiro. Ao abrir seu arquivo, ela confere quais colunas representam o período, as vendas e as despesas. O Lirio calcula o resultado e atualiza o painel quando ela muda o filtro.

| Mês | Vendas | Despesas | Resultado esperado |
| --- | ---: | ---: | ---: |
| Janeiro | R$ 20.000 | R$ 12.000 | R$ 8.000 |
| Fevereiro | R$ 30.000 | R$ 15.000 | R$ 15.000 |
| Março | R$ 40.000 | R$ 18.000 | R$ 22.000 |
| **Trimestre** | **R$ 90.000** | **R$ 45.000** | **R$ 45.000** |

Neste exemplo, as despesas cobrem todos os custos. O resultado de março supera o de fevereiro em R$ 7.000. A primeira versão deve permitir conferir as linhas que explicam cada total.

## Tecnologias escolhidas

| Parte do app | Tecnologia | Função |
| --- | --- | --- |
| Interface | React com JavaScript | Exibir a prévia da planilha, os filtros e os gráficos. |
| Análise | Python com pandas | Ler CSV e Excel, validar dados e calcular indicadores. |
| Banco relacional | PostgreSQL no Neon | Relacionar usuários, espaços de trabalho, projetos e configurações. |
| Autenticação | Firebase Authentication | Identificar quem entrou no app. A API verifica se a pessoa tem acesso ao painel solicitado. |

## O que vamos construir

- **Espaços pessoais e empresariais** — um único login dá acesso ao espaço pessoal e às empresas das quais a pessoa participa. Cada espaço tem seus próprios projetos, permissões e limites.
- **Editor híbrido** — o Lirio gera o primeiro painel a partir das colunas confirmadas. A pessoa pode mover, redimensionar e configurar os gráficos. O editor e a geração por regras funcionam sem créditos de IA.
- **Aparência por usuário** — Esmeralda como padrão e Azul corporativo como alternativa em todos os planos. Os modos Claro, Escuro e Sistema preservam a identidade de cada relatório.
- **Projetos persistentes** — planilhas em armazenamento privado de objetos e referências no Neon. O painel volta a abrir sem reenviar o arquivo.
- **Assinaturas** — teste de sete dias sem cartão e três planos pagos. O Basic inclui 1 operador. O Pro e o Premium oferecem IA e gestão de equipes para 3 e 10 operadores, respectivamente. O Premium oferece mais armazenamento e permite contratar operadores adicionais.

## Documentação

| Documento | O que consultar |
| --- | --- |
| [Produto e planejamento](docs/produto.md) | Experiência, planos, prioridades e testes de aceitação |
| [Aparência](docs/aparencia.md) | Temas da interface, modos e cores dos relatórios |
| [Arquitetura](docs/arquitetura.md) | Fluxo de arquivos, processamento com pandas e autenticação |
| [Modelo de dados](docs/modelo-de-dados.md) | Diagrama e proposta de relações no PostgreSQL |

## Próximo teste

Verificar se uma lojista consegue encontrar o resultado de março, ajustar o gráfico e reabrir o painel em outro aparelho com a mesma planilha e as preferências da conta.
