import os
import unittest
from unittest.mock import patch

from app import accounts
from app.main import app
from fastapi.testclient import TestClient

ROUTE = "/api/dashboards"
CONFIG = {
    "FIREBASE_PROJECT_ID": "lirio-test",
    "FIREBASE_API_KEY": "public-sdk-example",
    "FIREBASE_AUTH_DOMAIN": "example.test",
    "FIREBASE_APP_ID": "web-test",
}
TOKEN = {"Authorization": "Bearer test-token"}


class TestAccounts(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(accounts.snapshots.clear)
        self.addCleanup(app.dependency_overrides.clear)

    def test_requires_auth(self):
        for method, url in [
            ("GET", ROUTE),
            ("POST", ROUTE),
            ("PUT", ROUTE + "/abc"),
            ("DELETE", ROUTE + "/abc"),
        ]:
            self.assertEqual(self.client.request(method, url).status_code, 401)
        with patch.dict(os.environ, {}, clear=True):
            self.assertIsNone(self.client.get("/api/auth/config").json()["firebase"])
            self.assertEqual(self.client.get(ROUTE, headers=TOKEN).status_code, 503)

    @patch.dict(os.environ, CONFIG, clear=True)
    @patch("app.accounts.firebase_app")
    @patch("app.accounts.auth.verify_id_token")
    def test_only_verified_tokens_from_allowed_providers(self, verify, instance):
        for method in ("password", "google.com", "anonymous"):
            verify.return_value = {
                "uid": "user",
                "firebase": {"sign_in_provider": method},
            }
            r = self.client.get(ROUTE, headers=TOKEN)
            self.assertEqual(r.status_code, 403 if method == "anonymous" else 200)
        instance.assert_called_with("lirio-test")
        verify.assert_called_with("test-token", app=instance.return_value)
        verify.side_effect = accounts.auth.InvalidIdTokenError("invalid")
        self.assertEqual(self.client.get(ROUTE, headers=TOKEN).status_code, 401)

    @patch.dict(os.environ, CONFIG, clear=True)
    def test_emulator_cannot_use_real_project(self):
        os.environ["FIREBASE_AUTH_EMULATOR_HOST"] = accounts.EMULATOR
        with self.assertRaises(RuntimeError):
            accounts.settings()

    def test_private_storage(self):
        source = self.client.post(
            "/api/import/csv?mode=editor", content=b"Item;Total\nA;42\nB;8"
        ).json()
        widget = {
            "id": 1,
            "title": "Total",
            "type": "kpi",
            "metric": "count",
            "op": "count",
            "group": -1,
            "filter": -1,
        }
        board = {
            "title": "Meu painel",
            "name": "dados.csv",
            "project": "Exemplo",
            "sheet": 0,
            "source": source,
            "layout": {"title": "Meu painel", "widgets": [widget]},
        }
        app.dependency_overrides[accounts.require_uid] = lambda: "first"

        def create(**changes):
            return self.client.post(ROUTE, json={**board, **changes})

        self.assertEqual(create(uid="other").status_code, 422)
        self.assertEqual(create(file="???").status_code, 422)
        self.assertEqual(create(source={**source, "count": 77}).status_code, 422)
        with patch.object(accounts, "MAX_BOARD_BYTES", 12):
            self.assertEqual(create().status_code, 413)
        path = ROUTE + "/" + create().json()["id"]
        app.dependency_overrides[accounts.require_uid] = lambda: "other"
        self.assertEqual(self.client.get(ROUTE).json(), [])
        self.assertEqual(self.client.put(path, json=board).status_code, 404)
        self.assertEqual(self.client.delete(path).status_code, 404)
        app.dependency_overrides[accounts.require_uid] = lambda: "first"
        board["title"] = "Atualizado"
        self.assertEqual(self.client.put(path, json=board).status_code, 200)
        response = self.client.get(ROUTE)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual([b["board"]["title"] for b in response.json()], ["Atualizado"])
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertEqual(self.client.get(ROUTE).json(), [])
