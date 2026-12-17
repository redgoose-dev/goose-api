# 인증 API

최초 계정은 설치 CLI에서 생성한다. 로그인한 요청에는 `Authorization` 헤더로 access 32자를 그대로 보낸다. 로그인과 갱신의 응답은 `data.access`, `data.expires`(초), `data.refresh`다.

| 요청 | 입력과 동작 |
| --- | --- |
| POST /auth/ready-login/ | 본문 없이 호출한다. 계정이 있으면 `data`에 `[{"name":"password","type":"password"}]`를 반환한다. |
| POST /auth/login/ | `id`, `password`로 로그인한다. |
| POST /auth/renew/ | `refresh`로 한 번만 갱신할 수 있다. 성공하면 access와 refresh를 모두 교체한다. |
| POST /auth/checkin/ | 로그인 상태를 확인하고 `data.account`를 반환한다. |
| POST /auth/logout/ | 현재 세션을 폐기한다. |
| GET /auth/account/ | `data`에 srl, uid, created_at과 저장된 name, email, avatar를 반환한다. |
| PATCH /auth/account/ | id, name, email, avatar, password 중 지정한 값만 변경한다. 비밀번호를 변경하면 모든 기기에서 다시 로그인해야 한다. |
| GET /auth/token/ | 공개용 토큰 목록을 조회한다. `token`은 정확한 32자 값으로 필터링하며 `mod=account`는 계정 정보를 포함한다. order는 srl, created_at, description과 선택적 asc/desc를 허용한다. |
| PUT /auth/token/ | description을 받아 공개용 토큰을 발급한다. |
| PATCH /auth/token/:srl/ | description을 수정한다. |
| DELETE /auth/token/:srl/ | 공개용 토큰을 폐기한다. |

준비·로그인·갱신 외에는 일반 로그인 토큰이 필요하다. 공개용 토큰은 허용된 조회 경로에만 사용한다. 비밀번호 초기화 후에도 유지되며 별도로 폐기한다.

## 클라이언트 전환

기존 provider 목록·상세·수정은 단일 계정 GET/PATCH로 통합했다. URL에 계정 번호를 보내지 않는다. provider 등록·삭제는 제거했다. 체크인 응답은 `data.provider`에서 `data.account`로 변경했고 code는 제거했다. 토큰 API의 `provider_srl`, `mod=provider`, `provider`는 각각 `account_srl`, `mod=account`, `account`로 바뀌었다. [DB 전환 절차](../../../docs/data-and-storage.md#계정-전환)를 참고한다.
