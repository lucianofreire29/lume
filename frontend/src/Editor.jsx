import React, { useState, useEffect, useRef, useReducer } from 'react'
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Eye,
  Save,
  Pencil,
  Copy,
  Trash2,
  ArrowRight,
  LayoutTemplate,
  FileSpreadsheet,
  Check,
  Plus,
  Paintbrush,
  MousePointer2,
} from 'lucide-react'
import { api } from './data'
import {
  measures,
  measure,
  dimensions,
  types,
  colors,
  operations,
  widgetTitle,
  defaultWidget,
  suggested,
  moveWidget,
  history,
} from './editor'
import { Canvas, Dashboard, Options, icons } from './Canvas'

async function loadSource(board, signal) {
  if (board.source) return board.source
  const file = board.file || (await fetch('/api/example.xlsx', { signal }).then((r) => r.blob()))
  const kind = board.file ? file.name.split('.').pop().toLowerCase() : 'xlsx'
  const data = await api('/api/import/' + kind + '?mode=editor&sheet=' + (board.sheet || 0), {
    method: 'POST',
    body: file,
    signal,
  })
  return { ...data, fields: board.selection || data.fields }
}

export default function Editor({ board, blank, close, save, persistent }) {
  const [source, setSource] = useState(board.source)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    loadSource(board, controller.signal)
      .then(setSource)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [board])
  if (!source)
    return (
      <div className="editorLoading card">
        <p role="status">{error || 'Preparando colunas…'}</p>
        <button className="outline" onClick={close}>
          Voltar
        </button>
      </div>
    )
  return (
    <Workspace
      source={source}
      board={board}
      blank={blank}
      close={close}
      save={save}
      persistent={persistent}
    />
  )
}

function Tool({ label, icon: Icon, ...props }) {
  return (
    <button className="icon" title={label} aria-label={label} {...props}>
      <Icon />
    </button>
  )
}

function Inspector({ s, w, index, update, move, remove, duplicate, total }) {
  const m = measure(s, w)
  const dims = dimensions(s)
  const ops = ['sum', 'mean', 'min', 'max']
  const numeric = ops.includes(m.op)
  const min = w.type === 'kpi' ? 1 : 2
  function switchType(type) {
    const size = type === 'kpi' ? 1 : 2
    update({
      type,
      width: w.type === 'kpi' || type === 'kpi' ? size : w.width,
      height: w.type === 'kpi' || type === 'kpi' ? size : w.height,
    })
  }
  return (
    <div className="settingsStack">
      <div className="settingsHeader">
        <b>Componente {index + 1}</b>
        <Tool
          label="Mover para antes"
          icon={ArrowLeft}
          disabled={!index}
          onClick={() => move(index, index - 1)}
        />
        <Tool
          label="Mover para depois"
          icon={ArrowRight}
          disabled={index === total - 1}
          onClick={() => move(index, index + 1)}
        />
        <Tool label="Duplicar" icon={Copy} onClick={duplicate} />
        <Tool label="Remover" icon={Trash2} onClick={remove} />
      </div>
      <label>
        Título
        <input
          placeholder={widgetTitle(s, { ...w, title: '' })}
          maxLength={80}
          value={w.title}
          onChange={(e) => update({ title: e.target.value })}
        />
      </label>
      <label>
        Visualização
        <select value={w.type} onChange={(e) => switchType(e.target.value)}>
          {Object.entries(types).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Indicador
        <select
          value={w.metric}
          onChange={(e) => {
            const metric = e.target.value
            update({ metric, op: measure(s, { metric }).op })
          }}
        >
          {measures(s).map((item) => (
            <option key={item.key} value={item.key}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {numeric && (
        <label>
          Cálculo
          <select value={w.op} onChange={(e) => update({ op: e.target.value })}>
            {ops.map((op) => (
              <option key={op} value={op}>
                {operations[op]}
              </option>
            ))}
          </select>
        </label>
      )}
      {w.type !== 'kpi' && (
        <label>
          Agrupar por
          <select value={w.group} onChange={(e) => update({ group: +e.target.value })}>
            <option value={-1}>Linha da planilha</option>
            {dims.map((i) => (
              <option key={i} value={i}>
                {s.columns[i]}
              </option>
            ))}
          </select>
        </label>
      )}
      {dims.length > 0 && (
        <label>
          Filtro deste componente
          <select
            value={w.filter}
            onChange={(e) => update({ filter: +e.target.value, value: null })}
          >
            <option value={-1}>Sem filtro</option>
            {dims.map((i) => (
              <option key={i} value={i}>
                {s.columns[i]}
              </option>
            ))}
          </select>
        </label>
      )}
      {w.filter >= 0 && (
        <label>
          Mostrar apenas
          <Options
            source={s}
            column={w.filter}
            value={w.value}
            change={(value) => update({ value })}
          />
        </label>
      )}
      <div className="sizeFields">
        <label>
          Largura
          <select value={w.width} onChange={(e) => update({ width: +e.target.value })}>
            {[1, 2, 3, 4]
              .filter((v) => v >= min)
              .map((v) => (
                <option key={v} value={v}>
                  {v * 25}%
                </option>
              ))}
          </select>
        </label>
        <label>
          Altura
          <select value={w.height} onChange={(e) => update({ height: +e.target.value })}>
            {[1, 2, 3, 4]
              .filter((v) => v >= min)
              .map((v) => (
                <option key={v} value={v}>
                  {v} {v === 1 ? 'linha' : 'linhas'}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div>
        <b>Cor do componente</b>
        <div className="swatches">
          {colors.map((color, i) => (
            <button
              key={color}
              title={['Verde', 'Azul', 'Roxo', 'Laranja', 'Rosa', 'Turquesa'][i]}
              aria-pressed={color === w.color}
              style={{ background: color }}
              onClick={() => update({ color })}
            >
              {color === w.color && <Check />}
            </button>
          ))}
          <label title="Cor personalizada">
            <Paintbrush />
            <input
              type="color"
              aria-label="Cor personalizada"
              value={w.color}
              onChange={(e) => update({ color: e.target.value })}
            />
          </label>
        </div>
      </div>
      <small>Arraste pela alça para mover. Use o canto inferior direito para redimensionar.</small>
    </div>
  )
}
function Workspace({ source: s, board, blank, close, save, persistent }) {
  const [state, dispatch] = useReducer(history, null, () => ({
    past: [],
    future: [],
    current: (!blank && board.layout) || {
      title: blank
        ? board.layout || board.rows
          ? 'Novo dashboard'
          : board.title
        : board.title + ' · Personalizado',
      widgets: blank ? [] : suggested(s),
    },
  }))
  const layout = state.current
  const { widgets } = layout
  const initial = useRef(layout)
  const dirty = initial.current !== layout
  const [preview, setPreview] = useState(false)
  const [selected, select] = useState(widgets[0]?.id)
  const index = Math.max(
    0,
    widgets.findIndex((w) => w.id === selected),
  )
  const w = widgets[index]
  const sequence = useRef(Math.max(0, ...widgets.map((w) => w.id)))
  const canvas = useRef(null)
  const settings = useRef(null)
  const changed = (widgets) => dispatch({ ...layout, widgets })
  function cancel() {
    if (!dirty || window.confirm('Descartar as alterações deste painel?')) close()
  }
  useEffect(() => {
    const before = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    function keys(e) {
      if (document.querySelector('dialog[open]')) return
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'Escape') {
        if (preview) setPreview(false)
        else cancel()
      }
      if (!preview && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        dispatch(e.shiftKey ? 'redo' : 'undo')
      }
    }
    window.addEventListener('keydown', keys)
    if (dirty) window.addEventListener('beforeunload', before)
    return () => {
      window.removeEventListener('keydown', keys)
      window.removeEventListener('beforeunload', before)
    }
  }, [dirty, preview])
  function add(type, copy) {
    const id = ++sequence.current
    const item = copy ? { ...copy, id } : defaultWidget(s, type, id)
    changed([...widgets, item])
    select(id)
    requestAnimationFrame(() =>
      canvas.current?.querySelector('.activeTile')?.scrollIntoView({ block: 'nearest' }),
    )
  }
  function update(id, patch) {
    changed(widgets.map((item) => (item.id === id ? { ...item, ...patch } : item)))
    select(id)
  }
  function move(from, to) {
    changed(moveWidget(widgets, from, to))
    select(widgets[from].id)
  }
  function reset(useSuggestion) {
    const items = useSuggestion
      ? suggested(s).map((item) => ({ ...item, id: ++sequence.current }))
      : []
    changed(items)
    select(items[0]?.id)
  }
  function pick(id) {
    select(id)
    if (window.innerWidth <= 800)
      settings.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const edit = { selected: w?.id, select: pick, update, move }
  return (
    <div className="editorPage">
      <div className="editHead">
        <Tool label="Voltar" icon={ArrowLeft} onClick={cancel} />
        <div className="editName">
          <input
            value={layout.title}
            aria-label="Nome do dashboard"
            maxLength={90}
            onChange={(e) => dispatch({ ...layout, title: e.target.value })}
            placeholder="Nome do dashboard"
          />
          <small>
            <FileSpreadsheet />
            {board.name} · {s.count.toLocaleString('pt-BR')} registros
          </small>
        </div>
        <div className="editActions">
          {!preview && (
            <>
              <Tool
                label="Desfazer"
                onClick={() => dispatch('undo')}
                icon={Undo2}
                disabled={!state.past.length}
              />
              <Tool
                label="Refazer"
                onClick={() => dispatch('redo')}
                icon={Redo2}
                disabled={!state.future.length}
              />
            </>
          )}
          <button
            className="outline"
            disabled={!widgets.length}
            onClick={() => setPreview(!preview)}
          >
            {preview ? (
              <>
                <Pencil />
                Editar
              </>
            ) : (
              <>
                <Eye />
                Visualizar
              </>
            )}
          </button>
          <button
            className="primary"
            disabled={!layout.title.trim() || !widgets.length}
            onClick={() => save(s, { ...layout, title: layout.title.trim() })}
          >
            <Save />
            {!blank && !board.layout ? 'Salvar cópia' : 'Salvar painel'}
          </button>
        </div>
      </div>
      {preview ? (
        <main className="previewBoard">
          <h1>{layout.title}</h1>
          <Dashboard source={s} layout={layout} />
        </main>
      ) : (
        <>
          <div className="addStrip">
            <span>
              <Plus />
              Adicionar
            </span>
            {Object.entries(types).map(([type, label]) => {
              const Icon = icons[type]
              return (
                <button key={type} className="insert" onClick={() => add(type)}>
                  <Icon />
                  {label}
                </button>
              )
            })}
            <div className="stripEnd">
              <button className="adjust" onClick={() => reset(true)}>
                <LayoutTemplate />
                Usar sugestão
              </button>
              <button className="adjust" disabled={!widgets.length} onClick={() => reset(false)}>
                Limpar painel
              </button>
            </div>
          </div>
          <div className="studio">
            <div className="workCanvas" ref={canvas}>
              <div className="sheetInfo">
                <b>Área de edição</b>
                <small>
                  {persistent
                    ? 'Ao salvar, você poderá reabrir o painel na sua conta.'
                    : 'Ao salvar, a planilha e o painel ficam na conta até o servidor reiniciar.'}
                </small>
              </div>
              {!widgets.length ? (
                <div className="emptyEditor card">
                  <div className="emptySketch">
                    <div />
                    <div />
                    <div />
                    <div />
                    <div />
                  </div>
                  <h2>Monte seu dashboard</h2>
                  <p>Comece com um indicador ou escolha um gráfico na barra acima.</p>
                  <button className="subtle" onClick={() => add('kpi')}>
                    <Plus />
                    Adicionar indicador
                  </button>
                </div>
              ) : (
                <Canvas source={s} layout={layout} edit={edit} />
              )}
            </div>
            <aside className="inspector" ref={settings}>
              {w ? (
                <Inspector
                  key={w.id}
                  w={w}
                  index={index}
                  s={s}
                  total={widgets.length}
                  update={(patch) => update(w.id, patch)}
                  move={move}
                  remove={() => {
                    changed(widgets.filter((item) => item.id !== w.id))
                    select(widgets[index + 1]?.id ?? widgets[index - 1]?.id)
                  }}
                  duplicate={() => add(w.type, w)}
                />
              ) : (
                <div className="inspectorIntro">
                  <MousePointer2 />
                  <b>Configurar componente</b>
                  <small>
                    Selecione um componente para escolher as colunas, o cálculo, os filtros e a
                    aparência.
                  </small>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
