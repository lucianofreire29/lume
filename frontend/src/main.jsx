import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  FolderClosed,
  ChartColumn,
  Files,
  CircleHelp,
  Settings,
  Moon,
  Sun,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  CalendarDays,
  SlidersHorizontal,
  Plus,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  X,
  Menu,
  Download,
  Check,
  ArrowRight,
  Monitor,
  HardDrive,
  LayoutDashboard,
  Pencil,
  PanelTop,
  Trash2,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { api, summary, summarizeTable, money, monthLabel, rangeText, unique } from './data'
import { Metrics, Trend, Categories, Insight } from './Charts'
import Import from './Import'
import Editor from './Editor'
import { Dashboard } from './Canvas'
import { sampleFromUrl } from './examples'
import { General, GeneralTable } from './General'

const titles = {
  start: 'Início',
  projects: 'Projetos',
  boards: 'Dashboards',
  files: 'Arquivos da sessão',
  help: 'Ajuda',
  settings: 'Configurações',
  period: 'Período',
  filter: 'Filtros',
  data: 'Dados do painel',
  upload: 'Importar planilha',
  remap: 'Configuração do painel',
  chart: 'Evolução financeira',
  profile: 'Espaço pessoal',
}
function Modal({ page, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'modal ' + page}
      aria-labelledby="dialogTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="cardHeader">
          <h2 id="dialogTitle">{titles[page]}</h2>
          <button title="Fechar" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Filter({ data, range, choices, save, categoryFilter }) {
  const months = unique(data.rows, 'period')
  const [from, setFrom] = useState(range[0]),
    [to, setTo] = useState(range[1])
  const [selected, setSelected] = useState(choices)
  const hasDate = data.mode !== 'general' || data.date
  const options = !hasDate
    ? []
    : months.map((m) => (
        <option key={m} value={m}>
          {monthLabel(m)}
        </option>
      ))
  return (
    <>
      {hasDate && (
        <div className="fields">
          <label>
            De
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              {options}
            </select>
          </label>
          <label>
            Até
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              {options}
            </select>
          </label>
        </div>
      )}
      {from > to && <p className="error">O início deve vir antes do fim do período.</p>}
      {categoryFilter && (
        <>
          <h3>{data.group || 'Categorias'}</h3>
          <small>Deixe em branco para exibir todos os grupos.</small>
          <div className="checks">
            {unique(data.rows, 'category')
              .sort()
              .map((name) => (
                <label key={name}>
                  <input
                    type="checkbox"
                    checked={selected.includes(name)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked ? [...selected, name] : selected.filter((s) => s !== name),
                      )
                    }
                  />
                  {name}
                </label>
              ))}
          </div>
        </>
      )}
      <footer>
        <button className="plain" onClick={() => save([months[0], months.at(-1)], [])}>
          Limpar filtros
        </button>
        <button className="primary" disabled={from > to} onClick={() => save([from, to], selected)}>
          Aplicar
        </button>
      </footer>
    </>
  )
}
function DataTable({ report }) {
  const [page, setPage] = useState(0)
  const rows = report.filtered
  return (
    <>
      <p>Valores agrupados por mês e categoria, com os filtros atuais.</p>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              {['Período', 'Categoria', 'Faturamento', 'Despesas', 'Lucro'].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 10, page * 10 + 10).map((r, i) => (
              <tr key={i}>
                <td>{monthLabel(r.period)}</td>
                <td>{r.category}</td>
                <td>{money(r.income)}</td>
                <td>{money(r.expense)}</td>
                <td>{money(r.profit)}</td>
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
function download(board) {
  if (!board.file) {
    location.href = '/api/example.xlsx'
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(board.file)
  link.download = board.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
const demoName = 'Loja Centro'
const menu = [
  ['start', 'Início', House],
  ['projects', 'Projetos', FolderClosed],
  ['boards', 'Dashboards', ChartColumn],
  ['files', 'Arquivos', Files],
]
const modes = [
  ['light', 'Claro', Sun],
  ['dark', 'Escuro', Moon],
  ['system', 'Sistema', Monitor],
]
function App() {
  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lirio-prefs')) || { mode: 'system', theme: 'emerald' }
    } catch {
      return { mode: 'system', theme: 'emerald' }
    }
  })
  const [systemDark, setSystemDark] = useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const [projects, setProjects] = useState([demoName]),
    [project, setProject] = useState(demoName)
  const [editor, setEditor] = useState(null)
  const [boards, setBoards] = useState([]),
    [board, setBoard] = useState(null)
  const [page, setPage] = useState(() => (sampleFromUrl(location.search) ? 'upload' : '')),
    [drawer, setDrawer] = useState(false)
  const [dates, setDates] = useState([]),
    [choices, setChoices] = useState([])
  const [view, setView] = useState('line'),
    [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const dark = prefs.mode === 'dark' || (prefs.mode === 'system' && systemDark)
  const blue = prefs.theme === 'blue'
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = (e) => setSystemDark(e.matches)
    media.addEventListener('change', update)
    api('/api/example')
      .then((result) => {
        const demo = {
          ...result,
          project: demoName,
          name: 'vendas_2025.xlsx',
          title: 'Visão financeira',
        }
        setBoards([demo])
        setBoard(demo)
        const mode = new URLSearchParams(location.search).get('editor')
        if (mode === 'novo' || mode === 'exemplo') startEditor(demo, mode === 'novo')
        setReady(true)
      })
      .catch(() => setFailed(true))
    return () => media.removeEventListener('change', update)
  }, [])
  function preference(change) {
    const next = { ...prefs, ...change }
    setPrefs(next)
    try {
      localStorage.setItem('lirio-prefs', JSON.stringify(next))
    } catch {}
  }
  function open(id) {
    setDrawer(false)
    setPage(id)
  }
  function filters(range = [], categories = []) {
    setDates(range)
    setChoices(categories)
    open('')
  }
  function select(next, name = next?.project) {
    setProject(name)
    setBoard(next)
    setView('line')
    filters()
  }
  function importBoard(data) {
    const fresh = { ...data, project }
    setBoards([fresh, ...boards])
    select(fresh)
  }
  function remapBoard(data) {
    const next = { ...data, project }
    setBoards(boards.map((b) => (b === board ? next : b)))
    select(next)
  }
  function startEditor(base, blank = false) {
    open('')
    setEditor({ board: base, blank })
    window.scrollTo(0, 0)
  }
  function saveEditor(source, layout) {
    const base = editor.board
    const next = {
      project,
      source,
      layout,
      title: layout.title,
      count: source.count,
      name: base.name,
      file: base.file,
      sheet: base.sheet,
      selection: base.selection,
      mode: 'manual',
    }
    setBoards(
      base.layout && !editor.blank ? boards.map((b) => (b === base ? next : b)) : [next, ...boards],
    )
    setEditor(null)
    select(next)
    window.scrollTo(0, 0)
  }
  function projectList() {
    return projects.map((name) => (
      <button
        className="row"
        key={name}
        onClick={() =>
          select(
            boards.find((b) => b.project === name),
            name,
          )
        }
      >
        <FolderClosed />
        <span>
          {name}
          <small>{boards.filter((b) => b.project === name).length} painel(is)</small>
        </span>
        {project === name ? <Check /> : <ChevronRight />}
      </button>
    ))
  }
  const projectBoards = boards.filter((b) => b.project === project)
  const manual = board?.mode === 'manual'
  const range = dates.length
    ? dates
    : board && !manual
      ? [board.rows[0].period, board.rows.at(-1).period]
      : []
  const general = board?.mode === 'general'
  const hasDate = !manual && (!general || board.date)
  const hasGroup = general ? Boolean(board.group) : board?.hasCategory
  const report =
    board && !manual ? (general ? summarizeTable : summary)(board, ...range, choices) : null
  const used = [...new Set(boards.map((b) => b.file))].reduce((n, file) => n + (file?.size || 0), 0)
  const launch = (
    <button className="primary" title="Importar planilha" onClick={() => open('upload')}>
      <Plus />
      Importar planilha
    </button>
  )
  const toggle = (
    <button
      className="icon collapse"
      title="Alternar menu"
      onClick={() => preference({ collapsed: !prefs.collapsed })}
    >
      {prefs.collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
    </button>
  )
  if (!ready)
    return (
      <center style={{ marginTop: '20vh' }}>
        {failed ? (
          <button onClick={() => location.reload()}>Falha ao conectar. Tentar novamente</button>
        ) : (
          'Carregando Lirio…'
        )}
      </center>
    )
  if (editor)
    return (
      <div className={'shell ' + (blue ? 'blue ' : '') + (dark ? 'dark' : '')}>
        <Editor {...editor} close={() => setEditor(null)} save={saveEditor} />
      </div>
    )
  return (
    <div
      className={
        'shell ' +
        (blue ? 'blue ' : '') +
        (dark ? 'dark ' : '') +
        (prefs.collapsed ? 'compact ' : '') +
        (drawer ? 'drawer' : '')
      }
    >
      {drawer && (
        <button aria-label="Fechar menu" className="shade" onClick={() => setDrawer(false)} />
      )}
      <aside className="side">
        <div className="brand">
          <img src="/lirio.svg" alt="" /> <span>Lirio</span>
          {toggle}
        </div>
        <nav>
          {menu.map(([id, text, Icon]) => (
            <button
              title={text}
              key={id}
              className={id === 'boards' ? 'active' : ''}
              onClick={() => open(id)}
            >
              <Icon />
              <span>{text}</span>
            </button>
          ))}
        </nav>
        <div className="bottom">
          <button className="storage" onClick={() => open('files')}>
            <b>
              <HardDrive />
              Armazenamento
            </b>
            <span>
              {(used / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB nesta
              sessão
            </span>
          </button>
          <nav>
            <button title="Ajuda" onClick={() => open('help')}>
              <CircleHelp />
              <span>Ajuda</span>
            </button>
            <button title="Configurações" onClick={() => open('settings')}>
              <Settings />
              <span>Configurações</span>
            </button>
          </nav>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button className="icon burger" title="Menu" onClick={() => setDrawer(true)}>
            <Menu />
          </button>
          <button className="crumb" onClick={() => open('projects')}>
            <span>Projetos</span>
            <ChevronRight />
            <b>{project}</b>
          </button>
          <div className="tools">
            <button className="icon" title="Aparência" onClick={() => open('settings')}>
              <Palette />
            </button>
            <button
              className="icon"
              title={dark ? 'Modo claro' : 'Modo escuro'}
              onClick={() => preference({ mode: dark ? 'light' : 'dark' })}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="profile" onClick={() => open('profile')}>
              <b>LF</b>
              <span>Luciano</span>
              <ChevronDown />
            </button>
          </div>
        </header>
        <main>
          <div className="intro">
            <div className="heading">
              <h1>{board?.title || project}</h1>
              {board && (
                <button className="source" onClick={() => open('files')}>
                  <FileSpreadsheet />
                  {board.name}
                  {!board.file && <em>Exemplo</em>}
                </button>
              )}
              {board?.preview && (
                <button className="adjust adjustBoard" onClick={() => open('remap')}>
                  <SlidersHorizontal />
                  Ajustar colunas
                </button>
              )}
              {board && (
                <button className="adjust adjustBoard" onClick={() => startEditor(board)}>
                  <Pencil />
                  Editar dashboard
                </button>
              )}
            </div>
            <div className="actions">
              {board && (
                <>
                  {hasDate && (
                    <button className="outline" onClick={() => open('period')}>
                      <CalendarDays />
                      {rangeText(...range)}
                      <ChevronDown size={15} />
                    </button>
                  )}
                  {hasGroup && (
                    <button
                      className={'outline ' + (choices.length ? 'selected' : '')}
                      onClick={() => open('filter')}
                    >
                      <SlidersHorizontal />
                      Filtros{choices.length ? ' (' + choices.length + ')' : ''}
                    </button>
                  )}
                </>
              )}
              {launch}
            </div>
          </div>
          {choices.length > 0 && (
            <button className="chip" onClick={() => filters(dates, [])}>
              {choices.join(', ')} <X size={14} />
            </button>
          )}
          {!board ? (
            <div className="card empty">
              <LayoutDashboard />
              <h2>Crie seu primeiro dashboard</h2>
              <p>Importe uma planilha para começar.</p>
              {launch}
            </div>
          ) : manual ? (
            <Dashboard key={boards.indexOf(board)} source={board.source} layout={board.layout} />
          ) : !report.series.length ? (
            <div className="card empty">
              <h2>Nenhum dado para esta seleção</h2>
              <button className="subtle" onClick={() => filters()}>
                Limpar filtros
              </button>
            </div>
          ) : general ? (
            <General
              key={board.name}
              board={board}
              report={report}
              open={open}
              filter={(name) =>
                filters(dates, choices.length === 1 && choices[0] === name ? [] : [name])
              }
            />
          ) : (
            <>
              <Metrics report={report} />
              <div className="charts">
                <Trend report={report} view={view} setView={setView} expand={() => open('chart')} />
                <Categories
                  report={report}
                  open={() => open('data')}
                  filter={(name) =>
                    filters(dates, choices.length === 1 && choices[0] === name ? [] : [name])
                  }
                />
              </div>
              <Insight report={report} onOpen={() => open('data')} />
            </>
          )}
        </main>
      </div>
      {page && (
        <Modal key={page} page={page} close={() => open('')}>
          {page === 'remap' && <Import existing={board} project={project} onImport={remapBoard} />}
          {page === 'upload' && (
            <Import
              onImport={importBoard}
              onBlank={(base) => startEditor(base, true)}
              project={project}
            />
          )}
          {['period', 'filter'].includes(page) && (
            <Filter
              data={board}
              range={range}
              choices={choices}
              save={filters}
              categoryFilter={page === 'filter'}
            />
          )}
          {page === 'data' &&
            (general ? (
              <GeneralTable board={board} report={report} />
            ) : (
              <DataTable report={report} />
            ))}
          {page === 'chart' && <Trend report={report} view={view} setView={setView} />}
          {page === 'settings' && (
            <>
              <h3>Tema da interface</h3>
              <div className="options">
                {[
                  ['emerald', 'Esmeralda'],
                  ['blue', 'Azul corporativo'],
                ].map(([id, name]) => (
                  <button
                    className={'outline ' + (prefs.theme === id ? 'selected' : '')}
                    key={id}
                    onClick={() => preference({ theme: id })}
                  >
                    <i style={{ background: id === 'blue' ? '#225fe7' : '#04aa70' }} />
                    {name}
                  </button>
                ))}
              </div>
              <h3>Modo de exibição</h3>
              <div className="options">
                {modes.map(([id, label, Icon]) => (
                  <button
                    key={id}
                    className={'outline ' + (prefs.mode === id ? 'selected' : '')}
                    onClick={() => preference({ mode: id })}
                  >
                    <Icon />
                    {label}
                  </button>
                ))}
              </div>
              <p>
                As preferências são salvas neste navegador. As cores dos gráficos permanecem iguais
                ao trocar o tema.
              </p>
            </>
          )}
          {page === 'profile' && (
            <>
              <h3>Luciano · Perfil de demonstração</h3>
              <p>
                Seus projetos e planilhas ficam disponíveis apenas nesta aba até recarregar a
                página. Nenhuma conta está conectada.
              </p>
              <button className="row" onClick={() => open('settings')}>
                <Settings />
                Configurações
                <ArrowRight />
              </button>
            </>
          )}
          {page === 'help' && (
            <>
              <h3>Como analisar uma planilha</h3>
              <p>
                1. Escolha um CSV ou Excel com cabeçalhos na primeira linha e sem totais. Você
                também pode usar um dos exemplos.
              </p>
              <p>
                2. Confira a sugestão. Em Ajustar colunas, escolha o indicador, o agrupamento ou o
                período. Sem valores numéricos, o Lirio conta os registros.
              </p>
              <p>
                3. Clique em Gerar dashboard. Use os filtros disponíveis e Ver dados para conferir o
                resultado. Você pode rever as colunas no próprio painel.
              </p>
              <p>
                Para começar do zero, clique em Criar do zero na prévia da planilha. Em um painel
                aberto, use Editar dashboard. O editor salva uma cópia do automático e permite
                atualizar os painéis manuais. Os filtros de visualização são temporários.
              </p>
              <p>
                Esta demonstração mantém os arquivos apenas na sessão. Use dados fictícios e guarde
                os originais.
              </p>
              <footer>
                <a href="/api/example.xlsx" download>
                  <Download /> Baixar modelo
                </a>
                {launch}
              </footer>
            </>
          )}
          {page === 'start' && (
            <>
              <p>
                Bem-vindo ao Lirio, Luciano. Escolha um projeto ou importe uma planilha em {project}
                .
              </p>
              {projectList()}
              <footer>{launch}</footer>
            </>
          )}
          {page === 'projects' && (
            <>
              <p>Projetos desta sessão de demonstração</p>
              {projectList()}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const name = e.target.project.value.trim()
                  if (!name || projects.includes(name)) {
                    e.target.project.setCustomValidity('Escolha um nome novo.')
                    e.target.reportValidity()
                    return
                  }
                  setProjects([...projects, name])
                  select(null, name)
                }}
              >
                <input
                  name="project"
                  required
                  maxLength={55}
                  placeholder="Nome do projeto"
                  onChange={(e) => e.target.setCustomValidity('')}
                />
                <button className="primary">Criar projeto</button>
              </form>
            </>
          )}
          {page === 'boards' && (
            <>
              <p>
                {project} · {projectBoards.length} painel(is) nesta sessão
              </p>
              {projectBoards.map((b, i) => (
                <button className="row" key={i} onClick={() => select(b)}>
                  {b.layout ? <PanelTop /> : <ChartColumn />}
                  <span>
                    {b.title}
                    <small>
                      {b.layout ? 'Manual' : 'Automático'} · {b.name}
                    </small>
                  </span>
                  {board === b ? <Check /> : <ChevronRight />}
                </button>
              ))}
              <footer>
                {board ? (
                  <button className="outline" onClick={() => startEditor(board, true)}>
                    <Plus />
                    Criar do zero
                  </button>
                ) : (
                  <button className="plain" onClick={() => open('projects')}>
                    Trocar projeto
                  </button>
                )}
                {launch}
              </footer>
            </>
          )}
          {page === 'files' && (
            <>
              <p>
                Os arquivos enviados são processados pela API e ficam na memória desta aba até
                recarregar. Cada item representa um painel. Remover uma cópia preserva os demais
                painéis.
              </p>
              {boards.map((b, i) => (
                <div key={i} className="row">
                  <FileSpreadsheet />
                  <span>
                    {b.name}
                    <small>
                      {b.title} · {b.project} · {b.count} registros
                    </small>
                  </span>
                  <button title="Baixar arquivo" className="icon" onClick={() => download(b)}>
                    <Download />
                  </button>
                  {(b.file || b.layout) && (
                    <button
                      className="icon"
                      title="Remover painel"
                      onClick={() => {
                        if (window.confirm('Remover este painel da sessão?')) {
                          const left = boards.filter((x) => x !== b)
                          setBoards(left)
                          if (b === board)
                            select(
                              left.find((x) => x.project === project),
                              project,
                            )
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              ))}
              <footer>{launch}</footer>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
