# 계정과 인증

[설치 CLI](../src/util.ts)가 최초 계정을 만든다. 모든 계정은 같은 콘텐츠와 설정을 관리한다. 별도 역할이나 콘텐츠 소유권은 없다. 로그인한 사람은 계정 목록을 조회할 수 있고, 본인 비밀번호를 확인하면 계정을 추가하거나 자신을 포함한 계정을 삭제할 수 있다. 마지막 계정은 삭제할 수 없다. 계정 목록에는 srl, uid, name, avatar, created_at만 포함한다.

프로필 수정, 패스키와 공개용 토큰 관리는 본인 계정으로 제한한다. 계정을 삭제하면 해당 계정의 패스키와 일반·공개용 토큰도 같은 트랜잭션에서 삭제한다. 공유 콘텐츠는 유지한다. 기본 로그인 수단은 비밀번호이며 같은 계정에 패스키 여러 개를 등록할 수 있다. 이전 설치는 [계정 전환 절차](data-and-storage.md#db-마이그레이션)를 먼저 적용한다.

## 책임과 처리 순서

- [Password.ts](../src/classes/Password.ts)는 bcrypt 해시 생성과 검증을 담당한다. 로그인은 입력 `id`를 `uid`와 대소문자 구분 없이 비교하며 와일드카드를 해석하지 않는다.
- [Token.ts](../src/classes/Token.ts)는 일반 세션과 공개용 토큰 발급, JWT 검증을 담당한다. 기존 `AUTH_PASSWORD_ACCESS_SECRET`, `AUTH_PASSWORD_REFRESH_SECRET`과 각 `_EXPIRES` 설정을 사용한다. 두 비밀 키는 서로 다르게 설정하고 기존 토큰을 유지하려면 전환 시 키를 보존한다.
- [인증 라우트](../src/routes/auth/__index.ts)에서 입력과 권한을 검사한다. 계정 번호는 로그인 세션에서 가져온다. [계정 조회](../src/routes/auth/__helper.ts)는 비밀번호를 조회하거나 응답하지 않는다.
- [API 계약](../src/routes/auth/README.md)에 클라이언트 변경 사항을 정리했다.

## 세션 검증

로그인과 갱신은 `{ access, expires, refresh }`를 반환한다. 새 JWT는 HS256, 용도, 계정 번호, 만료 시각, 매번 다른 jti를 사용한다. 용도가 없는 이전 JWT는 아이디 필드 유무로 구별한다. DB에는 원본 access JWT를 저장하고 클라이언트에는 마지막 32자를 반환한다.

[checkingToken](../src/libs/verify.ts)은 명시적 accessToken, request.token, query의 `_a`, Authorization 순서로 읽는다. Bearer 접두사는 제거하지 않는다. base64url 32자와 DB의 마지막 32자를 대소문자까지 일치시킨다. 계정 연결과 폐기 상태를 확인한다. 일반 세션은 공개 조회에서도 DB 유효기간과 JWT 서명·만료·용도·계정이 모두 유효해야 한다.

- `expires > 0`은 생성 시각 기준 초 단위 유효기간이다. access가 자연 만료되어도 refresh가 유효하면 갱신할 수 있다.
- `expires = 0`은 폐기 상태다. 로그아웃과 갱신은 기존 세션을 폐기한다. HTTP 비밀번호 변경과 CLI 초기화는 대상 계정의 모든 일반 세션을 폐기한다.
- `expires IS NULL`은 공개용 토큰이다. 새 토큰은 무작위 24바이트를 base64url로 인코딩하고 refresh를 발급하지 않는다. 기존 공개용 토큰도 폐기 전까지 유지한다. `usePublic: true`인 경로만 허용하며 mix 내부의 비공개 요청은 별도로 검사한다.

[갱신](../src/routes/auth/post-renew.ts)은 일반 세션의 원본 refresh 일치 및 서명·만료·용도·계정을 확인한다. 트랜잭션에서 아직 폐기되지 않은 해당 refresh 행을 모두 폐기하고 변경 건수가 있을 때만 재발급한다. 발급 실패 시 rollback한다. [DB.run](../src/classes/DB.ts)은 이 검사와 공개용 토큰 번호 조회를 위해 SQLite 실행 결과를 반환한다.

## 패스키 설정

기존 설치는 [통합 마이그레이션](data-and-storage.md#db-마이그레이션) 한 번으로 계정과 패스키 테이블을 준비한다. 아래 예시를 배포 환경이나 `.env.local`에 맞게 설정하고 서버를 다시 시작한다.

```dotenv
AUTH_PASSKEY_RP_NAME="GoOSe"
AUTH_PASSKEY_RP_ID="example.com"
AUTH_PASSKEY_ORIGIN="https://admin.example.com,https://cms.example.com"
```

- RP ID는 패스키를 요청하는 브라우저의 호스트 또는 그 상위 등록 가능 도메인이다. 프로토콜과 포트를 넣지 않는다. API의 PATH_URL과 독립적이다. RP ID를 바꾸면 이전 RP의 패스키로 로그인할 수 없다.
- Origin은 실제로 신뢰하는 클라이언트의 정확한 HTTPS 출처다. 여러 개면 쉼표로 구분한다. 경로, 끝 슬래시, 와일드카드는 허용하지 않는다. 개발 환경에서는 RP ID `localhost`, Origin `http://localhost:5173`처럼 설정한다.
- 설정 누락, 출처 불일치 또는 테이블 미설치 시 패스키를 비활성화하고 비밀번호 로그인은 유지한다. 등록 여부와 무관하게 설정이 유효하면 로그인 후 목록을 조회할 수 있다.
- [Passkey.ts](../src/classes/Passkey.ts)는 프로세스 메모리에 최대 1,024개 challenge를 5분간 보관한다. 등록은 계정과 로그인 세션에 묶고 같은 세션의 새 등록 요청이 이전 요청을 대체한다. 검증 시작 시 소비하므로 실패하면 options부터 다시 요청한다. 서버 재시작 시 모두 사라진다. 여러 프로세스를 쓰면 두 요청을 같은 프로세스로 보내야 한다. 공개 옵션 경로에는 배포 환경에서 요청 빈도 제한을 권장한다.
- [SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server)으로 RP ID, Origin, challenge, 사용자 확인과 인증기 서명을 검증한다. 아이디 없는 로그인을 위해 등록 시 검색 가능한 자격 증명을 요구하고 로그인 시 사용자 핸들을 대조한다. 로그인 성공 시 카운터·마지막 사용 시각 갱신과 세션 발급을 한 트랜잭션으로 처리한다.
- 비밀번호 변경은 등록된 패스키를 삭제하지 않는다. 패스키 삭제는 이후 로그인을 차단하며 이미 발급된 세션은 유지한다. 분실 시 해당 키 삭제 후 해당 계정의 모든 일반 세션을 종료하려면 비밀번호도 변경한다.
