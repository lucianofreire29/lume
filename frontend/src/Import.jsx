import React, { useState } from 'react'
import { UploadCloud, FileSpreadsheet, Download } from 'lucide-react'
import { api } from './data'

const sampleName = 'Cafeteria-2025.xlsx'
const fields = {
  period: 'Mês ou data',
  income: 'Faturamento',
  expense: 'Despesas',
  category: 'Categoria',
}
export default function Import({ onImport, project }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [sheet, setSheet] = useState(0)
  const [selection, setSelection] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function useSample() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/' + sampleName)
      if (!response.ok) throw new Error()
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
      setPreview(null)
      setFile(source)
      setSheet(index)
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
      <p>
        Crie um painel financeiro em <b>{project}</b>. Use dados de teste. A API processa o arquivo
        em memória e o painel fica nesta aba até recarregar.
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
      {!preview && (
        <div className="sample">
          <div>
            <b>Cafeteria 2025</b>
            <small>48 registros fictícios · 12 meses · 4 categorias</small>
          </div>
          <button className="subtle" disabled={busy} onClick={useSample}>
            Usar exemplo
          </button>
          <a href={'/' + sampleName} download={sampleName}>
            <Download /> Baixar Excel
          </a>
        </div>
      )}
      {preview?.sheets.length > 1 && (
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
      {preview && (
        <>
          <h3>Confira as colunas · {preview.count} registros</h3>
          <div className="fields">
            {Object.entries(fields).map(([key, title]) => (
              <label key={key}>
                {title}
                <select
                  value={selection[key]}
                  onChange={(e) => setSelection({ ...selection, [key]: +e.target.value })}
                >
                  <option value={-1}>
                    {['period', 'income'].includes(key) ? 'Selecione…' : 'Sem coluna'}
                  </option>
                  {preview.columns.map((s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  {preview.columns.map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.sample.map((r, i) => (
                  <tr key={i}>
                    {r.map((s, j) => (
                      <td key={j}>{s}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            Use valores positivos em reais e remova linhas de totais antes de importar. Ponto separa
            milhares e vírgula separa centavos.
          </small>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer>
        <a href="/api/example.xlsx" download>
          <Download size={16} />
          Baixar modelo
        </a>
        <button
          className="primary"
          disabled={!preview || busy || selection.period < 0 || selection.income < 0}
          onClick={() => read(file, sheet, true)}
        >
          {busy ? 'Processando…' : 'Gerar dashboard'}
        </button>
      </footer>
    </>
  )
}
