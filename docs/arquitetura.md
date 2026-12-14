# Arquitetura, dados e autenticação

[Voltar à visão geral](../README.md) · [Fluxo e testes](produto.md)

A equipe escolheu **React com JavaScript, Python com pandas, PostgreSQL no Neon e Firebase Authentication**. O protótipo usa o Firebase para acesso e o Neon para salvar painéis pessoais. A escolha do armazenamento privado de objetos e do prazo de retenção fica para a próxima fase.

## Importação disponível no protótipo

A API lê uma tabela por vez com o módulo CSV ou openpyxl e cria um DataFrame. O módulo [profiles.py](../backend/app/profiles.py) verifica os valores das colunas e combina os tipos encontrados com os cabeçalhos. A prévia devolve três linhas de amostra, tipos, opções compatíveis e sugestões por área. A escolha de uma área preenche os campos, que continuam editáveis.

Na confirmação, a API relê o arquivo e valida os campos. Para finanças, calcula os totais em centavos por mês e categoria. Para as demais análises, envia os registros normalizados. O navegador aplica os filtros e recalcula soma, média ou contagem a partir dessas linhas. Os ajustes reutilizam o arquivo na memória da aba e substituem o painel da sessão. O diagrama abaixo inclui a futura persistência.

## Editor na sessão

O React solicita os dados da aba selecionada à rota de importação com `mode=editor`. A API reutiliza os tipos e as colunas compatíveis da prévia, normaliza datas e números e devolve as colunas alinhadas pelas linhas originais. Desse modo, um mesmo painel pode exibir várias medidas e agrupamentos. A rota mantém as validações de leitura e a resposta usa `Cache-Control: no-store`.

A configuração do painel guarda os componentes em ordem, dimensões na grade, títulos, cores, operações, referências às colunas e filtros individuais. O navegador calcula os resultados sobre os registros filtrados. Contagens distintas ignoram valores vazios. Os cálculos monetários usam centavos e a margem divide a soma do lucro pela soma da receita. Os filtros de visualização não alteram o painel salvo. O arquivo, os dados e o histórico de edição não vão para o armazenamento local do navegador.

## Contas e salvamento

A importação e o editor são públicos. O Firebase autentica a pessoa ao salvar ou ao clicar em **Entrar**. A API oferece a configuração pública em `GET /api/auth/config`. O navegador usa persistência de sessão por aba e obtém um token atualizado do SDK para cada requisição privada.

Em [accounts.py](../backend/app/accounts.py), `GET` e `POST /api/dashboards` listam e criam painéis. `PUT` e `DELETE /api/dashboards/{id}` atualizam e removem o painel da conta. A chave combina o UID do token validado e o UUID do painel. Outros usuários recebem 404. A API grava o painel e o arquivo original em uma transação. No primeiro salvamento, cria o usuário, o espaço pessoal e o projeto dentro da mesma transação. O PostgreSQL guarda o layout e os dados processados em JSONB e o arquivo original em formato binário. O limite de testes é de 20 MB por requisição e 40 MB por conta, com até 5 MB para o arquivo original. São limites do protótipo e incluem o tamanho dos dados processados. Sem conexão configurada, o ambiente local usa a memória do processo.

## Como o painel será gerado

```mermaid
flowchart TD
  A[React e JavaScript] -->|Login| F[Firebase Authentication]
  F -->|Token de identidade| A
  A -->|HTTPS com token e arquivo| B[API Python com FastAPI]
  B -->|Verificar token| V[Firebase Admin SDK]
  B -->|Ler e calcular| C[pandas]
  C -->|Indicadores e avisos| B
  B <-->|Espaços, membros e configurações| N[(PostgreSQL no Neon)]
  B <-->|Planilhas privadas| O[Armazenamento de objetos]
  B -->|Resultados em JSON| A
```

1. **Interface.** O React apresenta o exemplo, permite selecionar a planilha e pede login ao salvar. Vite inicia o ambiente de desenvolvimento e Recharts desenha os gráficos.
2. **Autenticação.** O Firebase fornece um token de identidade. A API Python valida o token e confere as permissões no espaço ativo antes de gravar ou consultar um painel privado.
3. **Prévia.** A API recebe o CSV ou XLSX via HTTPS. O pandas lê os cabeçalhos e uma amostra. Para Excel, propomos o mecanismo openpyxl. O usuário confirma a aba, as colunas e a convenção de números e datas.
4. **Análise.** O pandas valida os registros, calcula indicadores e devolve os resultados e eventuais avisos. O navegador mostra os gráficos e as linhas usadas nos cálculos.
5. **Persistência.** A API guarda a planilha validada no armazenamento privado de objetos e grava no Neon o identificador, o tamanho e o vínculo com o projeto. Ao salvar o dashboard, registra o mapeamento, os componentes, os filtros e a aparência do relatório.
6. **Reabertura.** A API verifica o acesso ao projeto, recupera o arquivo pela chave privada e processa os dados com pandas. O React carrega as preferências pessoais e o painel salvo.

## Tratamento da planilha

O armazenamento de objetos é separado da capacidade do banco PostgreSQL. O Cloudflare R2 é um candidato para o piloto. Avaliar custos de operações, transferência, disponibilidade e exclusão antes de escolher o fornecedor.

- Verificar a cota do espaço de trabalho no servidor antes de aceitar um envio. Reservar espaço, validar o arquivo e confirmar o tamanho real. Limpar cópias temporárias e reservas em caso de falha.
- Manter os objetos privados, com chaves geradas pelo servidor. Conferir o acesso ao projeto antes de cada leitura, download ou alteração. Planejar a reconciliação de objetos sem registro e registros sem objeto.
- Restringir tipo, tamanho, linhas, colunas, tamanho descompactado de XLSX e tempo de processamento. Definir os limites após testes. Não executar macros ou fórmulas do arquivo.
- Interpretar datas e moedas em português brasileiro. Pedir confirmação para datas ambíguas, separadores decimais incertos ou despesas registradas com sinal negativo.
- Preservar a precisão monetária com leitura decimal e conversão para centavos inteiros. Somar apenas linhas válidas e aplicar os mesmos filtros aos cartões, gráficos e tabela. Não contar totais da planilha como novos lançamentos.
- Calcular o resultado como soma das receitas menos soma das despesas. Se um campo essencial estiver ausente, indicar o que falta. Evitar substituí-lo por zero.
- Evitar conteúdo das planilhas, códigos de acesso e tokens em logs, telemetria e mensagens de erro. Mostrar quais campos de configuração serão salvos, pois títulos e cabeçalhos também podem conter informações pessoais.

## Login e autorização

O Firebase oferece e-mail e senha com recuperação de acesso, além do login Google. O cadastro por senha envia um link de verificação. É possível reenviar pelo perfil. Nesta etapa, a verificação do endereço não bloqueia o salvamento. Os vínculos e permissões de empresas serão integrados com o Neon.

- O React usa o SDK web do Firebase e envia o token de identidade no cabeçalho `Authorization: Bearer <token>`.
- O servidor valida o token com `firebase_admin.auth.verify_id_token` no projeto correto. Se ele for inválido ou estiver vencido, responde com HTTP 401.
- A API identifica a pessoa pelo `uid` verificado. Em cada operação, consulta o vínculo ativo em `workspace_members` e confere o perfil exigido pela ação. O identificador de espaço enviado pelo cliente serve apenas para selecionar o contexto.
- Restringir a consulta ao espaço autorizado e conferir o vínculo do projeto com esse espaço antes de acessar qualquer arquivo, dashboard ou crédito. Retornar HTTP 404 para recursos ausentes ou fora do espaço e HTTP 403 para uma operação proibida pelo perfil dentro dele.
- Ao aceitar um convite, a API confere a permissão de gestão de equipe do [plano do espaço](produto.md#assinaturas-e-teste) e a quantidade de vagas disponíveis. A inclusão do membro e a verificação final da vaga ocorrem na mesma transação, com bloqueio por espaço.
- Ao alternar de espaço, limpar os resultados em tela, separar o cache por usuário e espaço e ignorar respostas pendentes do espaço anterior. A remoção de um membro deve bloquear suas próximas requisições mesmo com um token do Firebase ainda válido.
- Ao sair, limpar a sessão do cliente e os resultados em memória. As credenciais administrativas do Firebase e a conexão do Neon ficam apenas no servidor, fora do Git e das variáveis públicas do Vite.

## Modelo relacional no Neon

O [modelo de dados](modelo-de-dados.md) descreve contas, espaços, membros, projetos, arquivos, dashboards, assinaturas e consumo. As [preferências de aparência](aparencia.md) pertencem ao usuário. A configuração do relatório pertence ao painel.

O backend usa psycopg para o protocolo PostgreSQL e httpx para a API SQL do Neon por HTTPS quando a porta 5432 não está disponível. Os dois transportes executam as mesmas funções no banco. As migrações são arquivos SQL versionados. A prévia usa um papel exclusivo com permissões para espaços pessoais, projetos, arquivos e painéis. O navegador só conversa com a API e o Firebase.

## Decisões futuras

| Necessidade | Próxima decisão |
| --- | --- |
| Processar planilhas grandes | Medir tempo e memória antes de adotar filas e processos em segundo plano. |
| Perguntas em português | Fazer a IA escolher uma operação permitida. O pandas calcula a resposta. Exibir filtros e período, evitar transmitir a planilha a terceiros e manter a chave de IA no servidor. |
| Gestão de equipes | Definir o fluxo de convites, a participação no teste e o preço das vagas adicionais no Premium. |

## Referências

- [Firebase Admin para verificar tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
- [Conexão ao PostgreSQL no Neon](https://neon.com/docs/connect/connect-from-any-app)
- [Leitura e escrita de dados com pandas](https://pandas.pydata.org/docs/user_guide/io.html)
- [Recebimento de arquivos com FastAPI](https://fastapi.tiangolo.com/tutorial/request-files/)
