import DB, { db } from '@/classes/DB'
import { passkeyConfig } from '@/classes/Passkey'
import { hasPasskey } from './__helper'

export default function postReadyLogin()
{
  if (!db.getCount({ table: DB.TABLE.ACCOUNT }).data) return []
  const methods = [ { name: 'password', type: 'password' } ]
  const config = passkeyConfig()
  if (config && hasPasskey(config.rpID)) methods.push({ name: 'passkey', type: 'passkey' })
  return methods
}
