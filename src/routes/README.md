# routes

[Best Practice](https://elysiajs.com/essential/best-practice.html) 문서에서 구조를 참고하고 구성합니다.

## 경로 식별자

`srl`은 0~9로만 구성합니다. 앱 조회·수정·삭제와 둥지·파일 단건 조회는 영문자, 숫자, 밑줄, 하이픈으로 구성된 코드도 받습니다. 숫자로만 구성된 값은 번호로 해석합니다.
경로 형식이 맞지 않으면 404를 반환합니다. 형식이 맞는 보호 경로에서는 데이터 조회 전에 토큰을 검사하며 인증 실패 시 401을 반환합니다.

## 라우트 등록

Elysia 2에서는 `__index.ts`에서 경로, 스키마 옵션, 핸들러 순으로 등록합니다.
옵션이 없으면 `route.get(path, handler)`처럼 두 인자만 사용합니다.
[등록 예제](../../docs/coding-conventions.md#라우트와-핸들러-예제)를 참고하세요.

## Endpoints

- `/`
- `/app`
- `/article`
- `/file`
- `/log`

## Service 클래스 타입 적용

```typescript
import Service from '@/classes/Service'

export default async (ctx) => {
  const { service } = ctx.store as { service: Service }

  return {
    message: `Hello! ${service.serviceName}`,
  }
}
```

## 라우트 주석 가이드

`./app/index.ts` 파일에서 라우트 핸들러 주석을 구분하는 이모지입니다.

- 🌿: 목록
- 🌻: 상세데이터
- 🌱: 만들기
- 🌳: 업데이트
- 🍄: 삭제
- 🌵: 처리
- 🍁: 웹소켓
