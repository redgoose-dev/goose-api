import { Elysia } from 'elysia'
import { BaseModel } from '@/libs/models'
import { AuthModel } from './__model'
import { IS_DEV } from '@/libs/assets'
import { checkingToken } from '@/libs/verify'

const route = new Elysia({
  prefix: '/auth',
})

// 개발 서버에서만 테스트 페이지를 제공한다.
if (IS_DEV && Bun.env.NODE_ENV === 'development')
{
  route.get('/passkey-test/', async () => {
    const { default: getPasskeyTest } = await import('./get-passkey-test')
    return getPasskeyTest()
  })
}

// 🌵 인증 검사하기
import { default as postCheckin } from './post-checkin'
route.post('/checkin/', (ctx) => {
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
}, (ctx) => {
  const data = postRenew(ctx.body.refresh)
  return {
    message: 'Complete renew token.',
    data,
  }
})

// 🌻 로그인 준비를 위한 재료 가져오기
import { default as postReadyLogin } from './post-ready-login'
route.post('/ready-login/', () => {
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
}, (ctx) => {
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
route.post('/logout/', (ctx) => {
  const token = checkingToken(ctx)
  postLogout({ token })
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

// 🌿 공동 관리 계정 목록
import getAccountIndex from './get-account-index'
route.get('/accounts/', (ctx) => {
  checkingToken(ctx)
  return { message: 'Complete get account index.', data: getAccountIndex() }
})

// 🌱 계정 추가
import putAccount from './put-account'
route.put('/account/', {
  body: AuthModel.putAccountBody,
}, (ctx) => {
  const token = checkingToken(ctx)
  const data = putAccount(token.account_srl, ctx.body)
  return { message: 'Complete add account.', data }
})

// 🍄 계정 삭제
import deleteAccount from './delete-account'
route.delete('/account/:srl/', {
  params: BaseModel.paramsSrl,
  body: AuthModel.deleteAccountBody,
}, (ctx) => {
  const token = checkingToken(ctx)
  deleteAccount(token.account_srl, ctx.params.srl, ctx.body.current_password)
  return 'Complete delete account.'
})

// 🌱 패스키 등록 준비
import registerOptions from './post-passkey-register-options'
route.post('/passkey/register/options/', {
  body: AuthModel.registerOptions,
}, async (ctx) => {
  const token = checkingToken(ctx)
  const data = await registerOptions(token, ctx.body.password)
  return { message: 'Passkey registration options.', data }
})

// 🌱 패스키 등록
import registerVerify from './post-passkey-register-verify'
route.post('/passkey/register/verify/', {
  body: AuthModel.registerVerify,
}, async (ctx) => {
  const token = checkingToken(ctx)
  const data = await registerVerify(token, ctx.body)
  return { message: 'Passkey registered.', data }
})

// 🌵 패스키 로그인 준비
import loginOptions from './post-passkey-login-options'
route.post('/passkey/login/options/', async () => {
  const data = await loginOptions()
  return { message: 'Passkey login options.', data }
})

// 🌵 패스키 로그인
import loginVerify from './post-passkey-login-verify'
route.post('/passkey/login/verify/', {
  body: AuthModel.loginVerify,
}, async (ctx) => {
  const data = await loginVerify(ctx.body)
  return { message: 'Complete login', data }
})

// 🌿 패스키 목록
import getPasskeys from './get-passkey-index'
route.get('/passkey/', (ctx) => {
  const token = checkingToken(ctx)
  return { message: 'Registered passkeys.', data: getPasskeys(token.account_srl) }
})

// 🌳 패스키 이름 수정
import patchPasskey from './patch-passkey-item'
route.patch('/passkey/:srl/', {
  params: BaseModel.paramsSrl,
  body: AuthModel.patchPasskey,
}, (ctx) => {
  const token = checkingToken(ctx)
  patchPasskey(token.account_srl, ctx.params.srl, ctx.body.name)
  return 'Passkey updated.'
})

// 🍄 패스키 삭제
import deletePasskey from './delete-passkey-item'
route.delete('/passkey/:srl/', {
  params: BaseModel.paramsSrl,
  body: AuthModel.deletePasskey,
}, (ctx) => {
  const token = checkingToken(ctx)
  deletePasskey(token.account_srl, ctx.params.srl, ctx.body.password)
  return 'Passkey deleted.'
})

// 🌿 공개용 토큰 목록 조회
import { default as getTokenIndex } from './get-token-index'
route.get('/token/', {
  query: AuthModel.getTokenQuery,
}, (ctx) => {
  const token = checkingToken(ctx)
  const data = getTokenIndex({
    account: token.account_srl,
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
}, (ctx) => {
  const token = checkingToken(ctx)
  const data = putTokenItem({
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
}, (ctx) => {
  const token = checkingToken(ctx)
  patchTokenItem({
    account: token.account_srl,
    srl: ctx.params.srl,
    body: ctx.body,
  })
  return 'Complete update token.'
})

// 🍄 공개용 토큰 만료시키기
import { default as deleteTokenItem } from './delete-token-item'
route.delete('/token/:srl/', {
  params: BaseModel.paramsSrl,
}, (ctx) => {
  const token = checkingToken(ctx)
  deleteTokenItem(token.account_srl, ctx.params.srl)
  return 'The token has expired.'
})

export default route
