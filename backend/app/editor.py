"""Colunas alinhadas por linha para o editor de dashboards da sessão."""

from .finance import key
from .profiles import as_period, number


def editor_source(frame, metadata):
    options = metadata["options"]
    values = []
    for index, name in enumerate(metadata["columns"]):
        column = frame.iloc[:, index].tolist()
        if index in options["period"]:
            header = key(name).replace("_", " ")
            values.append([as_period(value, header) for value in column])
        elif index in options["metric"]:
            excel = bool(metadata["sheets"])
            values.append(
                [
                    float(number(value, excel=excel)) if value else None
                    for value in column
                ]
            )
        elif index in options["category"]:
            values.append(column)
        else:
            values.append(None)
    return {
        "columns": metadata["columns"],
        "types": metadata["types"],
        "options": options,
        "fields": metadata["fields"],
        "count": len(frame),
        "values": values,
    }
