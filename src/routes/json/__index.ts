import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { BaseModel } from '@/libs/models'
import { JsonModel } from './__model'

const route = new Elysia({
  prefix: '/json',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: JsonModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get JSON index.',
    data,
  }
})

// 🌻 Detail
import { default as getItem } from './get-item'
route.get('/:srl/', {
  params: BaseModel.paramsSrl,
  query: JsonModel.getItemQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getItem({
    srl: ctx.params.srl,
    query: ctx.query,
  })
  return {
    message: 'Complete get JSON item.',
    data,
  }
})

// 🌱 Create
import { default as putItem } from './put-item'
route.put('/', {
  body: JsonModel.putItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await putItem({ body: ctx.body })
  return {
    message: 'Complete add JSON.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/:srl/', {
  params: BaseModel.paramsSrl,
  body: JsonModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchItem({
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update JSON.'
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/:srl/', {
  params: BaseModel.paramsSrl,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem(ctx.params.srl)
  return 'Complete delete JSON.'
})

export default route
