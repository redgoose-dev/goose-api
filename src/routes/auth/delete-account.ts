import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import { confirmPassword } from './__helper'

export default function deleteAccount(actor: number, srl: number, password: string)
{
  const transaction = db.transaction('begin')
  try
  {
    confirmPassword(actor, password)
    const target = db.getData({
      table: DB.TABLE.ACCOUNT,
      field: 'srl',
      where: 'srl = $srl',
      values: { '$srl': srl },
    })
    if (!target.data) throw new ServiceError('Account not found.', { status: 404 })
    if (db.getCount({ table: DB.TABLE.ACCOUNT }).data <= 1)
    {
      throw new ServiceError('Cannot delete the last account.', { status: 409 })
    }

    // 런타임 연결의 외래키 설정과 관계없이 모든 인증 수단을 함께 정리한다.
    db.run('DELETE FROM passkey WHERE account_srl = ?', [ srl ])
    db.run('DELETE FROM token WHERE account_srl = ?', [ srl ])
    db.run('DELETE FROM account WHERE srl = ?', [ srl ])
    db.transaction('commit')
  }
  catch (error)
  {
    db.transaction('rollback', transaction)
    throw error
  }
}
