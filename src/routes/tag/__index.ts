import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { TagModel } from './__model'

const route = new Elysia({
  prefix: '/tag',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: TagModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get Tag index.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/', {
  body: TagModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchItem({
    body: ctx.body,
  })
  return 'Complete update Tag.'
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/', {
  body: TagModel.deleteItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem({
    body: ctx.body,
  })
  return 'Complete delete Tag.'
})

export default route
