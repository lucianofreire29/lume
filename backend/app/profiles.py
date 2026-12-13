"""Inferência determinística de colunas em tabelas com cabeçalho."""

import re
from decimal import Decimal

from .finance import MONTHS, InvalidSheet, cents, key, month_id

DATE_HINT = r"\b(data|date|mes|month|competencia|periodo|ano|referencia)\b"
ID_HINT = r"\b(id|codigo|cod|cpf|cnpj|telefone|celular|cep|matricula|sku|protocolo|documento|identificador|numero)\b"
SALES_TOTALS = "valor final|valor total"
EXPENSE = r"\b(despesas?|custos?|gastos?|saidas?|expense|cost)\b"
CURRENCY = r"\b(valor|preco|salario|frete|lucro|custos?|orcamento|remuneracao|faturamento|receitas?|despesas?|revenue|income|expense)\b"
AVERAGE = r"\b(taxa|media|medio|nota|tempo|duracao|dias|idade|prazo|preco|percentual|eficiencia|satisfacao|nps|salario|indice|unitario)\b"
NAMED_MONTHS = {key(m) for m in MONTHS} | {key(m[:3]) for m in MONTHS}

# O assunto orienta a escolha inicial. As opções continuam limitadas pelos valores.
PROFILES = [
    (
        "Chamados",
        r"chamados?|tickets?|protocolo|prioridade|suporte|sla",
        r"status|situacao|prioridade|equipe",
        "",
    ),
    (
        "Recursos humanos",
        r"colaboradores?|funcionarios?|matricula|admissao|salario|cargo|departamento",
        r"departamento|setor|cargo|equipe",
        "",
    ),
    (
        "Logística",
        r"entregas?|logistica|transportadora|rota|frete|remessa",
        r"status|situacao|transportadora|rota|destino",
        r"prazo|tempo|dias|frete|quantidade|entregas",
    ),
    (
        "Produção",
        r"producao|produzid[ao]s?|maquina|turno|defeitos?|refugo",
        r"maquina|linha|turno|produto",
        r"produzid[ao]s?|producao|quantidade|qtd|pecas",
    ),
    (
        "Estoque",
        r"estoque|sku|armazem|inventario|deposito|saldo|disponivel",
        r"categoria|produto|deposito|armazem|item",
        r"estoque atual|saldo|disponivel|quantidade|qtd|estoque",
    ),
    (
        "Indicadores",
        r"indicador|meta|realizado|desempenho|eficiencia|kpi|taxa|percentual|nps",
        r"indicador|equipe|setor|unidade",
        r"realizado|resultado|taxa|eficiencia|valor|nota",
    ),
    (
        "Vendas",
        r"vendas?|vendedor|produto|pedido|cliente|faturamento|valor final",
        r"loja|filial|produto|vendedor|categoria|cliente|regiao",
        SALES_TOTALS + "|faturamento|receita|total|vendas|valor|quantidade",
    ),
]


def number(value, *, excel=False):
    text = re.sub(r"\s+", "", value.replace("R$", "").removesuffix("%"))
    if not excel and re.fullmatch(r"[+-]?\d{1,3}(\.\d{3})+(,\d+)?", text):
        text = text.replace(".", "")
    if not re.fullmatch(r"[+-]?\d{1,15}([.,]\d{1,10})?", text):
        raise InvalidSheet("Valor numérico inválido.")
    return Decimal(text.replace(",", "."))


def as_period(value, header):
    text = key(value)
    if text.isdigit() and not re.search(DATE_HINT, header):
        raise InvalidSheet("Número sem indicação de período.")
    if text not in NAMED_MONTHS and not re.search(r"\d", text):
        raise InvalidSheet("Período inválido.")
    return month_id(text)


def detect(header, series, excel):
    items = [v for v in series.unique() if v]
    missing = int((series == "").sum())
    result = {"type": "empty", "missing": missing, "distinct": len(items)}
    if not items:
        return result
    if (
        re.search(ID_HINT, header)
        or header in ("pedido", "chamado", "ticket")
        and items[0].isdigit()
    ):
        return dict(result, type="id")
    if re.search(DATE_HINT, header) and all(
        re.fullmatch(r"(19|20|21)[0-9]{2}", v) for v in items
    ):
        return dict(result, type="text")
    first = items[0]
    if (
        re.search(DATE_HINT, header)
        or key(first).rstrip(".") in NAMED_MONTHS
        or re.search(r"\d[/-]\d|[a-zA-Z] +\d{4}", first)
    ):
        try:
            periods = [as_period(value, header) for value in items]
            if len({p.startswith("0000") for p in periods}) == 1:
                return dict(result, type="date")
        except InvalidSheet:
            pass
    try:
        values = [number(v, excel=excel) for v in items]
    except InvalidSheet:
        return dict(result, type="text")
    if any(v.endswith("%") for v in items) or "%" in header:
        kind = "percent"
    elif re.search(CURRENCY, header) or any("R$" in v for v in items):
        kind = "money"
    else:
        kind = "number"
    return dict(result, type=kind, negative=min(values) < 0)


def suggest(frame, sheets):
    names = [re.sub(r"[^a-z0-9%]+", " ", key(c)).strip() for c in frame.columns]
    info = [
        detect(name, frame.iloc[:, i], bool(sheets)) for i, name in enumerate(names)
    ]
    dates = [i for i, v in enumerate(info) if v["type"] == "date" and not v["missing"]]
    numbers = [
        i for i, v in enumerate(info) if v["type"] in ("number", "money", "percent")
    ]
    groups = [i for i, v in enumerate(info) if v["type"] in ("text", "id")]
    # Deixe os códigos individuais disponíveis para ajuste manual. Apenas
    # sugira identificadores de lojas ou filiais com registros recorrentes.
    suggested_groups = [
        i
        for i in groups
        if info[i]["type"] == "text"
        or (
            re.fullmatch(r"(?:id|cod|codigo) (?:da )?(?:loja|filial)", names[i])
            and info[i]["distinct"] < len(frame) - info[i]["missing"]
        )
    ]
    finance = []
    for i in numbers:
        if info[i]["type"] != "money" and re.search(
            r"\b(quantidade|qtd|estoque|defeitos|pecas|produzid[ao]s?|unidades|prazo|taxa|dias|horas|idade|nota|pontuacao|duracao|volume|tempo|peso|distancia)\b",
            names[i],
        ):
            continue
        if info[i]["type"] == "percent" or info[i]["missing"] or info[i]["negative"]:
            continue
        try:
            for value in frame.iloc[:, i].unique():
                cents(value)
            finance.append(i)
        except InvalidSheet:
            continue

    def pick(options, pattern, default=-1):
        for term in pattern.split("|"):
            for i in options:
                if term and re.search(r"\b(?:" + term + r")\b", names[i]):
                    return i
        return default

    period = pick(
        dates,
        "mes|competencia|data da venda|data de abertura|data",
        dates[0] if dates else -1,
    )
    income = pick(
        [
            i
            for i in finance
            if not re.search(EXPENSE, names[i])
            and not re.search(
                r"\b(qtd|quantidade|unidades|volume|preco|custo|numero)\b", names[i]
            )
        ],
        SALES_TOTALS + "|faturamento|receitas?|vendas?|income|revenue|sales|entradas?",
    )
    expense = next(
        (i for i in finance if re.search(EXPENSE, names[i]) and i != income), -1
    )
    if income < 0 and expense >= 0:
        income = pick(
            [i for i in finance if not re.search(EXPENSE, names[i])],
            SALES_TOTALS + "|valor",
        )
    for i in numbers:
        info[i]["operation"] = (
            "mean"
            if info[i]["type"] == "percent" or re.search(AVERAGE, names[i])
            else "sum"
        )

    def preset(title, group_hint="", measure_hint=""):
        category = pick(
            suggested_groups,
            group_hint + "|categoria|grupo|status|tipo|regiao|cidade|setor",
            min(
                suggested_groups,
                key=lambda i: (
                    info[i]["distinct"] if info[i]["distinct"] > 1 else len(frame) + 1
                ),
                default=-1,
            ),
        )
        metric = pick(numbers, measure_hint, numbers[0] if numbers else -1)
        if title in ("Recursos humanos", "Chamados"):
            metric = -1
        return {
            "profile": title,
            "period": period,
            "category": category,
            "income": income,
            "expense": expense,
            "metric": metric,
            "operation": info[metric]["operation"] if metric >= 0 else "count",
            "mode": "finance" if title == "Financeiro" else "general",
        }

    profile = "Análise geral"
    presets = {profile: preset(profile)}
    for title, clue, dimension, measure in PROFILES:
        presets[title] = preset(title, dimension, measure)
        if profile == "Análise geral" and any(
            re.search(r"\b(?:" + clue + r")\b", name) for name in names
        ):
            profile = title

    if period >= 0 and finance:
        default_income = (
            income if income >= 0 else next((i for i in finance if i != expense), -1)
        )
        if default_income >= 0:
            presets["Financeiro"] = preset(
                "Financeiro", "categoria|produto|setor|grupo|segmento|category"
            )
            presets["Financeiro"]["income"] = default_income
        if income >= 0 and expense >= 0:
            profile = "Financeiro"
    fields = presets[profile]
    return {
        "columns": list(frame.columns),
        "types": info,
        "fields": fields,
        "presets": presets,
        "profile": profile,
        "options": {
            "period": dates,
            "category": groups,
            "metric": numbers,
            "income": finance,
            "expense": finance,
        },
        "sheets": sheets,
        "count": len(frame),
        "sample": frame.head(3).values.tolist(),
    }


def general(frame, preview, period, category, metric, operation, profile=None):
    if not profile:
        profile = (
            preview["profile"]
            if preview["profile"] != "Financeiro"
            else "Análise geral"
        )
    if profile not in preview["presets"] or profile == "Financeiro":
        raise InvalidSheet("Selecione um tipo de análise válido.")
    options = preview["options"]
    for field, i in [("period", period), ("category", category), ("metric", metric)]:
        if i != -1 and i not in options[field]:
            raise InvalidSheet("A coluna não é compatível com a análise.")
    if operation not in ("count", "sum", "mean") or (operation == "count") != (
        metric == -1
    ):
        raise InvalidSheet("Escolha uma operação compatível com o indicador.")
    columns = preview["columns"]
    kind = preview["types"][metric]["type"] if metric >= 0 else "count"
    rows = []
    header = key(columns[period]).replace("_", " ") if period >= 0 else ""
    for idx, row in enumerate(frame.itertuples(index=False, name=None), 2):
        value = 1
        if metric >= 0:
            value = (
                number(row[metric], excel=bool(preview["sheets"]))
                if row[metric]
                else None
            )
        rows.append(
            {
                "line": idx,
                "period": as_period(row[period], header) if period >= 0 else "",
                "category": (row[category] or "Sem informação")
                if category >= 0
                else "",
                "value": float(value) if value is not None else None,
            }
        )
    rows.sort(key=lambda r: r["period"])
    return {
        "mode": "general",
        "profile": profile,
        "rows": rows,
        "count": len(rows),
        "metric": columns[metric] if metric >= 0 else "Registros",
        "kind": kind,
        "operation": operation,
        "group": columns[category] if category >= 0 else None,
        "date": columns[period] if period >= 0 else None,
    }
