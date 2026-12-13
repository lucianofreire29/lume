import React, { useState } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  ChartNoAxesColumn,
  ChartSpline,
  Percent,
  Wallet,
  Coins,
  Sparkles,
  ArrowRight,
  Ellipsis,
  Maximize2,
} from 'lucide-react'
import { money, monthLabel, percentage, unique } from './data'

const cards = [
  ['income', 'Faturamento', ChartNoAxesColumn, 'green'],
  ['expense', 'Despesas', Wallet, 'purple'],
  ['profit', 'Lucro', Coins, 'gold'],
  ['margin', 'Margem de lucro', Percent, 'sky'],
]
const accents = ['var(--line)', 'var(--purple)', '#ffbd45', '#6ebaff', '#e887a7', '#6e85a3']

function Sparkline({ values, field, color }) {
  if (values.length < 2) return null
  const min = Math.min(...values),
    span = Math.max(...values) - min
  const points = values.map((v, i) => [
    5 + (i * 158) / (values.length - 1),
    span ? 42 - (34 * (v - min)) / span : 24,
  ])
  let path = 'M' + points[0]
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [oldX, oldY] = points[i - 1],
      mid = (x + oldX) / 2
    path += ' C' + mid + ' ' + oldY + ' ' + mid + ' ' + y + ' ' + x + ' ' + y
  }
  return (
    <svg className="spark" viewBox="0 0 170 55" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={field} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' L163 55 L5 55 Z'} fill={'url(#' + field + ')'} />
      <path
        d={path}
        stroke={color}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx="163"
        cy={points.at(-1)[1]}
        r="4.3"
        fill={color}
        stroke="var(--card)"
        strokeWidth="1.8"
      />
    </svg>
  )
}

export function Metrics({ report }) {
  return (
    <section className="metrics">
      {cards.map(([field, title, Icon, tint]) => {
        const amount = report.total[field]
        const value = field === 'margin' ? percentage(amount) : money(amount)
        return (
          <article key={field} className={'card metric ' + tint}>
            <div className="metricName">
              <i>
                <Icon size={19} />
              </i>
              {title}
            </div>
            <strong className={value.length > 12 ? 'long' : ''} title={value}>
              {value}
            </strong>
            {amount != null ? (
              <Sparkline
                field={field}
                values={report.series.map((item) => item[field]).filter((v) => v != null)}
                color={field === 'expense' ? 'var(--purple)' : 'var(--line)'}
              />
            ) : (
              <small>
                {report.total.expense == null ? 'Despesa não informada' : 'Sem faturamento'}
              </small>
            )}
          </article>
        )
      })}
    </section>
  )
}

function Hover({ active, payload }) {
  if (!active || !payload?.length) return null
  return (
    <div className="hover">
      <b>{monthLabel(payload[0].payload.period)}</b>
      {payload.map((p) => (
        <div key={p.dataKey}>
          <i style={{ background: p.color }} />
          {p.name} <b>{money(p.value)}</b>
        </div>
      ))}
    </div>
  )
}
const tick = { fill: 'var(--muted)', fontSize: 12 }
function axis(cents) {
  if (cents >= 1e5)
    return (cents / 100).toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
  return (cents / 100).toLocaleString('pt-BR')
}

export function Trend({ report, view, setView, expand }) {
  const { series, total } = report
  const bars = view === 'bars' || series.length === 1
  const max = Math.max(5, ...series.map((row) => Math.max(row.income, row.expense || 0)))
  const unit = 10 ** Math.floor(Math.log10(max / 5))
  const step = Math.ceil(max / (5 * unit)) * unit
  const ticks = Array.from({ length: 6 }, (_, i) => step * i)
  const Chart = bars ? BarChart : AreaChart
  const years = unique(series, 'period').some((p) => p.slice(0, 4) !== series[0].period.slice(0, 4))
  const lines = [
    ['income', 'Faturamento', 'var(--line)'],
    ['expense', 'Despesas', 'var(--purple)'],
  ].slice(0, total.expense == null ? 1 : 2)
  return (
    <section className="card trend">
      <div className="cardHeader">
        <h2>Evolução financeira</h2>
        <div className="inline">
          {series.length > 1 && (
            <button
              className="icon"
              title={bars ? 'Gráfico de linhas' : 'Gráfico de barras'}
              onClick={() => setView(bars ? 'line' : 'bars')}
            >
              {bars ? <ChartSpline /> : <ChartNoAxesColumn />}
            </button>
          )}
          {expand && (
            <button className="icon" title="Ampliar gráfico" onClick={expand}>
              <Maximize2 />
            </button>
          )}
        </div>
      </div>
      <div className="key">
        {lines.map(([id, title, color]) => (
          <span key={id}>
            <i style={{ background: color }} />
            {title}
          </span>
        ))}
      </div>
      <div className="plot">
        <ResponsiveContainer width="100%" height="100%">
          <Chart data={series} margin={{ top: 12, right: 18, bottom: 0, left: 0 }}>
            <defs>
              {lines.map(([id, , color]) => (
                <linearGradient key={id} id={'area' + id} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor={color} stopOpacity=".27" />
                  <stop offset="1" stopColor={color} stopOpacity=".015" />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
            <XAxis
              dataKey="period"
              tickFormatter={(p) => monthLabel(p, years)}
              tick={tick}
              tickMargin={11}
              interval="preserveStartEnd"
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              ticks={ticks}
              domain={[0, step * 5]}
              tickFormatter={axis}
              tick={tick}
              tickCount={6}
              width={58}
              tickMargin={9}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<Hover />}
              cursor={{ stroke: 'var(--muted)', strokeDasharray: '4 4', fill: 'var(--soft)' }}
            />
            {lines.map(([id, title, color]) =>
              bars ? (
                <Bar
                  key={id}
                  dataKey={id}
                  name={title}
                  maxBarSize={44}
                  radius={[5, 5, 0, 0]}
                  fill={color}
                  isAnimationActive={false}
                />
              ) : (
                <Area
                  key={id}
                  dataKey={id}
                  name={title}
                  type="monotone"
                  stroke={color}
                  strokeWidth={3}
                  fill={'url(#area' + id + ')'}
                  dot={
                    series.length < 20
                      ? { r: 4.5, fill: color, stroke: 'var(--card)', strokeWidth: 2 }
                      : false
                  }
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              ),
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export function Categories({ report, filter, open }) {
  const [hover, setHover] = useState(-1)
  const { slices, total } = report
  const many = slices.length > 6
  const list = many
    ? [
        ...slices.slice(0, 5),
        { name: 'Demais categorias', value: slices.slice(5).reduce((s, r) => s + r.value, 0) },
      ]
    : slices
  const choose = (i) => (many && i === 5 ? open() : filter(list[i].name))
  const percent = (i) => percentage((list[i].value / total.income) * 100)
  return (
    <section className="card donut">
      <div className="cardHeader">
        <h2>Vendas por categoria</h2>
        <button className="icon" title="Ver categorias" onClick={open}>
          <Ellipsis />
        </button>
      </div>
      {total.income === 0 ? (
        <p>Sem faturamento neste período.</p>
      ) : (
        <div className="distribution">
          <div className="ring">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={list}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="56%"
                  outerRadius="96%"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                  paddingAngle={list.length > 1 ? 1 : 0}
                  stroke="none"
                  onMouseEnter={(_, i) => setHover(i)}
                  onMouseLeave={() => setHover(-1)}
                  onClick={(_, i) => choose(i)}
                >
                  {list.map((r, i) => (
                    <Cell
                      key={i}
                      cursor="pointer"
                      fill={accents[i]}
                      opacity={hover < 0 || hover === i ? 1 : 0.55}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {list[hover] && <b>{percent(hover)}</b>}
          </div>
          <div className="legend">
            {list.map((r, i) => (
              <button
                key={i}
                title={r.name + ' · ' + money(r.value)}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(-1)}
                onClick={() => choose(i)}
              >
                <i style={{ background: accents[i] }} />
                <span>{r.name}</span>
                <b>{percent(i)}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

export function Insight({ report, onOpen }) {
  const peak = report.series.reduce((a, b) => (a.income >= b.income ? a : b))
  const label = new Date(
    Number(peak.period.slice(0, 4)) || 2000,
    Number(peak.period.slice(5)) - 1,
    1,
  ).toLocaleDateString('pt-BR', {
    month: 'long',
    year: peak.period.startsWith('0000') ? undefined : 'numeric',
  })
  return (
    <aside className="card insight">
      <div>
        <Sparkles size={23} />
        <b>Destaque</b>
      </div>
      <span>
        {report.series.length > 1 ? (
          <>
            Maior faturamento em <strong>{label}</strong>, com <strong>{money(peak.income)}</strong>
            .
          </>
        ) : (
          <>
            Faturamento em {label} de <strong>{money(peak.income)}</strong>.
          </>
        )}
      </span>
      <button className="subtle" onClick={onOpen}>
        Ver dados <ArrowRight />
      </button>
    </aside>
  )
}
