import { tokenStore } from './tokenStore'

export const API_CONFIG = {
  baseUrl: (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1').replace(/\/+$/, ''),
  mockMode: (import.meta.env.VITE_ENABLE_MOCK_DATA ?? 'true') === 'true',
} as const

export interface ApiFieldError {
  field: string
  message: string
}

/**
 * RFC 7807 Problem Details shape emitted by FitUs GlobalExceptionHandler.
 */
export interface ApiProblemDetail {
  type?: string
  title: string
  status: number
  detail: string
  instance?: string
  traceId?: string
  errors?: ApiFieldError[]
}

export class ApiError extends Error {
  readonly status: number
  readonly title: string
  readonly detail: string
  readonly type?: string
  readonly traceId?: string
  readonly errors: ApiFieldError[]

  constructor(problem: ApiProblemDetail) {
    super(problem.detail || problem.title)
    this.name = 'ApiError'
    this.status = problem.status
    this.title = problem.title
    this.detail = problem.detail
    this.type = problem.type
    this.traceId = problem.traceId
    this.errors = problem.errors ?? []
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body' | 'method'> {
  body?: unknown
  skipAuth?: boolean
  skipRefresh?: boolean
  _retried?: boolean
}

let inFlightRefresh: Promise<string | null> | null = null

async function parseError(response: Response): Promise<ApiError> {
  const fallback: ApiProblemDetail = {
    title: 'Request Failed',
    status: response.status,
    detail: response.statusText || 'An unexpected error occurred.',
  }
  try {
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('json')) {
      const data = (await response.json()) as Partial<ApiProblemDetail>
      return new ApiError({
        type: data.type,
        title: data.title ?? fallback.title,
        status: data.status ?? response.status,
        detail: data.detail ?? fallback.detail,
        instance: data.instance,
        traceId: data.traceId,
        errors: data.errors,
      })
    }
  } catch {
    // Keep fallback problem envelope
  }
  return new ApiError(fallback)
}

/**
 * Single-flight refresh mutex: prevents concurrent /auth/refresh calls
 * so rotating refresh tokens are never accidentally replayed in parallel.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetch(`${API_CONFIG.baseUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fitus-web',
        },
      })
      if (!res.ok) {
        tokenStore.notifySessionCleared()
        return null
      }
      const data = (await res.json()) as { accessToken?: string }
      if (!data.accessToken) {
        tokenStore.notifySessionCleared()
        return null
      }
      tokenStore.set(data.accessToken)
      return data.accessToken
    } catch {
      tokenStore.notifySessionCleared()
      return null
    } finally {
      inFlightRefresh = null
    }
  })()

  return inFlightRefresh
}

export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, headers, skipAuth = false, skipRefresh = false, _retried = false, ...rest } = options
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  const requestHeaders = new Headers(headers)
  if (!requestHeaders.has('Accept')) {
    requestHeaders.set('Accept', 'application/json')
  }
  if (!requestHeaders.has('X-Requested-With')) {
    requestHeaders.set('X-Requested-With', 'fitus-web')
  }
  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json')
  }

  if (!skipAuth) {
    const token = tokenStore.get()
    if (token) {
      requestHeaders.set('Authorization', `Bearer ${token}`)
    }
  }

  const response = await fetch(`${API_CONFIG.baseUrl}${normalizedPath}`, {
    ...rest,
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (response.status === 401 && !skipAuth && !skipRefresh && !_retried) {
    const renewedToken = await refreshAccessToken()
    if (renewedToken) {
      return apiRequest<T>(method, normalizedPath, {
        ...options,
        _retried: true,
      })
    }
  }

  if (!response.ok) {
    throw await parseError(response)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('json')) {
    return undefined as T
  }

  return (await response.json()) as T
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => apiRequest<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => apiRequest<T>('DELETE', path, options),
}
