# Arquitetura, dados e autenticação

[Voltar à visão geral](../README.md) · [Fluxo e testes](produto.md)

A equipe escolheu **React com JavaScript, Python com pandas, PostgreSQL no Neon e Firebase Authentication**. As bibliotecas de apoio, o método de login e a retenção de arquivos são propostas para discussão. Este documento orienta a implementação futura.

## Como o painel será gerado

```mermaid
flowchart TD
  A[React e JavaScript] -->|Login| F[Firebase Authentication]
  F -->|Token de identidade| A
  A -->|HTTPS com token e arquivo| B[API Python com FastAPI]
  B -->|Verificar token| V[Firebase Admin SDK]
  B -->|Ler e calcular| C[pandas]
  C -->|Indicadores e avisos| B
  B <-->|Usuários e configurações| N[(PostgreSQL no Neon)]
  B -->|Resultados em JSON| A
```

1. **Interface.** O React apresenta o exemplo, pede login para dados próprios e permite selecionar a planilha. Vite inicia o ambiente de desenvolvimento e Recharts desenha os gráficos.
2. **Autenticação.** O Firebase fornece um token de identidade. A API Python valida o token antes de processar a planilha ou consultar um painel.
3. **Prévia.** A API recebe o CSV ou XLSX via HTTPS. O pandas lê os cabeçalhos e uma amostra. Para Excel, propomos o mecanismo openpyxl. O usuário confirma a aba, as colunas e a convenção de números e datas.
4. **Análise.** O pandas valida os registros, calcula indicadores e devolve os resultados e eventuais avisos. O navegador mostra os gráficos e as linhas usadas nos cálculos.
5. **Persistência.** Ao salvar, a API grava o título e as opções do painel no PostgreSQL. Para reabrir, recupera a configuração e pede a planilha atualizada.

## Tratamento da planilha

**Proposta de retenção mínima.** O navegador mantém a referência ao arquivo durante a sessão. Para cada prévia ou análise, envia o arquivo com as opções pertinentes. A API processa a requisição e libera os dados e arquivos temporários, inclusive em erro. Isso simplifica a exclusão, mas pode repetir o envio ao mudar filtros. Vamos medir o efeito com planilhas representativas.

- Restringir tipo, tamanho, linhas, colunas, tamanho descompactado de XLSX e tempo de processamento. Definir os limites após testes. Não executar macros ou fórmulas do arquivo.
- Interpretar datas e moedas em português brasileiro. Pedir confirmação para datas ambíguas, separadores decimais incertos ou despesas registradas com sinal negativo.
- Preservar a precisão monetária com leitura decimal e conversão para centavos inteiros. Somar apenas linhas válidas e aplicar os mesmos filtros aos cartões, gráficos e tabela. Não contar totais da planilha como novos lançamentos.
- Calcular o resultado como soma das receitas menos soma das despesas. Se um campo essencial estiver ausente, indicar o que falta. Evitar substituí-lo por zero.
- Evitar conteúdo das planilhas, códigos de acesso e tokens em logs, telemetria e mensagens de erro. Mostrar quais campos de configuração serão salvos, pois títulos e cabeçalhos também podem conter informações pessoais.

## Login e autorização

Propomos começar com e-mail e senha gerenciados pelo Firebase, incluindo recuperação de acesso. Outra opção é entrar com Google. A escolha do método ainda está aberta.

- O React usa o SDK web do Firebase e envia o token de identidade no cabeçalho `Authorization: Bearer <token>`.
- O servidor valida o token com `firebase_admin.auth.verify_id_token` no projeto correto. Se ele for inválido ou estiver vencido, responde com HTTP 401.
- A API identifica a conta pelo `uid` verificado. A criação atribui o dono no servidor. Listar, abrir, editar e excluir sempre restringem a consulta ao dono autenticado. O cliente não escolhe o proprietário.
- Para um painel inexistente ou pertencente a outra conta, responder com HTTP 404. Testar duas contas e confirmar que a segunda não consegue ler nem modificar a primeira, mesmo conhecendo o identificador do painel.
- Ao sair, limpar a sessão do cliente e os resultados em memória. As credenciais administrativas do Firebase e a conexão do Neon ficam apenas no servidor, fora do Git e das variáveis públicas do Vite.

## Modelo relacional no Neon

Uma conta pode ter vários painéis. A chave interna permite trocar o e-mail sem alterar vínculos. O identificador externo do Firebase é texto. A senha fica sob gestão do Firebase.

| Tabela | Coluna | Tipo PostgreSQL | Função |
| --- | --- | --- | --- |
| users | id | uuid | Chave primária gerada pelo banco |
| users | firebase_uid | text | Obrigatório e único, vincula a conta à identidade verificada |
| users | created_at | timestamptz | Data do primeiro acesso |
| dashboards | id | uuid | Chave primária gerada pelo banco |
| dashboards | owner_id | uuid | Chave estrangeira obrigatória para users.id, com índice |
| dashboards | title | text | Nome obrigatório e não vazio |
| dashboards | config | jsonb | Mapeamento e opções dos gráficos, com versão e validação |
| dashboards | created_at, updated_at | timestamptz | Criação e última alteração |

Exemplo de configuração salva para a planilha do [cenário inicial](../README.md)

```json
{
  "version": 1,
  "columns": { "period": "Mês", "income": "Vendas", "expense": "Despesas" },
  "charts": ["monthly_comparison"],
  "locale": "pt-BR"
}
```

O banco relacional protege o vínculo entre usuário e painel. O campo JSONB acomoda tipos de gráficos diferentes. A API valida uma lista fechada de opções e rejeita linhas brutas ou resultados no campo de configuração.

Propomos usar SQLAlchemy com psycopg e migrações versionadas pelo Alembic. Usar conexão com TLS e pool do Neon para a API, conexão direta para migrações e um papel com permissões mínimas para a aplicação. O navegador só conversa com a API e o Firebase.

## Decisões futuras

| Necessidade | Próxima decisão |
| --- | --- |
| Abrir o painel em outro aparelho sem reenviar dados | Comparar guardar agregados no PostgreSQL e armazenar o arquivo em serviço privado. Definir autorização, retenção e exclusão antes de guardar dados. |
| Processar planilhas grandes | Medir tempo e memória antes de adotar filas e processos em segundo plano. |
| Perguntas em português | Fazer a IA escolher uma operação permitida. O pandas calcula a resposta. Exibir filtros e período, evitar transmitir a planilha a terceiros e manter a chave de IA no servidor. |
| Trabalho em equipe | Introduzir espaços, membros e permissões antes de compartilhar painéis. |

## Referências

- [Firebase Admin para verificar tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
- [Conexão ao PostgreSQL no Neon](https://neon.com/docs/connect/connect-from-any-app)
- [Leitura e escrita de dados com pandas](https://pandas.pydata.org/docs/user_guide/io.html)
- [Recebimento de arquivos com FastAPI](https://fastapi.tiangolo.com/tutorial/request-files/)
