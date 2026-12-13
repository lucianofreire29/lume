# Banco de desenvolvimento

A primeira migração cria as dez tabelas do [modelo do Lirio](../docs/modelo-de-dados.md). O protótipo atual funciona sem banco e sem credenciais do Neon. O GitHub Actions usa um PostgreSQL 17 temporário a cada execução.

Para testar em um **banco de desenvolvimento vazio**, defina `TEST_DATABASE_URL` no ambiente e use o cliente PostgreSQL.

```bash
psql -X "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/001_initial.sql
psql -X "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/test.sql
```

A primeira etapa cria a estrutura uma vez. A segunda roda em transação e descarta seus dados ao terminar. Verifica o vínculo de proprietário, a restrição do espaço pessoal e o isolamento de arquivos entre projetos.

A migração inclui `owner_id` e `kind` na associação de membros para garantir a consistência com o espaço por chave estrangeira. Crie o espaço e o membro proprietário na mesma transação. As duas referências são validadas ao confirmar a transação.

Antes de usar dados reais, integrar o Firebase, autorizar o acesso por espaço na API, configurar o papel de acesso ao banco e validar os limites do plano ao incluir membros ou reservar armazenamento. O SQL inicial não implementa a cobrança nem o controle completo de acesso.
