import { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'

export default function deleteTokenItem(account: number, srl: number)
{
  const result = db.run('UPDATE token SET expires = 0 WHERE srl = ? AND account_srl = ? AND expires IS NULL',
    [ srl, account ])
  if (!result.changes) throw new ServiceError('Token not found.', { status: 204 })
}
