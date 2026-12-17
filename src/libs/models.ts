import { t } from 'elysia'
import type { UnwrapSchema } from 'elysia'
import ServiceError from '@/classes/ServiceError'
import { PATTERN_CODE } from './validation'

/**
 * # `_a` 파라메터 사용하기
 * `t.Object({ ...BaseModel.modelAuthQuery.properties })` 로 객체 붙이기
 */

export const BaseModel = {

  modelAuthQuery: t.Object({
    '_a': t.Optional(t.String()),
  }),

  paramsSrl: t.Object({
    srl: t.Number(),
  }),
  paramsCode: t.Object({
    code: t.String(),
  }),
  paramsSrlCode: t.Object({
    srl: t.String(),
  }),

  paramsTableSelect: t.Object({
    table: t.Optional(t.String()),
    where: t.Optional(t.Union([ t.String(), t.ArrayString(t.String()) ])),
    values: t.Optional(t.Record(t.String(), t.Any())),
    join: t.Optional(t.Union([ t.String(), t.ArrayString(t.String()) ])),
  }),

  booleanLike: t.Codec(t.Union([
    t.Boolean(),
    t.Literal('true'),
    t.Literal('false'),
    t.Numeric({ minimum: 0, maximum: 1 }),
    t.Literal('0'),
    t.Literal('1'),
  ]))
    .Decode((value) => {
      if (typeof value === 'string') return value === 'true' || value === '1'
      return Boolean(value)
    })
    .Encode((value) => value),

} as const

export type BaseModel = {
  [k in keyof typeof BaseModel]: UnwrapSchema<typeof BaseModel[k]>
}

// 본문 검증과 숫자 변환 전에 경로의 원래 표기를 검사한다.
export function checkPathId(value: string, pattern: RegExp)
{
  if (!pattern.test(value)) throw new ServiceError('Not Found', { status: 404 })
}

const codePattern = new RegExp(PATTERN_CODE)

export const srlRoute = {
  params: BaseModel.paramsSrl,
  transform: ({ params }: { params: { srl: string } }) => {
    checkPathId(params.srl, /^[0-9]+$/)
  },
}

export const srlCodeRoute = {
  params: BaseModel.paramsSrlCode,
  transform: ({ params }: { params: { srl: string } }) => {
    checkPathId(params.srl, codePattern)
  },
}
