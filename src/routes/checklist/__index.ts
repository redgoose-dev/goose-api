import { Elysia } from 'elysia'
import { checkingToken } from '@/libs/verify'
import { BaseModel } from '@/libs/models'
import { ChecklistModel } from './__model'

const route = new Elysia({
  prefix: '/checklist',
})

// 🌿 Index
import { default as getIndex } from './get-index'
route.get('/', {
  query: ChecklistModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: false })
  const data = await getIndex({
    query: ctx.query,
    service: (ctx.store as Store).service,
  })
  return {
    message: 'Complete get Checklist index.',
    data,
  }
})

// 🌻 Detail
import { default as getItem } from './get-item'
route.get('/:srl/', {
  params: BaseModel.paramsSrl,
  query: ChecklistModel.getItemQuery,
}, async (ctx) => {
  checkingToken(ctx, { usePublic: false })
  const data = await getItem({
    srl: ctx.params.srl,
    query: ctx.query,
  })
  return {
    message: 'Complete get Checklist.',
    data,
  }
})

// 🌱 Create
import { default as putItem } from './put-item'
route.put('/', {
  body: ChecklistModel.putItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await putItem({
    body: ctx.body,
  })
  return {
    message: 'Complete add Checklist.',
    data,
  }
})

// 🌳 Patch
import { default as patchItem } from './patch-item'
route.patch('/:srl/', {
  params: BaseModel.paramsSrl,
  body: ChecklistModel.patchItemBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchItem({
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update Checklist.'
})

// 🍄 Delete
import { default as deleteItem } from './delete-item'
route.delete('/:srl/', {
  params: BaseModel.paramsSrl,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteItem(ctx.params.srl)
  return 'Complete delete Checklist.'
})

export default route
