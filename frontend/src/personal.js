export async function accountRequest(user, path, method, body) {
  const token = await user.getIdToken()
  const res = await fetch('/api' + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: body && JSON.stringify(body),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(
      typeof data.detail === 'string' ? data.detail : 'Não foi possível concluir a operação.',
    )
  }
  if (res.status !== 204) return res.json()
}

export const readAccount = (user) => accountRequest(user, '/account', 'GET')
export const createProject = (user, name) =>
  accountRequest(user, '/account/projects', 'POST', { name })
export const saveAppearance = (user, change) =>
  accountRequest(user, '/account/preferences', 'PATCH', change)
