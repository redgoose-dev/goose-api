import { generateRegistrationOptions } from '@simplewebauthn/server'
import DB, { db } from '@/classes/DB'
import Passkey, { PASSKEY_TIMEOUT, requirePasskeyConfig } from '@/classes/Passkey'
import type { CheckinToken } from '@/libs/verify'
import { confirmPassword, getAccount } from './__helper'

export default async function registerOptions(token: CheckinToken, password: string)
{
  const { rpID, rpName } = requirePasskeyConfig()
  confirmPassword(token.account_srl, password)
  const account = getAccount(token.account_srl)
  const keys: { credential_id: string, user_handle: string }[] = db.getIndex({
    table: DB.TABLE.PASSKEY,
    field: 'credential_id, user_handle',
    where: 'account_srl = $account AND rp_id = $rp',
    values: { '$account': account.srl, '$rp': rpID },
  }).data
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: account.uid,
    userDisplayName: account.name || account.uid,
    userID: keys[0] ? Buffer.from(keys[0].user_handle, 'base64url') : undefined,
    excludeCredentials: keys.map(key => ({ id: key.credential_id })),
    timeout: PASSKEY_TIMEOUT,
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    attestationType: 'none',
  })
  Passkey.remember(options.challenge, rpID, { account: account.srl, session: token.srl, handle: options.user.id })
  return options
}
