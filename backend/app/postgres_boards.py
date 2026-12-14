"""Operações PostgreSQL do espaço pessoal. Cada alteração roda em uma transação."""

import json
from urllib.parse import urlsplit

import httpx
import psycopg
from fastapi import HTTPException
from psycopg import RawCursor


class PostgresBoards:
    def __init__(self, url, use_https):
        self.url = url
        self.use_https = use_https

    def list(self, uid):
        value = self.query("SELECT public.lirio_list_dashboards($1)::text", [uid])
        return json.loads(value)

    def save(self, uid, board_id, payload):
        return self.query(
            "SELECT public.lirio_save_dashboard($1, $2::uuid, $3::jsonb, $4::integer)::text",
            [
                uid,
                str(board_id) if board_id else None,
                payload,
                str(len(payload.encode())),
            ],
        )

    def delete(self, uid, board_id):
        self.query(
            "SELECT public.lirio_delete_dashboard($1, $2::uuid)::text",
            [uid, str(board_id)],
        )

    def read_account(self, uid):
        value = self.query("SELECT public.lirio_read_account($1)::text", [uid])
        return json.loads(value)

    def create_project(self, uid, name):
        return self.query(
            "SELECT public.lirio_create_project($1, $2)::text", [uid, name]
        )

    def update_preferences(self, uid, changes):
        value = self.query(
            "SELECT public.lirio_update_preferences($1, $2::jsonb)::text",
            [uid, changes],
        )
        return json.loads(value)

    def query(self, query, params):
        try:
            if self.use_https:
                return self.query_https(query, params)
            with psycopg.connect(
                self.url, connect_timeout=10, cursor_factory=RawCursor
            ) as connection:
                return connection.execute(query, params).fetchone()[0]
        except psycopg.Error as error:
            raise database_error(error.sqlstate) from None
        except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
            raise database_error(None) from None

    def query_https(self, query, params):
        host = urlsplit(self.url).hostname
        if not host or not host.endswith(".neon.tech"):
            raise database_error(None)
        response = httpx.post(
            f"https://{host}/sql",
            headers={
                "Neon-Connection-String": self.url,
                "Neon-Array-Mode": "true",
                "Neon-Raw-Text-Output": "true",
            },
            json={"query": query, "params": params},
            timeout=25,
        )
        data = response.json()
        if response.is_error:
            raise database_error(data.get("code"))
        return data["rows"][0][0]


def database_error(code):
    if code == "P0002":
        return HTTPException(404, "Painel indisponível.")
    if code == "P2001":
        return HTTPException(507, "Espaço de testes insuficiente para salvar.")
    if code and code.startswith(("22", "23")):
        return HTTPException(422, "Confira os dados da planilha e do painel.")
    return HTTPException(503, "O banco está indisponível. Tente novamente.")
