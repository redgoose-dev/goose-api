import Password from '@/classes/Password'
import DB, { db } from '@/classes/DB'
import ServiceError from '@/classes/ServiceError'

export function getAccount(srl: number)
{
  const row = db.getData({
    table: DB.TABLE.ACCOUNT,
    field: 'srl, uid, name, email, avatar, created_at',
    where: 'srl = $srl',
    values: { '$srl': srl },
  }).data
  if (!row) throw new ServiceError('Account not found.', { status: 401 })
  return {
    srl: row.srl,
    uid: row.uid,
    ...(typeof row.name === 'string' && { name: row.name }),
    ...(typeof row.email === 'string' && { email: row.email }),
    ...(typeof row.avatar === 'string' && { avatar: row.avatar }),
    created_at: row.created_at,
  }
}

export function confirmPassword(srl: number, password: string)
{
  const row = db.getData({
    table: DB.TABLE.ACCOUNT,
    field: 'password',
    where: 'srl = $srl',
    values: { '$srl': srl },
  }).data
  if (!row || !Password.verifyPassword(password, row.password))
  {
    throw new ServiceError('Invalid password.', { status: 401 })
  }
}

export function hasPasskey(rpID: string)
{
  return db.getCount({
    table: DB.TABLE.PASSKEY,
    where: 'rp_id = $rpID AND account_srl IN (SELECT srl FROM account)',
    values: { '$rpID': rpID },
  }).data > 0
}

export async function verifyPasskey<T extends { verified: boolean }>(verification: Promise<T>)
{
  try
  {
    const result = await verification
    if (result.verified) return result
  }
  catch
  {
    // 인증기 응답이나 검증 오류의 상세 정보를 외부에 노출하지 않는다.
  }
  throw new ServiceError('Passkey verification failed.', { status: 401 })
}
