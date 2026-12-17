# 계정과 인증

한 설치에 계정 하나를 사용한다. [설치 CLI](../src/util.ts)가 최초 계정을 만들며 HTTP로 계정을 생성하거나 삭제할 수 없다. 현재 로그인 수단은 비밀번호다. 이전 설치는 [계정 전환 절차](data-and-storage.md#계정-전환)를 먼저 적용한다.

## 책임과 처리 순서

- [Password.ts](../src/classes/Password.ts)는 bcrypt 해시 생성과 검증을 담당한다. 로그인은 입력 `id`를 `uid`와 대소문자 구분 없이 비교하며 와일드카드를 해석하지 않는다.
- [Token.ts](../src/classes/Token.ts)는 일반 세션과 공개용 토큰 발급, JWT 검증을 담당한다. 기존 `AUTH_PASSWORD_ACCESS_SECRET`, `AUTH_PASSWORD_REFRESH_SECRET`과 각 `_EXPIRES` 설정을 사용한다. 두 비밀 키는 서로 다르게 설정하고 기존 토큰을 유지하려면 전환 시 키를 보존한다.
- [인증 라우트](../src/routes/auth/__index.ts)에서 입력과 권한을 검사한다. 계정 번호는 로그인 세션에서 가져온다. [계정 조회](../src/routes/auth/__helper.ts)는 비밀번호를 조회하거나 응답하지 않는다.
- [API 계약](../src/routes/auth/README.md)에 클라이언트 변경 사항을 정리했다.

## 세션 검증

로그인과 갱신은 `{ access, expires, refresh }`를 반환한다. 새 JWT는 HS256, 용도, 계정 번호, 만료 시각, 매번 다른 jti를 사용한다. 용도가 없는 이전 JWT는 아이디 필드 유무로 구별한다. DB에는 원본 access JWT를 저장하고 클라이언트에는 마지막 32자를 반환한다.

[checkingToken](../src/libs/verify.ts)은 명시적 accessToken, request.token, query의 `_a`, Authorization 순서로 읽는다. Bearer 접두사는 제거하지 않는다. base64url 32자와 DB의 마지막 32자를 대소문자까지 일치시킨다. 계정 연결과 폐기 상태를 확인한다. 일반 세션은 공개 조회에서도 DB 유효기간과 JWT 서명·만료·용도·계정이 모두 유효해야 한다.

- `expires > 0`은 생성 시각 기준 초 단위 유효기간이다. access가 자연 만료되어도 refresh가 유효하면 갱신할 수 있다.
- `expires = 0`은 폐기 상태다. 로그아웃과 갱신은 기존 세션을 폐기한다. HTTP 비밀번호 변경과 CLI 초기화는 현재 로그인까지 포함해 모든 일반 세션을 폐기한다.
- `expires IS NULL`은 공개용 토큰이다. 새 토큰은 무작위 24바이트를 base64url로 인코딩하고 refresh를 발급하지 않는다. 기존 공개용 토큰도 폐기 전까지 유지한다. `usePublic: true`인 경로만 허용하며 mix 내부의 비공개 요청은 별도로 검사한다.

[갱신](../src/routes/auth/post-renew.ts)은 일반 세션의 원본 refresh 일치 및 서명·만료·용도·계정을 확인한다. 트랜잭션에서 아직 폐기되지 않은 해당 refresh 행을 모두 폐기하고 변경 건수가 있을 때만 재발급한다. 발급 실패 시 rollback한다. [DB.run](../src/classes/DB.ts)은 이 검사와 공개용 토큰 번호 조회를 위해 SQLite 실행 결과를 반환한다.
