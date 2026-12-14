import { monthLabel } from './data.js'

export const operations = {
  sum: 'Soma',
  mean: 'Média',
  min: 'Mínimo',
  max: 'Máximo',
  count: 'Contagem',
  distinct: 'Contagem distinta',
  margin: 'Margem de lucro',
}
export const colors = ['#00aa76', '#3478ed', '#9666e5', '#ea8a26', '#df5574', '#149cb7']
export const types = {
  kpi: 'Indicador',
  bar: 'Barras',
  line: 'Linhas',
  pie: 'Pizza',
  table: 'Tabela',
}
export function dimensions(source) {
  return [...source.options.period, ...source.options.category]
}
export function measures(s) {
  const list = [{ key: 'count', name: 'Registros', kind: 'count', op: 'count' }]
  for (const i of s.options.metric) {
    list.push({
      key: String(i),
      name: s.columns[i],
      kind: s.types[i].type,
      op: s.types[i].operation,
    })
  }
  if (s.fields.mode === 'finance' && s.fields.expense >= 0) {
    list.push(
      { key: 'profit', name: 'Lucro', kind: 'money', op: 'sum' },
      { key: 'margin', name: 'Margem de lucro', kind: 'percent', op: 'margin' },
    )
  }
  for (const i of s.options.category) {
    list.push({
      key: 'distinct-' + i,
      name: 'Valores únicos de ' + s.columns[i],
      kind: 'count',
      op: 'distinct',
      field: i,
    })
  }
  return list
}
export function measure(s, w) {
  return measures(s).find((m) => m.key === w.metric)
}
export function defaultWidget(s, type, id) {
  const f = s.fields
  const metric = f.mode === 'finance' ? f.income : f.metric
  const group =
    type === 'line' && f.period >= 0
      ? f.period
      : f.category >= 0
        ? f.category
        : (dimensions(s)[0] ?? -1)
  const kpi = type === 'kpi'
  return {
    id,
    type,
    title: '',
    color: colors[0],
    metric: metric < 0 ? 'count' : String(metric),
    op: metric < 0 ? 'count' : f.mode === 'finance' ? 'sum' : f.operation,
    group,
    width: kpi ? 1 : 2,
    height: kpi ? 1 : 2,
    filter: -1,
    value: null,
  }
}
export function widgetTitle(s, w) {
  if (w.title.trim()) return w.title.trim()
  const m = measure(s, w)
  const value = ['mean', 'min', 'max'].includes(w.op) ? operations[w.op] + ' de ' + m.name : m.name
  return w.type === 'kpi' || w.group < 0 ? value : value + ' por ' + s.columns[w.group]
}
export function suggested(s) {
  const f = s.fields
  const widgets = []
  function add(type, overrides = {}) {
    const id = widgets.length + 1
    widgets.push({
      ...defaultWidget(s, type, id),
      color: colors[(id - 1) % colors.length],
      ...overrides,
    })
  }
  const financial = f.mode === 'finance' && f.expense >= 0
  if (financial) {
    add('kpi')
    add('kpi', { metric: String(f.expense) })
    add('kpi', { metric: 'profit' })
    add('kpi', { metric: 'margin', op: 'margin' })
  } else {
    const cards = [{}]
    if (defaultWidget(s, 'kpi', 0).metric !== 'count') cards.push({ metric: 'count', op: 'count' })
    if (f.category >= 0)
      cards.push({
        metric: 'distinct-' + f.category,
        op: 'distinct',
        title: 'Grupos em ' + s.columns[f.category],
      })
    if (cards.length === 3) cards[0].width = 2
    else cards.forEach((c) => (c.width = 4 / cards.length))
    cards.forEach((c) => add('kpi', c))
  }
  if (f.period >= 0)
    add('line', { group: f.period, width: f.category >= 0 ? 2 : 4, color: colors[0] })
  if (f.category >= 0) {
    add('bar', { group: f.category, color: colors[1] })
    if (f.period < 0) add('table', { group: f.category, color: colors[0] })
  }
  if (f.period < 0 && f.category < 0 && s.options.metric.length) add('bar', { group: -1, width: 4 })
  return widgets
}
export function moveWidget(items, from, to) {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items
  const copy = items.slice()
  copy.splice(to, 0, copy.splice(from, 1)[0])
  return copy
}
export function dimensionLabel(s, i, value) {
  if (!value) return 'Sem informação'
  return s.types[i].type === 'date' ? monthLabel(value) : value
}
export function choicesFor(s, i) {
  return [...new Set(s.values[i])].sort()
}
export function filterRows(s, filters) {
  const active = Object.entries(filters).filter(([, v]) => v != null)
  return Array.from({ length: s.count }, (_, i) => i).filter((i) =>
    active.every(([key, val]) => s.values[key][i] === val),
  )
}
// Uma passagem pelas linhas mantém as médias e margens ponderadas por grupo.
export function calculate(s, w, rows) {
  const m = measure(s, w)
  const buckets = new Map()
  const { income, expense } = s.fields
  const kpi = w.type === 'kpi'
  const cents = m.kind === 'money' || w.op === 'margin'
  const byDate = w.group >= 0 && s.types[w.group].type === 'date'
  for (const i of rows) {
    if (w.filter >= 0 && w.value !== null && s.values[w.filter][i] !== w.value) continue
    const key = kpi ? '' : w.group >= 0 ? s.values[w.group][i] : i
    let value
    if (w.op === 'count') value = 1
    else if (w.op === 'distinct') value = s.values[m.field][i] || null
    else if (w.metric === 'profit' || w.metric === 'margin')
      value = Math.round(s.values[income][i] * 100) - Math.round(s.values[expense][i] * 100)
    else {
      value = s.values[w.metric][i]
      if (cents && value != null) value = Math.round(value * 100)
    }
    if (value == null) continue
    if (!buckets.has(key))
      buckets.set(key, {
        total: 0,
        base: 0,
        n: 0,
        extreme: value,
        distinct: w.op === 'distinct' ? new Set() : null,
      })
    const b = buckets.get(key)
    b.n++
    if (b.distinct) b.distinct.add(value)
    else {
      b.total += value
      if (w.op === 'margin') b.base += Math.round(s.values[income][i] * 100)
      if (w.op === 'min') b.extreme = Math.min(b.extreme, value)
      if (w.op === 'max') b.extreme = Math.max(b.extreme, value)
    }
  }
  const result = Array.from(buckets, ([key, b]) => {
    let value = b.total
    if (w.op === 'mean') value = b.total / b.n
    if (w.op === 'margin') value = b.base ? (100 * b.total) / b.base : null
    if (w.op === 'distinct') value = b.distinct.size
    if (w.op === 'min' || w.op === 'max') value = b.extreme
    if (m.kind === 'money') value /= 100
    const name = kpi ? m.name : w.group < 0 ? 'Linha ' + (key + 2) : dimensionLabel(s, w.group, key)
    return { name, key, value, n: b.n }
  })
  if (!kpi && w.group >= 0)
    result.sort((a, b) =>
      byDate ? a.key.localeCompare(b.key) : (b.value ?? -Infinity) - (a.value ?? -Infinity),
    )
  return result
}
export function history(state, action) {
  const { past, current, future } = state
  if (action === 'undo')
    return past.length
      ? { past: past.slice(0, -1), current: past.at(-1), future: [current, ...future] }
      : state
  if (action === 'redo')
    return future.length
      ? { past: [...past, current], current: future[0], future: future.slice(1) }
      : state
  return { past: [...past.slice(-49), current], current: action, future: [] }
}

// Uma pizza deve incluir o total do recorte, mesmo com muitas categorias.
export function pieSeries(data, op) {
  if (data.length <= 6) return data
  if (!['sum', 'count'].includes(op)) return null
  const rest = data.slice(5)
  return [
    ...data.slice(0, 5),
    {
      name: 'Demais (' + rest.length + ')',
      key: null,
      value: rest.reduce((sum, item) => sum + item.value, 0),
    },
  ]
}
