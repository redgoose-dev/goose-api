import { db } from './DB'
import ServiceError from './ServiceError'

export function passkeyConfig()
{
  const rpName = Bun.env.AUTH_PASSKEY_RP_NAME?.trim()
  const rpID = Bun.env.AUTH_PASSKEY_RP_ID?.trim().toLowerCase()
  const origins = Bun.env.AUTH_PASSKEY_ORIGIN?.split(',').map(value => value.trim())
  if (!rpName || !rpID || !origins?.length || !/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(rpID)) return null
  for (const origin of origins)
  {
    if (!URL.canParse(origin)) return null
    const url = new URL(origin)
    if (url.origin !== origin || (url.hostname !== rpID && !url.hostname.endsWith(`.${rpID}`))) return null
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) return null
  }
  // 환경변수를 먼저 배포해도 기존 DB에서는 비밀번호 로그인을 유지한다.
  if (!db.getData({ table: 'sqlite_master', field: 'name', where: "type = 'table' AND name = 'passkey'" }).data) return null
  return { rpName, rpID, origins }
}

export function requirePasskeyConfig()
{
  const config = passkeyConfig()
  if (!config) throw new ServiceError('Passkeys disabled.', { status: 404 })
  return config
}

type Owner = { session: number, account: number, handle: string }
type Pending = { rpID: string, expires: number, timer: ReturnType<typeof setTimeout>, owner?: Owner }

export const PASSKEY_TIMEOUT = 300_000

export default class Passkey {

  private static pending = new Map<string, Pending>()

  static remember(challenge: string, rpID: string, owner?: Owner)
  {
    const now = Date.now()
    for (const [ key, item ] of this.pending)
    {
      if (item.expires <= now || (owner && owner.session === item.owner?.session))
      {
        clearTimeout(item.timer)
        this.pending.delete(key)
      }
    }
    if (this.pending.size >= 1024) throw new ServiceError('Too many challenges.', { status: 429 })
    const timer = setTimeout(() => this.pending.delete(challenge), PASSKEY_TIMEOUT)
    timer.unref()
    this.pending.set(challenge, { rpID, expires: now + PASSKEY_TIMEOUT, timer, owner })
  }

  static consume(challenge: string, rpID: string, session?: number)
  {
    const item = this.pending.get(challenge)
    if (!item || item.rpID !== rpID || item.owner?.session !== session || item.expires <= Date.now())
    {
      throw new ServiceError('Invalid challenge.', { status: 401 })
    }
    clearTimeout(item.timer)
    this.pending.delete(challenge)
    return item.owner
  }
}
