import { t } from 'elysia'
import type { UnwrapSchema } from 'elysia'
import { PATTERN_CODE, PATTERN_URL, PATTERN_EMAIL, PATTERN_MOD } from '@/libs/validation'

const encoded = t.String({ pattern: '^[A-Za-z0-9_-]+$', maxLength: 65536 })
const passkeyName = t.String({ minLength: 1, maxLength: 100, pattern: '\\S' })
const credential = {
  id: encoded,
  rawId: encoded,
  type: t.Literal('public-key'),
}

export const AuthModel = {

  registerOptions: t.Object({
    password: t.String({ minLength: 1 }),
  }),
  registerVerify: t.Object({
    challenge: encoded,
    name: passkeyName,
    credential: t.Object({
      ...credential,
      clientExtensionResults: t.Object({}),
      response: t.Object({
        clientDataJSON: encoded,
        attestationObject: encoded,
        transports: t.Optional(t.Array(t.String({ maxLength: 32 }), { maxItems: 16 })),
      }),
    }),
  }),
  loginVerify: t.Object({
    challenge: encoded,
    credential: t.Object({
      ...credential,
      clientExtensionResults: t.Optional(t.Object({})),
      response: t.Object({
        clientDataJSON: encoded,
        authenticatorData: encoded,
        signature: encoded,
        userHandle: encoded,
      }),
    }),
  }),
  patchPasskey: t.Object({ name: passkeyName }),
  deletePasskey: t.Object({ password: t.String({ minLength: 1 }) }),

  postRenewBody: t.Object({
    refresh: t.String(),
  }),

  postLoginBody: t.Object({
    id: t.String({ pattern: PATTERN_CODE }),
    password: t.String(),
  }),

  putAccountBody: t.Object({
    current_password: t.String({ minLength: 1 }),
    id: t.String({ pattern: PATTERN_CODE }),
    password: t.String({ minLength: 1 }),
    name: t.Optional(t.String()),
    avatar: t.Optional(t.String({ pattern: PATTERN_URL })),
    email: t.Optional(t.String({ pattern: PATTERN_EMAIL })),
  }),
  deleteAccountBody: t.Object({
    current_password: t.String({ minLength: 1 }),
  }),

  patchAccountBody: t.Object({
    id: t.Optional(t.String({ pattern: PATTERN_CODE })),
    name: t.Optional(t.String()),
    avatar: t.Optional(t.String({ pattern: PATTERN_URL })),
    email: t.Optional(t.String({ pattern: PATTERN_EMAIL })),
    password: t.Optional(t.String({ minLength: 1 })),
  }),

  getTokenQuery: t.Object({
    order: t.Optional(t.String({ pattern: '^(srl|created_at|description)( (asc|desc|ASC|DESC))?$' })),
    token: t.Optional(t.String()),
    mod: t.Optional(t.String({ pattern: PATTERN_MOD })),
  }),
  putTokenBody: t.Object({
    description: t.String(),
  }),
  patchTokenBody: t.Object({
    description: t.String(),
  }),

} as const

export type AuthModel = {
  [k in keyof typeof AuthModel]: UnwrapSchema<typeof AuthModel[k]>
}
