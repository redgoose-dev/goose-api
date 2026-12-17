import { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'
import type { AuthModel } from './__model'

type PatchTokenItem = {
  account: number
  srl: number
  body: AuthModel['patchTokenBody']
}

export default function patchToken({ account, srl, body }: PatchTokenItem)
{
  const result = db.run('UPDATE token SET description = ? WHERE srl = ? AND account_srl = ? AND expires IS NULL',
    [ body.description, srl, account ])
  if (!result.changes) throw new ServiceError('Token not found.', { status: 204 })
}
