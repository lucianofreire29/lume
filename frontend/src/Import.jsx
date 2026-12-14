import React, { useState } from 'react'
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  SlidersHorizontal,
  ArrowRight,
  CalendarDays,
  Tags,
  ChartColumn,
  Wallet,
  Coins,
  RotateCcw,
} from 'lucide-react'
import { api } from './data'
import { examples, sampleFromUrl } from './examples'
import './import.css'

const sampleName = 'Cafeteria-2025.xlsx'
const roles = {
  period: ['Período', CalendarDays, 'Sem período'],
  category: ['Agrupar por', Tags, 'Sem agrupamento'],
  income: ['Faturamento', Coins, 'Selecione…'],
  expense: ['Despesas', Wallet, 'Sem despesas'],
  metric: ['Indicador', ChartColumn, 'Contar registros'],
}
const ops = { sum: 'Soma', mean: 'Média', count: 'Contagem' }
const kinds = {
  id: 'Identificador',
  text: 'Texto',
  empty: 'Vazia',
  percent: 'Percentual',
  money: 'Moeda',
  date: 'Data',
  number: 'Número',
}

function Mapping({ preview, selection, change, startEditing }) {
  const [editing, setEditing] = useState(startEditing)
  const { columns, options, presets, types } = preview
  const financial = selection.mode === 'finance'
  const items = financial
    ? ['period', 'income', 'expense', 'category']
    : ['metric', 'category', 'period']
  const updated = Object.keys(selection).some((k) => selection[k] !== preview.fields[k])
  function update(field, value) {
    const next = { ...selection, [field]: value }
    if (field === 'metric') next.operation = value === -1 ? 'count' : types[value].operation
    if (field === 'income' && value === selection.expense) next.expense = selection.income
    change(next)
  }
  function role(field) {
    const [label, Icon, empty] = roles[field]
    const choices = options[field].filter((i) => field !== 'expense' || i !== selection.income)
    if (field !== 'metric' && !choices.length && selection[field] === -1) return null
    const required = financial && ['period', 'income'].includes(field)
    const value = selection[field]
    const description =
      field === 'metric' && value !== -1
        ? ops[selection.operation] + ' · ' + columns[value]
        : (columns[value] ?? empty)
    if (!editing || !choices.length || (required && choices.length === 1)) {
      return (
        <div className="mapped" key={field}>
          <Icon />
          <span>{label}</span>
          <b>{description}</b>
        </div>
      )
    }
    return (
      <label key={field}>
        {label}
        <select value={value} onChange={(e) => update(field, +e.target.value)}>
          {!required && <option value={-1}>{empty}</option>}
          {choices.map((i) => (
            <option key={i} value={i}>
              {columns[i]}
            </option>
          ))}
        </select>
      </label>
    )
  }
  const omitted = selection.metric >= 0 ? types[selection.metric].missing : 0
  return (
    <>
      <section className="mapping">
        <div className="mappingTop">
          <div>
            <CheckCircle2 />
            <b>{selection.profile}</b>
          </div>
          <button
            type="button"
            className="adjust"
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            <SlidersHorizontal />
            {editing ? 'Concluir ajustes' : 'Ajustar colunas'}
          </button>
        </div>
        <small>
          {updated ? 'Configuração personalizada' : 'Colunas identificadas automaticamente'}
        </small>
        <div className={editing ? 'fields' : 'mappingGrid'}>
          {editing && (
            <label>
              Tipo de análise
              <select value={selection.profile} onChange={(e) => change(presets[e.target.value])}>
                {Object.keys(presets).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          {items.map(role)}
          {editing && !financial && selection.metric >= 0 && (
            <label>
              Cálculo
              <select
                value={selection.operation}
                onChange={(e) => update('operation', e.target.value)}
              >
                <option value="sum">Soma</option>
                <option value="mean">Média</option>
              </select>
            </label>
          )}
        </div>
        {editing && (
          <button className="adjust" onClick={() => change(preview.fields)}>
            <RotateCcw />
            Restaurar sugestão
          </button>
        )}
        {editing && types[selection.category]?.type === 'id' && (
          <small>
            Use {columns[selection.category]} para agrupar e filtrar.
            {!financial &&
              ' Para contar as linhas de cada grupo, escolha “Contar registros” em Indicador.'}
          </small>
        )}
        {!financial && omitted > 0 && (
          <p>
            {omitted === 1
              ? 'Uma linha sem valor ficará fora do cálculo.'
              : omitted + ' linhas sem valor ficarão fora do cálculo.'}
          </p>
        )}
        {types.some((item) => item.type === 'date' && item.missing) && (
          <small>Colunas de data com campos vazios ficam fora das opções de período.</small>
        )}
        {options.period.length > 1 && (
          <small>Há mais de uma data. Confira qual deve definir o período.</small>
        )}
      </section>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              {columns.map((s, i) => (
                <th key={s}>
                  {s}
                  <small>{kinds[types[i].type]}</small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.sample.map((r, i) => (
              <tr key={i}>
                {r.map((s, j) => (
                  <td key={j}>{s || '—'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export default function Import({ onImport, onBlank, project, existing }) {
  const [file, setFile] = useState(existing?.file)
  const [preview, setPreview] = useState(existing?.preview)
  const [sheet, setSheet] = useState(existing?.sheet || 0)
  const [selection, setSelection] = useState(existing?.selection || {})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [example, setExample] = useState(() => sampleFromUrl(location.search) || 'Cafeteria 2025')
  async function useSample() {
    if (examples[example])
      return read(new File([examples[example]], example + '.csv', { type: 'text/csv' }))
    setBusy(true)
    try {
      const response = await fetch('/' + sampleName)
      if (!response.ok) throw Error()
      const blob = await response.blob()
      await read(new File([blob], sampleName, { type: blob.type }))
    } catch {
      setError('Não foi possível carregar o exemplo. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }
  async function read(source, index = 0, confirm = false) {
    if (!source || busy) return
    setError('')
    if (!confirm) {
      setFile(source)
      setSheet(index)
      setPreview(null)
    }
    const kind = source.name.split('.').pop().toLowerCase()
    if (!['csv', 'xlsx'].includes(kind)) return setError('Escolha um arquivo CSV ou XLSX.')
    if (source.size > 5000000) return setError('Selecione um arquivo de até 5 MB.')
    setBusy(true)
    try {
      const params = new URLSearchParams({ sheet: index, ...(confirm ? selection : {}) })
      const data = await api('/api/import/' + kind + '?' + params, { method: 'POST', body: source })
      if (confirm)
        onImport({
          ...data,
          file: source,
          name: source.name,
          title: source.name.replace(/\.[^.]+$/, ''),
          preview,
          selection,
          sheet,
        })
      else {
        setPreview(data)
        setSelection(data.fields)
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {!preview ? (
        <>
          <p>
            O Lirio sugere uma análise a partir das colunas da sua planilha. Use dados fictícios. A
            prévia em <b>{project}</b> fica nesta aba até recarregar. Só pedimos login ao salvar
            pelo editor.
          </p>
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              read(e.dataTransfer.files[0])
            }}
          >
            <input
              type="file"
              accept=".csv,.xlsx"
              disabled={busy}
              onChange={(e) => {
                read(e.target.files[0])
                e.target.value = ''
              }}
            />
            {file ? <FileSpreadsheet /> : <UploadCloud />}
            <b>{file?.name || 'Clique ou arraste sua planilha aqui'}</b>
            <small>Excel (.xlsx) ou CSV · até 5 MB e 10 mil linhas</small>
          </label>
          <div className="sample">
            <label>
              Testar com dados de exemplo
              <select disabled={busy} value={example} onChange={(e) => setExample(e.target.value)}>
                {['Cafeteria 2025', ...Object.keys(examples)].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <button className="subtle" onClick={useSample} disabled={busy}>
              Usar exemplo
            </button>
            <a
              href={
                examples[example]
                  ? 'data:text/csv;charset=utf-8,' +
                    encodeURIComponent('\uFEFF' + examples[example])
                  : '/' + sampleName
              }
              download={examples[example] ? example + '.csv' : sampleName}
            >
              <Download />
              {examples[example] ? 'Baixar CSV' : 'Baixar Excel'}
            </a>
          </div>
        </>
      ) : (
        <>
          <div className="fileSummary">
            <FileSpreadsheet />
            <div>
              <b>{file.name}</b>
              <small>
                {preview.count} registros · {preview.columns.length} colunas
              </small>
            </div>
            {!existing && (
              <button
                className="adjust"
                onClick={() => {
                  setPreview(null)
                  setFile(null)
                  setError('')
                }}
              >
                Trocar arquivo
              </button>
            )}
          </div>
          {preview.sheets.length > 1 && (
            <label>
              Aba do Excel
              <select value={sheet} disabled={busy} onChange={(e) => read(file, +e.target.value)}>
                {preview.sheets.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Mapping
            startEditing={Boolean(existing)}
            preview={preview}
            selection={selection}
            change={(next) => {
              setSelection(next)
              setError('')
            }}
          />
          <small>
            Prévia das primeiras linhas. Para evitar duplicidade, use arquivos sem linhas de totais.
          </small>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer>
        {preview && existing && <small>O painel será atualizado e os filtros serão limpos.</small>}
        {preview && !existing && (
          <button
            className="outline"
            disabled={busy}
            onClick={() =>
              onBlank({
                file,
                sheet,
                selection,
                name: file.name,
                title: file.name.replace(/\.[^.]+$/, ''),
              })
            }
          >
            Criar do zero
          </button>
        )}
        {preview && (
          <button className="primary" disabled={busy} onClick={() => read(file, sheet, true)}>
            {busy ? 'Processando…' : existing ? 'Aplicar alterações' : 'Gerar dashboard'}{' '}
            <ArrowRight />
          </button>
        )}
        {!preview && busy && <small>Identificando colunas…</small>}
      </footer>
    </>
  )
}
