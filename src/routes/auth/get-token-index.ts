import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import MOD from '@/classes/MOD'
import type { AuthModel } from './__model'
import { getAccount } from './__helper'

type GetTokenIndexParams = {
  account: number
  query: AuthModel['getTokenQuery']
}

export default function getTokenIndex({ account, query }: GetTokenIndexParams)
{
  try
  {
    // expires = NULL 인 데이터만 조회 (공개용 토큰은 NULL)
    const _where = [ 'account_srl = $account', 'AND expires IS NULL' ]
    const _values: Record<string, string | number> = { '$account': account }
    if (query.token)
    {
      _where.push(`AND substr(access, -32) = $access`)
      _values['$access'] = query.token
    }

    // get count
    const count = db.getCount({
      table: DB.TABLE.TOKEN,
      where: _where,
      values: _values,
    })
    if (!(count.data > 0))
    {
      throw new ServiceError('Token not found.', { status: 204 })
    }

    // get data
    const index = db.getIndex({
      table: DB.TABLE.TOKEN,
      where: _where,
      values: _values,
      order: query.order,
    })

    // set MOD
    const _mod: MOD = new MOD(query.mod)

    // transform index
    if (index.data?.length > 0)
    {
      index.data = index.data.map((item: ZZ) => {
        // 안쓰는 키 삭제
        delete item.expires
        delete item.refresh
        // 공개용 엑세스 토큰으로 변환
        item.access = item.access.slice(-32)
        if (_mod.check('account')) item.account = getAccount(item.account_srl)
        return item
      })
    }
    else
    {
      index.data = []
    }

    return {
      total: count.data,
      index: index.data,
    }
  }
  catch (_e: any)
  {
    throw new ServiceError('Failed get Token index.', {
      status: _e.status,
      text: _e.message,
      cause: _e,
    })
  }
}
