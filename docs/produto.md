# Produto e critérios de aceitação

[Voltar à visão geral](../README.md)

## Quem queremos ajudar

A primeira hipótese é que pequenos negócios que acompanham vendas e despesas no Excel ganharão tempo se conseguirem reutilizar a mesma análise a cada mês. Vamos observar como fazem a comparação hoje e onde surgem dúvidas.

## Primeira experiência proposta

1. A pessoa explora um exemplo fictício sem cadastro. Para analisar seu próprio CSV ou XLSX, entra pelo Firebase, cria um projeto e confirma o envio para armazenamento privado. O Lume informa o espaço disponível.
2. Para XLSX com várias abas, a pessoa escolhe uma delas. Uma prévia mostra os cabeçalhos, algumas linhas e os tipos detectados.
3. O app sugere as colunas de período, receita e despesa. A pessoa confirma ou corrige o mapeamento. Uma coluna de categoria é opcional.
4. O painel mostra receita, despesa e resultado, um gráfico por período e uma tabela para conferência. Um filtro de período ou categoria atualiza todas as visualizações.
5. A pessoa pode usar o painel gerado ou editar gráficos e indicadores. Pode arrastar, redimensionar, adicionar, remover e configurar os componentes, desfazer ou refazer alterações e salvar o painel com um nome.
6. Na próxima visita, o painel carrega a planilha salva. Ao substituí-la por uma versão nova, a pessoa confirma o mapeamento de colunas que mudaram antes de aplicar a atualização.

## Testes para a primeira entrega

| Cenário | Resultado que deve ser observado |
| --- | --- |
| Importar os três meses do [exemplo](../README.md) em CSV e XLSX | Ambos produzem R$ 45.000 de resultado no trimestre e R$ 22.000 em março. Limpar o filtro restaura o total. |
| Somar `R$ 1.234,56` e `0,44` em formato brasileiro | O total exibido é R$ 1.235,00. |
| Encontrar valor vazio, data ambígua ou número ilegível | Mostrar a linha e a coluna afetadas. Pedir correção ou exclusão explícita da linha antes de apresentar um total definitivo. |
| Receber só uma coluna de vendas | Mostrar as vendas e indicar que faltam despesas para calcular o resultado. |
| Atualizar a planilha com nomes de colunas diferentes | Pedir confirmação do novo mapeamento. Preservar a configuração anterior até salvar. |
| Filtrar um período sem registros | Mostrar o estado vazio e oferecer a opção de limpar o filtro. |
| Usar outra conta | Impedir leitura e alterações do painel da primeira conta, inclusive por acesso direto à API. |
| Fechar e reabrir a página | Recuperar a planilha, o layout, os filtros salvos e as preferências de aparência da conta sem exigir novo envio. |
| Interromper o envio ou provocar erro de leitura | Apagar arquivos temporários e mostrar uma mensagem útil sem revelar o conteúdo da planilha nos logs. |
| Enviar uma solicitação sem credencial válida | A API deve rejeitá-la antes de processar os dados. |

## Assinaturas e teste

O lançamento prevê **sete dias sem cartão** para experimentar os recursos Pro com créditos limitados. Ao fim do teste, a pessoa escolhe se quer assinar. Não há cobrança automática pela experiência. Um plano gratuito permanente é uma possibilidade para reavaliar após medir adesão e custos.

| Recurso | Teste | Basic | Pro | Premium |
| --- | --- | --- | --- | --- |
| Prazo | 7 dias | Mensal | Mensal | Mensal |
| Geração por regras e editor visual | Sim | Sim | Sim | Sim |
| Esmeralda, Azul e modos de exibição | Sim | Sim | Sim | Sim |
| Assistente de IA | Limitado | Não | Sim | Sim |
| Armazenamento proposto | 100 MB | 100 MB | 1 GB | 10 GB |
| Créditos de IA propostos | 10 no período | 0 | 100 por mês | 500 por mês |
| Preço mensal proposto | Sem custo | R$ 19,90 | R$ 39,90 | R$ 79,90 |

**Para validar durante os testes** — as cotas, o custo de cada operação de IA, os preços e os limites de projetos e painéis são hipóteses. O teste precisa permitir experimentar a IA antes da abertura comercial. O armazenamento do plano do cliente é medido pelos arquivos privados, separadamente do espaço do PostgreSQL no Neon.

Ao alcançar a cota, mostrar o consumo e permitir liberar espaço ou mudar de plano. Preservar os projetos existentes. Definir antes do lançamento o que ocorre com os arquivos após o teste, cancelamento ou redução de plano. A proposta inicial é permitir consulta e download por 30 dias após o teste, com aviso antes da remoção.

## Etapas de entrega

1. **Protótipo para testes internos** — importar CSV e XLSX fictícios, validar os cálculos, gerar gráficos automaticamente e testar o editor e os [dois temas](aparencia.md).
2. **Projetos privados** — conectar Firebase, PostgreSQL e armazenamento de objetos. Salvar arquivos, preferências e painéis. Validar a separação entre contas e o limite de armazenamento.
3. **Piloto comercial** — habilitar o assistente de IA, testar créditos e limites e configurar o teste de sete dias e as assinaturas. Validar os custos antes de fechar preços.
4. **Evolução** — avaliar exportação em PDF, identidade visual da empresa nos relatórios, colaboração, compartilhamento e painel administrativo.

## Decisões em aberto

- No primeiro lançamento, cada conta gerencia seus próprios projetos ou uma empresa já precisa de vários operadores com permissões diferentes?
- Quais tamanhos de planilha e volumes de uso representam os primeiros clientes?
- Qual serviço oferece a melhor combinação de armazenamento privado, custo e recuperação de arquivos para o piloto?
