import DB, { db } from '@/classes/DB'

export default function postReadyLogin()
{
  const count = db.getCount({ table: DB.TABLE.ACCOUNT })
  return count.data ? [ { name: 'password', type: 'password' } ] : []
}
