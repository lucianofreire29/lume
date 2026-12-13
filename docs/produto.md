# Produto e critérios de aceitação

[Voltar à visão geral](../README.md)

## Quem queremos ajudar

A primeira hipótese é que pequenos negócios que acompanham vendas e despesas no Excel ganharão tempo se conseguirem reutilizar a mesma análise a cada mês. Vamos observar como fazem a comparação hoje e onde surgem dúvidas.

## Primeira experiência proposta

1. A pessoa explora um exemplo fictício sem cadastro. Para analisar seu próprio CSV ou XLSX, entra pelo Firebase e confirma o envio temporário do arquivo ao servidor.
2. Para XLSX com várias abas, a pessoa escolhe uma delas. Uma prévia mostra os cabeçalhos, algumas linhas e os tipos detectados.
3. O app sugere as colunas de período, receita e despesa. A pessoa confirma ou corrige o mapeamento. Uma coluna de categoria é opcional.
4. O painel mostra receita, despesa e resultado, um gráfico por período e uma tabela para conferência. Um filtro de período ou categoria atualiza todas as visualizações.
5. Ao salvar, a pessoa dá um nome ao painel. A tela explica exatamente o que será salvo.
6. Na próxima visita, a pessoa abre o painel salvo e seleciona o arquivo atualizado. Se uma coluna mudou, o app pede para refazer o mapeamento antes de calcular.

## Testes para a primeira entrega

| Cenário | Resultado que deve ser observado |
| --- | --- |
| Importar os três meses do [exemplo](../README.md) em CSV e XLSX | Ambos produzem R$ 45.000 de resultado no trimestre e R$ 22.000 em março. Limpar o filtro restaura o total. |
| Somar `R$ 1.234,56` e `0,44` em formato brasileiro | O total exibido é R$ 1.235,00. |
| Encontrar valor vazio, data ambígua ou número ilegível | Mostrar a linha e a coluna afetadas. Pedir correção ou exclusão explícita da linha antes de apresentar um total definitivo. |
| Receber só uma coluna de vendas | Mostrar as vendas e indicar que faltam despesas para calcular o resultado. |
| Reabrir painel com nomes de colunas diferentes | Pedir confirmação do novo mapeamento. Preservar a configuração anterior até salvar. |
| Filtrar um período sem registros | Mostrar o estado vazio e oferecer a opção de limpar o filtro. |
| Usar outra conta | Impedir leitura e alterações do painel da primeira conta, inclusive por acesso direto à API. |
| Fechar e reabrir a página | Manter configurações salvas na conta e pedir nova seleção do arquivo. |
| Interromper o envio ou provocar erro de leitura | Apagar arquivos temporários e mostrar uma mensagem útil sem revelar o conteúdo da planilha nos logs. |
| Enviar uma solicitação sem credencial válida | A API deve rejeitá-la antes de processar os dados. |

## Evolução prevista

- **Primeira etapa** — validar a importação com pandas, a conferência dos valores e os filtros com dados fictícios.
- **Segunda etapa** — integrar o login do Firebase, o banco no Neon e o ciclo de salvar, reabrir, editar e excluir configurações privadas. Testar o isolamento entre contas.
- **Após validar o uso** — avaliar armazenamento privado, exportação em PDF, colaboração e perguntas em português. Para perguntas como “qual mês teve o maior resultado?”, o app deve calcular a resposta e mostrar o período e os filtros usados.

## Perguntas para a próxima conversa

- É mais comum receber um resumo mensal ou uma linha por venda? Misturar vendas individuais e despesas mensais pode duplicar despesas.
- Reabrir o painel sem selecionar o arquivo é essencial no primeiro uso recorrente?
- Uma conta individual atende o público inicial ou um contador precisa compartilhar o painel com clientes?
