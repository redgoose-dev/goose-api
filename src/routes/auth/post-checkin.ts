import { getAccount } from './__helper'

export default function postCheckin(srl: number)
{
  const { created_at, ...account } = getAccount(srl)
  return { account }
}
