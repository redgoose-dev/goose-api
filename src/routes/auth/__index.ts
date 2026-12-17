import { Elysia } from 'elysia'
import { BaseModel } from '@/libs/models'
import { AuthModel } from './__model'
import { checkingToken } from '@/libs/verify'

const route = new Elysia({
  prefix: '/auth',
})

// 🌵 인증 검사하기
import { default as postCheckin } from './post-checkin'
route.post('/checkin/', async (ctx) => {
  const token = checkingToken(ctx)
  const data = postCheckin(token.account_srl)
  return {
    message: 'Complete checkin.',
    data,
  }
})

// 🌵 리프레시 토큰으로 엑세스 토큰 재발급받기
import { default as postRenew } from './post-renew'
route.post('/renew/', {
  body: AuthModel.postRenewBody,
}, async (ctx) => {
  const data = postRenew(ctx.body.refresh)
  return {
    message: 'Complete renew token.',
    data,
  }
})

// 🌻 로그인 준비를 위한 재료 가져오기
import { default as postReadyLogin } from './post-ready-login'
route.post('/ready-login/', async () => {
  const data = postReadyLogin()
  return {
    message: 'Complete get ready login data.',
    data,
  }
})

// 🌵 로그인
import { default as postLogin } from './post-login'
route.post('/login/', {
  body: AuthModel.postLoginBody,
}, async (ctx) => {
  const data = postLogin({
    body: ctx.body,
  })
  return {
    message: 'Complete login',
    data,
  }
})

// 🌵 로그아웃
import { default as postLogout } from './post-logout'
route.post('/logout/', async (ctx) => {
  const token = checkingToken(ctx)
  await postLogout({ token })
  return 'Complete logout'
})

// 🌻 내 계정 조회
import getAccount from './get-account'
route.get('/account/', (ctx) => {
  const token = checkingToken(ctx)
  return {
    message: 'Complete get account.',
    data: getAccount(token.account_srl),
  }
})

// 🌳 내 계정 수정
import patchAccount from './patch-account'
route.patch('/account/', {
  body: AuthModel.patchAccountBody,
}, (ctx) => {
  const token = checkingToken(ctx)
  patchAccount(token.account_srl, ctx.body)
  return 'Complete update account.'
})

// 🌿 공개용 토큰 목록 조회
import { default as getTokenIndex } from './get-token-index'
route.get('/token/', {
  query: AuthModel.getTokenQuery,
}, async (ctx) => {
  checkingToken(ctx)
  const data = await getTokenIndex({
    query: ctx.query,
  })
  return {
    message: 'Complete get public token index.',
    data,
  }
})

// 🌱 공개용 토큰 만들기
import { default as putTokenItem } from './put-token-item'
route.put('/token/', {
  body: AuthModel.putTokenBody,
}, async (ctx) => {
  const token = checkingToken(ctx)
  const data = await putTokenItem({
    body: ctx.body,
    token,
  })
  return {
    message: 'Complete create public Token.',
    data,
  }
})

// 🌳 공개용 토큰 수정하기
import { default as patchTokenItem } from './patch-token-item'
route.patch('/token/:srl/', {
  params: BaseModel.paramsSrl,
  body: AuthModel.patchTokenBody,
}, async (ctx) => {
  checkingToken(ctx)
  await patchTokenItem({
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update token.'
})

// 🍄 공개용 토큰 만료시키기
import { default as deleteTokenItem } from './delete-token-item'
route.delete('/token/:srl/', {
  params: BaseModel.paramsSrl,
}, async (ctx) => {
  checkingToken(ctx)
  await deleteTokenItem(ctx.params.srl)
  return 'The token has expired.'
})

export default route
