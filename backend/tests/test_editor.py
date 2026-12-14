import unittest

from app.main import app
from fastapi.testclient import TestClient


class TestEditor(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_editor_preserves_order_nulls_ids_and_dates(self):
        raw = (
            b"Data;ID Loja;Produto;Valor Final;Taxa;Vazio\n"
            b"01/03/2025;001;A;0;52%;\n"
            b"02/01/2025;002;B;;0%;\n"
            b"08/02/2025;001;C;1.234,56;80%;"
        )
        response = self.client.post("/api/import/csv?mode=editor", content=raw)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        data = response.json()
        self.assertEqual(data["count"], 3)
        self.assertEqual(data["options"]["metric"], [3, 4])
        self.assertEqual(
            data["values"],
            [
                ["2025-03", "2025-01", "2025-02"],
                ["001", "002", "001"],
                ["A", "B", "C"],
                [0, None, 1234.56],
                [52, 0, 80],
                None,
            ],
        )
        self.assertNotIn(
            "values", self.client.post("/api/import/csv", content=raw).json()
        )

    def test_editor_demo_totals_and_invalid_input(self):
        raw = self.client.get("/api/example.xlsx").content
        endpoint = "/api/import/xlsx?mode=editor"
        result = self.client.post(endpoint, content=raw).json()
        self.assertEqual(sum(result["values"][2]), 180000)
        self.assertEqual(sum(result["values"][3]), 108000)
        self.assertEqual(
            self.client.post(endpoint + "&sheet=9", content=raw).status_code, 422
        )
        self.assertEqual(
            self.client.post(endpoint, content=b"invalid").status_code, 422
        )
