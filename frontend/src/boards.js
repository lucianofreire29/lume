import { accountRequest } from './personal'

export async function readBoards(user) {
  const data = await accountRequest(user, '/dashboards', 'GET')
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
  return accountRequest(user, id ? '/dashboards/' + id : '/dashboards', id ? 'PUT' : 'POST', {
    title,
    name,
    project,
    sheet: sheet ?? 0,
    source,
    layout,
    file: file ? await encode(file) : null,
  })
}
export const deleteBoard = (user, id) => accountRequest(user, '/dashboards/' + id, 'DELETE')
