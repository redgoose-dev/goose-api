import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { BaseModel } from '@/libs/models'
import { CategoryModel } from './__model'

const route = new Elysia({
  prefix: '/category',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: CategoryModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get Category index.',
    data,
  }
})

// 🌻 Detail
import { default as getItem } from './get-item'
route.get('/:srl/', {
  params: BaseModel.paramsSrl,
  query: CategoryModel.getItemQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getItem({
    srl: ctx.params.srl,
    query: ctx.query,
  })
  return {
    message: 'Complete get Category item.',
    data,
  }
})

// 🌱 Create
import { default as putItem } from './put-item'
route.put('/', {
  body: CategoryModel.putItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await putItem({ body: ctx.body })
  return {
    message: 'Complete add Category.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/:srl/', {
  params: BaseModel.paramsSrl,
  body: CategoryModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchItem({
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update Category.'
})

// 🌳 Change order
import { default as patchChangeOrder } from './patch-change-order'
route.patch('/change-order/', {
  body: CategoryModel.patchChangeOrderBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchChangeOrder({
    body: ctx.body,
  })
  return 'Complete change order Category.'
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/:srl/', {
  params: BaseModel.paramsSrl,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem(ctx.params.srl)
  return 'Complete delete Category.'
})

export default route
