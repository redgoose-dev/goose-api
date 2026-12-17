import { randomBytes } from 'node:crypto'
import { passkeyConfig } from '@/classes/Passkey'

export default async function getPasskeyTest()
{
  const config = passkeyConfig()
  const nonce = randomBytes(18).toString('base64')
  const template = await Bun.file(new URL('../../../tests/passkey-test.html', import.meta.url)).text()
  const html = template.replaceAll('__NONCE__', nonce)
    .replace('__RP_ID__', config?.rpID ?? '')
    .replace('__ORIGINS__', encodeURIComponent(JSON.stringify(config?.origins ?? [])))
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'`,
    },
  })
}
