async function request(user, method, id, body) {
  const token = await user.getIdToken()
  const res = await fetch('/api/dashboards' + (id ? '/' + id : ''), {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: body && JSON.stringify(body),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Não foi possível acessar seus painéis.',
    )
  }
  if (res.status !== 204) return res.json()
}

export async function readBoards(user) {
  const data = await request(user, 'GET')
  return data.map(({ id, board }) => {
    const file = board.file
      ? new File([Uint8Array.from(atob(board.file), (c) => c.charCodeAt(0))], board.name)
      : null
    return { ...board, id, file, count: board.source.count, mode: 'manual' }
  })
}

function encode(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('Não foi possível ler a planilha.'))
    reader.readAsDataURL(file)
  })
}

export async function writeBoard(user, { id, file, title, name, project, sheet, source, layout }) {
  return request(user, id ? 'PUT' : 'POST', id, {
    title,
    name,
    project,
    sheet: sheet ?? 0,
    source,
    layout,
    file: file ? await encode(file) : null,
  })
}
export const deleteBoard = (user, id) => request(user, 'DELETE', id)
