import { verifyAuthenticationResponse } from '@simplewebauthn/server'
import DB, { db } from '@/classes/DB'
import Passkey, { requirePasskeyConfig } from '@/classes/Passkey'
import ServiceError from '@/classes/ServiceError'
import Token from '@/classes/Token'
import { getAccount, verifyPasskey } from './__helper'
import type { AuthModel } from './__model'

export default async function loginVerify(body: AuthModel['loginVerify'])
{
  const { rpID, origins } = requirePasskeyConfig()
  Passkey.consume(body.challenge, rpID)
  const key = db.getData({
    table: DB.TABLE.PASSKEY,
    where: 'credential_id = $id AND rp_id = $rp AND user_handle = $handle',
    values: {
      '$id': body.credential.id,
      '$rp': rpID,
      '$handle': body.credential.response.userHandle,
    },
  }).data
  if (!key) throw new ServiceError('Invalid credential.', { status: 401 })
  const result = await verifyPasskey(verifyAuthenticationResponse({
    response: {
      ...body.credential,
      clientExtensionResults: body.credential.clientExtensionResults ?? {},
    },
    expectedChallenge: body.challenge,
    expectedOrigin: origins,
    expectedRPID: rpID,
    requireUserVerification: true,
    credential: {
      id: key.credential_id,
      publicKey: new Uint8Array(key.public_key),
      counter: key.counter,
    },
  }))

  const transaction = db.transaction('begin')
  try
  {
    const updated = db.run(`UPDATE passkey SET counter = ?, last_used_at = ${DB.DATE_TIME}
      WHERE srl = ? AND counter = ?`, [ result.authenticationInfo.newCounter, key.srl, key.counter ])
    if (!updated.changes) throw new ServiceError('Invalid credential.', { status: 401 })
    const data = Token.issue(getAccount(key.account_srl), 'passkey')
    db.transaction('commit')
    return data
  }
  catch (error)
  {
    db.transaction('rollback', transaction)
    throw error
  }
}
