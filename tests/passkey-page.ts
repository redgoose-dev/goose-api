import { Elysia } from 'elysia'
import auth from '@/routes/auth/__index'
import { onErrorAfter } from '@/libs/service'
import DB from '@/classes/DB'

DB.PATH = ':memory:'
const app = new Elysia().state('service', { dev: true }).onError(onErrorAfter).use(auth)
const response = await app.handle(new Request('http://localhost/auth/passkey-test/'))
console.log(response.status, response.headers.get('cache-control'), (await response.text()).includes('패스키 테스트'))
