import DB, { db } from '@/classes/DB'
import { requirePasskeyConfig } from '@/classes/Passkey'

export default function getPasskeys(account: number)
{
  const { rpID } = requirePasskeyConfig()
  const index = db.getIndex({
    table: DB.TABLE.PASSKEY,
    field: 'srl, name, created_at, last_used_at',
    where: 'account_srl = $account AND rp_id = $rp',
    values: { '$account': account, '$rp': rpID },
    order: 'srl desc',
  }).data
  return { total: index.length, index }
}
