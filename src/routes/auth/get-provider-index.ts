import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import { PROVIDER_CODE } from '@/classes/provider'
import { getPublicProvider } from './__helper'

export default async function getProviderIndex()
{
  try
  {
    const code = PROVIDER_CODE.PASSWORD
    const provider = db.getData({
      table: DB.TABLE.PROVIDER,
      where: 'code = $code',
      values: { '$code': code },
    }).data
    const index = provider ? [ { code, account: getPublicProvider(provider), auth_url: null } ] : []

    return {
      total: index.length,
      index,
    }
  }
  catch (_e: any)
  {
    throw new ServiceError('Failed to get Provider index.', {
      status: _e.status,
      text: _e.message,
      cause: _e,
    })
  }
}
