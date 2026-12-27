import { afterEach, expect, test, vi } from 'vitest'
import { api } from './api'

afterEach(() => vi.unstubAllGlobals())

const respond = (res: Response) => vi.stubGlobal('fetch', vi.fn(async () => res))

test('returns the JSON body', async () => {
  respond(Response.json({ status: 'ok' }))
  await expect(api('/healthz')).resolves.toEqual({ status: 'ok' })
})

test('accepts an empty 204 response', async () => {
  respond(new Response(null, { status: 204 }))
  await expect(api('/x', { method: 'POST' })).resolves.toBeUndefined()
})

test('exposes field errors', async () => {
  respond(
    Response.json(
      { error: { code: 'validation', message: 'Check the form.', fields: { email: 'Required' } } },
      { status: 422 },
    ),
  )
  await expect(api('/x')).rejects.toMatchObject({ status: 422, code: 'validation', fields: { email: 'Required' } })
})

test('survives an error that is not JSON', async () => {
  respond(new Response('<html>Bad gateway</html>', { status: 502 }))
  await expect(api('/x')).rejects.toMatchObject({ status: 502, code: 'unknown' })
})
