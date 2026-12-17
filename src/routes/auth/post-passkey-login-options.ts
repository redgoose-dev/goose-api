import { generateAuthenticationOptions } from '@simplewebauthn/server'
import Passkey, { PASSKEY_TIMEOUT, requirePasskeyConfig } from '@/classes/Passkey'
import ServiceError from '@/classes/ServiceError'
import { hasPasskey } from './__helper'

export default async function loginOptions()
{
  const { rpID } = requirePasskeyConfig()
  if (!hasPasskey(rpID)) throw new ServiceError('No passkey registered.', { status: 404 })
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'required',
    timeout: PASSKEY_TIMEOUT,
  })
  Passkey.remember(options.challenge, rpID)
  return options
}
