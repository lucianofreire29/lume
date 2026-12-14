"""Autenticação Firebase e painéis privados do Lirio."""

import base64
import os
from functools import lru_cache
from typing import Annotated, Literal
from uuid import UUID, uuid4

import firebase_admin
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth
from google.auth.credentials import AnonymousCredentials
from pydantic import BaseModel, ConfigDict, Field, model_validator
from starlette.concurrency import run_in_threadpool

from .finance import MAX_COLUMNS, MAX_ROWS
from .postgres_boards import PostgresBoards

router = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)
EMULATOR = "127.0.0.1:9099"


def settings():
    host = os.getenv("FIREBASE_AUTH_EMULATOR_HOST")
    project = os.getenv("FIREBASE_PROJECT_ID", "")
    if host:
        if host != EMULATOR or project != "demo-lirio":
            raise RuntimeError(
                "O emulador exige o projeto demo-lirio e endereço local."
            )
        return {
            "projectId": project,
            "apiKey": "demo-lirio",
            "appId": "demo-lirio",
            "authDomain": "localhost",
        }
    if project.startswith("demo-"):
        return None
    config = {
        "projectId": project,
        "apiKey": os.getenv("FIREBASE_API_KEY"),
        "appId": os.getenv("FIREBASE_APP_ID"),
        "authDomain": os.getenv("FIREBASE_AUTH_DOMAIN"),
    }
    return config if all(config.values()) else None


@router.get("/auth/config")
def config():
    return {
        "firebase": settings(),
        "emulator": bool(os.getenv("FIREBASE_AUTH_EMULATOR_HOST")),
        "persistent": bool(os.getenv("DATABASE_URL")),
    }


@lru_cache(maxsize=1)
def firebase_app(project: str):
    # A verificação de ID tokens usa os certificados públicos do Google.
    # Esta instância não tem permissões administrativas sobre as contas.
    return firebase_admin.initialize_app(
        AnonymousCredentials(), {"projectId": project, "httpTimeout": 10}, name="lirio"
    )


def require_uid(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    if not credentials:
        raise HTTPException(401, "Entre para acessar seus painéis.")
    conf = settings()
    if not conf:
        raise HTTPException(503, "A autenticação ainda não foi configurada.")
    try:
        claims = auth.verify_id_token(
            credentials.credentials, app=firebase_app(conf["projectId"])
        )
    except auth.CertificateFetchError as exc:
        raise HTTPException(503, "Tente validar a sessão novamente.") from exc
    except (ValueError, auth.InvalidIdTokenError) as exc:
        raise HTTPException(401, "Sua sessão expirou. Entre novamente.") from exc
    if claims.get("firebase", {}).get("sign_in_provider") not in {
        "password",
        "google.com",
    } or not claims.get("uid"):
        raise HTTPException(403, "Use uma conta de e-mail ou Google.")
    return claims["uid"]


User = Annotated[str, Depends(require_uid)]


def personal_database():
    if url := os.getenv("DATABASE_URL"):
        return PostgresBoards(url, os.getenv("DATABASE_TRANSPORT") == "neon_https")
    return None


def required_database():
    if database := personal_database():
        return database
    raise HTTPException(503, "O ambiente precisa de um banco para salvar sua conta.")


class PersonalProject(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=55)


class AppearancePatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    theme: Literal["emerald", "blue"] | None = None
    mode: Literal["light", "dark", "system"] | None = None
    collapsed: bool | None = None


@router.get("/account")
def read_account(uid: User):
    return required_database().read_account(uid)


@router.post("/account/projects")
def create_project(uid: User, project: PersonalProject):
    return {"name": required_database().create_project(uid, project.name)}


@router.patch("/account/preferences")
def update_preferences(uid: User, changes: AppearancePatch):
    if not changes.model_dump(exclude_none=True):
        raise HTTPException(422, "Escolha uma preferência de aparência.")
    return required_database().update_preferences(
        uid, changes.model_dump_json(exclude_none=True)
    )


class Widget(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: int
    title: str
    type: Literal["kpi", "bar", "line", "pie", "table"]
    metric: str
    op: str
    group: int
    filter: int


class Layout(BaseModel):
    title: str
    widgets: list[Widget] = Field(min_length=1)


class Source(BaseModel):
    columns: list[str] = Field(min_length=1, max_length=MAX_COLUMNS)
    types: list[dict]
    options: dict[str, list[int]]
    fields: dict
    count: int = Field(ge=1, le=MAX_ROWS)
    values: list[list[str | float | None] | None]

    @model_validator(mode="after")
    def aligned(self):
        if not len(self.columns) == len(self.types) == len(self.values):
            raise ValueError("Colunas inconsistentes.")
        for column in self.values:
            if column is not None and len(column) != self.count:
                raise ValueError("Quantidade de linhas inválida.")
        for key in ("metric", "period", "category"):
            if key not in self.options or any(
                i < 0 or i >= len(self.values) or self.values[i] is None
                for i in self.options[key]
            ):
                raise ValueError("Referência inválida.")
        return self


class Dashboard(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=300)
    project: str = Field(min_length=1, max_length=55)
    sheet: int = Field(ge=0)
    layout: Layout
    source: Source
    file: str | None = None


# Um único processo, sem gravação em disco. Os limites protegem a memória do
# protótipo e não representam cotas dos planos.
snapshots: dict[tuple[str, UUID], bytes] = {}
MAX_BOARD_BYTES = 20_000_000


@router.get("/dashboards")
async def list_dashboards(uid: User):
    if database := personal_database():
        return await run_in_threadpool(database.list, uid)
    items = [
        b'{"id":"' + str(key).encode() + b'","board":' + raw + b"}"
        for (owner, key), raw in snapshots.items()
        if owner == uid
    ]
    return Response(
        content=b"[" + b",".join(items) + b"]", media_type="application/json"
    )


@router.post("/dashboards")
async def create_dashboard(request: Request, uid: User):
    return await save_dashboard(request, uid, None)


@router.put("/dashboards/{board_id}")
async def update_dashboard(request: Request, uid: User, board_id: UUID):
    return await save_dashboard(request, uid, board_id)


async def save_dashboard(request: Request, uid: str, board_id: UUID | None):
    payload = bytearray()
    async for chunk in request.stream():
        if len(payload) + len(chunk) > MAX_BOARD_BYTES:
            raise HTTPException(413, "O painel ultrapassa o limite de 20 MB.")
        payload.extend(chunk)
    try:
        board = Dashboard.model_validate_json(payload)
        file = (
            base64.b64decode(board.file, validate=True)
            if board.file is not None
            else None
        )
        if file is not None and len(file) > 5_000_000:
            raise ValueError
        metrics = {"count", *map(str, board.source.options["metric"])}
        metrics.update(f"distinct-{i}" for i in board.source.options["category"])
        if (
            board.source.fields.get("mode") == "finance"
            and board.source.fields.get("expense", -1) in board.source.options["metric"]
        ):
            metrics.update({"profit", "margin"})
        groups = {
            -1,
            *board.source.options["category"],
            *board.source.options["period"],
        }
        for widget in board.layout.widgets:
            if (
                widget.metric not in metrics
                or widget.group not in groups
                or widget.filter not in groups
            ):
                raise ValueError
        raw = board.model_dump_json().encode()
    except ValueError as exc:
        raise HTTPException(422, "Confira a configuração do painel.") from exc
    if len(raw) > MAX_BOARD_BYTES:
        raise HTTPException(413, "O painel ultrapassa o limite de 20 MB.")
    if database := personal_database():
        key = await run_in_threadpool(database.save, uid, board_id, raw.decode())
        return {"id": key}
    if board_id is not None and (uid, board_id) not in snapshots:
        raise HTTPException(404, "Painel indisponível.")
    key = (uid, board_id or uuid4())
    delta = len(raw) - len(snapshots.get(key, b""))
    used = sum(len(value) for (owner, _), value in snapshots.items() if owner == uid)
    if (
        used + delta > 40_000_000
        or sum(map(len, snapshots.values())) + delta > 200_000_000
    ):
        raise HTTPException(507, "Espaço temporário insuficiente para salvar.")
    snapshots[key] = raw
    return {"id": key[1]}


@router.delete("/dashboards/{board_id}", status_code=204)
async def remove_dashboard(board_id: UUID, uid: User):
    if database := personal_database():
        await run_in_threadpool(database.delete, uid, board_id)
        return
    if snapshots.pop((uid, board_id), None) is None:
        raise HTTPException(404, "Painel indisponível.")
