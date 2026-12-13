# Modelo de dados do Lirio

[Visão geral](../README.md) · [Arquitetura](arquitetura.md) · [Aparência](aparencia.md)

**Modelo híbrido aprovado, sem migrações aplicadas.** Uma pessoa usa o mesmo login para seu espaço pessoal e para as empresas das quais participa. No exemplo inicial, a lojista trabalha no espaço da sua empresa. Ela cria o projeto **Loja Centro**, envia a planilha de vendas e monta dois dashboards, **Resultado mensal** e **Vendas por categoria**. Ambos usam o mesmo arquivo, que ocupa espaço uma única vez. Trocar o tema da conta preserva as cores dos dois relatórios.

## Relações propostas

```mermaid
erDiagram
    USERS ||--o| USER_PREFERENCES : configura
    USERS ||--|{ WORKSPACE_MEMBERS : participa
    WORKSPACES ||--|{ WORKSPACE_MEMBERS : inclui
    WORKSPACES ||--o{ PROJECTS : possui
    PROJECTS ||--o{ FILES : organiza
    PROJECTS ||--o{ DASHBOARDS : organiza
    FILES ||--o{ DASHBOARDS : alimenta
    WORKSPACES ||--o{ SUBSCRIPTIONS : contrata
    PLANS ||--o{ SUBSCRIPTIONS : define
    SUBSCRIPTIONS ||--o{ USAGE_RECORDS : registra
```

Cada espaço tem seu próprio histórico de assinaturas e um único teste ou assinatura vigente por vez. O consumo de armazenamento e créditos de IA segue o espaço em que a operação ocorreu. Cada painel usa uma fonte de dados dentro de seu projeto. Se precisarmos combinar várias planilhas em um painel, podemos substituir esse vínculo por uma tabela de associação.

## O que cada tabela guarda

As tabelas usam identificadores internos UUID e datas com fuso horário (`timestamptz`). Os campos abaixo destacam as relações e regras relevantes para a primeira versão.

| Tabela | Campos principais | Regra |
| --- | --- | --- |
| `users` | `id`, `firebase_uid`, `created_at` | O UID do Firebase é texto obrigatório e único. O Firebase gerencia a credencial. |
| `user_preferences` | `user_id`, `theme`, `color_mode`, `language`, `sidebar_collapsed`, `updated_at` | `user_id` é chave primária e estrangeira para `users.id`. Uma preferência por usuário, independente do plano. |
| `workspaces` | `id`, `name`, `kind`, `created_at` | Tipo `personal` ou `business`. Ao cadastrar o usuário, criar seu único espaço pessoal e o vínculo de proprietário na mesma transação. |
| `workspace_members` | `workspace_id`, `user_id`, `role`, `joined_at` | Chave primária composta por espaço e usuário. Cada vínculo define um perfil dentre `owner`, `admin`, `editor` e `viewer`. Indexar também por usuário. |
| `projects` | `id`, `workspace_id`, `name` | Chave estrangeira obrigatória para `workspaces.id`. Indexar por espaço. |
| `files` | `id`, `project_id`, `object_key`, `original_name`, `size_bytes`, `status` | Chave privada única no armazenamento, tamanho inteiro de 64 bits não negativo e estado da importação. |
| `dashboards` | `id`, `project_id`, `file_id`, `title`, `config`, `updated_at` | Uma chave estrangeira composta de `(project_id, file_id)` para o par único `files(project_id, id)` impede referenciar arquivos de outro projeto. |
| `plans` | `id`, `code`, `version`, `price_cents`, `storage_limit_bytes`, `ai_credits`, `included_seats`, `teams_enabled`, `extra_seats_enabled`, `limits` | Cada combinação de código e versão é única. Manter versões anteriores para preservar as condições contratadas. |
| `subscriptions` | `id`, `workspace_id`, `plan_id`, `extra_seats`, `status`, `starts_at`, `ends_at` | Vincula o espaço à versão do plano. O teste tem fim definido sete dias após o início e limites próprios. |
| `usage_records` | `id`, `subscription_id`, `kind`, `quantity`, `occurred_at`, `operation_id` | Cada operação de consumo tem identificador único para evitar débito duplicado em uma repetição. |

## Vagas por assinatura

Conforme os [planos aprovados](produto.md#assinaturas-e-teste), `included_seats` vale 1 no Basic, 3 no Pro e 10 no Premium. Pro e Premium habilitam `teams_enabled`. Apenas o Premium habilita `extra_seats_enabled`. O espaço pessoal permanece individual em qualquer plano.

Para espaços empresariais, a capacidade é a soma de `plans.included_seats` e `subscriptions.extra_seats`. A segunda parcela é um inteiro não negativo com valor inicial zero e representa apenas vagas extras já contratadas. Contar os membros do espaço conforme a regra comercial, sem somar os vínculos que eles tenham com outras empresas.

## Preferências e relatórios

Restringir `theme` a `emerald` ou `corporate_blue` e `color_mode` a `light`, `dark` ou `system`. Se não houver registro, propor os valores iniciais abaixo. Os dois temas permanecem acessíveis em todas as assinaturas.

```json
{
  "theme": "emerald",
  "color_mode": "system",
  "language": "pt-BR",
  "sidebar_collapsed": false
}
```

Para começar, o campo JSONB `dashboards.config` reúne os componentes, filtros e posições que o editor salva em conjunto. Validar o formato pela versão e recusar dados brutos de planilhas. Se a edição colaborativa exigir alterações simultâneas em partes do painel, avaliar tabelas próprias para componentes e filtros.

Exemplo de configuração do painel **Resultado mensal**

```json
{
  "version": 1,
  "columns": { "period": "Mês", "income": "Vendas", "expense": "Despesas" },
  "appearance": { "background": "#FFFFFF", "palette": ["#175CD3", "#B45309"] },
  "widgets": [
    { "id": "trend", "type": "line", "series": ["income", "expense"],
      "position": { "x": 0, "y": 0, "w": 8, "h": 4 } }
  ],
  "filters": [{ "field": "period", "value": "Março" }]
}
```

## Regras que precisam de testes

- **Propriedade** — garantir um único proprietário por espaço. O espaço pessoal não aceita outros membros. No empresarial, transferir a propriedade em uma transação antes de permitir a saída do proprietário. Repetir o primeiro login não pode criar espaços duplicados.
- **Acesso** — aplicar os [perfis de cada espaço](produto.md#espaços-de-trabalho) antes de consultar ou alterar os projetos, arquivos e painéis. Uma pessoa pode editar em um espaço e apenas visualizar em outro. Ler e alterar preferências somente pelo UID autenticado. Uma troca de plano mantém as preferências.
- **Vagas** — se dois convites forem aceitos simultaneamente para a última vaga, somente um novo membro poderá entrar. Repetir o aceite do mesmo convite não pode ocupar outra vaga.
- **Cota** — somar os bytes dos arquivos mantidos em todos os projetos do espaço de trabalho, inclusive reservas em andamento. Reservar a cota em uma transação no banco e conferir o tamanho real antes da confirmação. Dois envios simultâneos não podem ultrapassar a cota. Liberar reservas abandonadas.
- **Arquivo em uso** — antes de substituir a planilha, conferir quais dashboards dependem dela e validar todos os mapeamentos. Se houver incompatibilidade, manter a versão anterior até a correção. Bloquear a exclusão de um arquivo referenciado até que a pessoa resolva os vínculos.
- **Assinatura** — impedir períodos ativos sobrepostos no mesmo espaço e repetição indevida do teste. Validar a data de término e a disponibilidade de créditos no servidor. Uma operação repetida com o mesmo identificador deve consumir créditos uma única vez.

## Decisões comerciais pendentes

Confirmar a contagem dos visualizadores, o preço de vagas adicionais no Premium e as regras de equipe para o teste de sete dias. Pagamentos e histórico de conversas de IA serão detalhados na etapa comercial.
