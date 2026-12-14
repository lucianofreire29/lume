import { initializeApp } from 'firebase/app'
import {
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
} from 'firebase/auth'

export async function setupAuth() {
  const response = await fetch('/api/auth/config', { cache: 'no-store' })
  if (!response.ok) throw new Error()
  const { firebase, emulator, persistent } = await response.json()
  if (!firebase) return { client: null, persistent }
  if (emulator && !['localhost', '127.0.0.1'].includes(location.hostname))
    return { client: null, persistent }
  const auth = initializeAuth(initializeApp(firebase), {
    persistence: browserSessionPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  })
  if (emulator) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  auth.languageCode = 'pt-BR'
  await auth.authStateReady()
  return { client: auth, persistent }
}
