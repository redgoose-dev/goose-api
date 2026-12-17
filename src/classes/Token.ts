import { randomBytes, randomUUID } from 'node:crypto'
import { sign, verify } from 'jsonwebtoken'
import type { SignOptions } from 'jsonwebtoken'
import DB, { db } from './DB'
import ServiceError from './ServiceError'

type Identity = { srl: number, uid: string }
type Kind = 'access' | 'refresh'

function secret(kind: Kind)
{
  const key = kind === 'access' ? Bun.env.AUTH_PASSWORD_ACCESS_SECRET : Bun.env.AUTH_PASSWORD_REFRESH_SECRET
  if (!key) throw new Error('Missing token secret.')
  return key
}

function createJwt(kind: Kind, account: Identity)
{
  const lifetime = kind === 'access' ? Bun.env.AUTH_PASSWORD_ACCESS_EXPIRES : Bun.env.AUTH_PASSWORD_REFRESH_EXPIRES
  if (!lifetime) throw new Error('Missing token lifetime.')
  return sign({
    kind,
    srl: account.srl,
    ...(kind === 'access' && { uid: account.uid }),
  }, secret(kind), {
    algorithm: 'HS256',
    jwtid: randomUUID(),
    expiresIn: lifetime as SignOptions['expiresIn'],
  })
}

export default class Token {

  static verifyJwt(kind: Kind, jwt: string, accountSrl: number)
  {
    const key = secret(kind)
    try
    {
      const payload = verify(jwt, key, { algorithms: [ 'HS256' ] })
      if (typeof payload === 'string') throw new Error('Invalid claims.')
      // 이전 JWT는 용도 필드 없이 access에만 로그인 아이디를 포함했다.
      const legacyKind = 'uid' in payload || 'user_id' in payload ? 'access' : 'refresh'
      const purpose = payload.kind === undefined ? legacyKind : payload.kind
      if (payload.srl === accountSrl && typeof payload.exp === 'number' && purpose === kind)
      {
        return payload.exp
      }
    }
    catch
    {
      // 서명과 만료 실패를 같은 인증 오류로 처리한다.
    }
    throw new ServiceError('Invalid token.', { status: 401 })
  }

  static issue(account: Identity, method: 'password' | 'passkey' = 'password')
  {
    const access = createJwt('access', account)
    const refresh = createJwt('refresh', account)
    const expires = Token.verifyJwt('access', access, account.srl) - Math.floor(Date.now() / 1000)
    Token.verifyJwt('refresh', refresh, account.srl)
    db.run(`INSERT INTO token (account_srl, access, expires, refresh, description, created_at)
      VALUES (?, ?, ?, ?, ?, ${DB.DATE_TIME})`, [ account.srl, access, expires, refresh, `${method} login` ])
    return { access: access.slice(-32), expires, refresh }
  }

  static issuePublic(accountSrl: number, description: string)
  {
    const access = randomBytes(24).toString('base64url')
    const result = db.run(`INSERT INTO token (account_srl, access, description, created_at)
      VALUES (?, ?, ?, ${DB.DATE_TIME})`, [ accountSrl, access, description ])
    return { srl: Number(result.lastInsertRowid), account_srl: accountSrl, access, description }
  }
}
