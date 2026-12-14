# Produto e critérios de aceitação

[Voltar à visão geral](../README.md)

## Quem queremos ajudar

A primeira hipótese é que pequenos negócios que acompanham vendas e despesas no Excel ganharão tempo se conseguirem reutilizar a mesma análise a cada mês. Vamos observar como fazem a comparação hoje e onde surgem dúvidas.

## Espaços de trabalho

O Lirio adota o **modelo híbrido**. Ao entrar pela primeira vez, cada pessoa recebe um espaço pessoal privado. Com o mesmo login, ela pode participar de várias empresas e ter um perfil diferente em cada uma. O seletor de espaços mostra o nome do espaço ativo antes de criar um projeto ou enviar uma planilha.

Por exemplo, Luciano é proprietário do seu espaço pessoal, editor na Loja Centro e visualizador na Loja Norte. Um arquivo enviado para a Loja Centro ocupa a cota dessa empresa. Ao mudar para a Loja Norte, ele vê somente os painéis permitidos ali e mantém o tema que escolheu.

| Perfil no espaço | Permissões propostas |
| --- | --- |
| Proprietário | Administra o espaço, a assinatura e a equipe. Pode transferir a propriedade de um espaço empresarial. |
| Administrador | Gerencia os projetos e os membros da equipe. Assinatura e transferência de propriedade ficam com o proprietário. |
| Editor | Cria e edita projetos, importa planilhas e configura dashboards. |
| Visualizador | Consulta dashboards e aplica filtros temporários, sem editar ou baixar as planilhas originais. |

O espaço pessoal tem apenas seu proprietário. Para trabalhar em equipe, a empresa escolhe Pro ou Premium. Os limites se aplicam ao espaço empresarial, e uma pessoa pode participar de várias empresas com o mesmo login.

## Primeira experiência proposta

1. Sem cadastro, a pessoa explora um exemplo ou importa seu CSV ou XLSX para análise em memória. Pode gerar uma prévia e usar o editor livremente.
2. Para XLSX com várias abas, a pessoa escolhe uma delas. Uma prévia mostra os cabeçalhos, algumas linhas e os tipos detectados.
3. O Lirio identifica o tipo de análise e mostra as colunas sugeridas. Em **Ajustar colunas**, a pessoa pode escolher outra área, conferir o cálculo e trocar as colunas por outras compatíveis. Também pode restaurar a sugestão.
4. O painel mostra os indicadores, gráficos, filtros e uma tabela para conferência. Um estoque pode ser acompanhado por produto, mesmo sem datas. Um painel financeiro com receitas e despesas mostra também o resultado.
5. A pessoa pode usar o painel gerado ou editar gráficos e indicadores. Pode arrastar, redimensionar, adicionar, remover e configurar os componentes, desfazer ou refazer alterações e salvar o painel com um nome.
6. Ao salvar, o visitante entra pelo Firebase. Fechar o login mantém a edição. Ao entrar, o Lirio conclui o salvamento na conta.
7. Com a futura integração de armazenamento permanente, na próxima visita o painel carregará a planilha salva. Ao substituí-la por uma versão nova, a pessoa confirma o mapeamento de colunas que mudaram antes de aplicar a atualização.

## Validação do editor na sessão

1. Na prévia do exemplo de estoque, escolha **Criar do zero**. Adicione um indicador de quantidade e uma tabela por produto. O cartão deve totalizar 372.
2. No filtro da tabela, escolha Papelaria. O cartão mantém 372. Ao visualizar, filtre o painel inteiro por Acessórios. O cartão passa a 72 e a tabela fica sem dados, pois os filtros se combinam.
3. Remova o filtro geral e salve. Reabra o painel pelo menu Dashboards, mova e redimensione os componentes, desfaça e refaça a alteração. Descartar a edição deve preservar a versão anterior.
4. Edite o exemplo financeiro, salve uma cópia e confira os dois painéis. No mês de junho, o faturamento do exemplo deve somar R$ 42.000.
5. Confira os dois temas e a disposição dos componentes na tela do celular. Recarregue e reabra o painel em **Dashboards**. Ao sair e entrar em uma segunda conta, os painéis da primeira devem ficar inacessíveis. No protótipo, os painéis salvos duram até a reinicialização da API.

## Testes para a primeira entrega

| Cenário | Resultado que deve ser observado |
| --- | --- |
| Importar os três meses do [exemplo](../README.md) em CSV e XLSX | Ambos produzem R$ 45.000 de resultado no trimestre e R$ 22.000 em março. Limpar o filtro restaura o total. |
| Importar o exemplo de estoque sem datas | Somar 372 unidades e permitir trocar categoria por produto no painel. |
| Importar o exemplo de logística | Permitir alternar entre envio e entrega. Excluir frete e transportadora da lista de datas. |
| Importar chamados | Contar registros por status. Excluir protocolos das métricas numéricas. |
| Importar vendas com ID Loja repetido, produto, valor unitário e valor final | Sugerir a soma do valor final por loja. Permitir filtrar e contar linhas por identificador. Impedir soma ou média de códigos. |
| Somar `R$ 1.234,56` e `0,44` em formato brasileiro | O total exibido é R$ 1.235,00. |
| Encontrar valor vazio, data ambígua ou número ilegível | Mostrar a linha e a coluna afetadas. Pedir correção ou exclusão explícita da linha antes de apresentar um total definitivo. |
| Receber só uma coluna de vendas | Mostrar as vendas e indicar que faltam despesas para calcular o resultado. |
| Atualizar a planilha com nomes de colunas diferentes | Pedir confirmação do novo mapeamento. Preservar a configuração anterior até salvar. |
| Filtrar um período sem registros | Mostrar o estado vazio e oferecer a opção de limpar o filtro. |
| Alternar entre empresas com o mesmo login | Limpar os dados da tela anterior e carregar apenas projetos, permissões e cotas do espaço escolhido. |
| Tentar editar como visualizador | Bloquear a gravação mesmo que a pessoa seja editora em outra empresa. |
| Remover uma pessoa da equipe | Impedir novos acessos ao espaço pela API, inclusive com a sessão anterior. Manter os projetos da empresa e o acesso aos demais espaços. |
| Atingir o limite de operadores | No Basic, manter o espaço pessoal individual. No Pro, impedir a entrada de um quarto operador. No Premium, aceitar o 11º somente após a contratação de uma vaga extra. |
| Abrir um painel de um espaço sem vínculo | Impedir leitura e alterações, inclusive por acesso direto à API. |
| Fechar e reabrir a página | Recuperar a planilha, o layout, os filtros salvos e as preferências de aparência da conta sem exigir novo envio. |
| Interromper o envio ou provocar erro de leitura | Apagar arquivos temporários e mostrar uma mensagem útil sem revelar o conteúdo da planilha nos logs. |
| Enviar uma solicitação sem credencial válida | A API deve rejeitá-la antes de processar os dados. |

## Assinaturas e teste

O lançamento prevê **sete dias sem cartão** para experimentar os recursos Pro com créditos limitados. Ao fim do teste, a pessoa escolhe se quer assinar. Não há cobrança automática pela experiência. Um plano gratuito permanente é uma possibilidade para reavaliar após medir adesão e custos.

| Recurso | Teste | Basic | Pro | Premium |
| --- | --- | --- | --- | --- |
| Prazo | 7 dias | Mensal | Mensal | Mensal |
| Espaço pessoal | Sim | Sim | Sim | Sim |
| Espaço empresarial | A definir | Não | Sim | Sim |
| Operadores incluídos por assinatura | A definir | 1 | 3 | 10 |
| Gestão de equipe e permissões | A definir | Não | Sim | Sim |
| Contratação de operadores adicionais | Não | Não | Não | Sim |
| Geração por regras e editor visual | Sim | Sim | Sim | Sim |
| Esmeralda, Azul e modos de exibição | Sim | Sim | Sim | Sim |
| Assistente de IA | Limitado | Não | Sim | Sim |
| Armazenamento proposto | 100 MB | 100 MB | 1 GB | 10 GB |
| Créditos de IA propostos | 10 no período | 0 | 100 por mês | 500 por mês |
| Preço mensal proposto | Sem custo | R$ 19,90 | R$ 39,90 | R$ 79,90 |

**Contagem proposta** — cada membro ativo ocupa uma vaga no espaço, incluindo o proprietário e os visualizadores. Assim, no Pro o proprietário pode trabalhar com mais duas pessoas. No Premium, ao atingir dez membros, o proprietário pode contratar vagas adicionais. Um convite por si só não gera cobrança.

**Para validar durante os testes** — as cotas de armazenamento e IA, o custo de cada operação de IA, os preços e os limites de projetos e painéis são hipóteses. O teste precisa permitir experimentar a IA antes da abertura comercial. O armazenamento do plano do cliente é medido pelos arquivos privados, separadamente do espaço do PostgreSQL no Neon.

Ao alcançar a cota, mostrar o consumo e permitir liberar espaço ou mudar de plano. Preservar os projetos existentes. Definir antes do lançamento o que ocorre com os arquivos após o teste, cancelamento ou redução de plano. A proposta inicial é permitir consulta e download por 30 dias após o teste, com aviso antes da remoção.

## Etapas de entrega

O **editor manual** funciona na sessão, com tela em branco e personalização de uma cópia do painel automático. O reconhecimento atual continua disponível. Novas regras de detecção ficam para depois da conclusão dos demais fluxos do produto, quando houver planilhas de teste variadas para medir acertos e regressões. Os testes de importação existentes continuam ativos.


1. **Protótipo para testes internos** — importar CSV e XLSX fictícios, validar os cálculos, gerar gráficos automaticamente e testar o editor e os [dois temas](aparencia.md).
2. **Projetos privados** — conectar Firebase, PostgreSQL e armazenamento de objetos. Salvar arquivos, preferências e painéis. Validar a separação entre espaços, as permissões por perfil e o limite de armazenamento de cada espaço.
3. **Piloto comercial** — habilitar o assistente de IA, testar créditos e limites e configurar o teste de sete dias e as assinaturas. Validar os custos antes de fechar preços.
4. **Evolução** — avaliar exportação em PDF, identidade visual da empresa nos relatórios, edição simultânea, compartilhamento externo e painel administrativo.

## Decisões em aberto

- Os visualizadores devem ocupar vagas? Qual será o preço de cada vaga extra no Premium?
- O teste de sete dias permitirá convidar uma equipe e, em caso afirmativo, com quantas vagas?
- Quais tamanhos de planilha e volumes de uso representam os primeiros clientes?
- Qual serviço oferece a melhor combinação de armazenamento privado, custo e recuperação de arquivos para o piloto?
