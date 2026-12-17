import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import { PROVIDER_CODE } from '@/classes/provider'

export default async function postReadyLogin()
{
  try
  {
    const code = PROVIDER_CODE.PASSWORD
    const count = db.getCount({
      table: DB.TABLE.PROVIDER,
      where: 'code = $code',
      values: { '$code': code },
    })
    return count.data > 0 ? [ { name: code, type: code } ] : []
  }
  catch (_e: any)
  {
    throw new ServiceError('Failed get ready login data.', {
      status: _e.status,
      text: _e.message,
      cause: _e,
    })
  }
}
