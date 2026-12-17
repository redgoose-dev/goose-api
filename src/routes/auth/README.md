# Auth

아이디와 비밀번호로 로그인합니다. 최초 계정은 설치 시 생성합니다. [기존 설치 전환 안내](../../../docs/auth-and-providers.md#계정-관리와-기존-설치-전환)를 확인하세요.

## 인증 검사하기

`POST /auth/checkin/`에 로그인 응답의 `access`를 Authorization 헤더로 전달합니다. 인증에 성공하면 계정 정보를, 인증 실패 시 401을 반환합니다.

## 프로바이더

프로바이더 관리에 대한 API 입니다.

### 패스워드 타입의 프로바이더 만들기

이미 패스워드 계정이 있으면 400을 반환합니다.

```
PUT /auth/provider/

@headers {str} Authorization / 액세스 토큰
@data {str} id / [required] 사용자 아이디
@data {str} name / 사용자 이름 (선택)
@data {str} avatar / 사용자 아바타 URL
@data {str} email / 사용자 이메일 (선택)
@data {str} password / [required] 사용자 비밀번호
```

### 수정하기

```
PATCH /auth/provider/{srl:int}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int} srl / [required] 프로바이더 srl 번호
@data {str} id / 사용자 아이디
@data {str} name / 사용자 이름
@data {str} avatar / 사용자 아바타 URL
@data {str} email / 사용자 이메일
@data {str} password / 사용자 비밀번호
```

### 목록 가져오기

```
GET /auth/provider/

@headers {str} Authorization / [required] 액세스 토큰
```

### 상세정보 가져오기

```
GET /auth/provider/{srl:int}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int} srl / 프로바이더 srl 번호
```

### 제거하기

마지막 패스워드 계정은 삭제할 수 없습니다(400).

```
DELETE /auth/provider/{srl:int}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int} srl / [required] 프로바이더 srl 번호
```


## 패스워드 타입으로 인증

패스워드 방식의 프로바이더에 관한 API 입니다.

### 로그인 준비

요청 본문은 필요 없습니다. 계정이 있으면 `data`에 `[{"name":"password","type":"password"}]`를 반환합니다.

```
POST /auth/ready-login/
```

### 로그인

```
POST /auth/login/

@data {str} id / [required] 사용자 아이디
@data {str} password / [required] 사용자 비밀번호
```

### 로그아웃

```
POST /auth/logout/

@headers {str} Authorization / [required] 액세스 토큰
```


## 엑세스 토큰

엑세스 토큰에 대하여 다룹니다.

### 엑세스 토큰 재발급받기

```
POST /auth/renew/

@data {str} refresh / [required] 리프레시 토큰
```

### 공개용 엑세스 토큰

공개 영역에서 사용할 수 있는 엑세스 토큰을 관리합니다.
관리에는 로그인 토큰이 필요합니다. 공개용 토큰은 허용된 조회 API에서만 사용합니다.

#### 만들기

```
PUT /auth/token/

@headers {str} Authorization / [required] 액세스 토큰
@data {str} description / 토큰 설명
```

#### 조회

```
GET /auth/token/

@headers {str} Authorization / [required] 액세스 토큰
@query {str} order='srl desc' / 정렬 기준 필드
@query {str} token / 토큰
@query {str} mod / 모드 (provider)
```

#### 설명 업데이트

```
PATCH /auth/token/{srl:int}/

@headers {str} Authorization / [required] 액세스 토큰
@data {str} description / 토큰 설명
```

#### 만료시키기

```
DELETE /auth/token/{srl:int}/

@headers {str} Authorization / [required] 액세스 토큰
```


## 계정 저장 구조

provider 테이블은 `uid`와 JSON 객체 `data`를 사용합니다. 이름·아바타·이메일·비밀번호 해시는 각각 `data.name`, `data.avatar`, `data.email`, `data.password`에 저장합니다. HTTP 입력 `id`는 유지하며 응답과 새 access JWT의 식별자는 `uid`입니다. 이름·아바타·이메일은 선택값이며 미제공 값은 저장하지 않습니다. 응답의 `name`, `avatar`, `email`도 문자열 값이 있을 때만 포함합니다. 계정 생성 시 비밀번호는 필수입니다. 비밀번호 해시와 임의의 확장 데이터는 응답하지 않습니다. PATCH는 지정하지 않은 JSON 값을 보존합니다. 기존 설치의 전환 방법은 [데이터와 저장소](../../../docs/data-and-storage.md#provider-json-전환)를 참고하세요.
