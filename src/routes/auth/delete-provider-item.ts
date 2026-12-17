import DB, { db } from '@/classes/DB'
import { PROVIDER_CODE } from '@/classes/provider'
import ServiceError from '@/classes/ServiceError'

export default async function deleteProviderItem(srl: number)
{
  let _transaction = false
  try
  {
    _transaction = db.transaction('begin')
    const values = { '$srl': srl, '$code': PROVIDER_CODE.PASSWORD }
    const count = db.getCount({
      table: DB.TABLE.PROVIDER,
      where: 'srl = $srl AND code = $code',
      values,
    })
    if (!(count.data > 0))
    {
      throw new ServiceError('Provider not found.', { status: 204 })
    }

    const remaining = db.getCount({
      table: DB.TABLE.PROVIDER,
      where: 'srl != $srl AND code = $code',
      values,
    })
    if (!remaining.data)
    {
      throw new ServiceError('Cannot delete the last password account.', { status: 400 })
    }

    // 프로바이더 삭제
    db.deleteData({
      table: DB.TABLE.PROVIDER,
      where: 'srl = $srl AND code = $code',
      values,
    })

    // 토큰 테이블에서 만료 시간을 0으로 변경
    db.editData({
      table: DB.TABLE.TOKEN,
      where: 'provider_srl = $srl',
      values: { '$srl': srl },
      set: [ 'expires = 0' ],
    })

    // commit transaction
    _transaction = db.transaction('commit')
  }
  catch (_e: any)
  {
    // collback transaction
    db.transaction('rollback', _transaction)

    throw new ServiceError('Failed delete provider.', {
      status: _e.status,
      text: _e.message,
      cause: _e,
    })
  }
}
