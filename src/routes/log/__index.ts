import { Elysia } from 'elysia'
import { checkPathId } from '@/libs/models'
import { checkingToken } from '@/libs/verify'
import { getLogDatabase } from './__helper'
import { LogModel } from './__model'
import getIndex from './get-index'
import getItem from './get-item'
import getSummary from './get-summary'

const database = getLogDatabase()
const route = new Elysia({
  prefix: '/log',
})

// 🌿 Index
route.get('/', {
  query: LogModel.getIndexQuery,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await getIndex({
    query: ctx.query,
    database,
  })
  return {
    message: 'Complete get Log index.',
    data,
  }
})

// 🌻 Detail
route.get('/:id/', {
  params: LogModel.getItemParams,
  transform: ({ params }) => {
    checkPathId(params.id, /^0*[1-9][0-9]*$/)
  },
}, async (ctx) => {
  checkingToken(ctx)
  const data = await getItem({
    id: ctx.params.id,
    database,
  })
  return {
    message: 'Complete get Log.',
    data,
  }
})

// 🌻 Summary
route.get('/summary/', {
  query: LogModel.getSummaryQuery,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await getSummary({
    query: ctx.query,
    database,
  })
  return {
    message: 'Complete get Log summary.',
    data,
  }
})

route.onStop(() => {
  database.close()
})

export default route
