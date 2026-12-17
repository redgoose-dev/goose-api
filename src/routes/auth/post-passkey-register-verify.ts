import { verifyRegistrationResponse } from '@simplewebauthn/server'
import DB, { db } from '@/classes/DB'
import Passkey, { requirePasskeyConfig } from '@/classes/Passkey'
import ServiceError from '@/classes/ServiceError'
import type { CheckinToken } from '@/libs/verify'
import { verifyPasskey } from './__helper'
import type { AuthModel } from './__model'

export default async function registerVerify(token: CheckinToken, body: AuthModel['registerVerify'])
{
  const { rpID, origins } = requirePasskeyConfig()
  const owner = Passkey.consume(body.challenge, rpID, token.srl)
  if (owner?.account !== token.account_srl) throw new ServiceError('Invalid session.', { status: 401 })
  const result = await verifyPasskey(verifyRegistrationResponse({
    response: body.credential,
    expectedChallenge: body.challenge,
    expectedOrigin: origins,
    expectedRPID: rpID,
    requireUserVerification: true,
  }))
  const credential = result.registrationInfo?.credential
  if (!credential || credential.id !== body.credential.id) throw new ServiceError('Invalid credential.', { status: 401 })

  const name = body.name.trim()
  const saved = db.run(`INSERT INTO passkey
    (account_srl, rp_id, user_handle, credential_id, public_key, counter, transports, name, created_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ${DB.DATE_TIME}
    WHERE EXISTS (SELECT 1 FROM token WHERE srl = ? AND account_srl = ? AND expires > 0)
    AND NOT EXISTS (SELECT 1 FROM passkey WHERE account_srl = ? AND rp_id = ? AND user_handle != ?)
    ON CONFLICT(credential_id) DO NOTHING`, [
    owner.account, rpID, owner.handle, credential.id, credential.publicKey, credential.counter,
    JSON.stringify(credential.transports ?? []), name, token.srl, owner.account, owner.account, rpID, owner.handle,
  ])
  if (!saved.changes) throw new ServiceError('Registration conflict.', { status: 409 })
  return { srl: Number(saved.lastInsertRowid), name }
}
