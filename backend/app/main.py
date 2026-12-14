from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from .accounts import router as accounts
from .editor import editor_source
from .finance import InvalidSheet, analyze, example, read_table
from .profiles import general, suggest

app = FastAPI(title="Lirio", version="0.1.0")
app.include_router(accounts)
SAMPLE = example()


@app.middleware("http")
async def privacy(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/example.xlsx")
def download():
    return Response(
        SAMPLE,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="vendas_2025.xlsx"'},
    )


@app.get("/api/example")
def demo():
    return analyze(read_table(SAMPLE, "xlsx", 0)[0], 0, 2, 3, 1)


@app.post("/api/import/{kind}")
async def upload(
    kind: str,
    request: Request,
    sheet: int = 0,
    period: int | None = None,
    income: int = -1,
    expense: int = -1,
    category: int = -1,
    mode: str = "finance",
    metric: int = -1,
    operation: str = "count",
    profile: str | None = None,
):
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 5_000_000:
            raise HTTPException(413, "Escolha um arquivo de até 5 MB.")
        data.extend(chunk)

    try:
        frame, sheets = await run_in_threadpool(read_table, data, kind, sheet)
        metadata = await run_in_threadpool(suggest, frame, sheets)
        if mode == "editor":
            return await run_in_threadpool(editor_source, frame, metadata)
        if period is None:
            return metadata
        if mode == "general":
            return await run_in_threadpool(
                general, frame, metadata, period, category, metric, operation, profile
            )
        if mode != "finance":
            raise InvalidSheet("Tipo de análise desconhecido.")
        if period not in metadata["options"]["period"] or (
            category != -1 and category not in metadata["options"]["category"]
        ):
            raise InvalidSheet(
                "Confira a data e use texto ou um identificador para agrupar."
            )
        result = await run_in_threadpool(
            analyze, frame, period, income, expense, category
        )
        if income not in metadata["options"]["income"] or (
            expense != -1 and expense not in metadata["options"]["expense"]
        ):
            raise InvalidSheet("Selecione colunas compatíveis com valores financeiros.")
        return result
    except InvalidSheet as exc:
        raise HTTPException(422, str(exc)) from exc
    except Exception as exc:
        # Mensagens internas dos leitores podem conter informações da planilha.
        raise HTTPException(
            422, "Não foi possível ler o arquivo. Confira o formato e a aba."
        ) from exc


dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
