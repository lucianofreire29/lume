# Modelo de dados do Lume

[Visão geral](../README.md) · [Arquitetura](arquitetura.md) · [Aparência](aparencia.md)

**Proposta para revisão, sem migrações aplicadas.** No exemplo inicial, a lojista é titular de uma conta. Ela cria o projeto **Loja Centro**, envia a planilha de vendas e monta dois dashboards, **Resultado mensal** e **Vendas por categoria**. Ambos usam o mesmo arquivo, que ocupa espaço uma única vez. Trocar o tema da conta preserva as cores dos dois relatórios.

## Relações propostas

```mermaid
erDiagram
    USERS ||--o| USER_PREFERENCES : configura
    USERS ||--o{ PROJECTS : possui
    PROJECTS ||--o{ FILES : organiza
    PROJECTS ||--o{ DASHBOARDS : organiza
    FILES ||--o{ DASHBOARDS : alimenta
    USERS ||--o{ SUBSCRIPTIONS : contrata
    PLANS ||--o{ SUBSCRIPTIONS : define
    SUBSCRIPTIONS ||--o{ USAGE_RECORDS : registra
```

Uma conta pode ter várias assinaturas ao longo do tempo. No desenho inicial, apenas um período de teste ou assinatura pode conceder acesso por vez. Cada painel usa uma fonte de dados dentro de seu projeto. Se precisarmos combinar várias planilhas em um painel, podemos substituir esse vínculo por uma tabela de associação.

## O que cada tabela guarda

As tabelas usam identificadores internos UUID e datas com fuso horário (`timestamptz`). Os campos abaixo destacam as relações e regras relevantes para a primeira versão.

| Tabela | Campos principais | Regra |
| --- | --- | --- |
| `users` | `id`, `firebase_uid`, `created_at` | O UID do Firebase é texto obrigatório e único. O Firebase gerencia a credencial. |
| `user_preferences` | `user_id`, `theme`, `color_mode`, `language`, `sidebar_collapsed`, `updated_at` | `user_id` é chave primária e estrangeira para `users.id`. Uma preferência por usuário, independente do plano. |
| `projects` | `id`, `owner_id`, `name` | O titular vem da conta autenticada. Indexar `owner_id`. |
| `files` | `id`, `project_id`, `object_key`, `original_name`, `size_bytes`, `status` | Chave privada única no armazenamento, tamanho inteiro de 64 bits não negativo e estado da importação. |
| `dashboards` | `id`, `project_id`, `file_id`, `title`, `config`, `updated_at` | Uma chave estrangeira composta de `(project_id, file_id)` para o par único `files(project_id, id)` impede referenciar arquivos de outro projeto. |
| `plans` | `id`, `code`, `version`, `price_cents`, `storage_limit_bytes`, `ai_credits`, `limits` | Cada combinação de código e versão é única. Manter versões anteriores para preservar as condições contratadas. |
| `subscriptions` | `id`, `user_id`, `plan_id`, `status`, `starts_at`, `ends_at` | Vincula a conta à versão do plano. O teste tem fim definido sete dias após o início e limites próprios. |
| `usage_records` | `id`, `subscription_id`, `kind`, `quantity`, `occurred_at`, `operation_id` | Cada operação de consumo tem identificador único para evitar débito duplicado em uma repetição. |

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

- **Acesso** — verificar o titular do projeto antes de consultar os arquivos e painéis. Ler e alterar preferências somente pelo UID autenticado. Uma troca de plano mantém as preferências.
- **Cota** — somar os bytes dos arquivos mantidos em todos os projetos da conta, inclusive reservas em andamento. Reservar espaço em transação por titular e conferir o tamanho real antes da confirmação. Dois envios simultâneos não podem ultrapassar a cota. Liberar reservas abandonadas.
- **Arquivo em uso** — antes de substituir a planilha, conferir quais dashboards dependem dela e validar todos os mapeamentos. Se houver incompatibilidade, manter a versão anterior até a correção. Bloquear a exclusão de um arquivo referenciado até que a pessoa resolva os vínculos.
- **Assinatura** — impedir períodos ativos sobrepostos e repetição indevida do teste. Validar a data de término e a disponibilidade de créditos no servidor. Uma operação repetida com o mesmo identificador deve consumir créditos uma única vez.

## Decisão antes das migrações

O modelo assume, provisoriamente, um titular individual por projeto e assinatura. Se várias pessoas de uma empresa precisarem trabalhar nos mesmos projetos desde o início, a proposta é vincular projetos e assinaturas à empresa e adicionar membros com papéis de acesso. Em ambos os casos, preferências de aparência pertencem à pessoa. Pagamentos e histórico de conversas de IA serão detalhados na etapa comercial.
