# App

조회·수정·삭제 경로에는 번호 또는 코드를 사용합니다. 앱 생성·수정과 경로에서 코드는 영문자, 숫자, 밑줄, 하이픈만 허용합니다. 숫자만 있으면 번호로 해석합니다. 기존 코드에 점 등 허용되지 않는 문자가 있으면 번호로 접근하세요. 경로 형식이 맞지 않으면 인증 전에 404를 반환합니다.

클라이언트 서비스를 구분하는 데이터를 관리합니다.


## put_item.ts

새로운 앱을 추가합니다.

### Request

```
PUT /app/

@headers {str} Authorization / [required] 액세스 토큰
@data {str} code / [required] 앱 코드 (UNIQUE)
@data {str} name / [required] 앱 이름
@data {str} description / 앱 설명
```

### Response

```
@content {str} message / 메시지
@content {str} data / 앱 srl 번호
```


## patch_item.ts

앱 데이터를 수정합니다.

### Request

```
PATCH /app/{srl:int|str}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int|str} srl / [required] 앱 srl 번호나 코드
@data {str} code / 앱 코드 (UNIQUE)
@data {str} name / 앱 이름
@data {str} description / 앱 설명
```

### Response

```
@content {str} message / 메시지
```


## get_index.ts

앱 데이터를 목록으로 조회합니다.

### Request

```
GET /app/

@headers {str} Authorization / [required] 액세스 토큰
@query {str} code / 앱 코드
@query {str} name / 앱 이름
@query {str} fields / 조회할 필드
@query {int} page / 페이지 번호
@query {int} size / 페이지 당 데이터 수
@query {str} order='srl desc' / 정렬
@query {bool} unlimited=False / 무제한 조회 여부 (1=무제한, 0=제한)
@query {str} mod / MOD (count-nest,count-article)
```

### Response

```
@content {str} message / 메시지
@content {int} data.total / 전체 데이터 수
@content {list} data.index / 데이터 목록
```


## get_item.ts

앱 데이터 상세 조회하기

### Request

```
GET /app/{srl:int|str}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int|str} srl / [required] 앱 srl 번호나 코드
@query {str} fields / 조회할 필드
@query {str} mod / MOD (count-nest,count-article)
```

### Response

```
@content {str} message / 메시지
@content {int} data / 데이터
```


## delete_item.ts

앱 데이터 삭제하기.  
앱을 삭제하면 해당 앱에 속한 모든 데이터가 삭제됩니다. (둥지, 아티클)

### Request

```
DELETE /app/{srl:int|str}/

@headers {str} Authorization / [required] 액세스 토큰
@param {int|str} srl / [required] 앱 srl 번호나 코드
```

### Response

```
@content {str} message / 메시지
```
