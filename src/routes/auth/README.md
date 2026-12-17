# 인증 API

경로의 `srl`은 숫자만 허용합니다. 경로 형식이 맞지 않으면 인증 전에 404를 반환합니다.

## API 목록

기능 이름을 선택하면 해당 API의 요청과 응답 예시로 이동합니다.

| 구분 | 메서드 | 경로 | 기능 |
| --- | --- | --- | --- |
| 로그인과 세션 | `POST` | `/auth/ready-login/` | [로그인 수단 확인](#로그인-수단-확인) |
| 로그인과 세션 | `POST` | `/auth/login/` | [비밀번호 로그인](#비밀번호-로그인) |
| 로그인과 세션 | `POST` | `/auth/checkin/` | [로그인 상태 확인](#로그인-상태-확인) |
| 로그인과 세션 | `POST` | `/auth/renew/` | [세션 갱신](#세션-갱신) |
| 로그인과 세션 | `POST` | `/auth/logout/` | [로그아웃](#로그아웃) |
| 내 계정 | `GET` | `/auth/account/` | [계정 조회](#계정-조회) |
| 내 계정 | `PATCH` | `/auth/account/` | [계정 수정](#계정-수정) |
| 공동 관리 | `GET` | `/auth/accounts/` | [계정 목록 조회](#계정-목록-조회) |
| 공동 관리 | `PUT` | `/auth/account/` | [계정 추가](#계정-추가) |
| 공동 관리 | `DELETE` | `/auth/account/:srl/` | [계정 삭제](#계정-삭제) |
| 패스키 | `POST` | `/auth/passkey/register/options/` | [패스키 등록 준비](#패스키-등록-준비) |
| 패스키 | `POST` | `/auth/passkey/register/verify/` | [패스키 등록 완료](#패스키-등록-완료) |
| 패스키 | `POST` | `/auth/passkey/login/options/` | [패스키 로그인 준비](#패스키-로그인-준비) |
| 패스키 | `POST` | `/auth/passkey/login/verify/` | [패스키 로그인 완료](#패스키-로그인-완료) |
| 패스키 | `GET` | `/auth/passkey/` | [패스키 목록 조회](#패스키-목록-조회) |
| 패스키 | `PATCH` | `/auth/passkey/:srl/` | [패스키 이름 변경](#패스키-이름-변경) |
| 패스키 | `DELETE` | `/auth/passkey/:srl/` | [패스키 삭제](#패스키-삭제) |
| 공개용 토큰 | `PUT` | `/auth/token/` | [공개용 토큰 발급](#공개용-토큰-발급) |
| 공개용 토큰 | `GET` | `/auth/token/` | [공개용 토큰 목록 조회](#공개용-토큰-목록-조회) |
| 공개용 토큰 | `PATCH` | `/auth/token/:srl/` | [공개용 토큰 설명 변경](#공개용-토큰-설명-변경) |
| 공개용 토큰 | `DELETE` | `/auth/token/:srl/` | [공개용 토큰 폐기](#공개용-토큰-폐기) |

[오류 처리](#오류-처리) · [클라이언트 전환](#클라이언트-전환)

## 요청과 응답 읽는 법

최초 계정은 설치 CLI에서 만듭니다. 프로필을 바꾸려면 `POST /auth/login/`으로 로그인한 뒤 응답의 `data.access`를 사용해 `PATCH /auth/account/`를 호출하세요. 본인 조회와 수정에는 계정 번호를 넣지 않습니다.

- 예시는 API 서버 주소를 생략한 HTTP 요청입니다. 본문이 있는 요청은 JSON을 사용합니다.
- `Authorization`에는 로그인으로 받은 32자 access를 그대로 넣습니다. `Bearer ` 접두사는 붙이지 않습니다. 공개용 토큰으로 계정이나 토큰을 관리할 수 없습니다.
- 예시의 비밀번호와 토큰은 가상 값입니다. `<refresh>` 등 꺾쇠로 표시한 긴 값은 실제 응답 값으로 바꾸세요. 각 예시는 해당 시점에 유효한 세션을 가정합니다.
- 성공 응답은 별도 표시가 없으면 HTTP 200입니다. JSON은 `response.json()`, 일반 문자열은 `response.text()`로 읽습니다. HTTP 204는 본문을 읽지 않습니다.

## 로그인과 세션

### 로그인 수단 확인

로그인 화면을 열 때 본문 없이 호출합니다. 비밀번호 계정만 있으면 첫 항목만 반환합니다. 패스키 설정이 유효하고 현재 도메인에 등록된 키가 있으면 두 번째 항목도 표시됩니다. 계정이 없으면 `data`는 빈 배열입니다.

**요청**

```http
POST /auth/ready-login/
```

**응답**

```json
{
  "message": "Complete get ready login data.",
  "data": [
    {
      "name": "password",
      "type": "password"
    },
    {
      "name": "passkey",
      "type": "passkey"
    }
  ]
}
```

### 비밀번호 로그인

`id`와 `password`는 모두 필수입니다. `expires`는 access의 유효기간(초)이며 `refresh`는 갱신 요청에 사용합니다. 아이디 또는 비밀번호가 틀리면 401을 반환합니다.

**요청**

```http
POST /auth/login/
Content-Type: application/json

{
  "id": "goose",
  "password": "example-password"
}
```

**응답**

```json
{
  "message": "Complete login",
  "data": {
    "access": "0123456789abcdef0123456789abcdef",
    "expires": 3600,
    "refresh": "<refresh>"
  }
}
```

### 로그인 상태 확인

현재 세션의 계정은 `data.account`에 있습니다. 생성일이 필요하면 `GET /auth/account/`를 사용하세요. 토큰이 만료되거나 폐기되면 401을 반환합니다.

**요청**

```http
POST /auth/checkin/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```json
{
  "message": "Complete checkin.",
  "data": {
    "account": {
      "srl": 1,
      "uid": "goose",
      "name": "Goose",
      "email": "goose@example.com",
      "avatar": "https://example.com/avatar.png"
    }
  }
}
```

### 세션 갱신

본문에 `refresh`만 보냅니다. access가 자연 만료된 뒤에도 refresh가 유효하면 갱신할 수 있습니다. 성공하면 이전 세션은 폐기되므로 **access와 refresh를 함께 교체**하세요. 같은 refresh로 다시 요청하면 401을 반환합니다.

**요청**

```http
POST /auth/renew/
Content-Type: application/json

{
  "refresh": "<refresh>"
}
```

**응답**

```json
{
  "message": "Complete renew token.",
  "data": {
    "access": "fedcba9876543210fedcba9876543210",
    "expires": 3600,
    "refresh": "<new-refresh>"
  }
}
```

### 로그아웃

현재 세션의 access와 refresh를 폐기합니다. 다른 기기의 세션과 공개용 토큰은 유지됩니다.

**요청**

```http
POST /auth/logout/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```text
Complete logout
```

## 내 계정

### 계정 조회

응답의 `data`가 계정 객체입니다. `name`, `email`, `avatar`는 저장된 문자열이 있을 때만 포함됩니다. 비밀번호 해시는 반환하지 않습니다.

**요청**

```http
GET /auth/account/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```json
{
  "message": "Complete get account.",
  "data": {
    "srl": 1,
    "uid": "goose",
    "name": "Goose",
    "email": "goose@example.com",
    "avatar": "https://example.com/avatar.png",
    "created_at": "2026-12-01 09:00:00"
  }
}
```

### 계정 수정

변경할 필드만 보냅니다. 생략한 값은 유지되며 빈 객체 `{}`는 400을 반환합니다. 아래 예시는 이름과 이메일을 바꾸고 아바타 주소를 지웁니다.

| 필드 | 입력 규칙 |
| --- | --- |
| `id` | 로그인 아이디. 영문자, 숫자, `_`, `-`를 사용할 수 있습니다. 조회 응답에서는 `uid`입니다. |
| `name` | 표시 이름. 빈 문자열도 허용합니다. |
| `email` | 이메일 형식의 문자열. 빈 문자열은 허용하지 않습니다. |
| `avatar` | HTTP 또는 HTTPS 주소. 빈 문자열로 지울 수 있습니다. |
| `password` | 비어 있지 않은 새 비밀번호. 변경하면 현재 세션을 포함한 본인 계정의 모든 일반 세션이 종료됩니다. |

**요청**

```http
PATCH /auth/account/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "name": "새 이름",
  "email": "new@example.com",
  "avatar": ""
}
```

**응답**

```text
Complete update account.
```

비밀번호만 변경하려면 같은 요청의 본문에 `{"password":"new-example-password"}`를 보냅니다. 변경 후 다시 로그인하세요. 등록한 패스키와 공개용 토큰은 유지됩니다.

## 공동 관리 계정

모든 계정은 같은 콘텐츠와 설정을 관리합니다. **새 계정도 즉시 다른 계정을 추가하거나 삭제할 수 있습니다.** 계정별로 프로필, 패스키, 세션, 공개용 토큰을 따로 관리합니다.

### 계정 목록 조회

로그인한 계정도 목록에 포함됩니다. 계정 번호 오름차순이며 이름을 입력하지 않은 계정의 `name`은 `null`입니다. `avatar`에는 이미지 URL이 들어갑니다. 미등록 시 `null`, 빈 문자열로 지운 경우 `""`이므로 두 경우 모두 기본 이미지를 표시하세요. 이메일, 비밀번호 해시, 인증 정보는 반환하지 않습니다.

**요청**

```http
GET /auth/accounts/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```json
{
  "message": "Complete get account index.",
  "data": {
    "total": 2,
    "index": [
      { "srl": 1, "uid": "goose", "name": "Goose", "avatar": "https://example.com/avatar.png", "created_at": "2026-12-01 09:00:00" },
      { "srl": 2, "uid": "editor", "name": null, "avatar": null, "created_at": "2026-12-17T02:00:00.000Z" }
    ]
  }
}
```

### 계정 추가

`current_password`는 요청자 본인의 현재 비밀번호입니다. 새 계정의 `id`와 `password`도 필수입니다. `name`, `email`, `avatar`는 선택 사항이며 [계정 수정](#계정-수정)과 같은 규칙을 따릅니다. 아이디는 대소문자를 구분하지 않으므로 `editor`와 `Editor`는 중복입니다.

**요청**

```http
PUT /auth/account/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "current_password": "example-password",
  "id": "editor",
  "password": "new-account-password"
}
```

**응답**

```json
{
  "message": "Complete add account.",
  "data": { "srl": 2, "uid": "editor" }
}
```

요청자의 로그인 상태는 유지됩니다. 새 계정은 별도로 로그인해야 합니다.

### 계정 삭제

경로의 `2`는 삭제할 계정의 `srl`입니다. 본문에는 **요청자 본인의 비밀번호**를 보냅니다. 자기 계정도 삭제할 수 있지만 마지막 계정은 삭제할 수 없습니다.

**요청**

```http
DELETE /auth/account/2/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "current_password": "example-password"
}
```

**응답**

```text
Complete delete account.
```

삭제된 계정의 모든 세션, 공개용 토큰과 패스키가 함께 삭제됩니다. 해당 계정이 발급한 공개용 토큰으로 연동 중인 서비스는 삭제 전에 다른 계정의 토큰으로 교체하세요. 공유 콘텐츠와 다른 계정의 인증 정보는 유지됩니다.

## 패스키

### 개발용 테스트 페이지

`GET /auth/passkey-test/`는 `NODE_ENV=development`와 `DEBUG=true`가 모두 설정된 개발 서버에서만 HTML을 반환합니다. 운영 모드에서는 경로를 등록하지 않습니다. [실행 방법](../../../README.md#개발용-패스키-테스트-페이지)을 참고하세요.

- 페이지 상단에서 브라우저 Origin, RP ID, WebAuthn 지원 상태를 확인합니다. 현재 주소가 허용되지 않으면 패스키 등록과 로그인 버튼을 사용할 수 없습니다.
- 비밀번호 로그인 후 실제 계정에 패스키를 등록합니다. 로그아웃 후 패스키로 다시 로그인해 세션 확인과 토큰 갱신을 시도하세요. 이름 변경과 삭제는 목록에서 실행합니다. 서버에서 키를 삭제해도 기기의 암호 관리 앱에 저장된 키는 별도로 정리해야 합니다.
- 요청 기록은 최근 40건의 상태 코드, 소요 시간, 본문을 표시합니다. 인증 헤더는 기록하지 않고 비밀번호·토큰·인증기 응답은 숨깁니다. 계정 아이디와 키 이름은 화면에 표시됩니다.
- 세션과 기록은 페이지 메모리에만 유지됩니다. 새로고침은 서버 세션을 폐기하지 않으므로 테스트를 마치면 로그아웃하세요.

### 인증 요청 순서

[패스키 설정](../../../docs/auth-and-providers.md#패스키-설정)을 마친 후 사용합니다. 등록은 로그인한 상태에서, 패스키 로그인은 세션 없이 시작합니다.

1. `options/` 응답의 **data 전체**를 브라우저에 전달합니다.
2. 사용자가 기기에서 인증하면 브라우저가 반환한 JSON 객체를 `credential`로 사용합니다.
3. 같은 옵션의 `data.challenge`와 `credential`을 함께 `verify/`로 보냅니다. challenge는 5분간 유효하고 한 번만 사용할 수 있습니다. 검증에 실패하면 새 옵션을 받으세요.

아래 WebAuthn 예시는 일부 옵션과 긴 base64url 값을 생략했습니다. 실제 요청에는 브라우저가 만든 값을 그대로 사용하세요.

### 패스키 등록 준비

일반 로그인 세션과 현재 비밀번호가 모두 필요합니다. 같은 세션에서 다시 요청하면 이전 등록 요청은 무효가 됩니다. `user.id`는 서버가 만든 사용자 식별자입니다.

**요청**

```http
POST /auth/passkey/register/options/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "password": "example-password"
}
```

**응답**

```json
{
  "message": "Passkey registration options.",
  "data": {
    "challenge": "<registration-challenge>",
    "rp": {
      "name": "GoOSe",
      "id": "example.com"
    },
    "user": {
      "id": "<user-handle>",
      "name": "goose",
      "displayName": "Goose"
    },
    "pubKeyCredParams": [
      {
        "type": "public-key",
        "alg": -7
      }
    ],
    "timeout": 300000,
    "attestation": "none",
    "excludeCredentials": [],
    "authenticatorSelection": {
      "residentKey": "required",
      "userVerification": "required"
    }
  }
}
```

### 패스키 등록 완료

준비 요청과 같은 세션을 사용합니다. `name`은 목록에서 키를 구별할 이름입니다. 공백만 입력할 수 없으며 최대 100자입니다. `transports`는 선택 사항입니다. 이미 등록된 키는 409를 반환합니다.

**요청**

```http
POST /auth/passkey/register/verify/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "challenge": "<registration-challenge>",
  "name": "MacBook",
  "credential": {
    "id": "<credential-id>",
    "rawId": "<credential-id>",
    "type": "public-key",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "<client-data>",
      "attestationObject": "<attestation-object>",
      "transports": [
        "internal"
      ]
    }
  }
}
```

**응답**

```json
{
  "message": "Passkey registered.",
  "data": {
    "srl": 7,
    "name": "MacBook"
  }
}
```

### 패스키 로그인 준비

아이디와 비밀번호를 입력하지 않습니다. 브라우저에서 현재 도메인의 패스키를 선택합니다. 등록된 키가 없으면 404를 반환합니다.

**요청**

```http
POST /auth/passkey/login/options/
```

**응답**

```json
{
  "message": "Passkey login options.",
  "data": {
    "rpId": "example.com",
    "challenge": "<login-challenge>",
    "timeout": 300000,
    "userVerification": "required"
  }
}
```

### 패스키 로그인 완료

브라우저가 반환한 서명과 `userHandle`이 필요합니다. `id`와 `rawId`에는 동일한 base64url 식별자를 보냅니다. 로그인 시 `clientExtensionResults`가 생략되면 서버에서 빈 객체로 처리합니다. 성공하면 비밀번호 로그인과 동일하게 세션을 갱신하거나 로그아웃할 수 있습니다.

**요청**

```http
POST /auth/passkey/login/verify/
Content-Type: application/json

{
  "challenge": "<login-challenge>",
  "credential": {
    "id": "<credential-id>",
    "rawId": "<credential-id>",
    "type": "public-key",
    "clientExtensionResults": {},
    "response": {
      "clientDataJSON": "<client-data>",
      "authenticatorData": "<authenticator-data>",
      "signature": "<signature>",
      "userHandle": "<user-handle>"
    }
  }
}
```

**응답**

```json
{
  "message": "Complete login",
  "data": {
    "access": "0123456789abcdef0123456789abcdef",
    "expires": 3600,
    "refresh": "<refresh>"
  }
}
```

### 브라우저에서 등록과 로그인 연결하기

클라이언트 예시에서 post는 JSON을 POST하고 성공 응답의 data를 반환하는 함수다. 세 번째 인자가 있으면 Authorization 헤더에 해당 access를 설정한다. 브라우저에서 각 작업을 사용자 동작으로 시작한다.

```ts
import { startRegistration, startAuthentication } from '@simplewebauthn/browser'

async function register(access: string, password: string, name: string)
{
  const options = await post('/auth/passkey/register/options/', { password }, access)
  const credential = await startRegistration({ optionsJSON: options })
  return post('/auth/passkey/register/verify/', { challenge: options.challenge, name, credential }, access)
}

async function login()
{
  const options = await post('/auth/passkey/login/options/')
  const credential = await startAuthentication({ optionsJSON: options })
  return post('/auth/passkey/login/verify/', { challenge: options.challenge, credential })
}
```

### 패스키 목록 조회

현재 RP ID에 등록한 키를 번호 내림차순으로 반환합니다. `last_used_at`은 한 번도 로그인하지 않은 키의 경우 `null`입니다. 키가 없으면 `total`은 0이고 `index`는 빈 배열입니다.

**요청**

```http
GET /auth/passkey/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```json
{
  "message": "Registered passkeys.",
  "data": {
    "total": 1,
    "index": [
      {
        "srl": 7,
        "name": "MacBook",
        "created_at": "2026-12-17T01:00:00.000Z",
        "last_used_at": null
      }
    ]
  }
}
```

### 패스키 이름 변경

경로의 `7`은 패스키 목록에서 받은 `srl`입니다. 등록할 때와 동일한 이름 규칙이 적용됩니다.

**요청**

```http
PATCH /auth/passkey/7/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "name": "업무용 MacBook"
}
```

**응답**

```text
Passkey updated.
```

### 패스키 삭제

삭제할 패스키의 `srl`을 경로에 넣고 **DELETE 요청 본문에 현재 비밀번호**를 보냅니다. 삭제한 키로 더 이상 로그인할 수 없지만 이미 발급한 세션은 유지됩니다. 마지막 키를 삭제해도 비밀번호 로그인은 가능합니다.

**요청**

```http
DELETE /auth/passkey/7/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "password": "example-password"
}
```

**응답**

```text
Passkey deleted.
```

## 공개용 토큰

아래 네 요청은 모두 일반 로그인 세션이 필요합니다. 발급받은 공개용 access는 공개 조회를 허용한 콘텐츠 API에 사용합니다. 로그인 세션과 달리 자동 만료되지 않으며 비밀번호를 바꿔도 유지됩니다.

### 공개용 토큰 발급

`description`은 필수 문자열입니다. 응답의 `data.access`가 새 공개용 토큰입니다. refresh는 발급하지 않습니다.

**요청**

```http
PUT /auth/token/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "description": "블로그 읽기"
}
```

**응답**

```json
{
  "message": "Complete create public Token.",
  "data": {
    "srl": 12,
    "account_srl": 1,
    "access": "abcdef0123456789abcdef0123456789",
    "description": "블로그 읽기"
  }
}
```

### 공개용 토큰 목록 조회

본인이 발급한 공개용 토큰 중 폐기하지 않은 항목만 조회합니다. 수정과 폐기도 본인 토큰만 가능합니다. 모든 쿼리 파라미터는 선택 사항입니다. 결과가 없으면 204를 반환합니다.

| 쿼리 | 사용법 |
| --- | --- |
| `mod` | `account`를 지정하면 각 항목에 계정 정보가 포함됩니다. |
| `order` | `srl`, `created_at`, `description` 중 하나에 선택적으로 `asc` 또는 `desc`를 붙입니다. URL의 공백은 `%20`으로 인코딩합니다. |
| `token` | 공개용 access 32자 전체와 일치하는 항목으로 결과를 제한합니다. |

**요청**

```http
GET /auth/token/?mod=account&order=srl%20desc
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```json
{
  "message": "Complete get public token index.",
  "data": {
    "total": 1,
    "index": [
      {
        "srl": 12,
        "account_srl": 1,
        "access": "abcdef0123456789abcdef0123456789",
        "description": "블로그 읽기",
        "created_at": "2026-12-17T02:00:00.000Z",
        "account": {
          "srl": 1,
          "uid": "goose",
          "name": "Goose",
          "email": "goose@example.com",
          "avatar": "https://example.com/avatar.png",
          "created_at": "2026-12-01 09:00:00"
        }
      }
    ]
  }
}
```

### 공개용 토큰 설명 변경

경로의 `12`는 공개용 토큰의 `srl`입니다. `description`만 바뀌며 기존 access를 계속 사용할 수 있습니다.

**요청**

```http
PATCH /auth/token/12/
Authorization: 0123456789abcdef0123456789abcdef
Content-Type: application/json

{
  "description": "홈페이지 콘텐츠 조회"
}
```

**응답**

```text
Complete update token.
```

### 공개용 토큰 폐기

대상 토큰의 `srl`을 경로에 넣습니다. 본문은 필요 없습니다. 폐기하면 해당 access로 조회할 수 없고 목록에서도 사라집니다.

**요청**

```http
DELETE /auth/token/12/
Authorization: 0123456789abcdef0123456789abcdef
```

**응답**

```text
The token has expired.
```

## 오류 처리

HTTP 상태를 먼저 확인하세요. 예를 들어 만료된 access로 계정을 조회하면 다음과 같이 일반 문자열을 받습니다.

```http
HTTP/1.1 401 Unauthorized

Unauthorized
```

| 상태 | 의미와 처리 |
| --- | --- |
| 204 | 공개용 토큰 목록에 결과가 없거나 수정·폐기할 토큰이 없습니다. 본문을 파싱하지 않습니다. |
| 400 | 계정 수정 요청에 변경할 필드가 없습니다. |
| 401 | 세션·비밀번호·refresh 또는 패스키 검증에 실패했습니다. 갱신도 실패하면 다시 로그인하세요. |
| 404 | 삭제할 계정이 없거나 패스키가 비활성화되었거나 대상 키가 없습니다. |
| 409 | 중복 아이디, 마지막 계정 삭제 시도, 패스키 중복 또는 등록 상태 충돌입니다. |
| 422 | 필수 값 누락이나 입력 형식 오류입니다. 응답 본문은 `Invalid request data.`입니다. |
| 429 | 대기 중인 패스키 요청이 한도에 도달했습니다. 잠시 후 다시 시도하세요. |

## 클라이언트 전환

기존 provider API 대신 본인 조회·수정은 `/auth/account/`, 전체 목록은 `/auth/accounts/`를 사용한다. 체크인 응답은 `data.provider`에서 `data.account`로 변경했고 code는 제거했다. 토큰 API의 `provider_srl`, `mod=provider`, `provider`는 각각 `account_srl`, `mod=account`, `account`로 바뀌었다. [DB 전환 절차](../../../docs/data-and-storage.md#db-마이그레이션)를 참고한다.
