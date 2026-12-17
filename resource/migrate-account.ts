import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { migrateProvider } from './migrate-provider'

export function migrateAccount(db: Database): boolean
{
  return db.transaction(() => {
    function columns(table: string)
    {
      return db.query<{ name: string }, [string]>('SELECT name FROM pragma_table_info(?)').all(table).map(row => row.name)
    }

    const account = columns('account')
    const token = columns('token')
    const provider = columns('provider')
    if (account.length)
    {
      if (!provider.length && token.includes('account_srl') && !token.includes('provider_srl')
        && [ 'srl', 'uid', 'password', 'name', 'email', 'avatar', 'created_at' ].every(key => account.includes(key))) return false
      throw new Error('Incomplete account migration.')
    }
    if (!provider.length || !token.includes('provider_srl')) throw new Error('Unsupported schema.')
    migrateProvider(db)
    const rows = db.query<{ srl: number, password: unknown }, []>(
      "SELECT srl, json_extract(data, '$.password') AS password FROM provider WHERE code = 'password'"
    ).all()
    if (rows.length !== 1 || typeof rows[0]?.password !== 'string' || !rows[0].password)
    {
      throw new Error('Expected exactly one password account with a password hash.')
    }

    // 새 설치와 같은 제약과 인덱스를 사용한다.
    const seed = readFileSync(new URL('./seed.sql', import.meta.url), 'utf8')
    const schema = seed.match(/-- table `account`([\s\S]*?)-- end auth/)?.[1]
    if (!schema) throw new Error('Missing account schema.')
    db.run('ALTER TABLE token RENAME TO old_token')
    db.run('DROP INDEX IF EXISTS idx_token_expires')
    db.run(schema)
    db.run(`INSERT INTO account (srl, uid, password, name, email, avatar, created_at)
      SELECT srl, uid, json_extract(data, '$.password'), json_extract(data, '$.name'),
        json_extract(data, '$.email'), json_extract(data, '$.avatar'), created_at
      FROM provider WHERE code = 'password'`)
    db.run(`INSERT INTO token (srl, account_srl, access, expires, refresh, description, created_at)
      SELECT srl, provider_srl, access, expires, CASE WHEN expires > 0 THEN refresh END, description, created_at
      FROM old_token WHERE provider_srl IN (SELECT srl FROM account)`)
    db.run(`UPDATE sqlite_sequence SET seq = max(seq, coalesce((SELECT seq FROM sqlite_sequence WHERE name = 'old_token'), 0))
      WHERE name = 'token'`)
    db.run('DROP TABLE old_token')
    db.run('DROP TABLE provider')
    if (db.query('PRAGMA foreign_key_check').get()) throw new Error('Invalid foreign key after migration.')
    return true
  }).immediate()
}

if (import.meta.main)
{
  const path = process.argv[2]
  if (!path) throw new Error('Usage: bun run resource/migrate-account.ts /absolute/path/db.sqlite')
  const db = new Database(path, { readwrite: true, create: false })
  try
  {
    db.run('PRAGMA foreign_keys = ON')
    console.log(migrateAccount(db) ? 'Account migration complete.' : 'Account schema is already current.')
  }
  finally
  {
    db.close()
  }
}
