import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summary, rangeText, summarizeTable, formatMetric } from '../src/data.js'

test('filtra por mês e categoria e calcula a margem ponderada', () => {
  const data = {
    hasExpenses: true,
    rows: [
      { period: '2025-01', category: 'A', income: 100, expense: 50, profit: 50 },
      { period: '2025-02', category: 'B', income: 300, expense: 50, profit: 250 },
    ],
  }
  assert.equal(summary(data, '2025-01', '2025-02', []).total.margin, 75)
  assert.equal(summary(data, '2025-01', '2025-02', ['A']).total.profit, 50)
  assert.equal(summary(data, '2025-02', '2025-02', []).slices[0].value, 300)
  assert.equal(summary(data, '2025-02', '2025-02', ['A']).series.length, 0)
})
test('intervalo exibe os anos quando atravessa dezembro', () => {
  assert.equal(rangeText('2024-12', '2025-01'), 'Dez 2024 – Jan 2025')
})

test('média usa os registros com valor e preserva zeros ao filtrar', () => {
  const board = {
    date: 'Mês',
    group: 'Setor',
    operation: 'mean',
    rows: [
      { period: '2025-01', category: 'A', value: 0 },
      { period: '2025-01', category: 'A', value: 30 },
      { period: '2025-02', category: 'B', value: 90 },
      { period: '2025-02', category: 'B', value: null },
    ],
  }
  const result = summarizeTable(board, '2025-01', '2025-02', [])
  assert.equal(result.actual, 3)
  assert.equal(result.score, 40)
  assert.deepEqual(
    result.series.map((p) => p.value),
    [15, 90],
  )
  assert.equal(summarizeTable(board, '2025-01', '2025-02', ['A']).score, 15)
  assert.equal(summarizeTable(board, '2025-02', '2025-02', ['A']).series.length, 0)
  assert.equal(formatMetric(87.3, 'percent'), '87,3%')
})
test('registros sem data são agrupados e podem ser filtrados', () => {
  const board = {
    group: 'Status',
    operation: 'count',
    rows: [
      { category: 'Aberto', value: 1 },
      { category: 'Resolvido', value: 1 },
      { category: 'Aberto', value: 1 },
    ],
  }
  const result = summarizeTable(board, '', '', [])
  assert.equal(result.score, 3)
  assert.deepEqual(
    result.series.map((p) => p.value),
    [2, 1],
  )
  assert.equal(summarizeTable(board, '', '', ['Resolvido']).score, 1)
})
