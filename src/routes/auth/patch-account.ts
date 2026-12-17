import DB, { db } from '@/classes/DB'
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
    db.editData({ table: DB.TABLE.ACCOUNT, where: 'srl = $srl', set, values })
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
