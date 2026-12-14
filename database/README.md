# Banco de desenvolvimento

Execute as migrações em ordem em um PostgreSQL 17 de desenvolvimento. A primeira cria as tabelas do [modelo do Lirio](../docs/modelo-de-dados.md). As seguintes adicionam o armazenamento do protótipo e as operações de painéis, projetos pessoais e preferências de aparência. A API valida o UID do Firebase antes de chamar o banco.

```bash
for migration in database/migrations/*.sql; do
  psql -X "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f "$migration" || break
done
psql -X "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f database/test.sql
```

Aplique cada migração uma vez. O teste SQL verifica o vínculo do proprietário e o isolamento de arquivos entre projetos. Seus dados são descartados ao fim da transação.

Para a API, configure `DATABASE_URL` em `backend/.env` com a conexão do pool do Neon e um papel próprio. Conceda ao papel `USAGE` no esquema público, `SELECT, INSERT, UPDATE` em `users`, `workspaces` e `projects`, `SELECT, INSERT` em `workspace_members` e `SELECT, INSERT, UPDATE, DELETE` em `files` e `dashboards`. Conceda `SELECT, INSERT, UPDATE` em `user_preferences`. Conceda também `EXECUTE` nas seguintes funções.

- `lirio_list_dashboards(text)`, `lirio_save_dashboard(text, uuid, jsonb, integer)` e `lirio_delete_dashboard(text, uuid)`
- `lirio_read_account(text)`, `lirio_create_project(text, text)` e `lirio_update_preferences(text, jsonb)`

Em ambientes que só alcançam o Neon por HTTPS, configure `DATABASE_TRANSPORT=neon_https`. A API envia parâmetros pela API SQL oficial do Neon na porta 443. Mantenha as credenciais no servidor. O GitHub Actions valida as migrações e roda os testes do navegador em um PostgreSQL temporário e com contas fictícias do emulador do Firebase.
