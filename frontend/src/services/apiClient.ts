/**
 * FitUs API Service Layer (Phase 2 Integration Contract Placeholder)
 *
 * Prepared for Phase 3 Spring Boot backend integration at `/api/v1/**`.
 * In Phase 2, UI pages consume isolated mock data from `src/data/*` and
 * Zustand demo stores — no fake server persistence or auth tokens are created.
 */

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
  mockMode: (import.meta.env.VITE_ENABLE_MOCK_DATA ?? 'true') === 'true',
} as const

export interface ApiErrorShape {
  type?: string
  title: string
  status: number
  detail: string
  traceId?: string
  errors?: Array<{ field: string; message: string }>
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = `${API_CONFIG.baseUrl}${path}`
  const response = await fetch(url, {
    credentials: 'include', // Ready for HttpOnly rotating refresh cookie in Phase 3
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  })

  if (!response.ok) {
    let errorBody: ApiErrorShape = {
      title: 'Request Failed',
      status: response.status,
      detail: response.statusText || 'Unexpected error occurred.',
    }
    try {
      errorBody = (await response.json()) as ApiErrorShape
    } catch {
      // Preserve fallback envelope
    }
    throw errorBody
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
