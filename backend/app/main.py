from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from .finance import InvalidSheet, analyze, example, preview, read_table

app = FastAPI(title="Lirio", version="0.1.0")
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
):
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 5_000_000:
            raise HTTPException(413, "Escolha um arquivo de até 5 MB.")
        data.extend(chunk)

    try:
        frame, sheets = await run_in_threadpool(read_table, data, kind, sheet)
        if period is None:
            return preview(frame, sheets)
        return await run_in_threadpool(
            analyze, frame, period, income, expense, category
        )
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
