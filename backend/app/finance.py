"""Leitura temporária de resumos financeiros em formato brasileiro."""

import csv
import re
from datetime import date, datetime
from decimal import Decimal
from io import BytesIO, StringIO
from unicodedata import normalize
from zipfile import ZipFile

import pandas as pd
from openpyxl import Workbook, load_workbook


class InvalidSheet(ValueError):
    pass


MONTHS = [
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
]
MAX_ROWS = 10000
MAX_COLUMNS = 80


def key(value):
    return (
        normalize("NFKD", str(value).lower()).encode("ascii", "ignore").decode().strip()
    )


def example():
    book = Workbook()
    sheet = book.active
    sheet.title = "Vendas"
    sheet.append(["Data", "Categoria", "Faturamento", "Despesas"])
    sales = [20000, 30000, 24000, 34000, 30000, 42000]
    costs = [12000, 18000, 14000, 20000, 18000, 26000]
    sectors = ["Eletrônicos", "Vestuário", "Casa", "Outros"]
    for month, (income, expense) in enumerate(zip(sales, costs), 1):
        for i, sector in enumerate(sectors):
            share = 4 - i
            sheet.append(
                [
                    date(2025, month, 1),
                    sector,
                    income * share // 10,
                    expense * share // 10,
                ]
            )
    output = BytesIO()
    book.save(output)
    return output.getvalue()


def clean(value):
    if isinstance(value, datetime):
        return value.date().isoformat()
    return str(value).strip() if value is not None else ""


def collect(iterator):
    rows = []
    for i, row in enumerate(iterator):
        if i > MAX_ROWS or len(row) > MAX_COLUMNS:
            raise InvalidSheet("Use no máximo 10 mil linhas de dados e 80 colunas.")
        cells = [clean(value) for value in row]
        if any(len(cell) > 1000 for cell in cells):
            raise InvalidSheet("Cada célula deve ter até 1.000 caracteres.")
        if any(cells):
            rows.append(cells)
    if len(rows) < 2:
        raise InvalidSheet("Inclua cabeçalhos e pelo menos uma linha de dados.")
    headers = rows[0]
    if not all(headers) or len(set(headers)) != len(headers):
        raise InvalidSheet("Preencha os títulos das colunas com nomes diferentes.")
    if any(len(row) > len(headers) for row in rows):
        raise InvalidSheet(
            "Há mais valores que colunas. Confira os separadores do CSV."
        )
    return pd.DataFrame(rows[1:], columns=headers).fillna("")


def read_table(data, kind, sheet):
    if kind == "csv":
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = data.decode("cp1252")
        if not text.strip() or "\0" in text:
            raise InvalidSheet("Use um arquivo CSV de texto.")
        header = text.strip().splitlines()[0]
        separator = max([";", ",", "\t"], key=header.count)
        return collect(csv.reader(StringIO(text), delimiter=separator, strict=True)), []
    if kind != "xlsx":
        raise InvalidSheet("Escolha uma planilha .xlsx ou .csv.")
    with ZipFile(BytesIO(data)) as archive:
        if (
            len(archive.infolist()) > 500
            or sum(f.file_size for f in archive.infolist()) > 25_000_000
        ):
            raise InvalidSheet("O Excel excede o limite de 25 MB descompactados.")
    book = load_workbook(
        BytesIO(data), read_only=True, data_only=True, keep_links=False
    )
    try:
        if not 0 <= sheet < len(book.worksheets):
            raise InvalidSheet("Selecione uma aba válida.")
        tab = book.worksheets[sheet]
        if (tab.max_column or 0) > MAX_COLUMNS or (tab.max_row or 0) > MAX_ROWS + 1:
            raise InvalidSheet("Use no máximo 10 mil linhas de dados e 80 colunas.")
        return collect(tab.values), [s.title for s in book.worksheets]
    finally:
        book.close()


def preview(frame, sheets):
    patterns = {
        "period": r"data|mes|periodo|competencia|date|month",
        "income": r"faturamento|receita|venda|entrada|valor|income|revenue",
        "expense": r"despesa|custo|gasto|saida|expense|cost",
        "category": r"categoria|produto|setor|grupo|segmento|category",
    }
    columns = list(frame.columns)
    fields = {
        field: next(
            (i for i, name in enumerate(columns) if re.search(pattern, key(name))), -1
        )
        for field, pattern in patterns.items()
    }
    return {
        "columns": columns,
        "fields": fields,
        "sheets": sheets,
        "count": len(frame),
        "sample": frame.head(3).values.tolist(),
    }


def cents(text):
    value = re.sub(r"\s+", "", text.replace("R$", ""))
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?", value):
        value = value.replace(".", "")
    if not re.fullmatch(r"\d{1,10}(?:[.,]\d{1,2})?", value):
        raise InvalidSheet("Use valores positivos em reais, como 1.234,56.")
    return int(Decimal(value.replace(",", ".")) * 100)


def month_id(text):
    val = key(text).rstrip(".")
    for i, month in enumerate(MONTHS, 1):
        match = re.fullmatch(f"(?:{key(month)}|{month[:3]})[ ./-]*([0-9]{{4}})?", val)
        if match:
            return f"{match[1] or '0000'}-{i:02}"
    if re.fullmatch(r"0?[1-9]|1[0-2]", val):
        return f"0000-{int(val):02}"
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%Y-%m", "%m/%Y"):
        try:
            return datetime.strptime(val, fmt).strftime("%Y-%m")
        except ValueError:
            pass
    raise InvalidSheet("Informe o mês ou uma data como 31/01/2025.")


def analyze(frame, period, income, expense=-1, category=-1):
    indexes = [x for x in (period, income, expense, category) if x != -1]
    if (
        min(period, income) < 0
        or len(set(indexes)) != len(indexes)
        or any(x < 0 or x >= len(frame.columns) for x in indexes)
    ):
        raise InvalidSheet(
            "Escolha colunas distintas para período, faturamento e campos opcionais."
        )
    records = []
    for i, row in enumerate(frame.itertuples(index=False, name=None), 2):

        def parse(index, converter, row=row, i=i):
            try:
                return converter(row[index])
            except InvalidSheet as exc:
                raise InvalidSheet(
                    f"Linha {i}, coluna {frame.columns[index]} — {exc}"
                ) from exc

        records.append(
            (
                parse(period, month_id),
                row[category] if category >= 0 else "",
                parse(income, cents),
                parse(expense, cents) if expense >= 0 else 0,
            )
        )
    table = pd.DataFrame(records, columns=["period", "category", "income", "expense"])
    if table.period.str.startswith("0000").nunique() > 1:
        raise InvalidSheet("Use meses todos com ano ou todos sem ano.")
    if table[["income", "expense"]].sum().max() > 2**52:
        raise InvalidSheet("O total é grande demais para exibir com precisão.")
    table["category"] = table.category.replace("", "Sem categoria")
    grouped = table.groupby(["period", "category"], as_index=False).sum()
    grouped["profit"] = grouped.income - grouped.expense
    if expense < 0:
        grouped = grouped.drop(columns=["expense", "profit"])
    return {
        "rows": grouped.to_dict("records"),
        "count": len(frame),
        "hasExpenses": expense >= 0,
        "hasCategory": category >= 0,
    }
