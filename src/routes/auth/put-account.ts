import DB, { db } from '@/classes/DB'
import Password from '@/classes/Password'
import ServiceError from '@/classes/ServiceError'
import { confirmPassword } from './__helper'
import type { AuthModel } from './__model'

export default function putAccount(actor: number, body: AuthModel['putAccountBody'])
{
  confirmPassword(actor, body.current_password)
  const result = db.run(`INSERT INTO account (uid, password, name, avatar, email, created_at)
    VALUES (?, ?, ?, ?, ?, ${DB.DATE_TIME}) ON CONFLICT DO NOTHING`, [
    body.id, Password.hashPassword(body.password), body.name ?? null, body.avatar ?? null, body.email ?? null,
  ])
  if (!result.changes) throw new ServiceError('Account ID already exists.', { status: 409 })
  return { srl: Number(result.lastInsertRowid), uid: body.id }
}
