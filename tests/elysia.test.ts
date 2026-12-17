import { expect, test } from 'bun:test'
import { Elysia } from 'elysia'
import { onErrorAfter, onResponse } from '@/libs/service'
import appRoute from '@/routes/app/__index'
import nest from '@/routes/nest/__index'
import log from '@/routes/log/__index'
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
}
const app = new Elysia()
  .state('service', service)
  .state('beforeTime', process.hrtime.bigint())
  .onAfterHandle('global', onResponse)
  .onError(onErrorAfter)
  .use(appRoute)
  .use(nest)
  .use(log)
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
  expect(invalid.status).toBe(404)
  expect(await invalid.text()).toBe('Not Found')

  const valid = await app.handle(new Request('http://localhost/article/1/'))
  expect(valid.status).toBe(401)
  expect(await valid.text()).toBe('Unauthorized')
})

test('invalid path identifiers return 404 before authentication', async () => {
  for (const path of [
    '/app/package.json', '/nest/package.json/', '/file/package.json', '/log/package.json', '/log/0',
    '/article/1.2', '/article/-1', '/article/1e3', '/app/a%2Eb', '/app/demo/extra',
  ])
  {
    const response = await app.handle(new Request(`http://localhost${path}`))
    expect(response.status, path).toBe(404)
  }

  for (const path of [ '/app/a_B-1', '/nest/demo', '/log/1', '/log/summary' ])
  {
    const response = await app.handle(new Request(`http://localhost${path}`))
    expect(response.status, path).toBe(401)
  }

  const invalidQuery = await app.handle(new Request('http://localhost/app/demo?mod=..'))
  expect(invalidQuery.status).toBe(422)
})

test('write routes distinguish invalid paths from invalid app codes', async () => {
  for (const [ method, path, status ] of [
    [ 'DELETE', '/app/package.json', 404 ],
    [ 'DELETE', '/app/demo', 401 ],
    [ 'DELETE', '/nest/demo', 404 ],
    [ 'DELETE', '/auth/token/invalid', 404 ],
    [ 'PATCH', '/article/invalid/up/', 404 ],
    [ 'PATCH', '/app/package.json', 404 ],
    [ 'PATCH', '/app/1', 422 ],
    [ 'PUT', '/app/', 422 ],
  ] as const)
  {
    const response = await app.handle(new Request(`http://localhost${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'DELETE' ? undefined : JSON.stringify({ code: 'package.json', name: 'test' }),
    }))
    expect(response.status, `${method} ${path}`).toBe(status)
  }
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

test('removed authentication routes are unavailable', async () => {
  for (const path of [ 'redirect/google', 'callback/google', 'ws/authorize', 'ws-test' ])
  {
    const response = await app.handle(new Request(`http://localhost/auth/${path}/`))
    expect(response.status).toBe(404)
  }
})
