import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'

function columns(db: Database, table: string)
{
  return db.query<{ name: string }, [string]>('SELECT name FROM pragma_table_info(?)').all(table).map(row => row.name)
}

function migrateAccount(db: Database, schema: string): boolean
{
  const account = columns(db, 'account')
  const token = columns(db, 'token')
  const provider = columns(db, 'provider')
  if (![ 'srl', 'access', 'expires', 'refresh', 'description', 'created_at' ].every(key => token.includes(key)))
  {
    throw new Error('Unsupported token schema.')
  }
  if (account.length)
  {
    if (!provider.length && token.includes('account_srl') && !token.includes('provider_srl')
      && [ 'srl', 'uid', 'password', 'name', 'email', 'avatar', 'created_at' ].every(key => account.includes(key))) return false
    throw new Error('Incomplete account migration.')
  }

  const legacy = [ 'user_id', 'user_password', 'user_name', 'user_email', 'user_avatar' ]
  const json = [ 'uid', 'data' ]
  const isLegacy = legacy.every(key => provider.includes(key)) && json.every(key => !provider.includes(key))
  const isJson = json.every(key => provider.includes(key)) && legacy.every(key => !provider.includes(key))
  if ((!isLegacy && !isJson) || !token.includes('provider_srl') || token.includes('account_srl'))
  {
    throw new Error('Unsupported provider schema.')
  }

  // 두 기존 형식을 바로 account로 복사해 중간 테이블 변환을 생략한다.
  const password = isLegacy ? 'user_password' : "json_extract(data, '$.password')"
  const rows = db.query<{ hash: unknown }, []>(`SELECT ${password} AS hash FROM provider WHERE code = 'password'`).all()
  if (!rows.length || rows.some(row => typeof row.hash !== 'string' || !row.hash))
  {
    throw new Error('Expected password accounts with nonempty hashes.')
  }

  const fields = isLegacy
    ? 'user_id, user_password, user_name, user_email, user_avatar'
    : `uid, json_extract(data, '$.password'), json_extract(data, '$.name'),
       json_extract(data, '$.email'), json_extract(data, '$.avatar')`
  db.run('ALTER TABLE token RENAME TO old_token')
  db.run('DROP INDEX IF EXISTS idx_token_expires')
  db.run(schema)
  db.run(`INSERT INTO account (srl, uid, password, name, email, avatar, created_at)
    SELECT srl, ${fields}, created_at FROM provider WHERE code = 'password'`)

  db.run(`INSERT INTO token (srl, account_srl, access, expires, refresh, description, created_at)
    SELECT srl, provider_srl, access, expires, CASE WHEN expires > 0 THEN refresh END, description, created_at
    FROM old_token WHERE provider_srl IN (SELECT srl FROM account)`)
  db.run(`UPDATE sqlite_sequence SET seq = max(seq, coalesce((SELECT seq FROM sqlite_sequence WHERE name = 'old_token'), 0))
    WHERE name = 'token'`)
  db.run('DROP TABLE old_token')
  db.run('DROP TABLE provider')
  return true
}

function migrateAccountIndexes(db: Database): boolean
{
  const indexes = db.query<{ name: string }, []>("SELECT name FROM pragma_index_list('account')").all()
  const single = indexes.some(index => index.name === 'idx_single_account')
  const unique = indexes.some(index => index.name === 'idx_account_uid_nocase')
  if (!unique) db.run('CREATE UNIQUE INDEX idx_account_uid_nocase ON account(uid COLLATE NOCASE)')
  if (single) db.run('DROP INDEX idx_single_account')
  return single || !unique
}

function migratePasskey(db: Database, schema: string): boolean
{
  const table = db.query<{ sql: string }, []>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'passkey'").get()
  if (table)
  {
    if (table.sql.trim() !== schema.split(';')[0]?.trim()) throw new Error('Unexpected passkey schema.')
    return false
  }
  db.run(schema)
  return true
}

export function migrate(db: Database): boolean
{
  const seed = readFileSync(new URL('./seed.sql', import.meta.url), 'utf8')
  const account = seed.match(/-- table `account`([\s\S]*?)-- end auth/)?.[1]
  const passkey = seed.match(/-- table passkey([\s\S]*?)-- end passkey/)?.[1]
  if (!account || !passkey) throw new Error('Missing migration schema.')

  return db.transaction(() => {
    const accountChanged = migrateAccount(db, account)
    const indexesChanged = migrateAccountIndexes(db)
    const passkeyChanged = migratePasskey(db, passkey)
    if (db.query('PRAGMA foreign_key_check').get()) throw new Error('Invalid foreign key after migration.')
    return accountChanged || indexesChanged || passkeyChanged
  }).immediate()
}

if (import.meta.main)
{
  const path = process.argv[2]
  if (!path) throw new Error('Usage: bun run resource/migrate.ts /absolute/path/db.sqlite')
  const db = new Database(path, { readwrite: true, create: false })
  try
  {
    db.run('PRAGMA foreign_keys = ON')
    console.log(migrate(db) ? 'Migration complete.' : 'Schema is already current.')
  }
  finally
  {
    db.close()
  }
}
