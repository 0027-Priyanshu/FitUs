/**
 * Strictly in-memory access token storage.
 * Never persists JWT access or refresh tokens in localStorage or sessionStorage.
 * Session renewal relies on the backend's HttpOnly SameSite=Lax refresh cookie.
 */

type SessionClearedListener = () => void

let accessToken: string | null = null
let onSessionCleared: SessionClearedListener | null = null

export const tokenStore = {
  get(): string | null {
    return accessToken
  },
  set(token: string | null): void {
    accessToken = token
  },
  clear(): void {
    accessToken = null
  },
  setSessionClearedListener(listener: SessionClearedListener | null): void {
    onSessionCleared = listener
  },
  notifySessionCleared(): void {
    accessToken = null
    onSessionCleared?.()
  },
}
