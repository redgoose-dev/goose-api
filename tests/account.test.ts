import { afterAll, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import DB, { db } from '../src/classes/DB'
import { sign } from 'jsonwebtoken'
import { migrate } from '../resource/migrate'
import Password from '@/classes/Password'
import { Elysia } from 'elysia'
import auth from '@/routes/auth/__index'
import app from '@/routes/app/__index'
import { onErrorAfter } from '@/libs/service'
import { checkingToken } from '@/libs/verify'
const seed = await Bun.file(new URL('../resource/seed.sql', import.meta.url)).text()
const directory = mkdtempSync(join(import.meta.dir, 'provider-test-'))
const originalPath = DB.PATH
const envKeys = [ 'AUTH_PASSWORD_ACCESS_SECRET', 'AUTH_PASSWORD_REFRESH_SECRET', 'AUTH_PASSWORD_ACCESS_EXPIRES', 'AUTH_PASSWORD_REFRESH_EXPIRES' ] as const
const originalEnv = envKeys.map(key => Bun.env[key])
DB.PATH = join(directory, 'db.sqlite')
const connection = new Database(DB.PATH, { create: true })
connection.run(seed)
connection.close()
Bun.env.AUTH_PASSWORD_ACCESS_SECRET = 'test-access'
Bun.env.AUTH_PASSWORD_REFRESH_SECRET = 'test-refresh'
Bun.env.AUTH_PASSWORD_ACCESS_EXPIRES = '1h'
Bun.env.AUTH_PASSWORD_REFRESH_EXPIRES = '1d'

afterAll(() => {
  db.close()
  DB.PATH = originalPath
  envKeys.forEach((key, index) => {
    if (originalEnv[index] === undefined) delete Bun.env[key]
    else Bun.env[key] = originalEnv[index]
  })
  rmSync(directory, { recursive: true, force: true })
})

test('legacy migration preserves accounts, token references and repeatability', () => {
  const legacy = new Database(':memory:')
  try
  {
    legacy.run(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE provider (srl INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, user_id TEXT NOT NULL,
        user_name TEXT, user_avatar TEXT, user_email TEXT, user_password TEXT, created_at TEXT NOT NULL, UNIQUE(code, user_id));
      CREATE INDEX idx_provider_user_id ON provider(user_id);
      CREATE TABLE token (srl INTEGER PRIMARY KEY, provider_srl INTEGER REFERENCES provider(srl) ON DELETE CASCADE,
        access TEXT, expires INTEGER, refresh TEXT, description TEXT, created_at TEXT);
      INSERT INTO provider VALUES (7, 'password', 'tester', '', NULL, 'mail', 'hash', 'date');
      INSERT INTO provider VALUES (8, 'google', 'oauth', 'OAuth', NULL, NULL, NULL, 'date');
      INSERT INTO token VALUES (3, 7, 'access', 10, 'refresh', NULL, 'date');
    `)
    expect(migrate(legacy)).toBe(true)
    expect(migrate(legacy)).toBe(false)
    expect(legacy.query('SELECT * FROM account').get()).toEqual({
      srl: 7, uid: 'tester', name: '', avatar: null, email: 'mail', password: 'hash', created_at: 'date',
    })
    expect(legacy.query('SELECT srl, account_srl FROM token').all()).toEqual([ { srl: 3, account_srl: 7 } ])
    expect(legacy.query('SELECT * FROM passkey').all()).toEqual([])
    expect(legacy.query('PRAGMA foreign_key_check').all()).toEqual([])
  }
  finally
  {
    legacy.close()
  }
})

test('failed migration rolls back all schema and data changes', () => {
  const legacy = new Database(':memory:')
  try
  {
    legacy.run(`CREATE TABLE provider (srl INTEGER PRIMARY KEY, code TEXT, user_id TEXT, user_name TEXT, user_avatar TEXT, user_email TEXT, user_password TEXT, created_at TEXT);
      CREATE TABLE token (srl INTEGER PRIMARY KEY, provider_srl INTEGER, access TEXT, expires INTEGER,
        refresh TEXT, description TEXT, created_at TEXT);
      CREATE TABLE passkey (unexpected TEXT);
      INSERT INTO provider VALUES (1, 'password', 'id', 'name', NULL, NULL, 'hash', 'date');`)
    expect(() => migrate(legacy)).toThrow('Unexpected passkey schema.')
    expect(legacy.query('PRAGMA table_info(account)').all()).toEqual([])
    expect(legacy.query('SELECT provider_srl FROM token').all()).toEqual([])
    const row = legacy.query('SELECT * FROM provider').get() as Record<string, unknown>
    expect(row.user_password).toBe('hash')
    expect(row.data).toBeUndefined()
    expect(row.uid).toBeUndefined()
  }
  finally
  {
    legacy.close()
  }
})


const api = new Elysia().state('service', { dev: false }).onError(onErrorAfter).use(auth).use(app)
const hash = Password.hashPassword('initial')

function request(path: string, method = 'POST', token = '', body?: object)
{
  return api.handle(new Request(`http://localhost/auth/${path}`, {
    method,
    headers: { authorization: token, ...(body && { 'content-type': 'application/json' }) },
    body: JSON.stringify(body),
  }))
}

function setup()
{
  db.run('DELETE FROM token')
  db.run('DELETE FROM account')
  db.run("INSERT INTO account (uid, password, created_at) VALUES ('test_id', ?, 'date')", [ hash ])
}

async function login()
{
  const response = await request('login/', 'POST', '', { id: 'test_id', password: 'initial' })
  expect(response.status).toBe(200)
  const result = await response.json() as { data: { access: string, refresh: string, expires: number } }
  expect(result.data.access).toHaveLength(32)
  return result.data
}

test('account profile, login and password change', async () => {
  setup()
  expect(() => db.run("INSERT INTO account (uid, password, created_at) VALUES ('TEST_ID', 'hash', 'date')")).toThrow()
  expect((await request('provider/', 'GET')).status).toBe(404)
  expect(await (await request('ready-login/')).json()).toMatchObject({ data: [ { name: 'password', type: 'password' } ] })
  expect((await request('login/', 'POST', '', { id: 'test_id', password: 'wrong' })).status).toBe(401)
  const { access, refresh } = await login()
  const profile = await (await request('account/', 'GET', access)).json()
  expect(profile).toMatchObject({ data: { uid: 'test_id' } })
  expect(JSON.stringify(profile)).not.toContain('password')
  expect(JSON.stringify(profile)).not.toContain(hash)
  expect((await request('account/', 'PATCH', access, {})).status).toBe(400)
  expect((await request('account/', 'PATCH', access, { name: '', email: 'me@example.com' })).status).toBe(200)
  expect(await (await request('checkin/', 'POST', access)).json()).toMatchObject({
    data: { account: { uid: 'test_id', name: '', email: 'me@example.com' } },
  })
  expect((await request('account/', 'PATCH', access, { id: 'renamed', password: 'updated' })).status).toBe(200)
  expect((await request('checkin/', 'POST', access)).status).toBe(401)
  expect((await request('renew/', 'POST', '', { refresh })).status).toBe(401)
  expect((await request('login/', 'POST', '', { id: 'renamed', password: 'initial' })).status).toBe(401)
  expect((await request('login/', 'POST', '', { id: 'renamed', password: 'updated' })).status).toBe(200)
  expect(db.getData({ table: 'account' }).data.email).toBe('me@example.com')
})

test('strict access lookup, renewal, replay and logout', async () => {
  setup()
  const first = await login()
  const second = await login()
  expect(first.access).not.toBe(second.access)
  expect(first.refresh).not.toBe(second.refresh)
  for (const value of [ first.access.slice(1), '%', '_'.repeat(32), first.access + 'a' ])
  {
    expect((await request('checkin/', 'POST', value)).status).toBe(401)
  }
  db.run("UPDATE token SET created_at = '2000-01-01T00:00:00Z' WHERE refresh = ?", [ first.refresh ])
  expect(() => checkingToken(null, { usePublic: true, accessToken: first.access })).toThrow()
  const renew = () => request('renew/', 'POST', '', { refresh: first.refresh })
  const results = await Promise.all([ renew(), renew() ])
  expect(results.map(r => r.status).sort()).toEqual([ 200, 401 ])
  expect((await request('logout/', 'POST', second.access)).status).toBe(200)
  expect((await request('renew/', 'POST', '', { refresh: second.refresh })).status).toBe(401)
})

test('invalid, expired and mismatched refresh claims are rejected even on DB match', async () => {
  setup()
  const session = await login()
  const srl = db.getData({ table: 'account' }).data.srl
  for (const refresh of [
    sign({ srl }, 'wrong', { expiresIn: 60 }),
    sign({ srl }, 'test-refresh', { expiresIn: -1 }),
    sign({ srl: srl + 1 }, 'test-refresh', { expiresIn: 60 }),
    sign({ srl, kind: 'access' }, 'test-refresh', { expiresIn: 60 }),
    sign({ srl }, 'test-refresh'),
  ])
  {
    db.run('UPDATE token SET refresh = ?', [ refresh ])
    expect((await request('renew/', 'POST', '', { refresh })).status).toBe(401)
    expect((await request('checkin/', 'POST', session.access)).status).toBe(200)
  }
})

test('public tokens are read-only, non-renewable and revocable', async () => {
  setup()
  const { access } = await login()
  const response = await request('token/', 'PUT', access, { description: 'site' })
  const { data } = await response.json() as { data: { access: string, srl: number } }
  expect(checkingToken(null, { accessToken: data.access, usePublic: true }).public).toBe(true)
  expect((await request('account/', 'GET', data.access)).status).toBe(401)
  expect(db.getData({ table: 'token', where: 'expires IS NULL' }).data.refresh).toBeNull()
  const list = await request('token/?mod=account', 'GET', access)
  expect(await list.json()).toMatchObject({ data: { index: [ { account: { uid: 'test_id' }, access: data.access } ] } })
  expect((await request(`token/${data.srl}/`, 'PATCH', access, { description: 'updated' })).status).toBe(200)
  expect((await request(`token/${data.srl}/`, 'DELETE', access)).status).toBe(200)
  expect(() => checkingToken(null, { accessToken: data.access, usePublic: true })).toThrow()
})

test('account migration is atomic, repeatable and preserves password tokens only', () => {
  const legacy = new Database(':memory:')
  try
  {
    legacy.run(`PRAGMA foreign_keys = ON;
      CREATE TABLE provider (srl INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, uid TEXT, data TEXT, created_at TEXT);
      CREATE TABLE token (srl INTEGER PRIMARY KEY AUTOINCREMENT, provider_srl INTEGER REFERENCES provider(srl) ON DELETE CASCADE,
        access TEXT UNIQUE, refresh TEXT, expires INTEGER, description TEXT, created_at TEXT);
      CREATE INDEX idx_token_expires ON token(expires);
      INSERT INTO provider VALUES (2, 'google', 'old', '{}', 'date');
      INSERT INTO token VALUES (1, 2, 'old', 'old-refresh', 10, NULL, 'date');`)
    expect(() => migrate(legacy)).toThrow()
    legacy.run("INSERT INTO provider VALUES (7, 'password', 'test', ?, 'date')", [ JSON.stringify({ password: hash, name: 'Test' }) ])
    legacy.run(`INSERT INTO provider VALUES (8, 'password', 'other', '{}', 'date');
      INSERT INTO token VALUES (3, 7, 'access', 'refresh', 10, NULL, 'date');
      INSERT INTO token VALUES (4, 7, 'public', 'ignored', NULL, 'site', 'date');`)
    expect(() => migrate(legacy)).toThrow()
    legacy.run("UPDATE provider SET uid = 'TEST', data = ? WHERE srl = 8", [ JSON.stringify({ password: hash }) ])
    expect(() => migrate(legacy)).toThrow()
    legacy.run("UPDATE provider SET uid = 'other' WHERE srl = 8")
    legacy.run("INSERT INTO token VALUES (5, 7, 'x' || printf('%032d', 0), NULL, NULL, NULL, 'date')")
    legacy.run("INSERT INTO token VALUES (6, 7, 'y' || printf('%032d', 0), NULL, NULL, NULL, 'date')")
    expect(() => migrate(legacy)).toThrow()
    expect(legacy.query('SELECT provider_srl FROM token WHERE srl = 3').get()).toEqual({ provider_srl: 7 })
    legacy.run('DELETE FROM token WHERE srl >= 5')
    expect(migrate(legacy)).toBe(true)
    expect(migrate(legacy)).toBe(false)
    expect(legacy.query('SELECT uid FROM account WHERE srl = 8').get()).toEqual({ uid: 'other' })
    expect(legacy.query('SELECT * FROM account WHERE srl = 7').get()).toMatchObject({ srl: 7, uid: 'test', name: 'Test', password: hash })
    expect(legacy.query('SELECT srl, account_srl, access, refresh FROM token ORDER BY srl').all()).toEqual([
      { srl: 3, account_srl: 7, access: 'access', refresh: 'refresh' },
      { srl: 4, account_srl: 7, access: 'public', refresh: null },
    ])
    expect(legacy.query('PRAGMA foreign_key_check').all()).toEqual([])
  }
  finally
  {
    legacy.close()
  }
})

test('legacy JWT sessions and public token suffixes remain usable', async () => {
  setup()
  const { srl, uid } = db.getData({ table: 'account' }).data
  const access = sign({ srl, uid }, 'test-access', { expiresIn: 60 })
  const refresh = sign({ srl }, 'test-refresh', { expiresIn: 120 })
  const oldPublic = sign({ srl, uid }, 'test-access', { expiresIn: -1 })
  db.run(`INSERT INTO token (account_srl, access, expires, refresh, created_at)
    VALUES (?, ?, 60, ?, ${DB.DATE_TIME}), (?, ?, NULL, NULL, ${DB.DATE_TIME})`,
    [ srl, access, refresh, srl, oldPublic ])
  expect((await request('checkin/', 'POST', access.slice(-32))).status).toBe(200)
  expect(checkingToken(null, { accessToken: oldPublic.slice(-32), usePublic: true }).public).toBe(true)
  expect((await request('renew/', 'POST', '', { refresh })).status).toBe(200)
  expect((await request('checkin/', 'POST', access.slice(-32))).status).toBe(401)
})

test('CLI installs a single account and reset revokes login sessions only', () => {
  const path = join(directory, 'cli')
  function cli(args: string[], input = '', status = 0)
  {
    const result = Bun.spawnSync([ process.execPath, '--no-env-file', 'src/util.ts', ...args ], {
      cwd: join(import.meta.dir, '..'),
      env: { ...Bun.env, PATH_DATA: path },
      stdin: Buffer.from(input),
    })
    expect(result.exitCode).toBe(status)
  }
  cli([ 'install', '--id', 'local', '--name', 'Local', '--password', 'initial' ])
  const installed = new Database(join(path, 'db.sqlite'), { readwrite: true })
  try
  {
    expect(migrate(installed)).toBe(false)
    installed.run(`INSERT INTO token (account_srl, access, expires, created_at)
      VALUES (1, 'login', 60, 'date'), (1, 'site', NULL, 'date')`)
    cli([ 'reset-password' ], 'changed\n')
    const row = installed.query<{ password: string }, []>('SELECT password FROM account').get()
    expect(Password.verifyPassword('changed', row!.password)).toBe(true)
    expect(installed.query('SELECT expires FROM token ORDER BY srl').all()).toEqual([ { expires: 0 }, { expires: null } ])
    installed.run("INSERT INTO account (uid, password, created_at) VALUES ('002', ?, 'date')", [ hash ])
    installed.run("INSERT INTO token (account_srl, access, expires, created_at) VALUES (1, 'one', 60, 'date'), (2, 'two', 60, 'date')")
    cli([ 'reset-password' ], 'ignored\n', 1)
    cli([ 'reset-password', '--id', 'missing' ], 'ignored\n', 1)
    cli([ 'reset-password', '--id', '002' ], 'new-password\n')
    expect(installed.query('SELECT password FROM account WHERE srl = 1').get()).toEqual(row)
    const other = installed.query<{ password: string }, []>('SELECT password FROM account WHERE srl = 2').get()
    expect(Password.verifyPassword('new-password', other!.password)).toBe(true)
    expect(installed.query('SELECT access FROM token WHERE expires > 0').all()).toEqual([ { access: 'one' } ])
  }
  finally
  {
    installed.close()
  }
})

test('failed rotation rolls back and JWT expiry is checked on public reads', async () => {
  setup()
  const { refresh } = await login()
  db.run(`CREATE TRIGGER fail_issue BEFORE INSERT ON token BEGIN SELECT RAISE(ABORT, 'test'); END`)
  try
  {
    expect((await request('renew/', 'POST', '', { refresh })).status).toBe(500)
  }
  finally
  {
    db.run('DROP TRIGGER fail_issue')
  }
  expect((await request('renew/', 'POST', '', { refresh })).status).toBe(200)
  const { srl, uid } = db.getData({ table: 'account' }).data
  for (const access of [
    sign({ srl, uid }, 'test-access', { expiresIn: -1 }),
    sign({ srl, uid }, 'wrong', { expiresIn: 60 }),
    sign({ srl, kind: 'refresh' }, 'test-access', { expiresIn: 60 }),
  ])
  {
    db.run('UPDATE token SET access = ? WHERE expires > 0', [ access ])
    expect(checkingToken(null, { accessToken: access.slice(-32), usePublic: true, useThrow: false })).toBeNull()
  }
})

test('old user_id database upgrades directly with content intact', () => {
  const legacy = new Database(':memory:')
  try
  {
    legacy.run(`CREATE TABLE article (title TEXT);
      INSERT INTO article VALUES ('keep');
      CREATE TABLE provider (srl INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT, user_id TEXT,
        user_name TEXT, user_avatar TEXT, user_email TEXT, user_password TEXT, created_at TEXT);
      CREATE TABLE token (srl INTEGER PRIMARY KEY AUTOINCREMENT, provider_srl INTEGER REFERENCES provider(srl),
        access TEXT UNIQUE, refresh TEXT, expires INTEGER, description TEXT, created_at TEXT);`)
    legacy.run("INSERT INTO provider VALUES (9, 'password', 'old', 'Name', NULL, NULL, ?, 'date')", [ hash ])
    expect(migrate(legacy)).toBe(true)
    expect(legacy.query('SELECT uid, name, password FROM account').get()).toEqual({ uid: 'old', name: 'Name', password: hash })
    expect(legacy.query('SELECT title FROM article').get()).toEqual({ title: 'keep' })
  }
  finally
  {
    legacy.close()
  }
})

test('single account index upgrades without losing tokens or passkeys', () => {
  const legacy = new Database(':memory:')
  try
  {
    legacy.run(seed.replace('CREATE UNIQUE INDEX idx_account_uid_nocase ON account(uid COLLATE NOCASE);',
      'CREATE UNIQUE INDEX idx_single_account ON account((1));'))
    legacy.run(`INSERT INTO account (uid, password, created_at) VALUES ('first', 'hash', 'date');
      INSERT INTO token (account_srl, access, created_at) VALUES (1, 'keep', 'date');
      INSERT INTO passkey (account_srl, rp_id, user_handle, credential_id, public_key, counter, transports, name, created_at)
      VALUES (1, 'example.com', 'handle', 'key', X'01', 0, '[]', 'key', 'date')`)
    const insert = "INSERT INTO account (uid, password, created_at) VALUES ('second', 'hash', 'date')"
    expect(() => legacy.run(insert)).toThrow()
    expect(migrate(legacy)).toBe(true)
    legacy.run(insert)
    expect(migrate(legacy)).toBe(false)
    expect(legacy.query('SELECT access FROM token').get()).toEqual({ access: 'keep' })
    expect(legacy.query('SELECT account_srl FROM passkey').get()).toEqual({ account_srl: 1 })
  }
  finally
  {
    legacy.close()
  }
})

test('equal accounts share content and manage only their own credentials', async () => {
  setup()
  const first = await login()
  const avatar = 'https://example.com/second.png'
  const create = { current_password: 'initial', id: 'second', password: 'another', email: 'two@example.com', avatar }
  expect((await request('accounts/', 'GET')).status).toBe(401)
  expect((await request('account/', 'PUT', first.access, { ...create, current_password: 'bad' })).status).toBe(401)
  const response = await request('account/', 'PUT', first.access, create)
  expect(response.status).toBe(200)
  const { data: added } = await response.json() as { data: { srl: number } }
  expect((await request('account/', 'PUT', first.access, { ...create, id: 'SECOND' })).status).toBe(409)
  const logged = await request('login/', 'POST', '', { id: 'SECOND', password: 'another' })
  const { data: second } = await logged.json() as { data: { access: string, refresh: string } }
  const list = await (await request('accounts/', 'GET', second.access)).json()
  expect(list).toMatchObject({ data: { total: 2, index: [ { uid: 'test_id', avatar: null }, { uid: 'second', avatar } ] } })
  expect(JSON.stringify(list)).not.toContain('password')
  expect(JSON.stringify(list)).not.toContain('two@example.com')
  expect((await request('account/', 'PATCH', second.access, { id: 'TEST_ID' })).status).toBe(409)
  expect((await request('account/', 'PATCH', second.access, { name: 'Second' })).status).toBe(200)
  expect(await (await request('account/', 'GET', first.access)).json()).toMatchObject({ data: { uid: 'test_id' } })

  const write = (path: string, method: string, authorization: string, body: object) => api.handle(new Request(`http://localhost/app/${path}`, {
    method, headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(body),
  }))
  expect((await write('', 'PUT', second.access, { code: 'shared', name: 'Shared' })).status).toBe(200)
  expect((await write('shared/', 'PATCH', first.access, { name: 'Updated' })).status).toBe(200)

  const issue = async (access: string) => {
    const response = await request('token/', 'PUT', access, { description: 'site' })
    const result = await response.json() as { data: { srl: number, access: string } }
    return result.data
  }
  const one = await issue(first.access)
  const two = await issue(second.access)
  expect((await request('account/', 'PUT', one.access, create)).status).toBe(401)
  expect(await (await request('token/', 'GET', first.access)).json()).toMatchObject({
    data: { total: 1, index: [ { access: one.access } ] },
  })
  expect((await request(`token/${two.srl}/`, 'PATCH', first.access, { description: 'other' })).status).toBe(204)
  expect((await request(`token/${two.srl}/`, 'DELETE', first.access)).status).toBe(204)
  expect(checkingToken(null, { accessToken: two.access, usePublic: true }).account_srl).toBe(added.srl)
  const remove = (srl: number, current_password = 'initial') => request(`account/${srl}/`, 'DELETE', first.access, { current_password })
  expect((await remove(added.srl, 'another')).status).toBe(401)
  db.run(`INSERT INTO passkey (account_srl, rp_id, user_handle, credential_id, public_key, counter, transports, name, created_at)
    VALUES (?, 'example.com', 'handle', 'key', X'01', 0, '[]', 'key', 'date')`, [ added.srl ])
  db.run("CREATE TRIGGER prevent_delete BEFORE DELETE ON account BEGIN SELECT RAISE(ABORT, 'stop'); END")
  try
  {
    expect((await remove(added.srl)).status).toBe(500)
    expect((await request('checkin/', 'POST', second.access)).status).toBe(200)
    expect(db.getCount({ table: 'passkey' }).data).toBe(1)
  }
  finally
  {
    db.run('DROP TRIGGER prevent_delete')
  }
  expect((await remove(added.srl)).status).toBe(200)
  expect((await remove(added.srl)).status).toBe(404)
  expect((await request('checkin/', 'POST', second.access)).status).toBe(401)
  expect((await request('renew/', 'POST', '', { refresh: second.refresh })).status).toBe(401)
  expect(() => checkingToken(null, { accessToken: two.access, usePublic: true })).toThrow()
  expect(db.getCount({ table: 'passkey' }).data).toBe(0)
  expect(db.getData({ table: 'app', where: "code = 'shared'" }).data.name).toBe('Updated')
  const owner = checkingToken(null, { accessToken: first.access }).account_srl
  expect((await remove(owner)).status).toBe(409)
  expect(checkingToken(null, { accessToken: one.access, usePublic: true }).account_srl).toBe(owner)
})
