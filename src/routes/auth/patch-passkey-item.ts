import { db } from '@/classes/DB'
import { requirePasskeyConfig } from '@/classes/Passkey'
import ServiceError from '@/classes/ServiceError'

export default function patchPasskey(account: number, srl: number, name: string)
{
  const { rpID } = requirePasskeyConfig()
  const result = db.run('UPDATE passkey SET name = ? WHERE srl = ? AND account_srl = ? AND rp_id = ?',
    [ name.trim(), srl, account, rpID ])
  if (!result.changes) throw new ServiceError('Passkey not found.', { status: 404 })
}
