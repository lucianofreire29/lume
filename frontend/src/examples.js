// Dados fictícios para exercitar a mesma importação CSV usada pelos arquivos locais.
export const examples = {
  Estoque: `Produto;Categoria;Quantidade;Estoque mínimo
Caderno;Papelaria;48;20
Lápis;Papelaria;160;80
Caneta;Papelaria;92;50
Estojo;Acessórios;22;30
Mochila;Acessórios;16;10
Garrafa;Acessórios;34;24`,
  'Recursos humanos': `Matrícula;Departamento;Cargo;Salário
1001;Comercial;Consultora;4200
1002;Tecnologia;Desenvolvedor;6500
1003;Comercial;Consultor;4200
1004;Tecnologia;Analista;5500
1005;Operações;Assistente;3200
1006;Tecnologia;Desenvolvedora;6500`,
  Produção: `Mês;Máquina;Peças produzidas;Defeitos
Janeiro;Linha A;2400;42
Janeiro;Linha B;1800;21
Fevereiro;Linha A;2100;31
Fevereiro;Linha B;2500;34
Março;Linha A;3100;22
Março;Linha B;2400;26`,
  Logística: `Data de envio;Data de entrega;Transportadora;Prazo em dias;Frete
01/01/2025;05/01/2025;Sul;4;40,50
15/01/2025;18/01/2025;Norte;3;39
02/02/2025;08/02/2025;Sul;6;58
04/02/2025;06/02/2025;Norte;2;36
04/03/2025;07/03/2025;Sul;3;42
22/03/2025;26/03/2025;Norte;4;55`,
  Vendas: `Data da venda;Vendedor;Produto;Quantidade;Valor total
03/01/2025;Marina;Cadeira;3;1200
05/01/2025;Caio;Estante;4;3000
08/02/2025;Marina;Mesa;2;2400
04/02/2025;Caio;Cadeira;5;2000
10/03/2025;Marina;Mesa;3;3600
12/03/2025;Caio;Estante;2;1500`,
  Chamados: `Protocolo;Data de abertura;Status;Prioridade
101;10/01/2025;Resolvido;Normal
102;15/01/2025;Resolvido;Alta
103;14/02/2025;Resolvido;Normal
104;18/02/2025;Em análise;Alta
105;25/02/2025;Aberto;Normal
106;03/03/2025;Em análise;Normal
107;05/03/2025;Aberto;Alta`,
  Indicadores: `Mês;Equipe;Eficiência;Meta
Jan;Azul;78%;90%
Jan;Verde;84%;90%
Fev;Azul;91%;90%
Fev;Verde;86%;90%
Mar;Azul;95%;90%
Mar;Verde;93%;90%`,
}

export function sampleFromUrl(search) {
  const code = new URLSearchParams(search).get('exemplo')
  if (code === 'cafeteria') return 'Cafeteria 2025'
  return Object.keys(examples).find(
    (name) =>
      name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replaceAll(' ', '-') === code,
  )
}
