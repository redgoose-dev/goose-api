import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { classifySrlCode } from '@/libs/service'
import { srlRoute, srlCodeRoute } from '@/libs/models'
import { FileModel } from './__model'

const route = new Elysia({
  prefix: '/file',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: FileModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: true })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get File index.',
    data,
  }
})

// 🌻 Detail
import { default as getItem } from './get-item'
route.get('/:srl/', {
  ...srlCodeRoute,
  query: FileModel.getItemQuery,
}, async (ctx) => {
  return await getItem({
    ...classifySrlCode(ctx.params.srl),
    query: ctx.query,
    ctx,
  })
})

// 🌱 Create
import { default as putItem } from './put-item'
route.put('/', {
  body: FileModel.putItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await putItem({
    body: ctx.body,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete add File.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/:srl/', {
  ...srlRoute,
  body: FileModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await patchItem({
    srl: ctx.params.srl,
    body: ctx.body,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete update File.',
    data,
  }
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/:srl/', {
  ...srlRoute,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem(ctx.params.srl)
  return 'Complete delete File.'
})

export default route
