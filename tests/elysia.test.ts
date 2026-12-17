import { expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { onErrorAfter, onResponse } from '@/libs/service'
import home from '@/routes/home/__index'
import article from '@/routes/article/__index'
import auth from '@/routes/auth/__index'
import file from '@/routes/file/__index'
import { PreferenceModel } from '@/routes/preference/__model'
import options from '@/routes/options_all'

const service = {
  serviceName: 'test',
  version: '1.0.0',
  dev: false,
  data: { oAuth: new Map() },
}
const app = new Elysia()
  .state('service', service)
  .state('beforeTime', process.hrtime.bigint())
  .onAfterHandle('global', onResponse)
  .onError(onErrorAfter)
  .use(home)
  .use(auth)
  .use(article)
  .use(file)
  .use(options)

test('home returns service information and CORS headers', async () => {
  const response = await app.handle(new Request('http://localhost/'))
  expect(response.status).toBe(200)
  expect(response.headers.get('access-control-allow-origin')).toBe('*')
  expect(await response.json()).toEqual({
    message: 'Hello! test',
    version: service.version,
    dev: false,
  })
})

test('article validates the path before checking the token', async () => {
  const invalid = await app.handle(new Request('http://localhost/article/invalid/'))
  expect(invalid.status).toBe(422)
  expect(await invalid.text()).toBe('Invalid request data.')

  const valid = await app.handle(new Request('http://localhost/article/1/'))
  expect(valid.status).toBe(401)
  expect(await valid.text()).toBe('Unauthorized')
})

test('OPTIONS handles preflight without authentication', async () => {
  const response = await app.handle(new Request('http://localhost/article/', { method: 'OPTIONS' }))
  expect(response.status).toBe(204)
  expect(response.headers.get('access-control-allow-methods')).toContain('OPTIONS')
})

test('file accepts multipart fields before checking the token', async () => {
  const body = new FormData()
  body.set('module', 'article')
  body.set('module_srl', '1')
  body.set('file', new File([ 'test' ], 'test.txt', { type: 'text/plain' }))
  const response = await app.handle(new Request('http://localhost/file/', { method: 'PUT', body }))
  expect(response.status).toBe(401)
})

test('preference decodes boolean, numeric and string flags', async () => {
  const api = new Elysia().patch('/', {
    body: PreferenceModel.patchItemBody,
  }, ({ body }) => body)

  const flags = [
    [ false, false ], [ 0, false ], [ 'false', false ], [ '0', false ],
    [ true, true ], [ 1, true ], [ 'true', true ], [ '1', true ],
  ] as const
  for (const [ change, expected ] of flags)
  {
    const response = await api.handle(new Request('http://localhost/', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json: '{}', change }),
    }))
    expect(await response.json()).toEqual({ json: '{}', change: expected })
  }
})

test('OAuth WebSocket opens a session and releases it on close', async () => {
  app.listen({ hostname: '127.0.0.1', port: 0 })
  const socket = new WebSocket(`ws://127.0.0.1:${app.server?.port}/auth/ws/authorize/`)
  try
  {
    function nextMessage(): Promise<string>
    {
      return new Promise((resolve, reject) => {
        socket.onmessage = event => resolve(event.data)
        socket.onerror = () => reject(new Error('WebSocket connection failed'))
      })
    }

    const { mode, session } = JSON.parse(await nextMessage())
    expect(mode).toBe('AUTH_OPEN')
    expect(session).toBeString()
    expect(service.data.oAuth.has(session)).toBe(true)

    const link = nextMessage()
    socket.send(JSON.stringify({ mode: 'AUTH_START', provider: 'github', session }))
    const { mode: reply, url } = JSON.parse(await link)
    expect(reply).toBe('AUTH_LINK')
    expect(new URL(url).hostname).toBe('github.com')

    await new Promise<void>((resolve) => {
      socket.onclose = () => resolve()
      socket.close()
    })
    expect(service.data.oAuth.size).toBe(0)
  }
  finally
  {
    socket.close()
    await app.stop(true)
  }
})
