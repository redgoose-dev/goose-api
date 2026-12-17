import { afterAll, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { isoCBOR } from '@simplewebauthn/server/helpers'
import { Elysia } from 'elysia'
import { migrate } from '../resource/migrate'
import DB, { db } from '@/classes/DB'
import Password from '@/classes/Password'
import { PASSKEY_TIMEOUT } from '@/classes/Passkey'
import { onErrorAfter } from '@/libs/service'
import auth from '@/routes/auth/__index'

const seed = await Bun.file(new URL('../resource/seed.sql', import.meta.url)).text()
const directory = mkdtempSync(join(import.meta.dir, 'passkey-test-'))
const originalPath = DB.PATH
const rp = 'example.com'
const origin = 'https://admin.example.com'
const secondOrigin = 'https://cms.example.com'
const env = {
  AUTH_PASSWORD_ACCESS_SECRET: 'test-access',
  AUTH_PASSWORD_REFRESH_SECRET: 'test-refresh',
  AUTH_PASSWORD_ACCESS_EXPIRES: '1h',
  AUTH_PASSWORD_REFRESH_EXPIRES: '1d',
  AUTH_PASSKEY_RP_ID: rp,
  AUTH_PASSKEY_RP_NAME: 'Test',
  AUTH_PASSKEY_ORIGIN: `${origin}, ${secondOrigin}`,
}
const original = Object.keys(env).map(key => [ key, Bun.env[key] ] as const)
Object.assign(Bun.env, env)
DB.PATH = join(directory, 'db.sqlite')
const connection = new Database(DB.PATH, { create: true })
connection.run(seed)
connection.run("INSERT INTO account (uid, password, created_at) VALUES ('local', ?, 'date')", [ Password.hashPassword('initial') ])
connection.close()

afterAll(() => {
  db.close()
  DB.PATH = originalPath
  for (const [ key, value ] of original)
  {
    if (value === undefined) delete Bun.env[key]
    else Bun.env[key] = value
  }
  rmSync(directory, { recursive: true, force: true })
})

const api = new Elysia().state('service', { dev: false }).onError(onErrorAfter).use(auth)
const password = { password: 'initial' }
function request(path: string, token = '', body?: object, method = 'POST')
{
  return api.handle(new Request(`http://localhost/auth/${path}/`, {
    method,
    headers: { authorization: token, ...(body && { 'content-type': 'application/json' }) },
    body: JSON.stringify(body),
  }))
}

type Options = { challenge: string, user: { id: string }, authenticatorSelection: object, excludeCredentials: object[] }
type Session = { access: string, refresh: string }
type Saved = { srl: number, name: string }
type List = { total: number, index: [Saved, Saved & { last_used_at: string }] }

async function data<T = unknown>(path: string, token = '', body?: object, method = 'POST')
{
  const response = await request(path, token, body, method)
  expect(response.status).toBe(200)
  const result = await response.json() as { data: T }
  return result.data
}

function hash(bytes: string | Buffer)
{
  return createHash('sha256').update(bytes).digest()
}

// 테스트 전용 ES256 인증기. 등록은 none attestation, 로그인은 실제 개인키로 서명한다.
function authenticator()
{
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const jwk = publicKey.export({ format: 'jwk' })
  const id = randomBytes(32)
  const encoded = id.toString('base64url')
  const common = { id: encoded, rawId: encoded, type: 'public-key', clientExtensionResults: {}, authenticatorAttachment: 'platform' }
  const cose = isoCBOR.encode(new Map<number, number | Uint8Array>([
    [ 1, 2 ], [ 3, -7 ], [ -1, 1 ], [ -2, Buffer.from(jwk.x!, 'base64url') ], [ -3, Buffer.from(jwk.y!, 'base64url') ],
  ]))
  function registration(challenge: string)
  {
    const client = Buffer.from(JSON.stringify({ challenge, type: 'webauthn.create', origin }))
    const authData = Buffer.concat([ hash(rp), Buffer.from([ 0x45 ]), Buffer.alloc(20), Buffer.from([ 0, id.length ]), id, cose ])
    const attestation = isoCBOR.encode(new Map<string, string | Uint8Array | Map<string, string>>([
      [ 'fmt', 'none' ], [ 'attStmt', new Map() ], [ 'authData', authData ],
    ]))
    return {
      challenge,
      name: 'First',
      credential: {
        ...common,
        response: {
          clientDataJSON: client.toString('base64url'),
          attestationObject: Buffer.from(attestation).toString('base64url'),
          transports: [ 'internal' ],
        },
      },
    }
  }
  function assertion(challenge: string, userHandle: string, counter: number, site = secondOrigin, flags = 5, domain = rp)
  {
    const client = Buffer.from(JSON.stringify({ challenge, type: 'webauthn.get', origin: site }))
    const authData = Buffer.concat([ hash(domain), Buffer.from([ flags, 0, 0, 0, counter ]) ])
    const signature = sign('sha256', Buffer.concat([ authData, hash(client) ]), privateKey)
    return {
      challenge,
      credential: {
        ...common,
        response: {
          clientDataJSON: client.toString('base64url'),
          authenticatorData: authData.toString('base64url'),
          signature: signature.toString('base64url'),
          userHandle,
        },
      },
    }
  }
  return { registration, assertion }
}

test('passkey migration preserves existing data and rolls back conflicts', () => {
  const legacy = new Database(':memory:')
  try
  {
    expect(() => migrate(legacy)).toThrow()
    legacy.run(seed.split('-- table passkey')[0]!)
    legacy.run("INSERT INTO account (uid, password, created_at) VALUES ('local', 'hash', 'date')")
    legacy.run("INSERT INTO token (account_srl, access, created_at) VALUES (1, 'preserve', 'date')")
    legacy.run('CREATE INDEX idx_passkey_rp_account ON account(uid)')
    expect(() => migrate(legacy)).toThrow()
    legacy.run('DROP INDEX idx_passkey_rp_account')
    expect(migrate(legacy)).toBe(true)
    expect(migrate(legacy)).toBe(false)
    expect(legacy.query('SELECT access FROM token').get()).toEqual({ access: 'preserve' })
    expect(legacy.query('PRAGMA foreign_key_check').all()).toEqual([])
  }
  finally
  {
    legacy.close()
  }
})

test('disabled passkeys preserve password login', async () => {
  db.run('ALTER TABLE passkey RENAME TO before_migration')
  try
  {
    expect(await data('ready-login')).toEqual([ { name: 'password', type: 'password' } ])
    expect((await request('passkey/login/options')).status).toBe(404)
  }
  finally
  {
    db.run('ALTER TABLE before_migration RENAME TO passkey')
  }
  try
  {
    for (const site of [ '', 'https://wrong.example.org', 'http://admin.example.com', 'https://*.example.com' ])
    {
      Bun.env.AUTH_PASSKEY_ORIGIN = site
      expect(await data('ready-login')).toEqual([ { name: 'password', type: 'password' } ])
      expect((await request('passkey/login/options')).status).toBe(404)
    }
    expect((await data<Session>('login', '', { id: 'local', ...password })).access).toHaveLength(32)
  }
  finally
  {
    Object.assign(Bun.env, env)
  }
})

test('register, authenticate, reject invalid assertions, rename and remove keys', async () => {
  const register = 'passkey/register/options'
  const save = 'passkey/register/verify'
  const login = 'passkey/login/options'
  const verify = 'passkey/login/verify'
  const session = async () => (await data<Session>('login', '', { id: 'local', ...password })).access
  const access = await session()
  const other = await session()
  const site = await data<Session>('token', access, { description: 'site' }, 'PUT')
  expect((await request(register, site.access, password)).status).toBe(401)
  expect((await request(register, access, { password: 'bad' })).status).toBe(401)
  expect((await request(login)).status).toBe(404)
  expect((await request('passkey', site.access, undefined, 'GET')).status).toBe(401)
  expect((await request('passkey/1', site.access, password, 'DELETE')).status).toBe(401)
  expect((await request(verify, '', {})).status).toBe(422)
  const key = authenticator()
  const options = await data<Options>(register, access, password)
  expect(options.authenticatorSelection).toMatchObject({ residentKey: 'required', userVerification: 'required' })
  const handle = options.user.id
  const registration = key.registration(options.challenge)
  expect((await request(save, other, registration)).status).toBe(401)
  const saved = await data<Saved>(save, access, registration)
  expect((await request(save, access, registration)).status).toBe(401)
  const duplicate = await data<Options>(register, access, password)
  expect(duplicate.user.id).toBe(handle)
  expect(duplicate.excludeCredentials).toHaveLength(1)
  expect((await request(save, access, key.registration(duplicate.challenge))).status).toBe(409)
  const next = await data<Options>(register, access, password)
  const second = await data<Saved>(save, access, authenticator().registration(next.challenge))
  expect(await data('ready-login')).toContainEqual({ name: 'passkey', type: 'passkey' })
  const challenge = async () => (await data<Options>(login)).challenge
  const tampered = key.assertion(await challenge(), handle, 1)
  tampered.challenge = await challenge()
  expect((await request(verify, '', tampered)).status).toBe(401)
  const assertion = key.assertion(await challenge(), handle, 1)
  const { clientExtensionResults, ...withoutExtensions } = assertion.credential
  const { rawId, ...withoutRawId } = withoutExtensions
  const { userHandle, ...withoutHandle } = withoutExtensions.response
  expect((await request(verify, '', { ...assertion, credential: withoutRawId })).status).toBe(422)
  expect((await request(verify, '', {
    ...assertion, credential: { ...withoutExtensions, response: withoutHandle },
  })).status).toBe(422)
  const sessionData = await data<Session>(verify, '', { ...assertion, credential: withoutExtensions })
  expect(sessionData.access).toHaveLength(32)
  expect((await request('checkin', sessionData.access)).status).toBe(200)
  expect((await request('renew', '', { refresh: sessionData.refresh })).status).toBe(200)
  expect((await request(verify, '', assertion)).status).toBe(401)
  for (const invalid of [
    key.assertion(await challenge(), handle, 1),
    key.assertion(await challenge(), handle, 2, 'https://bad.example.com'),
    key.assertion(await challenge(), handle, 2, origin, 1),
    key.assertion(await challenge(), handle, 2, origin, 5, 'other.example.com'),
    key.assertion(await challenge(), 'wrong', 2),
  ])
  {
    expect((await request(verify, '', invalid)).status).toBe(401)
  }
  const invalid = key.assertion(await challenge(), handle, 2)
  invalid.credential.response.signature = 'AAAA'
  expect((await request(verify, '', invalid)).status).toBe(401)
  expect((await request(verify, '', key.assertion(invalid.challenge, handle, 2))).status).toBe(401)
  const expired = key.assertion(await challenge(), handle, 2)
  const now = Date.now
  try
  {
    Date.now = () => now() + PASSKEY_TIMEOUT + 1
    expect((await request(verify, '', expired)).status).toBe(401)
  }
  finally
  {
    Date.now = now
  }
  expect((await request(`passkey/${saved.srl}`, access, { name: 'Laptop' }, 'PATCH')).status).toBe(200)
  const list = await data<List>('passkey', access, undefined, 'GET')
  expect(list.total).toBe(2)
  expect(list.index[1].name).toBe('Laptop')
  expect(list.index[1].last_used_at).toBeString()
  expect(Object.keys(list.index[1]).sort()).toEqual([ 'created_at', 'last_used_at', 'name', 'srl' ])
  expect((await request(`passkey/${saved.srl}`, access, { password: 'bad' }, 'DELETE')).status).toBe(401)
  await data('account', access, { id: 'peer', current_password: password.password, ...password }, 'PUT')
  const peer = await data<Session>('login', '', { id: 'peer', ...password })
  expect(await data('passkey', peer.access, undefined, 'GET')).toEqual({ total: 0, index: [] })
  expect((await request(`passkey/${saved.srl}`, peer.access, { name: 'Other' }, 'PATCH')).status).toBe(404)
  expect((await request(`passkey/${saved.srl}`, peer.access, password, 'DELETE')).status).toBe(404)
  const peerKey = authenticator()
  const peerOptions = await data<Options>(register, peer.access, password)
  expect(peerOptions.user.id).not.toBe(handle)
  expect(peerOptions.excludeCredentials).toHaveLength(0)
  await data(save, peer.access, peerKey.registration(peerOptions.challenge))
  const signed = peerKey.assertion(await challenge(), peerOptions.user.id, 1)
  // 브라우저 직렬화가 rawId와 확장 결과를 누락해도 테스트 페이지는 원본 바이트를 사용한다.
  const page = await Bun.file(new URL('./passkey-test.html', import.meta.url)).text()
  const script = page.slice(page.indexOf('function decode('), page.indexOf("$('loginForm').onsubmit"))
  const browserKey = {
    id: signed.credential.id,
    type: signed.credential.type,
    rawId: Buffer.from(signed.credential.rawId, 'base64url'),
    response: Object.fromEntries(Object.entries(signed.credential.response).map(([ key, value ]) => [
      key, Buffer.from(value, 'base64url'),
    ])),
    toJSON: () => ({ id: signed.credential.id }),
  }
  const credential = await runInNewContext(script + '\nauthenticate(options, false)', {
    options: { challenge: signed.challenge },
    PublicKeyCredential: {},
    navigator: { credentials: { get: async () => browserKey } },
    notify: () => {},
    atob, btoa,
  })
  expect(credential).toMatchObject({
    rawId: signed.credential.rawId, clientExtensionResults: {}, response: signed.credential.response,
  })
  const peerSession = await data<Session>(verify, '', { challenge: signed.challenge, credential })
  expect(await data('account', peerSession.access, undefined, 'GET')).toMatchObject({ uid: 'peer' })
  const peerId = (await data<{ srl: number }>('account', peer.access, undefined, 'GET')).srl
  expect((await request(`account/${peerId}`, peer.access, { current_password: password.password }, 'DELETE')).status).toBe(200)
  expect((await request('checkin', peerSession.access)).status).toBe(401)
  const pending = key.assertion(await challenge(), handle, 2)
  for (const item of [ saved, second ])
  {
    expect((await request(`passkey/${item.srl}`, access, password, 'DELETE')).status).toBe(200)
  }
  expect(await data('ready-login')).toEqual([ { name: 'password', type: 'password' } ])
  expect((await request(verify, '', pending)).status).toBe(401)
  expect(await session()).toHaveLength(32)
})

test('single migration CLI updates an account database once', () => {
  const path = join(directory, 'upgrade.sqlite')
  const previous = new Database(path, { create: true })
  try
  {
    previous.run(seed.split('-- table passkey')[0]!)
  }
  finally
  {
    previous.close()
  }

  for (const message of [ 'Migration complete.', 'Schema is already current.' ])
  {
    const result = Bun.spawnSync([ process.execPath, '--no-env-file', 'resource/migrate.ts', path ], {
      cwd: join(import.meta.dir, '..'),
    })
    expect(result.exitCode).toBe(0)
    expect(result.stdout.toString().trim()).toBe(message)
  }
})

test('passkey test page requires development mode and DEBUG', () => {
  for (const [ mode, debug, expected ] of [
    [ 'development', 'true', '200 no-store true' ],
    [ 'production', 'true', '404' ],
    [ 'development', 'false', '404' ],
  ] as const)
  {
    const result = Bun.spawnSync([ process.execPath, '--no-env-file', 'tests/passkey-page.ts' ], {
      cwd: join(import.meta.dir, '..'),
      env: { NODE_ENV: mode, DEBUG: debug },
    })
    expect(result.exitCode).toBe(0)
    expect(result.stdout.toString().trim()).toStartWith(expected)
  }
})
