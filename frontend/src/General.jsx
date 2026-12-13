import React, { useState } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import {
  ChartColumn,
  LayoutList,
  Shapes,
  CalendarDays,
  ChartSpline,
  TrendingUp,
  TrendingDown,
  Sparkles,
  ArrowRight,
  SlidersHorizontal,
  Sigma,
} from 'lucide-react'
import { formatMetric, monthLabel } from './data'
import './general.css'

export function GeneralTable({ board, report }) {
  const [page, setPage] = useState(0)
  const rows = report.filtered
  return (
    <>
      <p>Registros incluídos nos filtros atuais. O traço indica valor ausente.</p>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Linha</th>
              {board.date && <th>{board.date}</th>}
              {board.group && <th>{board.group}</th>}
              {board.kind !== 'count' && <th>{board.metric}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 10, page * 10 + 10).map((row) => (
              <tr key={row.line}>
                <td>{row.line}</td>
                {board.date && <td>{monthLabel(row.period)}</td>}
                {board.group && <td>{row.category}</td>}
                {board.kind !== 'count' && <td>{formatMetric(row.value, board.kind)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer>
        <button className="plain" disabled={!page} onClick={() => setPage(page - 1)}>
          Anterior
        </button>
        {page + 1} / {Math.ceil(rows.length / 10)}
        <button
          className="plain"
          disabled={rows.length <= (page + 1) * 10}
          onClick={() => setPage(page + 1)}
        >
          Próxima
        </button>
      </footer>
    </>
  )
}

function Overview({ board, report }) {
  const count = board.operation === 'count'
  const format = (value) => formatMetric(value, board.kind)
  const values = [
    [
      count ? 'Registros' : board.metric,
      format(report.score),
      { count: 'Contagem de linhas', sum: 'Soma', mean: 'Média' }[board.operation],
      Sigma,
      'green',
    ],
    ...(!count
      ? [
          [
            'Registros',
            report.actual.toLocaleString('pt-BR'),
            report.filtered.length === report.actual
              ? 'Com valor informado'
              : 'Valores ausentes ignorados',
            LayoutList,
            'purple',
          ],
        ]
      : []),
    ...(board.group ? [[board.group, report.rank.length, 'Grupos com dados', Shapes, 'sky']] : []),
    ...(board.date
      ? [[board.date, report.monthly.length, 'Meses com dados', CalendarDays, 'gold']]
      : []),
    ...(!count
      ? [
          [
            board.operation === 'mean' ? 'Menor valor' : 'Média',
            format(board.operation === 'mean' ? report.min : report.mean),
            'Por registro',
            TrendingDown,
            'sky',
          ],
          ['Maior valor', format(report.max), 'Em um registro', TrendingUp, 'gold'],
        ]
      : []),
  ].slice(0, 4)
  return (
    <section className="metrics generalMetrics" style={{ '--cards': values.length }}>
      {values.map(([name, value, note, Icon, tint], i) => (
        <article className={'card metric ' + tint} key={i}>
          <div className="metricName">
            <i>
              <Icon size={18} />
            </i>
            <span title={name}>{name}</span>
          </div>
          <strong className={String(value).length > 12 ? 'long' : ''}>{value}</strong>
          <small>{note}</small>
        </article>
      ))}
    </section>
  )
}

export function General({ board, report, open, filter }) {
  const [line, setLine] = useState(false)
  const { series, rank, monthly } = report
  const amount = (value) => formatMetric(value, board.kind)
  const timeline = Boolean(board.date)
  const byGroup = Boolean(board.group)
  const raw = !timeline && !byGroup
  const chartData = timeline ? series : series.slice(0, raw ? 30 : 10)
  const bars = !line || chartData.length === 1
  const Chart = bars ? BarChart : AreaChart
  const title = timeline
    ? 'Evolução mensal'
    : byGroup
      ? 'Por ' + board.group.toLocaleLowerCase('pt-BR')
      : 'Por registro'
  const ranked = byGroup ? rank : [...series].sort((a, b) => b.value - a.value)
  const description =
    { mean: 'Média de ', sum: 'Soma de ', count: '' }[board.operation] + board.metric
  const peak = ranked[0]
  const max = Math.max(...ranked.map((item) => Math.abs(item.value))) || 1
  if (raw && board.kind === 'count')
    return (
      <section className="card empty">
        <LayoutList />
        <h2>{report.filtered.length} registros</h2>
        <p>
          Agrupe por texto ou identificador para contar registros. Para somar ou calcular a média,
          escolha um indicador numérico.
        </p>
        <button className="subtle" onClick={() => open('remap')}>
          Ajustar colunas
        </button>
      </section>
    )
  return (
    <>
      <Overview board={board} report={report} />
      <div className="charts generalCharts">
        <section className="card trend">
          <div className="cardHeader">
            <h2>{title}</h2>
            {timeline && monthly.length > 1 && (
              <button
                className="icon"
                title={bars ? 'Gráfico de linhas' : 'Gráfico de barras'}
                onClick={() => setLine(!line)}
              >
                {bars ? <ChartSpline /> : <ChartColumn />}
              </button>
            )}
          </div>
          <div className="key">
            <span>
              <i style={{ background: 'var(--line)' }} />
              {description}
              {chartData.length < series.length
                ? ' · ' + (raw ? 'Primeiros 30 registros' : '10 maiores grupos')
                : ''}
            </span>
          </div>
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <Chart data={chartData} margin={{ top: 15, right: 18, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="generalFill" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="var(--line)" stopOpacity=".3" />
                    <stop offset="1" stopColor="var(--line)" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={14}
                  tickMargin={10}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  tickFormatter={(text) => (text.length > 14 ? text.slice(0, 12) + '…' : text)}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  allowDecimals={board.kind !== 'count'}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                  tickFormatter={(v) =>
                    v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 2 }) +
                    (board.kind === 'percent' ? '%' : '')
                  }
                />
                <Tooltip
                  cursor={{ fill: 'var(--soft)' }}
                  formatter={(v) => [amount(v), board.metric]}
                  contentStyle={{
                    background: 'var(--card)',
                    borderRadius: 9,
                    border: '1px solid var(--border)',
                  }}
                  itemStyle={{ color: 'var(--ink)' }}
                />
                {bars ? (
                  <Bar
                    dataKey="value"
                    fill="var(--line)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={64}
                    isAnimationActive={false}
                  />
                ) : (
                  <Area
                    dataKey="value"
                    stroke="var(--line)"
                    strokeWidth={3}
                    fill="url(#generalFill)"
                    dot={{ r: 4, fill: 'var(--line)' }}
                    type="monotone"
                    isAnimationActive={false}
                  />
                )}
              </Chart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card trend">
          <div className="cardHeader">
            <h2>{byGroup ? board.group : timeline ? 'Meses' : 'Registros'} em destaque</h2>
            {byGroup && (
              <button className="icon" title="Filtrar grupos" onClick={() => open('filter')}>
                <SlidersHorizontal />
              </button>
            )}
          </div>
          <small>
            {byGroup ? 'Selecione um grupo para filtrar' : 'Do maior para o menor valor'}
          </small>
          <div className="ranking">
            {ranked.slice(0, 6).map((item) => (
              <button key={item.name} onClick={() => (byGroup ? filter(item.name) : open('data'))}>
                <span title={item.name}>{item.name}</span>
                <b>{amount(item.value)}</b>
                <i>
                  <span
                    style={{
                      width: (100 * Math.abs(item.value)) / max + '%',
                      background: item.value < 0 ? 'var(--purple)' : 'var(--line)',
                    }}
                  />
                </i>
              </button>
            ))}
          </div>
        </section>
      </div>
      <aside className="card insight">
        <div>
          <Sparkles />
          <b>{board.profile}</b>
        </div>
        <span>
          {description} em <strong>{peak.name}</strong> · <strong>{amount(peak.value)}</strong>
        </span>
        <button className="subtle" onClick={() => open('data')}>
          Ver dados <ArrowRight />
        </button>
      </aside>
    </>
  )
}
