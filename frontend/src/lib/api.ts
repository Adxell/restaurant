export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type ErrorBody = {
  error?: { code: string; message: string; fields?: Record<string, string> }
}

export const api = async <T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> => {
  const hasBody = options.body !== undefined
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  }).catch(() => {
    throw new Error("The restaurant couldn't be reached. Check your connection and try again.")
  })
  if (!res.ok) {
    // A proxy error may not be JSON.
    const body = (await res.json().catch(() => null)) as ErrorBody | null
    throw new ApiError(
      res.status,
      body?.error?.code ?? 'unknown',
      body?.error?.message ?? 'Something went wrong. Please try again.',
      body?.error?.fields,
    )
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}
