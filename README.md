# goose-api

[Goose](https://github.com/redgoose-dev/goose)에서 시작된 개인용 CMS의 콘텐츠 API입니다.
Bun과 Elysia로 서버를 실행하며, SQLite에 데이터를 저장합니다.

## 기술 스택

| 기술 | 용도 |
| --- | --- |
| TypeScript | 서버 및 유틸리티 코드 작성 |
| Bun | 실행 환경, 패키지 관리, 번들 빌드 |
| Elysia | HTTP 라우팅과 요청 스키마 검증 |
| SQLite (`bun:sqlite`) | 콘텐츠와 로그 저장 |
| Sharp | 이미지 변환 및 리사이즈 |
| Logixlysia | 요청 로깅과 로그 transport 연동 |
| JSON Web Token / bcryptjs | 인증 토큰과 비밀번호 해시 처리 |

의존성과 실행 스크립트는 [package.json](package.json)에서 확인할 수 있습니다.

## 공동 관리 계정

설치 시 첫 계정을 만들고 [계정 관리 API](src/routes/auth/README.md#공동-관리-계정)로 계정을 추가합니다. 모든 계정이 같은 콘텐츠와 설정을 관리하며 다른 계정도 추가하거나 삭제할 수 있습니다. 신뢰하는 사람에게만 계정을 발급하세요. 기존 설치는 [통합 마이그레이션](docs/data-and-storage.md#db-마이그레이션)을 실행해 단일 계정 제한을 해제하세요.

## 패스키 로그인

비밀번호 로그인은 기본으로 제공됩니다. 패스키를 추가하려면 기존 설치에서 [DB 마이그레이션](docs/data-and-storage.md#db-마이그레이션)을 먼저 진행하고 [도메인 설정](docs/auth-and-providers.md#패스키-설정)을 적용하세요. 클라이언트는 [등록과 로그인 예시](src/routes/auth/README.md#패스키)를 참고하세요.

### 개발용 패스키 테스트 페이지

별도 프런트엔드 없이 [http://localhost:3000/auth/passkey-test/](http://localhost:3000/auth/passkey-test/)에서 등록과 로그인을 테스트할 수 있습니다. 기존 서버를 사용한다면 [DB 마이그레이션](docs/data-and-storage.md#db-마이그레이션)을 먼저 확인하세요.

1. `.env.local`에 아래 설정을 적용합니다. 이미 허용한 주소가 있으면 같은 RP ID에 속하는 테스트 주소를 쉼표로 추가하세요.
2. `bun run dev:preview`로 개발 서버를 시작하거나 재시작합니다.
3. 테스트 페이지에서 비밀번호로 로그인하고 패스키 이름과 현재 비밀번호를 입력해 등록합니다.
4. 로그아웃한 다음 **패스키로 로그인**을 눌러 기기에서 인증합니다. 계정 아이디와 최근 사용 시각을 확인하세요.

```dotenv
DEBUG="true"
AUTH_PASSKEY_RP_NAME="GoOSe"
AUTH_PASSKEY_RP_ID="localhost"
AUTH_PASSKEY_ORIGIN="http://localhost:3000"
```

포트를 변경했다면 접속 주소와 Origin의 포트를 맞추세요. 이 페이지는 실제 API를 사용하므로 등록·수정·삭제가 연결된 DB에 반영됩니다. [테스트 페이지 사용 시 주의사항](src/routes/auth/README.md#개발용-테스트-페이지)을 참고하세요.

## 시작하기

기존 설치는 업데이트 전에 [DB 마이그레이션 절차](docs/data-and-storage.md#db-마이그레이션)와 [인증 API 변경 사항](src/routes/auth/README.md#클라이언트-전환)을 확인하세요.

Bun이 설치된 환경에서 다음 명령으로 프로젝트를 준비합니다.

```shell
git clone https://github.com/redgoose-dev/goose-api.git
cd goose-api
bun install
```

저장소의 `.env`를 기본 설정으로 사용합니다. 로컬 환경에서 변경할 값은 루트의 `.env.local`에 작성합니다.

```dotenv
SERVICE_NAME="GOOSE-API-DEV"
DEBUG="true"
HOST="0.0.0.0"
PORT="3000"
PATH_DATA="./data"
PATH_URL="http://localhost:3000"
LOG_PRINT="true"
```

처음 실행할 때 데이터베이스와 초기 계정을 생성한 뒤 서버를 시작합니다.
설치 명령은 안내에 따라 계정 ID, 이름, 비밀번호를 입력하는 방식입니다.
기존 데이터가 있는 환경에서는 재설치할 필요가 없습니다.

```shell
bun run dev:util install
bun run dev:preview
```

위 설정에서는 `http://localhost:3000`으로 접속합니다. 서버 진입점은 [src/main.ts](src/main.ts)입니다.

## 빌드 및 실행

```shell
bun run build
bun run prod:preview
```

빌드 결과는 `dist/`에 생성됩니다. 빌드 후 유틸리티 명령은 `bun run prod:util [METHOD] [OPTIONS]`로 실행합니다.
`dev:preview`와 `prod:preview`는 각각 `NODE_ENV`를 설정하며, 서비스의 개발 모드와 디버그 출력은 `DEBUG`로 제어합니다.
운영 환경에서는 `DEBUG=false`로 설정하고, `.env`의 `AUTH_PASSWORD_ACCESS_SECRET`과 `AUTH_PASSWORD_REFRESH_SECRET`을 별도의 비밀 값으로 변경하세요.

## 주요 설정

| 환경변수 | 용도 |
| --- | --- |
| `HOST`, `PORT` | 서버의 수신 주소와 포트 |
| `PATH_DATA` | 데이터베이스, 업로드 파일, 캐시, 설정을 저장할 경로 |
| `PATH_URL` | 외부에서 접근할 API 기본 URL |
| `DEBUG` | 개발 모드 및 디버그 출력 |
| `LOG_PRINT` | 콘솔 로그 출력 여부 |
| `LOG_RECORD` | SQLite 로그 기록 여부 |
| `LOG_RECORD_RETENTION_DAYS` | SQLite 로그 보관 기간(일) |

전체 환경변수는 [.env](.env), 로그 설정은 [로깅 문서](src/libs/logging/README.md)를 참고하세요.

### 패스키 환경변수

`.env`에서 아래 세 값은 기본적으로 비어 있습니다. 하나라도 비어 있으면 비밀번호 로그인만 사용할 수 있습니다. 패스키를 사용하려면 `.env.local`이나 배포 환경에 세 값을 모두 설정하고 서버를 다시 시작하세요.

| 환경변수 | 설정 방법 |
| --- | --- |
| `AUTH_PASSKEY_RP_NAME` | 패스키 등록 화면에 표시할 서비스 이름입니다. |
| `AUTH_PASSKEY_RP_ID` | 로그인 화면의 도메인 또는 여러 클라이언트가 공유하는 상위 도메인입니다. 프로토콜과 포트는 제외합니다. 변경하면 이전 도메인에서 등록한 패스키로 로그인할 수 없습니다. |
| `AUTH_PASSKEY_ORIGIN` | 로그인 화면을 여는 브라우저의 출처입니다. HTTPS 주소에 필요한 경우 포트를 포함하고, 경로와 끝 슬래시는 제외합니다. 여러 주소는 쉼표로 구분합니다. |

예를 들어 API의 `PATH_URL`이 `https://api.example.com`이고 관리 화면을 두 도메인에서 제공한다면 다음과 같이 설정합니다.

```dotenv
AUTH_PASSKEY_RP_NAME="GoOSe"
AUTH_PASSKEY_RP_ID="example.com"
AUTH_PASSKEY_ORIGIN="https://admin.example.com,https://cms.example.com"
```

로컬 개발에서는 `localhost`에 한해 HTTP를 허용합니다. 관리 화면이 `http://localhost:5173`에서 실행된다면 RP ID는 `localhost`, Origin은 `http://localhost:5173`으로 설정하세요.

## CLI 사용법

프로젝트 루트에서 `bun run dev:util [METHOD] [OPTIONS]` 형식으로 실행합니다.
빌드 후에는 `dev:util`을 `prod:util`로 바꿔 실행합니다.

### 설치

프로그램에 필요한 데이터와 데이터베이스, 초기 계정을 만듭니다.
기존 데이터가 있으면 대화형 설치는 삭제 여부를 확인합니다. 계정 옵션을 모두 지정하면 기존 `PATH_DATA`의 내용을 확인 없이 삭제하고 다시 설치하므로 최초 설치에만 사용하세요.

```shell
# 진행에 대한 확인을 하며 초기 계정 정보를 입력해야 합니다.
bun run dev:util install

# 최초 설치를 자동으로 진행합니다.
bun run dev:util install --id goose --name GOOSE --password '<초기 비밀번호>'
```

### 삭제

`PATH_DATA` 디렉터리와 그 안의 데이터베이스, 업로드 파일, 캐시, 설정을 모두 삭제합니다.

```shell
# 진행에 대한 확인을 합니다.
bun run dev:util uninstall

# 확인없이 바로 언인스톨을 진행합니다.
bun run dev:util uninstall -y
```

### 비밀번호 재설정

계정이 여러 개면 `--id`로 대상을 지정합니다. 계정이 하나면 생략할 수 있습니다. 해당 계정의 일반 로그인 세션만 종료하며 패스키와 공개용 토큰은 유지합니다.

```shell
bun run dev:util reset-password --id goose
```

### 캐시 정리

변환된 이미지 캐시와 이전 형식의 쿼리별 JSON 캐시를 정리합니다. 코드별 기본 메타데이터 JSON은 삭제하지 않습니다.

```shell
# 삭제 대상만 확인
bun run dev:util clean-cache --days 30 --dry-run

# 실제 삭제
bun run dev:util clean-cache --days 30 --execute
```

`--days`는 보관 기간이며 기본값은 30일입니다. 0보다 큰 숫자로 지정합니다.
`--execute`가 없으면 삭제하지 않고 대상만 확인합니다. `--dry-run`은 확인 모드를 명시하기 위한 옵션이며, 실제 동작은 `--execute` 유무로 결정되므로 두 옵션을 함께 사용하지 마세요.
캐시 정리는 서버 시작 시 자동으로 실행되지 않습니다.

## Docker

저장소의 `Dockerfile`로 이미지를 빌드하고 데이터 디렉터리를 연결해 실행할 수 있습니다.

```shell
docker build -t goose-api .
docker run --rm --name goose-api -p 3000:80 \
  -v "$(pwd)/data:/app/data" \
  goose-api
```

컨테이너는 처음 실행할 때 데이터가 없으면 초기 계정(`goose` / `1234`)을 생성합니다.
외부에 공개하기 전에 비밀번호를 변경하고 인증용 비밀 값을 설정하세요.
실행 중인 컨테이너의 비밀번호는 다음 명령으로 변경합니다.

```shell
docker exec -it goose-api bun run prod:util reset-password --id goose
```

환경변수는 `docker run`의 `-e` 또는 `--env-file`로 전달할 수 있습니다.
Docker Compose 설정 파일은 저장소에 포함되어 있지 않습니다.
실행 중인 컨테이너에서 캐시를 정리할 때는 다음 명령을 사용합니다.

```shell
# 삭제 대상 확인
docker exec goose-api bun run prod:util clean-cache --days 30 --dry-run

# 실제 삭제
docker exec goose-api bun run prod:util clean-cache --days 30 --execute
```

## 문서

- [개발 문서 안내](docs/README.md): 구조, 코딩 컨벤션, 인증·저장소, 작업 절차와 검증 기준
- [에이전트 작업 규칙](AGENTS.md): 코드 수정 전 읽을 문서와 핵심 규칙
- [소스 구조](src/README.md): 진입점, 디렉터리 구성, 요청 처리 흐름
- [라우트 문서](src/routes/README.md): 라우트 구성 및 핸들러 작성 안내
- [라이브러리 문서](src/libs/README.md)
- [로깅 문서](src/libs/logging/README.md)
