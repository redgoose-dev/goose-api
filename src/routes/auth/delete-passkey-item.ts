import { db } from '@/classes/DB'
import { requirePasskeyConfig } from '@/classes/Passkey'
import ServiceError from '@/classes/ServiceError'
import { confirmPassword } from './__helper'

export default function deletePasskey(account: number, srl: number, password: string)
{
  const { rpID } = requirePasskeyConfig()
  confirmPassword(account, password)
  const result = db.run('DELETE FROM passkey WHERE srl = ? AND account_srl = ? AND rp_id = ?', [ srl, account, rpID ])
  if (!result.changes) throw new ServiceError('Passkey not found.', { status: 404 })
}
