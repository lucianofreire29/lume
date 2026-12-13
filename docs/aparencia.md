# Aparência do Lirio

[Visão geral](../README.md) · [Produto](produto.md) · [Modelo de dados](modelo-de-dados.md)

**Decisão para a primeira versão** — cada pessoa escolhe a aparência do aplicativo em **Configurações → Aparência**. Os dois temas ficam disponíveis durante o teste de sete dias e em todos os planos. Esmeralda é o tema inicial.

## O que o operador escolhe

| Preferência | Opções | Efeito |
| --- | --- | --- |
| Tema | Esmeralda ou Azul corporativo | Define a identidade visual dos menus, botões, seleções e demais controles. |
| Modo | Claro, Escuro ou Sistema | Define o contraste da interface. Sistema acompanha a preferência do dispositivo, inclusive quando ela muda. |
| Menu lateral | Expandido ou recolhido | Ajusta o espaço disponível para trabalhar no painel. |

Os temas combinados com os modos claro e escuro produzem quatro aparências. Sistema escolhe uma delas automaticamente. A proposta é iniciar no modo Sistema, mostrar uma prévia ao selecionar cada opção e oferecer **Salvar alterações** e **Cancelar**.

| Tema | Claro | Escuro |
| --- | --- | --- |
| **Esmeralda** | Menu claro, fundo levemente esverdeado, ações verdes e cartões arredondados. | Superfícies em grafite, acentos verde-menta e cartões arredondados. |
| **Azul corporativo** | Menu azul-marinho, cartões brancos, ações azuis e cantos discretos. | Menu azul profundo, superfícies azul-acinzentadas e acentos em azul-claro. |

Usar os mesmos componentes React com variáveis CSS para fundo, superfície, texto, navegação, ação, foco e raio dos cantos. As cores de referência são verde-esmeralda `#059669` e azul-marinho `#0B2143`. Validar o contraste de cada combinação antes de definir a paleta final. A navegação por teclado precisa de foco visível. Usar ícones, rótulos ou padrões além da cor para indicar seleção e distinguir séries.

## O que pertence ao dashboard

A identidade do relatório é independente da preferência pessoal. Por exemplo, uma pessoa pode trabalhar com o Lirio em Esmeralda escuro e entregar ao cliente um relatório branco com gráficos azuis. Se depois escolher Azul corporativo, a paleta, os filtros, o layout e a exportação desse relatório permanecem iguais.

- **Conta** — `user_preferences.theme`, `color_mode`, `language` e `sidebar_collapsed` são sincronizados via API para a pessoa autenticada. Salvar a opção `system` permite que cada dispositivo resolva o modo localmente.
- **Dashboard** — `dashboards.config.appearance` guarda a paleta e o fundo do relatório. O editor mostra o resultado final dentro de uma área independente da interface externa. Definir a paleta inicial ao criar o painel, sem depender da última pessoa que o abriu.
- **Planos** — os recursos de marca própria, como inclusão de logotipo no relatório, continuam em avaliação. A troca do tema do aplicativo é livre em todos os planos.

## Como validar

1. Entrar com uma conta nova e confirmar Esmeralda. Abrir o seletor por teclado e percorrer as quatro combinações.
2. Salvar Azul corporativo escuro. Entrar em outro dispositivo e conferir se a opção foi recuperada. Uma segunda conta no mesmo navegador mantém suas próprias preferências.
3. Em Sistema, alternar o modo do dispositivo. Em Claro ou Escuro, a mudança do dispositivo deve preservar a escolha explícita.
4. Trocar o tema com um painel aberto. Conferir que gráficos, filtros e alterações pendentes foram preservados e que o relatório exportado mantém as cores originais.
5. Cancelar uma prévia ou simular falha ao salvar. Restaurar a aparência anterior ao cancelar e oferecer nova tentativa se a sincronização falhar.
6. Repetir a troca no teste gratuito e nos três planos. Verificar a leitura em tela pequena, o foco do teclado e o contraste de textos e controles.
