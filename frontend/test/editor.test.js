import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculate,
  defaultWidget,
  filterRows,
  history,
  measures,
  moveWidget,
  pieSeries,
  suggested,
  widgetTitle,
} from '../src/editor.js'

const source = {
  count: 4,
  columns: ['Mês', 'ID Loja', 'Vendas', 'Despesas', 'Quantidade'],
  types: [
    { type: 'date' },
    { type: 'id' },
    { type: 'money', operation: 'sum' },
    { type: 'money', operation: 'sum' },
    { type: 'number', operation: 'sum' },
  ],
  options: { period: [0], category: [1], metric: [2, 3, 4] },
  values: [
    ['2025-02', '2025-01', '2025-01', '2025-03'],
    ['001', '002', '001', '003'],
    [10.1, 50.2, 39.7, 0],
    [2.5, 25, 12.5, 0],
    [0, null, 6, 3],
  ],
  fields: { mode: 'finance', period: 0, category: 1, income: 2, expense: 3 },
}
const all = filterRows(source, {})
const card = defaultWidget(source, 'kpi', 1)
function value(w, rows = all) {
  return calculate(source, { ...card, ...w }, rows)[0]?.value
}

test('modelo financeiro soma em centavos e calcula margem pelos totais', () => {
  const layout = suggested(source)
  assert.deepEqual(
    layout.slice(0, 4).map((w) => value(w)),
    [100, 40, 60, 60],
  )
  assert.equal(value(layout[3], [3]), null)
  assert.equal(value(layout[3], [0, 2]), (100 * 3480) / 4980)
  assert.equal(value({ ...card, metric: 'profit', op: 'max' }), 27.2)
  assert.deepEqual(
    calculate(source, layout[4], all).map((p) => p.name),
    ['Jan 2025', 'Fev 2025', 'Mar 2025'],
  )
})

test('filtros de componente se combinam com os da visualização sem alterar a base', () => {
  const rows = filterRows(source, { 0: '2025-01' })
  const filtered = { filter: 1, value: '001' }
  assert.equal(value(filtered, rows), 39.7)
  assert.equal(value({}, rows), 89.9)
  assert.equal(value(filtered), 49.8)
  assert.equal(value(filtered, [1]), undefined)
  assert.equal(value({}), 100)
})

test('indicadores distinguem linhas e lojas e respeitam zeros e campos vazios', () => {
  assert.equal(value({ metric: 'count', op: 'count' }), 4)
  assert.equal(value({ metric: 'distinct-1', op: 'distinct' }), 3)
  assert.equal(
    measures(source).some((m) => m.key === '1'),
    false,
  )
  for (const [op, expected] of Object.entries({ sum: 9, mean: 3, min: 0, max: 6 })) {
    assert.equal(value({ metric: '4', op }), expected)
  }
  const bars = defaultWidget(source, 'bar', 2)
  assert.deepEqual(
    calculate(source, bars, all).map((p) => [p.name, p.value]),
    [
      ['002', 50.2],
      ['001', 49.8],
      ['003', 0],
    ],
  )
  assert.equal(widgetTitle(source, { ...bars, title: 'Minhas vendas' }), 'Minhas vendas')
})

test('modelo sem datas nem valores faz a contagem por grupo', () => {
  const table = {
    ...source,
    fields: { mode: 'general', category: 1, metric: -1, period: -1, operation: 'count' },
    options: { period: [], category: [1], metric: [] },
  }
  const model = suggested(table)
  assert.deepEqual(
    model.map((w) => w.type),
    ['kpi', 'kpi', 'bar', 'table'],
  )
  assert.equal(calculate(table, model[0], all)[0].value, 4)
  assert.equal(calculate(table, model[1], all)[0].value, 3)
  assert.equal(calculate(table, model[2], all)[0].value, 2)
})

test('pizza preserva o total ao reunir grupos e não soma médias', () => {
  const groups = Array.from({ length: 8 }, (_, i) => ({ key: i, name: String(i), value: 8 - i }))
  const points = pieSeries(groups, 'sum')
  assert.equal(points.length, 6)
  assert.equal(
    points.reduce((s, p) => s + p.value, 0),
    36,
  )
  assert.equal(groups.length, 8)
  assert.equal(pieSeries(groups, 'mean'), null)
})
test('movimentar, desfazer e refazer mantêm o original e descartam o futuro após nova edição', () => {
  const first = { title: 'Painel', widgets: [1, 2, 3] }
  const next = { ...first, widgets: moveWidget(first.widgets, 0, 2) }
  const after = history({ past: [], future: [], current: first }, next)
  assert.deepEqual(after.current.widgets, [2, 3, 1])
  const undone = history(after, 'undo')
  assert.deepEqual(undone.current.widgets, [1, 2, 3])
  assert.equal(history(undone, 'redo').current, next)
  const renamed = history(undone, { ...first, title: 'Novo' })
  assert.equal(history(renamed, 'redo'), renamed)
  assert.equal(moveWidget(first.widgets, -1, 2), first.widgets)
})
