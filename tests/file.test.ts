import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { Elysia } from 'elysia'
import DB, { db } from '@/classes/DB'
import Token from '@/classes/Token'
import { PATHS } from '@/libs/assets'
import { onErrorAfter, onResponse } from '@/libs/service'
import { getCache } from '@/routes/file/__helper'
import file from '@/routes/file/__index'

const api = new Elysia()
  .state('service', { dev: false })
  .onAfterHandle('global', onResponse)
  .onError(onErrorAfter)
  .use(file)

const directory = mkdtempSync(join(import.meta.dir, 'file-test-'))
const originalPath = DB.PATH
const originalCache = PATHS.CACHE
const env = {
  AUTH_PASSWORD_ACCESS_SECRET: 'file-test-access',
  AUTH_PASSWORD_REFRESH_SECRET: 'file-test-refresh',
  AUTH_PASSWORD_ACCESS_EXPIRES: '1h',
  AUTH_PASSWORD_REFRESH_EXPIRES: '1d',
}
const originalEnv = Object.keys(env).map(key => [ key, Bun.env[key] ] as const)

beforeAll(async () => {
  DB.PATH = join(directory, 'db.sqlite')
  PATHS.CACHE = join(directory, 'cache')
  Object.assign(Bun.env, env)
  await Bun.write(DB.PATH, '')
  db.run(await Bun.file(new URL('../resource/seed.sql', import.meta.url)).text())
  db.run("INSERT INTO account (uid, password, created_at) VALUES ('tester', 'unused', 'date')")
  for (const [ srl, code, mode ] of [
    [ 12, 'numericTarget', 'public' ],
    [ 13, 'secret', 'private' ],
    [ 14, '1e3', 'public' ],
    [ 15, '12', 'public' ],
    [ 16, 'aB_9-x', 'public' ],
  ] as const)
  {
    const path = join(directory, code)
    await Bun.write(path, mode + '-' + srl)
    db.run('INSERT INTO article (srl, mode) VALUES (?, ?)', [ srl, mode ])
    db.run(`INSERT INTO file (srl, code, name, path, mime, module, module_srl, created_at)
      VALUES (?, ?, ?, ?, 'text/plain', 'article', ?, 'date')`, [ srl, code, code, path, srl ])
  }
})

afterAll(() => {
  db.close()
  DB.PATH = originalPath
  PATHS.CACHE = originalCache
  for (const [ key, value ] of originalEnv)
  {
    if (value === undefined) delete Bun.env[key]
    else Bun.env[key] = value
  }
  rmSync(directory, { recursive: true, force: true })
})

function request(id: string, token = '', method = 'GET')
{
  return api.handle(new Request(`http://localhost/file/${id}`, {
    method,
    headers: { authorization: token, 'content-type': 'application/json' },
    body: method === 'PATCH' ? '{}' : undefined,
  }))
}

test('digits select the SRL even when another file has that code', async () => {
  for (const id of [ '12', '0012/' ])
  {
    const response = await request(id)
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('public-12')
  }
  expect(await getCache('numericTarget').exists()).toBe(false)
  expect(await getCache('12').exists()).toBe(false)
  expect(await (await request('15')).text()).toBe('public-15')
})

test('mixed codes use exact lookup and populate the metadata cache', async () => {
  for (const id of [ 'aB_9-x', 'aB_9-x/' ])
  {
    const response = await request(id)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, max-age=2592000')
    expect(await response.text()).toBe('public-16')
    expect(await getCache('aB_9-x').exists()).toBe(true)
  }
  expect(await (await request('1e3')).text()).toBe('public-14')
})

test('private files require a session for both SRLs and cached or uncached codes', async () => {
  const session = Token.issue({ srl: 1, uid: 'tester' })
  const publicToken = Token.issuePublic(1, 'read')
  for (const id of [ '13', 'secret', 'secret/' ])
  {
    expect((await request(id)).status).toBe(401)
    expect((await request(id, publicToken.access)).status).toBe(401)
    const response = await request(id, session.access)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.text()).toBe('private-13')
    expect(await getCache('secret').exists()).toBe(id !== '13')
  }
})

test('invalid identifiers and missing files return distinct 404 responses', async () => {
  for (const id of [ 'package.json', 'a%2Eb', '1.5', 'a%20b' ])
  {
    const response = await request(id)
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('Not Found')
  }
  for (const id of [ '999', 'missing' ])
  {
    const response = await request(id)
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('File not found')
  }
})

test('file updates and deletes accept only numeric SRLs before authentication', async () => {
  for (const method of [ 'PATCH', 'DELETE' ])
  {
    expect((await request('aB_9-x', '', method)).status).toBe(404)
    expect((await request('12', '', method)).status).toBe(401)
  }
})
