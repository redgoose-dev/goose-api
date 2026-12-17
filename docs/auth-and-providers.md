# 인증과 프로바이더

## 현재 제공하는 기능

로그인은 아이디와 비밀번호만 지원한다. 패스키는 아직 지원하지 않는다.

이 시스템에는 별도의 user 테이블이 없다. `provider` 행에 인증 제공자 코드와 계정 정보가 있고, `token.provider_srl`로 토큰을 연결한다. 일반적인 다중 사용자/RBAC 시스템이라고 가정하면 안 된다.

## 파일별 책임

| 파일 | 역할 |
| --- | --- |
| [Provider.ts](../src/classes/provider/Provider.ts) | access 토큰 축약, 만료 시간 변환 |
| [provider/index.ts](../src/classes/provider/index.ts) | 계정 코드와 토큰 조회 조건 |
| [Password.ts](../src/classes/provider/Password.ts) | bcrypt 비밀번호 검증, JWT 발급 |
| [auth/__index.ts](../src/routes/auth/__index.ts) | 인증 API와 스키마·권한 연결 |
| [auth/__model.ts](../src/routes/auth/__model.ts) | 요청 스키마·타입 |
| [verify.ts](../src/libs/verify.ts) | DB 토큰 검색·만료 검사 |

## 로그인과 갱신

프로바이더 응답과 새 password access JWT의 식별자는 `uid`다. HTTP 입력의 `id`는 `uid`로 매핑한다. 기존 `user_id` 응답/claim을 읽는 클라이언트는 `uid`로 변경해야 한다.

name/avatar/email은 선택값이다. password 등록은 이름 없이도 가능하지만 비밀번호는 필수다. 응답은 문자열인 프로필 값만 포함하며 누락/null 필드를 강제로 채우지 않는다. password 로그인은 해시가 없는 계정을 401로 거부한다.

### 비밀번호

`POST /auth/login/` → `post-login.ts`에서 `(code, uid)` 조회 → bcrypt 검증 → `ProviderPassword.renewToken()` → 원본 access/refresh와 유효기간을 token 테이블에 저장 → `{ access, expires, refresh }` 반환.

클라이언트에 반환하는 access는 `Provider.getPublicToken()`으로 원본의 마지막 32자를 잘라낸 값이다. 이 메서드명의 public은 **읽기 전용 공개용 토큰이라는 권한 의미와 다르다**. 일반 로그인도 이 형태를 사용한다.

### 갱신·로그아웃

`POST /auth/renew/`는 refresh로 token 행을 찾되 `checkExpires: false`를 사용한다. `post-renew.ts`는 저장된 refresh 일치를 검사하고 해당 provider로 새 토큰을 발급한다. 트랜잭션에서 기존 토큰의 `expires`를 0으로 만들고 새 행을 추가한다. 로그아웃과 공개용 토큰 폐기도 만료 처리 경로를 확인해야 한다.

현재 Password 갱신 구현은 전달받은 refresh JWT의 서명/만료를 직접 검증하지 않고 새 토큰을 발급한다. 이를 안전성 보장으로 설명하거나 새 인증 방식에 그대로 복제하지 않는다. 수정한다면 기존 동작 변경과 회귀 검증 범위를 명시한다.

## 토큰 검사 계약

[checkingToken](../src/libs/verify.ts)은 기본적으로 DB 기반 검사다. 모든 요청에서 JWT 서명을 검증하는 미들웨어가 아니다.

- 입력 우선순위: 옵션 `accessToken`, 이후 `request.token`, query `_a`, `authorization` 헤더.
- 이 함수 자체에는 `Bearer ` 접두사를 제거하는 처리가 없다. 헤더 예제를 작성할 때 일반적인 Bearer 관례를 임의로 적용하지 않는다.
- access 검색은 `LIKE '%입력값'`으로 원본 토큰의 suffix를 찾는다. 길이·형식 검증이 보장된다고 가정하지 않는다.
- `expires`는 절대 timestamp가 아니라 `created_at` 기준 유효기간(초)다. 0은 폐기, NULL은 공개용 토큰의 저장 관례다.
- `usePublic: true`도 토큰을 요구한다. 인증 없는 공개 API라는 의미가 아니다. 현재 구현은 이 옵션이면 시간 경과 검사를 생략하므로, 만료된 일반 토큰도 별도 확인 대상이다.
- 기본 검사에서는 시간 경과를 검사한다. `useThrow: false`는 실패 시 null을 반환하지만 선언 반환 타입에는 이를 반영하지 않는다.

일반 읽기 라우트 다수가 `usePublic: true`, 쓰기는 기본 검사다. 예외로 checklist/log/preference는 읽기도 기본 검사, file 상세는 연결 콘텐츠·캐시에 따라 핸들러 내부에서 권한을 판단한다. `mix`는 별도 경로이므로 양쪽에서 검증한다.

## 계정 관리와 기존 설치 전환

`POST /auth/ready-login/`은 패스워드 계정이 있으면 password 항목 하나를, 없으면 빈 배열을 반환한다. `GET /auth/provider/`는 패스워드 계정 한 건만 표시하고 기존 응답 필드 `auth_url`은 null로 유지한다. 두 요청 모두 리다이렉트 주소가 필요 없다.

설치 CLI가 최초 계정을 생성한다. 인증이 필요한 `PUT /auth/provider/`는 이미 password 계정이 있으면 400을 반환한다. 마지막 password 계정 삭제도 400으로 거부한다. 프로필 수정은 지정하지 않은 JSON 값을 보존한다.

배포 전에 기존 패스워드 로그인이 가능한지 확인한다. 기존 OAuth 계정과 연결된 일반·공개용 토큰과 refresh는 배포 즉시 사용할 수 없다. 필요한 공개용 토큰은 배포 전에 패스워드로 로그인해 새로 발급하고 외부 연동을 교체한다. 기존 DB 행은 삭제하지 않으므로 이전 버전으로 돌아가면 기존 토큰이 다시 유효해질 수 있다.

패스워드 계정이 없으면 이전 버전에서 로그인해 계정을 먼저 추가한다. CLI의 `reset-password`는 기존 행만 수정한다. 재설치는 기존 데이터를 지울 수 있다. DB 스키마 변경은 없다.
