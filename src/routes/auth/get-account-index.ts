import DB, { db } from '@/classes/DB'

export default function getAccountIndex()
{
  const index = db.getIndex({
    table: DB.TABLE.ACCOUNT,
    field: 'srl, uid, name, avatar, created_at',
    order: 'srl asc',
  }).data
  return { total: index.length, index }
}
