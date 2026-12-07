import { apiClient } from './apiClient'

export interface GoogleAccount {
  name: string
  email: string
  avatarInitial: string
  token: string
  isGoogle: boolean
}

export function demoAccount(label = 'demo'): GoogleAccount {
  return {
    name: label.split('@')[0],
    email: label.includes('@') ? label : `${label}@demo.local`,
    avatarInitial: label.charAt(0).toUpperCase(),
    token: `demo:${label}`,
    isGoogle: false,
  }
}

export function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split('.')[1]
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const claims = JSON.parse(json) as { exp?: number }
    return !claims.exp || claims.exp * 1000 <= Date.now()
  } catch {
    return false
  }
}

function decodeIdToken(token: string): { name: string; email: string } {
  const payload = token.split('.')[1]
  const bytes = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
  const json = decodeURIComponent(
    bytes
      .split('')
      .map((char) => '%' + char.charCodeAt(0).toString(16).padStart(2, '0'))
      .join(''),
  )
  const claims = JSON.parse(json) as { name?: string; email?: string }
  return { name: claims.name ?? claims.email ?? 'Google user', email: claims.email ?? '' }
}

interface GoogleIdApi {
  initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void
  renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void
  disableAutoSelect: () => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } }
  }
}

let clientIdPromise: Promise<string> | null = null

function fetchClientId(): Promise<string> {
  if (!clientIdPromise) {
    clientIdPromise = apiClient
      .config()
      .then((config) => config.google_client_id)
      .catch(() => {
        clientIdPromise = null
        return ''
      })
  }
  return clientIdPromise
}

function waitForGis(timeoutMs = 6000): Promise<boolean> {
  return new Promise((resolve) => {
    const start = Date.now()
    const check = () => {
      if (window.google) return resolve(true)
      if (Date.now() - start > timeoutMs) return resolve(false)
      setTimeout(check, 100)
    }
    check()
  })
}

let initialized = false
let currentOnSignIn: ((account: GoogleAccount) => void) | null = null

export const authService = {
  async mountSignInButton(el: HTMLElement, onSignIn: (account: GoogleAccount) => void): Promise<boolean> {
    const clientId = await fetchClientId()
    if (!clientId) return false
    const ready = await waitForGis()
    if (!ready || !window.google) return false

    currentOnSignIn = onSignIn
    if (!initialized) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          const { name, email } = decodeIdToken(response.credential)
          currentOnSignIn?.({
            name,
            email,
            avatarInitial: (name || email || '?').charAt(0).toUpperCase(),
            token: response.credential,
            isGoogle: true,
          })
        },
      })
      initialized = true
    }
    window.google.accounts.id.renderButton(el, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      width: 320,
      text: 'continue_with',
    })
    return true
  },

  signOut() {
    window.google?.accounts.id.disableAutoSelect()
  },
}
