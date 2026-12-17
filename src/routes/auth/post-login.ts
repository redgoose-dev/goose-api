import DB, { db } from '@/classes/DB'
import Password from '@/classes/Password'
import ServiceError from '@/classes/ServiceError'
import Token from '@/classes/Token'
import type { AuthModel } from './__model'

export default function postLogin({ body }: { body: AuthModel['postLoginBody'] })
{
  const account = db.getData({
    table: DB.TABLE.ACCOUNT,
    field: 'srl, uid, password',
    where: 'uid = $uid COLLATE NOCASE',
    values: { '$uid': body.id },
  }).data
  if (!account || !Password.verifyPassword(body.password, account.password))
  {
    throw new ServiceError('Failed login.', { status: 401 })
  }
  return Token.issue({ srl: account.srl, uid: account.uid })
}
