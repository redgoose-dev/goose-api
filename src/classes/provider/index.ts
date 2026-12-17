export const PROVIDER_CODE = {
  PASSWORD: 'password',
} as const

// 기존 DB의 다른 계정과 연결이 끊긴 토큰은 인증 및 관리 대상에서 제외한다.
export const PASSWORD_TOKEN_FILTER = `provider_srl IN (SELECT srl FROM provider WHERE code = '${PROVIDER_CODE.PASSWORD}')`
