import { db } from '@/classes/DB'
import Password from '@/classes/Password'
import ServiceError from '@/classes/ServiceError'
import type { AuthModel } from './__model'

export default function patchAccount(srl: number, body: AuthModel['patchAccountBody'])
{
  const set: string[] = []
  const values: Record<string, string | number> = { '$srl': srl }
  for (const field of [ 'uid', 'name', 'avatar', 'email', 'password' ] as const)
  {
    const value = field === 'uid' ? body.id : body[field]
    if (value === undefined) continue
    set.push(`${field} = $${field}`)
    values[`$${field}`] = field === 'password' ? Password.hashPassword(value) : value
  }
  if (!set.length) throw new ServiceError('No changes.', { status: 400 })

  const transaction = db.transaction('begin')
  try
  {
    const result = db.run(`UPDATE OR IGNORE account SET ${set.join(', ')} WHERE srl = $srl`, values)
    if (!result.changes) throw new ServiceError('Account ID already exists.', { status: 409 })
    if (body.password !== undefined)
    {
      db.run('UPDATE token SET expires = 0 WHERE account_srl = ? AND expires > 0', [ srl ])
    }
    db.transaction('commit')
  }
  catch (error)
  {
    db.transaction('rollback', transaction)
    throw error
  }
}
