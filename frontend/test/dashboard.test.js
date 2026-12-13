import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summary, rangeText } from '../src/data.js'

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
