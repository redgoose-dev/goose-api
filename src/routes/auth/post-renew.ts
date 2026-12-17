import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import Token from '@/classes/Token'
import { getAccount } from './__helper'

export default function postRenew(refresh: string)
{
  const row = db.getData({
    table: DB.TABLE.TOKEN,
    field: 'account_srl, description',
    where: 'refresh = $refresh AND expires > 0',
    values: { '$refresh': refresh },
  }).data
  if (!row) throw new ServiceError('Invalid refresh token.', { status: 401 })
  Token.verifyJwt('refresh', refresh, row.account_srl)

  const transaction = db.transaction('begin')
  try
  {
    // 이전 버전에서 같은 초에 중복 발급한 refresh도 한 번만 소비한다.
    const result = db.run('UPDATE token SET expires = 0 WHERE refresh = ? AND expires > 0', [ refresh ])
    if (!result.changes) throw new ServiceError('Invalid refresh token.', { status: 401 })
    const data = Token.issue(getAccount(row.account_srl), row.description === 'passkey login' ? 'passkey' : 'password')
    db.transaction('commit')
    return data
  }
  catch (error)
  {
    db.transaction('rollback', transaction)
    throw error
  }
}
