# Lirio

**Da planilha ao painel interativo, em português.** Lirio é o nome provisório de um app web para quem controla um negócio no Excel e quer analisar os resultados sem montar gráficos manualmente.

> **Protótipo 0.1** — painéis para diferentes áreas com React, FastAPI e pandas. Use dados fictícios. A autenticação usa o Firebase. A prévia salva projetos, painéis pessoais, planilhas de teste e preferências de aparência no PostgreSQL do Neon. IA e cobrança continuam em desenvolvimento.

## Editor manual

- Para começar em branco, clique em **Criar do zero** na prévia da importação. A opção também aparece em **Dashboards** quando há um painel aberto. Nesse caso, ela reutiliza a mesma planilha.
- Para personalizar um painel automático, clique em **Editar dashboard**. **Salvar cópia** mantém o original e cria um painel manual. Em um painel manual, **Salvar painel** atualiza a versão da conta.
- Adicione indicadores, gráficos de barras, linhas ou pizza e tabelas. Selecione um componente para escolher coluna, cálculo, agrupamento, título e cor. **Valores únicos** conta valores distintos preenchidos. **Registros** conta as linhas.
- Mova os componentes pela alça e arraste o canto inferior direito para ajustar o tamanho. As setas e os seletores de largura e altura também funcionam pelo teclado. Em telas estreitas, os componentes se empilham para facilitar a leitura.
- **Desfazer** e **Refazer** guardam até 50 alterações durante a edição. **Visualizar** permite experimentar o painel antes de salvar. Um filtro configurado no componente é mantido com ele. Os filtros gerais da visualização são temporários e se combinam com os filtros individuais.

O painel usa uma aba de uma planilha por vez. As datas são agrupadas por mês. Barras e linhas mostram até 30 grupos e a tabela permite conferir os demais. Gráficos de pizza com mais de seis categorias combinam os grupos restantes em **Demais** para soma e contagem. Com outras operações, filtre a seleção ou use outra visualização.

**Experimente sem cadastro.** Importe uma planilha e edite o painel. Ao salvar, entre com Google ou com e-mail e senha. Fechar a janela de login mantém a edição. Ao concluir o acesso, o Lirio retoma o salvamento. Em **Dashboards**, reabra o painel salvo depois de recarregar a página.

Na prévia, os painéis salvos ficam na conta após reiniciar o servidor. Em uma execução local sem banco, o salvamento dura até a API parar. Use dados fictícios e guarde os arquivos originais.

## Experimentar

Em **Importar planilha**, escolha **Estoque** e clique em **Usar exemplo**. A prévia sugere somar a quantidade por categoria. Clique em **Gerar dashboard** para conferir as 372 unidades. Em **Ajustar colunas**, mude o agrupamento para **Produto** e aplique a alteração. Selecione **Lápis** para conferir 160 unidades.

As sugestões usam os cabeçalhos e os valores da tabela. O campo de período oferece apenas datas e meses reconhecidos e completos. Os ajustes permitem trocar a área, o cálculo, o indicador, o agrupamento e o período, conforme as colunas disponíveis. Ao aplicar alterações no painel, os filtros são limpos. **Restaurar sugestão** recupera a análise inicial.

| Exemplo | Análise sugerida |
| --- | --- |
| Cafeteria 2025 | Faturamento, despesas, lucro e margem por período |
| Estoque | Soma das quantidades por categoria |
| Recursos humanos | Contagem de registros por departamento |
| Produção | Peças produzidas por máquina e mês |
| Logística | Prazo médio por transportadora e mês de envio |
| Vendas | Valor total por produto e mês de venda |
| Chamados | Registros por status e mês de abertura |
| Indicadores | Eficiência média por equipe e mês |

Em **Vendas**, a sugestão prioriza a soma de **Valor Final** ou **Valor Total** sobre o preço unitário. Um **ID Loja** que aparece em várias linhas pode ser sugerido como agrupamento. Para comparar produtos, selecione **Produto** em **Ajustar colunas → Agrupar por**.

Identificadores podem agrupar e filtrar registros. Para contar as linhas por loja, escolha **ID Loja** em **Agrupar por** e **Contar registros** em **Indicador**. Cada linha conta como um registro, inclusive quando um código de venda se repete. Os códigos ficam fora das opções de soma e média.

Para outras tabelas, a **Análise geral** oferece contagem de linhas, soma ou média. Datas e agrupamentos são opcionais. Valores vazios ficam fora de somas e médias. Confira a prévia para detectar classificações incorretas.

Use CSV ou XLSX com até 5 MB, 10 mil linhas e 80 colunas, títulos distintos na primeira linha e sem totais. No CSV, use ponto para milhares e vírgula para casas decimais. Na análise financeira, use valores positivos em reais.

A API recebe o arquivo para a prévia e novamente para o cálculo. O servidor processa os dados em memória. Recarregar a aba descarta prévias e edições ainda não salvas. As preferências de aparência de visitantes ficam no navegador. Ao entrar, as escolhas de tema, modo e menu lateral acompanham a conta. A sessão do Firebase fica na aba. Ao sair, os painéis privados e as prévias saem da tela. Os gráficos e os destaques usam cálculos determinísticos.

## Executar localmente

Com Node.js 24 e Python 3.12 no Linux ou macOS, execute na raiz do repositório.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn app.main:app --app-dir backend --port 3000
```

Abra [localhost na porta 3000](http://localhost:3000). Para desenvolver com recarregamento automático, rode a API na porta 9000 com `--reload` e execute `npm --prefix frontend run dev` em outro terminal. O Vite encaminha os pedidos de `/api` para a porta 9000.

## Configurar o acesso

A execução acima permite experimentar o editor como visitante. Para salvar, escolha um dos ambientes abaixo.

### Firebase real

1. No console do Firebase, registre um app Web. Em **Authentication → Método de login**, ative **E-mail/senha** e **Google**. Informe o nome público e o contato de suporte.
2. Em **Authentication → Configurações → Domínios autorizados**, inclua somente os hosts necessários ao login, sem protocolo ou caminho. Remova prévias antigas ao desativá-las.
3. Copie `backend/.env.example` para `backend/.env`. Preencha os quatro campos públicos do SDK Web obtidos em **Configurações do projeto → Seus apps**. A API fornece esses campos ao navegador. Mantenha chaves privadas, senhas e contas de serviço fora do arquivo.
4. Inicie o servidor com `python -m uvicorn app.main:app --app-dir backend --env-file backend/.env --port 3000`. A API consulta os certificados públicos do Google para validar os tokens.

### PostgreSQL para painéis salvos

Aplique as migrações em um banco de desenvolvimento e configure `DATABASE_URL` no arquivo `backend/.env`. A [documentação do banco](database/README.md) descreve os comandos, as permissões e a conexão HTTPS usada pela prévia.

### Emulador local para testes

Na raiz do repositório, execute `npx --yes firebase-tools@15.8.0 emulators:start --only auth --project demo-lirio`. Em outro terminal, com o ambiente Python ativo e a interface compilada, execute o comando abaixo.

```bash
FIREBASE_PROJECT_ID=demo-lirio FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 3000
```

Use apenas contas fictícias e mantenha o emulador restrito à máquina local. Ele aceita tokens de teste sem assinatura. Nunca configure `FIREBASE_AUTH_EMULATOR_HOST` no servidor de prévia ou em produção.

## Verificações

O [GitHub Actions](.github/workflows/ci.yml) executa os testes do frontend e do backend, a compilação do React e a [validação do PostgreSQL](database/README.md) em pushes, pull requests e execuções manuais. O fluxo usa um banco temporário e não publica o aplicativo.

Para repetir as verificações do app com o ambiente virtual ativo, use os comandos abaixo.

```bash
npm --prefix frontend test
npm --prefix frontend run build
(cd backend && python -m unittest discover -s tests -v)
```

Com o emulador local e a aplicação de teste em execução, abra outro terminal no mesmo ambiente Python. O teste requer Chrome ou Chromium e recusa um projeto real.

```bash
python -m pip install 'playwright>=1.55,<2'
python tests/editor_browser.py
```

O teste usa apenas os exemplos fictícios. Os endereços locais [editor em branco](http://localhost:3000/?editor=novo) e [editor com exemplo financeiro](http://localhost:3000/?editor=exemplo) abrem diretamente o editor.

O código da interface fica em `frontend/`, a API em `backend/` e as migrações de desenvolvimento em `database/`. Os documentos a seguir descrevem também funcionalidades planejadas para versões futuras.

## Uma pergunta para testar a ideia

Uma lojista anota vendas e despesas todo mês. Ela quer saber quanto sobrou em março e comparar o resultado com fevereiro. Ao abrir seu arquivo, ela confere quais colunas representam o período, as vendas e as despesas. O Lirio calcula o resultado e atualiza o painel quando ela muda o filtro.

| Mês | Vendas | Despesas | Resultado esperado |
| --- | ---: | ---: | ---: |
| Janeiro | R$ 20.000 | R$ 12.000 | R$ 8.000 |
| Fevereiro | R$ 30.000 | R$ 15.000 | R$ 15.000 |
| Março | R$ 40.000 | R$ 18.000 | R$ 22.000 |
| **Trimestre** | **R$ 90.000** | **R$ 45.000** | **R$ 45.000** |

Neste exemplo, as despesas cobrem todos os custos. O resultado de março supera o de fevereiro em R$ 7.000. A primeira versão deve permitir conferir as linhas que explicam cada total.

## Tecnologias escolhidas

| Parte do app | Tecnologia | Função |
| --- | --- | --- |
| Interface | React com JavaScript | Exibir a prévia da planilha, os filtros e os gráficos. |
| Análise | Python com pandas | Ler CSV e Excel, validar dados e calcular indicadores. |
| Banco relacional | PostgreSQL no Neon | Relacionar usuários, espaços de trabalho, projetos e configurações. |
| Autenticação | Firebase Authentication | Identificar quem entrou no app. A API verifica se a pessoa tem acesso ao painel solicitado. |

## O que vamos construir

- **Espaços pessoais e empresariais** — um único login dá acesso ao espaço pessoal e às empresas das quais a pessoa participa. Cada espaço tem seus próprios projetos, permissões e limites.
- **Editor híbrido** — o Lirio gera o primeiro painel a partir das colunas confirmadas. A pessoa pode mover, redimensionar e configurar os gráficos. O editor e a geração por regras funcionam sem créditos de IA.
- **Aparência por usuário** — Esmeralda como padrão e Azul corporativo como alternativa em todos os planos. Os modos Claro, Escuro e Sistema preservam a identidade de cada relatório.
- **Projetos persistentes** — planilhas em armazenamento privado de objetos e referências no Neon. O painel volta a abrir sem reenviar o arquivo.
- **Assinaturas** — teste de sete dias sem cartão e três planos pagos. O Basic inclui 1 operador. O Pro e o Premium oferecem IA e gestão de equipes para 3 e 10 operadores, respectivamente. O Premium oferece mais armazenamento e permite contratar operadores adicionais.

## Documentação

| Documento | O que consultar |
| --- | --- |
| [Produto e planejamento](docs/produto.md) | Experiência, planos, prioridades e testes de aceitação |
| [Aparência](docs/aparencia.md) | Temas da interface, modos e cores dos relatórios |
| [Arquitetura](docs/arquitetura.md) | Fluxo de arquivos, processamento com pandas e autenticação |
| [Modelo de dados](docs/modelo-de-dados.md) | Diagrama e proposta de relações no PostgreSQL |

## Próximo teste

Validar a reabertura de arquivos e projetos e a recuperação da aparência em outra sessão. O armazenamento de objetos e as permissões de espaços empresariais são etapas futuras. A ampliação do reconhecimento automático será retomada depois, com um conjunto mais amplo de planilhas de teste.
