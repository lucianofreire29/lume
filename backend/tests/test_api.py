import unittest

from app.main import app
from fastapi.testclient import TestClient


class TestFinance(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.csv = (
            "Mês;Vendas;Despesas\nJaneiro;20.000;12000\nFevereiro;30.000;15000\n"
            "Março;40.000;18000"
        ).encode()
        self.route = "/api/import/csv?period=0&income=1&expense=2"

    def test_xlsx_roundtrip(self):
        data = self.client.get("/api/example.xlsx").content
        url = "/api/import/xlsx"
        sample = self.client.post(url, content=data).json()
        self.assertEqual(sample["count"], 24)
        result = self.client.post(url, params=sample["fields"], content=data).json()
        self.assertEqual(self.client.get("/api/example").json(), result)
        self.assertEqual(sum(row["income"] for row in result["rows"]), 18000000)
        self.assertEqual(sum(row["profit"] for row in result["rows"]), 7200000)

    def test_csv(self):
        result = self.client.post(self.route, content=self.csv)
        self.assertEqual(result.headers["cache-control"], "no-store")
        rows = result.json()["rows"]
        self.assertEqual(sum(row["profit"] for row in rows), 4500000)
        self.assertEqual(rows[2]["profit"], 2200000)

    def test_optional_expenses(self):
        result = self.client.post(
            "/api/import/csv?period=0&income=1",
            content=b"Data;Valor\n01/01/2025;R$ 1.234,56\n02/01/2025;0,44",
        )
        self.assertEqual(
            result.json()["rows"],
            [{"period": "2025-01", "category": "Sem categoria", "income": 123500}],
        )

    def test_invalid(self):
        response = self.client.post(
            self.route, content=self.csv.replace(b"15000", b"abc")
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("Linha 3", response.json()["detail"])
        self.assertEqual(
            self.client.post("/api/import/xlsx", content=self.csv).status_code, 422
        )
        self.assertEqual(
            self.client.post("/api/import/csv", content=b"0" * 5000001).status_code, 413
        )
