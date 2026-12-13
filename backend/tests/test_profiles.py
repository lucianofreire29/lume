import unittest
from io import BytesIO

from app.main import app
from fastapi.testclient import TestClient
from openpyxl import Workbook


class TestProfiles(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def import_csv(self, data, **params):
        return self.client.post("/api/import/csv", content=data.encode(), params=params)

    def test_suggestions(self):
        for profile, header, row, metric, operation, group in [
            ("Estoque", "SKU;Produto;Quantidade", "123;Café;7", 2, "sum", 1),
            (
                "Recursos humanos",
                "Matrícula;Departamento;Salário",
                "21;TI;5000",
                -1,
                "count",
                1,
            ),
            ("Produção", "Mês;Máquina;Peças produzidas", "Março;A;330", 2, "sum", 1),
            (
                "Vendas",
                "Data da venda;Produto;Quantidade;Valor total",
                "01/04/2025;A;5;55,00",
                3,
                "sum",
                1,
            ),
            (
                "Chamados",
                "Protocolo;Status;Prioridade",
                "321;Aberto;Alta",
                -1,
                "count",
                1,
            ),
            ("Indicadores", "Equipe;Eficiência;Meta", "A;88%;95%", 1, "mean", 0),
            ("Análise geral", "Cidade;Temperatura", "Curitiba;-2,5", 1, "sum", 0),
        ]:
            with self.subTest(profile=profile):
                data = header + "\n" + row
                result = self.import_csv(data).json()
                self.assertEqual(result["profile"], profile)
                fields = result["fields"]
                self.assertEqual(fields["mode"], "general")
                self.assertEqual(
                    (fields["metric"], fields["operation"], fields["category"]),
                    (metric, operation, group),
                )
                self.assertEqual(self.import_csv(data, **fields).status_code, 200)

    def test_only_compatible_columns_and_manual_adjustment(self):
        data = "ID;Data de envio;Data de entrega;Transportadora;Prazo em dias;Frete\n2;31/01/2025;01/02/2025;Sul;1;10,50"
        preview = self.import_csv(data).json()
        self.assertEqual(preview["profile"], "Logística")
        self.assertEqual(preview["options"]["period"], [1, 2])
        self.assertEqual(preview["options"]["metric"], [4, 5])
        self.assertEqual(preview["options"]["category"], [0, 3])
        self.assertEqual(preview["options"]["income"], [5])
        fields = preview["fields"]
        self.assertEqual(fields["operation"], "mean")
        fields.update(period=2, metric=5, operation="sum")
        report = self.import_csv(data, **fields).json()
        self.assertEqual(report["rows"][0]["period"], "2025-02")
        self.assertEqual(report["rows"][0]["value"], 10.5)
        for invalid in [
            {"period": 3},
            {"metric": 0},
            {"category": 5},
            {"operation": "count"},
            {"mode": "finance", "income": 0},
        ]:
            self.assertEqual(
                self.import_csv(data, **(fields | invalid)).status_code, 422
            )

    def test_sales_by_store(self):
        data = (
            "Código Venda;Data;ID Loja;Produto;Quantidade;Valor Unitário;Valor Final\n"
            "501;01/01/2025;Centro;Livro;2;10;20\n"
            "502;02/01/2025;Norte;Livro;3;10;30\n"
            "503;03/01/2025;Centro;Caneta;4;2;8"
        )
        preview = self.import_csv(data).json()
        fields = preview["fields"]
        self.assertEqual(fields["profile"], "Vendas")
        self.assertEqual(preview["options"]["category"], [0, 2, 3])
        self.assertEqual(preview["options"]["metric"], [4, 5, 6])
        self.assertEqual(
            (fields["metric"], fields["operation"], fields["category"]), (6, "sum", 2)
        )
        report = self.import_csv(data, **fields).json()
        self.assertEqual(report["group"], "ID Loja")
        self.assertEqual(
            sum(r["value"] for r in report["rows"] if r["category"] == "Centro"), 28
        )
        financial = preview["presets"]["Financeiro"] | {"category": 2}
        self.assertEqual(financial["income"], 6)
        rows = self.import_csv(data, **financial).json()["rows"]
        self.assertEqual(len(rows), 2)
        self.assertEqual(sum(r["income"] for r in rows), 5800)

    def test_numeric_ids_group_and_count_but_never_sum_or_average(self):
        data = "ID Loja;Valor Final\n001;20\n002;15\n001;30"
        preview = self.import_csv(data).json()
        fields = preview["fields"]
        self.assertEqual(fields["category"], 0)
        self.assertEqual(preview["options"]["metric"], [1])
        count = self.import_csv(
            data, **(fields | {"metric": -1, "operation": "count"})
        ).json()
        self.assertEqual(
            [row["category"] for row in count["rows"]], ["001", "002", "001"]
        )
        self.assertEqual(
            sum(r["value"] for r in count["rows"] if r["category"] == "001"), 2
        )
        for op in ("sum", "mean"):
            bad = fields | {"metric": 0, "category": -1, "operation": op}
            self.assertEqual(self.import_csv(data, **bad).status_code, 422)

    def test_expense_total_is_not_sales_income(self):
        data = "Mês;Valor Total de Despesas;Faturamento\nMarço;30;100"
        fields = self.import_csv(data).json()["fields"]
        self.assertEqual(
            (fields["mode"], fields["income"], fields["expense"]), ("finance", 2, 1)
        )

    def test_individual_identifier_is_manual_only(self):
        data = "Código Venda;Valor Unitário;Valor_Final\n001;30;60\n002;10;40"
        preview = self.import_csv(data).json()
        self.assertEqual(preview["fields"]["category"], -1)
        self.assertEqual(preview["fields"]["metric"], 2)
        self.assertEqual(preview["options"]["category"], [0])
        fields = preview["fields"] | {"category": 0}
        self.assertEqual(
            self.import_csv(data, **fields).json()["group"], "Código Venda"
        )

    def test_change_profile(self):
        data = "Produto;Estoque;Quantidade;Departamento\nTeste;14;3;Atendimento"
        preview = self.import_csv(data).json()
        self.assertEqual(preview["fields"]["operation"], "count")
        self.assertNotIn("Financeiro", preview["presets"])
        selected = preview["presets"]["Estoque"]
        report = self.import_csv(data, **selected).json()
        self.assertEqual(report["profile"], "Estoque")
        self.assertEqual(report["group"], "Produto")
        self.assertEqual(report["operation"], "sum")
        self.assertEqual(report["metric"], "Quantidade")
        self.assertEqual(
            self.import_csv(data, **(selected | {"profile": "inválido"})).status_code,
            422,
        )

    def test_text_only(self):
        data = "Cidade;Curso\nRecife;Java\nRecife;Python"
        fields = self.import_csv(data).json()["fields"]
        self.assertEqual(fields["period"], -1)
        self.assertEqual(fields["operation"], "count")
        report = self.import_csv(data, **fields).json()
        self.assertEqual([r["value"] for r in report["rows"]], [1, 1])

    def test_zeros_blanks_and_signed_amounts(self):
        data = "Local;Saldo\nA;0\nB;\nC;-1.000,50"
        fields = self.import_csv(data).json()["fields"]
        report = self.import_csv(data, **fields).json()
        self.assertEqual([r["value"] for r in report["rows"]], [0, None, -1000.5])
        self.assertIsNone(report["date"])

    def test_excel_percentage(self):
        book = Workbook()
        tab = book.active
        tab.append(["Equipe", "Eficiência"])
        tab.append(["Azul", 0.873])
        tab["B2"].number_format = "0.0%"
        data = BytesIO()
        book.save(data)
        raw = data.getvalue()
        url = "/api/import/xlsx"
        fields = self.client.post(url, content=raw).json()["fields"]
        report = self.client.post(url, content=raw, params=fields).json()
        self.assertEqual(report["kind"], "percent")
        self.assertEqual(report["operation"], "mean")
        self.assertEqual(report["rows"][0]["value"], 87.3)
