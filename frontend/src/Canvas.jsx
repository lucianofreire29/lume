import React, { useState, useMemo, useRef } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  PieChart,
  Pie,
} from 'recharts'
import {
  GripVertical,
  Maximize2,
  SlidersHorizontal,
  X,
  Filter,
  Hash,
  ChartColumn,
  ChartPie,
  ChartLine,
  Table2,
} from 'lucide-react'
import { formatMetric } from './data'
import {
  measure,
  pieSeries,
  calculate,
  widgetTitle,
  operations,
  colors,
  dimensions,
  dimensionLabel,
  choicesFor,
  filterRows,
} from './editor'
import './editor.css'

export const icons = { kpi: Hash, bar: ChartColumn, line: ChartLine, pie: ChartPie, table: Table2 }
export function Options({ source: s, column, all = 'Todos', value, change }) {
  const choices = useMemo(() => choicesFor(s, column), [s, column])
  return (
    <select
      aria-label={'Valor de ' + s.columns[column]}
      value={value == null ? '' : choices.indexOf(value)}
      onChange={(e) => change(e.target.value === '' ? null : choices[Number(e.target.value)])}
    >
      <option value="">{all}</option>
      {choices.map((v, i) => (
        <option value={i} key={i}>
          {dimensionLabel(s, column, v)}
        </option>
      ))}
    </select>
  )
}

function Graphic({ w, data, kind, group }) {
  const format = (v) => formatMetric(v, kind)
  if (!data.length) return <div className="noResult">Sem dados para esta seleção</div>
  if (w.type === 'kpi')
    return (
      <div className="kpiNumber">
        <strong>{format(data[0].value)}</strong>
        <small>
          {w.op === 'margin'
            ? 'Lucro sobre faturamento'
            : w.op === 'count'
              ? 'Contagem de registros'
              : operations[w.op]}
        </small>
      </div>
    )
  if (w.type === 'table')
    return (
      <div className="widgetTable">
        <table>
          <thead>
            <tr>
              <th>{group}</th>
              <th>{operations[w.op]}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.key}>
                <td>{item.name}</td>
                <td>{format(item.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  const pie = w.type === 'pie'
  const max = 30
  const slices = pie ? pieSeries(data, w.op) : []
  if (!slices)
    return (
      <div className="noResult">
        Para este cálculo, filtre até seis grupos ou escolha barras ou tabela.
      </div>
    )
  const points = slices.map((p, i) => ({
    ...p,
    fill: [w.color, ...colors.filter((c) => c !== w.color)][i % colors.length],
  }))
  if (pie && (data.some((p) => p.value < 0) || !data.some((p) => p.value > 0)))
    return (
      <div className="noResult">
        Para valores negativos ou todos iguais a zero, use barras ou tabela.
      </div>
    )
  const Chart = w.type === 'bar' ? BarChart : LineChart
  const tooltip = (
    <Tooltip
      isAnimationActive={false}
      contentStyle={{
        borderRadius: 10,
        border: '1px solid var(--border)',
        background: 'var(--card)',
        maxWidth: 240,
        overflowWrap: 'anywhere',
      }}
      itemStyle={{ color: 'var(--ink)' }}
      cursor={{ fill: 'var(--soft)' }}
      formatter={(v, n, p) => [format(v), pie ? p.name : operations[w.op]]}
    />
  )
  return (
    <>
      <div className={'visual ' + (pie ? 'roundVisual' : '')}>
        <div className="visualPlot">
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            {pie ? (
              <PieChart>
                <Pie
                  data={points}
                  nameKey="name"
                  dataKey="value"
                  innerRadius="52%"
                  outerRadius="94%"
                  stroke="var(--card)"
                  paddingAngle={1}
                  isAnimationActive={false}
                />
                {tooltip}
              </PieChart>
            ) : (
              <Chart data={data.slice(0, max)} margin={{ top: 12, right: 18, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                  tickMargin={8}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  tickFormatter={(s) => (s.length > 13 ? s.slice(0, 11) + '…' : s)}
                />
                <YAxis
                  width={54}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={kind !== 'count'}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  tickFormatter={(v) =>
                    v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }) +
                    (kind === 'percent' ? '%' : '')
                  }
                />
                {tooltip}
                {w.type === 'bar' ? (
                  <Bar
                    dataKey="value"
                    fill={w.color}
                    isAnimationActive={false}
                    maxBarSize={58}
                    radius={[5, 5, 0, 0]}
                  />
                ) : (
                  <Line
                    type="linear"
                    dataKey="value"
                    stroke={w.color}
                    strokeWidth={3}
                    dot={{ r: 3, fill: w.color }}
                    isAnimationActive={false}
                  />
                )}
              </Chart>
            )}
          </ResponsiveContainer>
        </div>
        {pie && (
          <div className="pieKeys">
            {points.map((p) => (
              <div key={JSON.stringify(p.key)}>
                <i style={{ background: p.fill }} />
                <span title={p.name}>{p.name}</span>
                <b>{format(p.value)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
      {!pie && data.length > max && (
        <small className="limit">
          Exibindo {max} de {data.length} grupos. Veja todos na tabela.
        </small>
      )}
    </>
  )
}

function Tile({ w, source: s, rows, edit, index, grid }) {
  const data = useMemo(() => calculate(s, w, rows), [s, w, rows])
  const m = measure(s, w)
  const Icon = icons[w.type]
  const group = s.columns[w.group] || 'Registro'
  const label = widgetTitle(s, w)
  const filtered = w.filter >= 0 && w.value != null
  const [size, setSize] = useState(null)
  function resize(e) {
    e.stopPropagation()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const x = e.clientX,
      y = e.clientY
    const style = getComputedStyle(grid.current)
    const stepWidth = parseFloat(style.gridTemplateColumns) + parseFloat(style.columnGap)
    const stepHeight = parseFloat(style.gridAutoRows) + parseFloat(style.rowGap)
    let next
    handle.onpointermove = (ev) => {
      const width = Math.min(
        4,
        Math.max(w.type === 'kpi' ? 1 : 2, w.width + Math.round((ev.clientX - x) / stepWidth)),
      )
      const height = Math.min(
        4,
        Math.max(w.type === 'kpi' ? 1 : 2, w.height + Math.round((ev.clientY - y) / stepHeight)),
      )
      next = { width, height }
      setSize(next)
    }
    handle.onpointercancel = () => {
      next = null
    }
    handle.onlostpointercapture = () => {
      handle.onpointermove = null
      handle.onpointercancel = null
      setSize(null)
      if (next && (next.width !== w.width || next.height !== w.height)) edit.update(w.id, next)
    }
  }
  return (
    <article
      className={
        'card tile ' +
        (edit?.selected === w.id ? 'activeTile ' : '') +
        (edit?.over === index ? 'dropHere' : '')
      }
      style={{
        '--span': size?.width ?? w.width,
        '--depth': size?.height ?? w.height,
        '--series': w.color,
      }}
      onClick={() => edit?.select(w.id)}
      onDragOver={(e) => {
        if (edit && edit.drag.current != null) {
          e.preventDefault()
          edit.hover(index)
        }
      }}
      onDrop={(e) => {
        if (edit && edit.drag.current != null) {
          e.preventDefault()
          edit.move(edit.drag.current, index)
          edit.stop()
        }
      }}
    >
      <div className="tileHeader">
        {edit && (
          <button
            className="dragWidget"
            title="Arrastar para mover"
            draggable
            onDragStart={(e) => {
              edit.drag.current = index
              e.dataTransfer.setData('text/plain', String(index))
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragEnd={edit.stop}
          >
            <GripVertical />
          </button>
        )}
        <Icon />
        {edit ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              edit.select(w.id)
            }}
            className="tileTitle"
            title={label}
          >
            {label}
          </button>
        ) : (
          <b className="tileTitle" title={label}>
            {label}
          </b>
        )}
      </div>
      {w.type !== 'kpi' && (
        <small className="tileDescription">
          {operations[w.op]} ·{' '}
          {w.title.trim()
            ? m.name + ' por ' + group
            : data.length.toLocaleString('pt-BR') + (data.length === 1 ? ' grupo' : ' grupos')}
        </small>
      )}
      {filtered && (
        <small className="widgetFilter">
          <Filter />
          {s.columns[w.filter]} · {dimensionLabel(s, w.filter, w.value)}
        </small>
      )}
      <Graphic w={w} data={data} kind={m.kind} group={group} />
      {edit && (
        <button className="dragSize" title="Arrastar para redimensionar" onPointerDown={resize}>
          <Maximize2 />
        </button>
      )}
    </article>
  )
}

export function Canvas({ source, layout, edit, rows }) {
  const grid = useRef(null)
  const all = useMemo(() => rows ?? filterRows(source, {}), [source, rows])
  return (
    <div ref={grid} className={'boardGrid ' + (edit ? 'editableGrid' : '')}>
      {layout.widgets.map((w, i) => (
        <Tile key={w.id} index={i} source={source} rows={all} w={w} grid={grid} edit={edit} />
      ))}
    </div>
  )
}

export function Dashboard({ source, layout }) {
  const dims = dimensions(source)
  const [filters, setFilters] = useState({})
  const [expanded, setExpanded] = useState(false)
  const rows = useMemo(() => filterRows(source, filters), [source, filters])
  return (
    <>
      <div className="dashboardTools">
        <small>
          {rows.length.toLocaleString('pt-BR')} de {source.count.toLocaleString('pt-BR')} registros
        </small>
        {dims.length > 0 && (
          <button
            className={'outline ' + (expanded ? 'selected' : '')}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal />
            Filtros
          </button>
        )}
        {Object.keys(filters).map((k) => (
          <button
            key={k}
            className="chip"
            onClick={() => {
              const next = { ...filters }
              delete next[k]
              setFilters(next)
            }}
          >
            {source.columns[k]} · {dimensionLabel(source, k, filters[k])}
            <X />
          </button>
        ))}
        {Object.keys(filters).length > 0 && (
          <button className="adjust" onClick={() => setFilters({})}>
            Limpar filtros
          </button>
        )}
      </div>
      {expanded && (
        <div className="card dashboardFilters">
          {dims.map((i) => (
            <label key={i}>
              {source.columns[i]}
              <Options
                source={source}
                column={i}
                value={filters[i]}
                change={(value) => {
                  const next = { ...filters, [i]: value }
                  if (value === null) delete next[i]
                  setFilters(next)
                }}
              />
            </label>
          ))}
        </div>
      )}
      <Canvas source={source} layout={layout} rows={rows} />
    </>
  )
}
