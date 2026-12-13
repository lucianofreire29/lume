export const months = 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ')
export function monthLabel(id, year = true) {
  const [y, m] = id.split('-')
  return months[Number(m) - 1] + (year && y !== '0000' ? ' ' + y : '')
}
export function rangeText(from, to) {
  if (from === to) return monthLabel(from)
  return monthLabel(from, from.slice(0, 4) !== to.slice(0, 4)) + ' – ' + monthLabel(to)
}
export function money(cents) {
  return cents == null
    ? '—'
    : (cents / 100).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: cents % 100 ? 2 : 0,
      })
}
export const percentage = (value) =>
  value == null ? '—' : value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
export const unique = (rows, key) => [...new Set(rows.map((row) => row[key]))]
function totals(rows, costs) {
  const sum = (field) => rows.reduce((total, row) => total + row[field], 0)
  const income = sum('income')
  const profit = costs ? sum('profit') : null
  return {
    income,
    expense: costs ? sum('expense') : null,
    profit,
    margin: costs && income ? (profit / income) * 100 : null,
  }
}
export function summary(data, from, to, categories) {
  const filtered = data.rows.filter(
    (row) =>
      row.period >= from &&
      row.period <= to &&
      (!categories.length || categories.includes(row.category)),
  )
  const monthly = new Map(),
    breakdown = new Map()
  for (const row of filtered) {
    if (!monthly.has(row.period)) monthly.set(row.period, [])
    monthly.get(row.period).push(row)
    breakdown.set(row.category, (breakdown.get(row.category) || 0) + row.income)
  }
  const series = Array.from(monthly, ([period, rows]) => ({
    period,
    ...totals(rows, data.hasExpenses),
  }))
  const slices = Array.from(breakdown, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value,
  )
  return { filtered, series, slices, total: totals(filtered, data.hasExpenses) }
}
export async function api(url, options) {
  const response = await fetch(url, options)
  const result = await response.json()
  if (!response.ok)
    throw Error(typeof result.detail === 'string' ? result.detail : 'Confira a seleção de colunas.')
  return result
}

export function summarizeTable(board, from, to, categories) {
  const active = new Set(categories)
  const filtered = board.rows.filter(
    (r) =>
      (!board.date || (r.period >= from && r.period <= to)) &&
      (!active.size || active.has(r.category)),
  )
  const actual = filtered.filter((r) => r.value != null)
  const groups = new Map(),
    periods = new Map()
  function accumulate(map, key, row) {
    const item = map.get(key) || { name: key, total: 0, count: 0 }
    item.count++
    item.total += row.value
    map.set(key, item)
  }
  for (const row of actual) {
    if (board.group) accumulate(groups, row.category, row)
    if (board.date) accumulate(periods, row.period, row)
  }
  const score = (total, count) => (board.operation === 'mean' ? total / count : total)
  const aggregate = (map) =>
    Array.from(map.values(), (item) => ({ ...item, value: score(item.total, item.count) }))
  const rank = aggregate(groups).sort((a, b) => b.value - a.value)
  const monthly = aggregate(periods).map((item) => ({ ...item, name: monthLabel(item.name) }))
  const series = board.date
    ? monthly
    : board.group
      ? rank
      : actual.map((r) => ({ name: 'Linha ' + r.line, value: r.value, count: 1 }))
  const values = actual.map((r) => r.value)
  const total = values.reduce((a, b) => a + b, 0)
  return {
    filtered,
    series,
    rank,
    monthly,
    actual: actual.length,
    score: score(total, actual.length),
    mean: total / actual.length,
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

export function formatMetric(value, kind) {
  if (value == null || !Number.isFinite(value)) return '—'
  if (kind === 'money') return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  return (
    value.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + (kind === 'percent' ? '%' : '')
  )
}
