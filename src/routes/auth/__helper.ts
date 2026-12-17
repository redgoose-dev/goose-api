import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'

export function getAccount(srl: number)
{
  const row = db.getData({
    table: DB.TABLE.ACCOUNT,
    field: 'srl, uid, name, email, avatar, created_at',
    where: 'srl = $srl',
    values: { '$srl': srl },
  }).data
  if (!row) throw new ServiceError('Account not found.', { status: 401 })
  return {
    srl: row.srl,
    uid: row.uid,
    ...(typeof row.name === 'string' && { name: row.name }),
    ...(typeof row.email === 'string' && { email: row.email }),
    ...(typeof row.avatar === 'string' && { avatar: row.avatar }),
    created_at: row.created_at,
  }
}
