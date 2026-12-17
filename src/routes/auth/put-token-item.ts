import Token from '@/classes/Token'
import type { CheckinToken } from '@/libs/verify'
import type { AuthModel } from './__model'

type PutTokenItemParams = {
  body: AuthModel['putTokenBody']
  token: CheckinToken
}

export default function putTokenItem({ body, token }: PutTokenItemParams)
{
  return Token.issuePublic(token.account_srl, body.description)
}
