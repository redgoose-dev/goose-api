import { hashSync, genSaltSync, compareSync } from 'bcryptjs'

const PASSWORD_HASH_ROUND = 9

export default class Password {

  static hashPassword(pw: string): string
  {
    const salt = genSaltSync(PASSWORD_HASH_ROUND)
    return hashSync(pw, salt)
  }

  static verifyPassword(password: string, hashedPassword: string): boolean
  {
    return compareSync(String(password), hashedPassword)
  }
}
