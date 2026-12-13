# Arquitetura, dados e autenticação

[Voltar à visão geral](../README.md) · [Fluxo e testes](produto.md)

**Status da proposta** — em discussão. Nenhum serviço externo foi provisionado. O arquivo `package.json` registra apenas a preparação inicial da interface. TypeScript e o cliente do Supabase ainda precisam ser adicionados na etapa de implementação.

## Tecnologias propostas

| Responsabilidade | Escolha | Motivo e limite |
| --- | --- | --- |
| Interface | React, TypeScript e Vite | Os indicadores, filtros e a tabela podem compartilhar um modelo de dados tipado. Uma aplicação executada no navegador basta para validar esse fluxo. |
| Importação | Papa Parse para CSV e read-excel-file para XLSX | Leitura local. Precisamos medir o uso de memória com arquivos reais antes de definir limites. |
| Visualização | Recharts | Gráficos interativos integrados ao React. A tabela permite conferir os valores sem depender do gráfico. |
| Persistência | PostgreSQL gerenciado pelo Supabase | Há uma relação clara entre contas e painéis. Chaves estrangeiras mantêm essa relação e políticas por linha limitam o acesso. |
| Identidade | Supabase Auth | A mesma identidade usada no login permite aplicar as regras de acesso do PostgreSQL. O app não armazena senhas. |

## Por onde passam os dados

```mermaid
flowchart LR
  A[CSV ou XLSX] --> B[Leitura no navegador]
  B --> C[Prévia e validação]
  C --> D[Cálculos e filtros locais]
  D --> E[Painel e tabela]
  U[Usuário] -->|Código por e-mail| F[Supabase Auth]
  F -->|Sessão| G[Salvar ou reabrir]
  G <-->|Configuração do painel| H[(PostgreSQL com RLS)]
```

A planilha, as linhas, os resultados e os filtros com valores de clientes ficam em memória. Salvar envia o título, o mapeamento de colunas e as opções de visualização. Até os títulos e cabeçalhos podem conter informações pessoais. Mostrar uma prévia do que será sincronizado e evitar registrar esse conteúdo em logs ou ferramentas de análise.

### Cálculos

- Detectar o separador de CSV, respeitar aspas e pedir confirmação quando a convenção decimal for ambígua. Interpretar datas brasileiras com dia antes do mês.
- Usar centavos inteiros para reais, verificar o intervalo seguro e somar apenas linhas válidas e confirmadas. Arredondar apenas na etapa de exibição de percentuais.
- Começar com despesas registradas como valores positivos. Confirmar o tratamento de lançamentos negativos antes de calcular o resultado. Aplicar os mesmos filtros aos cartões, gráficos e tabela.
- Calcular o resultado como soma das receitas menos soma das despesas. Não deduzir que um campo ausente vale zero. Não misturar linhas de totais com os respectivos lançamentos.
- Limitar o tamanho e a quantidade de linhas após testes em dispositivos representativos. Mostrar um aviso antes de exceder o limite. Processar em um Web Worker se os testes indicarem travamento da interface.

## Modelo de dados inicial

Uma conta em `auth.users`, administrada pelo Supabase Auth, pode ter vários registros em `public.dashboards`. Cada painel pertence a uma conta. A primeira versão não precisa de uma tabela própria para senhas nem de uma tabela por planilha.

| Campo de dashboards | Tipo PostgreSQL | Regra |
| --- | --- | --- |
| `id` | `uuid` | Chave primária gerada pelo banco |
| `owner_id` | `uuid` | Obrigatório, referência a `auth.users.id` com exclusão em cascata e índice para listar os painéis da conta |
| `title` | `text` | Obrigatório e não vazio |
| `config` | `jsonb` | Objeto versionado com mapeamento e tipos de gráfico, validado antes de salvar e ao ler |
| `created_at`, `updated_at` | `timestamptz` | Controlados pelo banco na criação e atualização |

Exemplo do conteúdo permitido em `config`

```json
{
  "version": 1,
  "columns": { "period": "Mês", "income": "Vendas", "expense": "Despesas" },
  "charts": ["monthly_comparison"],
  "locale": "pt-BR"
}
```

A combinação de colunas relacionais e JSONB permite variar o formato dos gráficos sem perder o vínculo entre o painel e seu dono. Uma base de documentos também permitiria configurações flexíveis. Aqui, a integridade referencial e as políticas de acesso do PostgreSQL pesam mais na escolha.

## Login e autorização

1. Para salvar o primeiro painel, o usuário informa o e-mail e recebe um código temporário. O Supabase Auth valida o código e emite a sessão. O código evita abrir uma nova aba e perder a planilha carregada em memória.
2. Configurar a variável `{{ .Token }}` nos modelos de confirmação de cadastro e de login sem senha. Antes do piloto com usuários externos, configurar o envio por SMTP e testar entrega, expiração, reenvio e limite de tentativas.
3. Habilitar Row Level Security (RLS) em `public.dashboards`. Permitir acesso apenas ao papel autenticado. Aplicar `auth.uid() = owner_id` em `USING` para leitura, alteração e exclusão e em `WITH CHECK` para criação e alteração. Isso impede que uma conta transfira a outra a propriedade de um painel.
4. Usar apenas a chave publicável no navegador. Manter chaves administrativas e de IA fora do cliente e do Git. Ao sair, limpar os dados em memória e a sessão.
5. Conferir pela API que uma conta anônima e uma segunda conta não conseguem ler ou alterar um painel privado, criar registros em nome de terceiros nem mudar seu dono.

O login com Google pode ser adicionado se o código por e-mail gerar abandono. Um provedor separado de identidade exigiria integrar suas sessões às políticas do banco.

## Quando revisar a arquitetura

| Necessidade observada | Mudança a avaliar |
| --- | --- |
| Reabrir dados em outro aparelho sem o arquivo | Supabase Storage com arquivos privados, regras por proprietário, limites, prazo de retenção e exclusão. Explicar o envio e obter a escolha do usuário antes de armazenar. |
| Planilhas que ultrapassem a memória disponível | Avaliar processamento no servidor com Python e FastAPI, após medir o tamanho e o tempo de leitura. |
| Perguntas livres sobre os dados | Criar uma função no servidor para proteger a chave de IA. Limitar o contexto enviado, exigir autorização explícita e executar apenas operações de análise permitidas e conferíveis. |
| Trabalho em equipe | Introduzir espaços, membros e papéis. Rever as políticas antes de permitir compartilhamento. |

## Referências técnicas

- [Supabase Auth e códigos por e-mail](https://supabase.com/docs/guides/auth/auth-email-passwordless)
- [Configuração de SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Controle de acesso por linha no PostgreSQL](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Controle de acesso a arquivos no Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)
