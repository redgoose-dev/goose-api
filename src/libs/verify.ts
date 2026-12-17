import DB, { db } from '@/classes/DB'
import Token from '@/classes/Token'
import ServiceError from '@/classes/ServiceError'

/**
 * 이메일 주소 검증하기
 */
export function verifyEmail(address: string): boolean
{
  if (!address) return false
  const emailRegex = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{1,}))$/;
  return emailRegex.test(String(address).toLowerCase())
}

/**
 * 아이디 검증하기
 */
export function verifyId(str: string): boolean
{
  return /^[a-zA-Z0-9_-]+$/.test(String(str))
}

/**
 * 토큰 검사하기
 */
type CheckingTokenOptions = {
  accessToken?: string
  usePublic?: boolean
  useThrow?: boolean
}

export type CheckinToken = {
  srl: number
  account_srl: number
  public: boolean
}

export function checkingToken(ctx: unknown, op: CheckingTokenOptions & { useThrow: false }): CheckinToken | null
export function checkingToken(ctx: unknown, op?: CheckingTokenOptions): CheckinToken
export function checkingToken(ctx: unknown, op: CheckingTokenOptions = {}): CheckinToken | null
{
  try
  {
    const access = op.accessToken ?? getAccessToken(ctx)
    if (typeof access !== 'string' || !/^[A-Za-z0-9_-]{32}$/.test(access))
    {
      throw new ServiceError('Invalid token.', { status: 401 })
    }
    const row = db.getData({
      table: DB.TABLE.TOKEN,
      where: 'substr(access, -32) = $access AND account_srl IN (SELECT srl FROM account)',
      values: { '$access': access },
    }).data
    if (!row || row.expires === 0 || (row.expires === null && !op.usePublic))
    {
      throw new ServiceError('Invalid token.', { status: 401 })
    }
    if (row.expires !== null)
    {
      const end = Date.parse(row.created_at.replace(' ', 'T')) + row.expires * 1000
      if (!Number.isFinite(end) || Date.now() >= end)
      {
        throw new ServiceError('Expired token.', { status: 401 })
      }
      Token.verifyJwt('access', row.access, row.account_srl)
    }
    return { srl: row.srl, account_srl: row.account_srl, public: row.expires === null }
  }
  catch (error)
  {
    if (op.useThrow === false && error instanceof ServiceError && error.status === 401) return null
    throw error
  }
}

function getAccessToken(ctx: any): string
{
  return ctx?.request?.token
    || ctx?.query?.['_a']
    || ctx?.headers?.authorization
    || ctx?.request?.headers?.get('authorization')
    || ''
}
