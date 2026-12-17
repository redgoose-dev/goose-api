import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { classifySrlCode } from '@/libs/service'
import { BaseModel } from '@/libs/models'
import { NestModel } from './__model'

const route = new Elysia({
  prefix: '/nest',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: NestModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get Nest index.',
    data,
  }
})

// 🌻 Detail
import { default as getItem } from './get-item'
route.get('/:srl/', {
  params: BaseModel.paramsSrlCode,
  query: NestModel.getItemQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getItem({
    ...classifySrlCode(ctx.params.srl),
    query: ctx.query,
  })
  return {
    message: 'Complete get Nest item.',
    data,
  }
})

// 🌱 Create
import { default as putItem } from './put-item'
route.put('/', {
  body: NestModel.putItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await putItem({
    body: ctx.body,
  })
  return {
    message: 'Complete add Nest.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/:srl/', {
  params: BaseModel.paramsSrl,
  body: NestModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchItem({
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update Nest.'
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/:srl/', {
  params: BaseModel.paramsSrl,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem(ctx.params.srl)
  return 'Complete delete Nest.'
})

export default route
