# SLIME 프론트엔드

Preact·TypeScript·Phaser WebGL 클라이언트다. 코드의 비영리 운영과 수정판 소스 게시 조건은 [소프트웨어 라이선스](LICENSE), 프로젝트 에셋의 수정 원본 게시 조건과 개별 고지는 [에셋 라이선스](ASSET_LICENSE.md)를 따른다. 정적 배포에는 코드 라이선스 `LICENSE.txt`, 기존 MIT 고지 `LICENSES/MIT.txt`, 제3자 소프트웨어 고지 `THIRD-PARTY-NOTICES.txt`가 포함된다.

## 통합 관리 명령

`bash scripts/frontend.sh --help`에서 개발 및 로컬 서비스 빌드·검증 명령을 확인한다. 명령별 도움말은 `bash scripts/frontend.sh dev test --help`처럼 조회한다. 서비스 명령은 운영 배포를 수행하지 않는다. 기존 npm 빌드 명령과 회귀 실행기도 사용할 수 있다.

```bash
bash scripts/frontend.sh dev setup
bash scripts/frontend.sh dev start
bash scripts/frontend.sh dev test tests/field-navigation.test.mjs
bash scripts/frontend.sh service build
bash scripts/frontend.sh service preview
```

## 개발 실행

```bash
# 최초 1회 및 package-lock.json 변경 때만
bash scripts/frontend.sh dev setup
# 매일 실행: 배포 빌드 없이 Vite HMR
./scripts/frontend.sh dev start --watch
```

http://localhost:8080 으로 접속한다. 소스 저장 시 Vite가 즉시 반영하며 `npm run build`나 Docker 이미지 빌드는 필요 없다. `npm run dev`로 직접 실행해도 같다. Ctrl+C로 종료한다. 포트가 사용 중이면 다른 포트로 자동 변경하지 않고 오류를 낸다. Docker 웹이 실행 중이면 `docker compose -f docker-compose.local.yml stop web`으로 먼저 종료한다. 기본 `/v1/`·`/v2/` HTTP·WebSocket 프록시는 http://127.0.0.1:18080 의 별도 백엔드를 사용한다. 다른 API를 쓸 때는 비밀이 아닌 빌드 설정 `VITE_API_BASE_URL`을 지정하고 서버에 해당 웹 origin을 등록한다.

Linux 개발 서버는 시스템 inotify 한도(`ENOSPC: System limit for number of file watchers reached`)의 영향을 받지 않도록 폴링 감시를 사용한다. 소스는 500ms, 바이너리 에셋은 1초 간격으로 변경을 확인하며 `.local/`, `.tmp/`, `report/`는 감시하지 않는다. HMR은 유지되며 폴링에 따른 소량의 CPU·파일 조회 비용이 발생한다.

## Docker

백엔드의 로컬 서비스가 실행 중일 때 다음 명령으로 정적 빌드를 제공한다. Vite와 같은 8080 포트를 쓰므로 둘을 동시에 실행하지 않는다.

```bash
docker compose -f docker-compose.local.yml up -d --build
```

기본 외부 Docker 네트워크는 `slime_default`, API 서비스 이름은 `api`다. 네트워크 이름은 `SLIME_NETWORK`로 지정한다. 다른 저장소의 소스나 파일 경로를 사용하지 않는다. `nginx.conf`의 업스트림을 배포 환경에 맞게 지정할 수 있다. 운영 TLS는 배포 진입점에서 구성한다.

## 사용과 검증

로컬 검수에서는 웹과 텍스트 클라이언트 모두 브라우저 로그인 폼에 아이디와 비밀번호를 입력한다. 사용자 전용 계정은 `test`, 검수용 계정은 `test00`~`test09`이다. 미가입 번호는 회원가입으로 만들고, 기존 계정의 비밀번호 변경은 로컬 운영자가 담당한다.

- 웹 빌드에 VITE_COGNITO_DOMAIN과 VITE_COGNITO_CLIENT_ID를 지정한다. 로그인 버튼은 Cognito Managed Login을 열고 첫 인증 시 새 게임 계정을 생성한다. 터미널은 COGNITO_DOMAIN과 COGNITO_CLIENT_ID를 읽고 브라우저 인증을 기다린다.
- 캐릭터 이름만 입력하고 입장한다. 고정 역할·성별 선택은 없다.
- 맵에서 셀을 선택하고 이동 버튼을 누른다. 방향키로 셀 선택, 휠로 확대·축소, 시점 복귀로 캐릭터를 찾을 수 있다.
- 연결점 위에서 다른 맵으로 이동한다. 조우 가능한 몹 옆에서는 조우 버튼을 사용한다.
- 전투는 선택 셀 이동·대상 공격·턴 종료 버튼으로 조작한다. 행동하지 않고 턴을 마치면 자동 방어한다.
- 파티 생성·초대·수락·준비·취소·탈퇴와 채널/전투 채팅을 지원한다.
- 통신이 끊기면 입력을 잠그고 재연결한다. 토큰은 메모리에만 보관하므로 페이지를 새로 고치면 다시 로그인한다.

`npm run build`로 이미지 관리 ID·언어팩·TypeScript 검사와 배포 빌드를 수행한다. 웹은 `slime-assets`의 이미지 자산을 사용하며 자산 고지는 `ASSET_LICENSE.md`를 따른다. 비공개 설계 문서는 실행 의존성이 아니다.

## UI 디자인 시스템 검수 빌드

게임 UI 검수는 관리도구가 마운트하는 컴포넌트 빌드다. 공통 토큰·버튼·입력·자원 표시·공통 패널과 전투 레이아웃을 같은 게임 컴포넌트로 묶는다.

```bash
npm run build:review
```

명령은 `.tmp/한국시간/ui-review/`에 JS 모듈·에셋과 `manifest.json`을 만든다. manifest에는 소스 커밋, 로컬 수정 포함 여부, 검수 페이지와 모든 파일 해시가 기록된다. 이 폴더를 `slime-workflow` 관리도구에 명시적으로 전달한다. 검수 중 UI는 실제 API 요청을 보내지 않는다.

manifest v2의 `componentModules`는 직접 마운트할 페이지 ID와 해시가 등록된 JS 모듈을 연결한다. 디자인 시스템과 전장 모듈은 `mountReviewPage(host, {locale, field})`로 연결하고 반환된 `dispose()`로 해제한다. 전장의 `readState()`·`selectField(id)`는 Gradio 선택·렌더 상태와 연결한다. 관리도구에서는 게임 CSS의 루트 선택자를 Shadow DOM 호스트에 대응시켜 전역 스타일 충돌을 피한다. 모듈이나 해시가 없으면 관리도구가 명확한 오류로 중단하므로 이전 번들은 다시 빌드·전달한다. 전장 WebGL·타이머·게임 패널은 선택 변경과 화면 해제 때 정리한다. Phaser 3.90 시작 계약을 유지하는 검수 전용 Game은 부모 문서의 포커스 핸들러를 덮어쓰지 않으며 소유 이벤트를 해제한다. 게임 패널의 확인창은 실제 명령 전송 없이 검수 메시지만 갱신한다. 게임 배포·API·AWS 비용에는 변경이 없다.

공개 API의 실제 스키마는 백엔드 `/openapi.json`에서 확인한다. 서버의 결과가 판정 원본이며 UI·그림 변경은 API 권한과 무관하다.

브라우저와 이미지 없이 접속하려면 [텍스트 클라이언트 및 API 사용 안내](CLIENT_API.md)를 따른다. `node scripts/text-client.mjs http://127.0.0.1:18080`으로 실행한다.

### 게임 맵의 배율 기준

필드·마을·전투는 `MainScene`과 `src/game/terrain/renderMetrics.ts`의 월드 크기 기준을 공유한다.
기본 카메라 줌은 1이며, 필드·전투 타일은 80×40, 마을(`safeTown`) 타일은 160×80 월드 단위이며 사람의 기준 몸체 높이는 모두 80이다.
고도 한 단계는 32, 지형 바닥 두께는 16이며 길이 기준값은 정수로 관리한다. 비율·투명도·카메라 배율과 보간 중 좌표는 소수를 허용한다.
전투는 화면 크기와 살아 있는 유닛의 범위에 따라 1 이하로 자동 맞춤할 수 있다.
원본 이미지의 픽셀 크기·시트 프레임·논리 셀·화면 고정 UI는 월드 단위와 구분한다.
관리도구 마을 검수의 128×64 프로필은 별도 설정이며 게임의 마을 크기 160×80과 구분한다.

에셋 직접 참조: 인접 `slime-assets/assets/`를 사용하며 프론트엔드 사본은 생성하지 않습니다. 현재 경로와 배포 방식은 [에셋 참조 가이드](ASSET-CATALOG.md)를 따릅니다.

## 서명된 코스튬 광고 SDK 설정

`VITE_SPONSOR_PUBLIC_KEY`는 서버 서명 키와 대응하는 Ed25519 raw 공개키 32바이트의 표준 Base64 빌드 설정이다. 배포 관리자가 별도로 확인한 공개키만 주입한다. API 응답의 공개키를 설정에 복사하거나 개인키를 프론트에 넣지 않는다. 공개키 변경 시 정적 클라이언트를 다시 빌드·배포한다. 미설정 상태에서도 광고가 없는 코스튬 설명은 표시되며, 광고가 있으면 검증 실패 안내를 표시한다.

SDK의 `/v1/sponsorship/sdk/…/costume.js` 경로는 페이지와 같은 origin에서 제공해야 한다. 개발 Vite 및 배포 프록시/CDN 라우팅에서 해당 경로를 API 서버로 연결하고 JS 바이트를 변경하지 않는다. SDK는 검증된 SHA-256 SRI로 로드한다. 별도 API origin을 사용하더라도 SDK 경로의 동일 origin 라우팅은 필요하다. 운영 CSP는 해당 스크립트 로드를 허용해야 한다. 설정 변경은 기존 설명 조회 API나 DB 마이그레이션을 요구하지 않는다.

## 배포 빌드 검증

`npm run build:verified`는 에셋 원본·해시·이미지·번역·TypeScript 검사 후 Vite 배포 번들을 생성한다. 기존 `npm run build`를 공용 실행 로그로 감싸며 `.local/logs/verify_production_build-*.log`에 단계 출력·5초 heartbeat·최종 종료 코드를 저장하고 실패 시 마지막 로그를 출력한다.

산출물은 Git 제외 대상인 `dist/`에 생성한다. 이 명령은 S3 업로드·CDN 무효화·운영 배포를 실행하지 않는다. 배포용 공개키 등 설정은 별도로 준비해야 하며, 빌드 성공과 실제 환경 수용 검증은 구분한다.

`npm run check:production-browser`는 먼저 생성한 `dist/`만 임시 로컬 HTTP 서버로 제공하고 실제 Chrome에서 로그인 폼·로그인 이미지·스타일과 해시 JS 로딩을 검사한다. 개발 서버나 백엔드는 사용하지 않으며, 인증·게임 플레이 검사는 별도다. Chrome 기본 경로는 `/usr/bin/google-chrome`이고 `CHROME_BIN`으로 지정할 수 있다. `.tmp/test/production-build-browser/<한국 시각>/`에 스크린샷·DOM·Chrome/단계 로그·결과 및 검사한 index SHA-256을 보존한다.

```sh
npm run build:verified
npm run check:production-browser
```

## 자동 회귀검사

지정한 테스트 경로는 실행 전에 모두 일반 파일인지 확인한다. 누락·디렉터리·접근 오류가 있으면 검사 단계를 시작하지 않고 종료 코드 1과 FAILED 결과를 저장한다. 대상 오류는 `run.log`에 기록하며 일부 경로만 실행한 결과를 성공으로 취급하지 않는다.

일상 개발에서는 변경에 관련된 검사 파일만 지정한다. 기본 실행은 선택한 테스트만 수행하며 번역·전체 TypeScript 검사를 반복하지 않는다. 로그·heartbeat·종료 코드·최종 결과는 `.tmp/test/frontend-regression/<실행 시각>/`에 보존한다.

```sh
node scripts/run-regression.mjs tests/field-navigation.test.mjs
```

번역·타입 변경의 통합 확인이나 전체 검증 시에는 `--with-checks`를 명시한다. 번역 검사 → TypeScript 검사 → 선택 테스트 순서로 실행한다. 배포 빌드의 기존 번역·타입 검사는 그대로 유지한다.

```sh
node scripts/run-regression.mjs --with-checks tests/*.test.mjs
```

실제 코스튬 SDK Chrome 검사에는 서버가 배포하는 SDK 원본 파일을 절대 경로로 지정한다. 이 파일을 지정하지 않으면 해당 검사는 건너뛰며, 전체 테스트 성공을 SDK 검증 성공으로 해석하면 안 된다. 테스트는 지정 파일의 SHA-256/SRI와 임시 서명 키를 사용한다. 운영 개인키는 필요하지 않다.

```sh
SLIME_SPONSOR_SDK_FILE=/absolute/path/to/costume.js \
  node scripts/run-regression.mjs tests/costume-sponsor-browser.test.mjs
```

전체 검사에도 같은 환경 변수를 지정할 수 있다. SDK 소스를 프론트에 복제하거나 형제 저장소 경로를 실행 기본값으로 고정하지 않는다. 테스트 결과와 운영 광고 소재·계약·측정 검증은 구분한다.


### Cognito와 게임 API 주소

웹 빌드에 `VITE_COGNITO_DOMAIN`, `VITE_COGNITO_CLIENT_ID`, `VITE_API_BASE_URL`을 지정한다. 웹과 터미널은 Cognito의 `/oauth2/token`에서 인증 코드 교환과 토큰 갱신을 수행한다. 게임 세션 시작·조회·종료 요청은 게임 API의 `/v1/auth/session`, `/v1/auth/me`, `/v1/auth/logout`으로 보낸다.

### Docker 빌드의 공용 에셋과 API 주소

Compose는 `slime-assets`를 별도 BuildKit context로 전달한다. 빌드 단계에서만 `/slime-assets`에 읽기 전용으로 연결해 등록부·잠금 해시를 검사하고 Vite로 번들링한다. 최종 nginx 이미지에는 `dist`만 전달하며 에셋 저장소·제작 산출물을 런타임에 참조하지 않는다. 인접 `../slime-assets` 원본이 없으면 빌드는 실패한다.

게임 API 주소와 Cognito 공개 설정은 Compose 빌드 인수로 전달한다. 컨테이너 실행 후 환경변수만 바꿔서는 이미 생성된 정적 번들의 주소가 바뀌지 않는다. Docker build를 직접 사용할 경우 `--build-context slime-assets=../slime-assets`와 필요한 `--build-arg`를 지정한다.

`npm run build:docker:verified`는 Compose 설정 검사·별도 검증 이미지 빌드·네트워크 없는 일회 컨테이너의 `nginx -t`와 최종 이미지의 공용 원본 부재·지정 API 주소의 JS 포함 여부를 검사한다. 실행 로그는 `.local/logs/`, 이미지 ID와 성공 표식은 `.tmp/test/frontend-docker-build/<한국 시각>/`에 저장한다. 기존 웹 컨테이너를 재시작하거나 운영 이미지를 배포하지 않는다. 검증 이미지는 `slime-frontend-validation:<한국 시각>`으로 보존하며 삭제는 별도 수동 작업이다. 이는 브라우저 기능·CORS·실제 API 연결 검사를 대신하지 않는다.


### API 버전 프록시 검증

Vite 개발 서버와 nginx는 `/v1/`·`/v2/`를 API로 전달한다. v2 코스튬 카탈로그를 정적 SPA로 처리하지 않으며 기존 v1 경로·쿼리·메서드·오류 응답을 유지한다. `node scripts/run-regression.mjs tests/versioned-proxy.test.mjs`는 실제 Vite와 로컬 HTTP 응답 서버로 검사한다.

nginx까지 검사하려면 `SLIME_NGINX_TEST_IMAGE`에 `build:docker:verified`로 생성한 로컬 nginx 이미지 태그를 지정한다. 테스트는 현재 `nginx.conf`를 읽기 전용으로 연결한 임시 컨테이너 두 개와 전용 Docker 네트워크를 생성하고 종료 시 해당 자원만 제거한다. 운영 컨테이너는 사용하지 않는다. 이미지 미지정 시 nginx 검사는 건너뛰므로 통과 증거로 보지 않는다. 기록은 `.tmp/test/versioned-proxy/<한국 시각>/`에 저장한다. 모의 API의 실제 HTTP 전달 검사이며 게임 API·WebSocket·CORS·운영 배포 전체 수용을 대신하지 않는다.


### 프론트 의존성 보안 갱신 (2026-10-02)

Vite 6.4.3·YAML 2.8.3을 고정하고 잠금 파일의 esbuild 0.25.12·PostCSS 8.5.28·nanoid 3.3.19를 반영했다. npm 감사의 기존 5개 취약 패키지는 갱신 후 0개다. 이는 해당 시점의 공개 감사 결과이며 알려지지 않은 문제까지 부재함을 보증하지 않는다. Node 22 개발·Docker 환경을 유지한다.

수정 근거는 [Vite 공식 보안 공지](https://github.com/vitejs/vite/security/advisories/GHSA-fx2h-pf6j-xcff), [YAML 공식 보안 공지](https://github.com/eemeli/yaml/security/advisories/GHSA-48c2-rrv3-qjmp)와 [Vite 5→6 전환 가이드](https://v6.vite.dev/guide/migration)다. 이 프로젝트는 SSR·Sass·사용자 정의 `resolve.conditions`를 사용하지 않으며 기존 정적 웹 빌드·공용 에셋 해시 검사·API 계약을 유지한다.

### 분리 서버 브라우저 통신 검사 번들

`node scripts/build-backend-acceptance.mjs split-service <출력 JS 절대 경로>`는 공개 `Client`를 포함한 브라우저 검사 번들을 만든다. 출력은 `.tmp/test/split-service-browser/<한국 시각>/client.js`에 보관하고 서버 검증 측으로 명시적으로 전달한다. 실행 측은 HTML에서 번들보다 먼저 `globalThis.__SLIME_SPLIT_CONTEXT__`에 `gameOrigin`, `identityOrigin`, `exchangeRequests`(같은 테스트 주체의 일회용 PKCE 인가 코드 요청 두 개), `rejectOrigin`을 주입하고 `/test-result` POST 결과를 수집한다. 비밀번호·토큰을 번들·실행 로그·Git에 저장하지 않는다.

실제 Chrome의 별도 origin에서 인증·게임 HTTP와 게임 WebSocket을 사용한다. 정상 경로는 가입·로그인·생성·입장·토큰 갱신·로그아웃·기존 토큰 401·재로그인 후 캐릭터 보존을 검사한다. `rejectOrigin`은 CORS 미허용 origin의 JSON 가입 요청 차단 검사다. fetch는 목적지 origin/path만 기록하고 실제 요청·응답을 대체하지 않는다. 실제 UI 버튼·전체 WebGL 플레이·운영 TLS 수용을 대신하지 않는다. 번들의 출처와 SHA-256은 실행 측에서 기록한다.

### 자동 회귀검사 종료 기록

콘솔에는 통과·실패·오류/중단·건너뜀·미완성 수, 종료 코드, 총 시간과 결과 경로를 요약한다. 실패한 테스트의 식별자와 진단만 최대 4,000자로 출력하며 전체 로그는 `run.log`, Node JUnit 보고서는 `junit.xml`에 보존한다. `result.json`의 `summary`는 TAP 최종 집계와 JUnit 완료 확인을 거친 값이다. 사전 검사 중단이나 보고서 누락·불완전 집계는 `summary: null`과 집계 불가로 표시하고 원래 종료 코드를 유지한다.

`node scripts/run-regression.mjs tests/<대상>.test.mjs`는 각 단계의 종료 코드·종료 신호·소요 시간(`durationMs`)을 `result.json`의 `steps`에 저장한다. `checksIncluded`는 번역·타입 검사 포함 여부다. 선택 검사 성공은 전체 검사·타입 검사 성공을 뜻하지 않는다. 실행기가 SIGTERM·SIGINT를 받으면 활성 검사에 전달하고 다음 단계는 시작하지 않는다. POSIX에서는 독립 검사 프로세스 그룹에 전달하며 Windows에서는 직접 자식 프로세스에 전달한다. 10초 유예를 넘으면 SIGKILL로 종료한다. 최종 상태는 FAILED, `exitCode`는 128+수신 신호 번호, `terminationSignal`은 수신 신호 이름이다. 결과는 임시 파일 작성 후 이름을 바꿔 확정한다. 실행기 자체의 SIGKILL·호스트 중단·파일시스템 장애에서는 최종 기록을 보장하지 않는다.


### 서버 수용 검사 번들 일괄 준비

프론트 저장소 루트에서 `npm run build:backend-acceptance`를 실행한다. GUI 번들 9개와 Node용 텍스트·계정 보상·스폰서 검증 모듈 3개를 새 `.tmp/test/backend-client-acceptance/<한국 시각>/`에 생성한다. 모든 번들은 공용 esbuild 구현으로 생성한다. 서버나 DB를 시작하거나 회귀검사를 실행하지 않는다.

단일 GUI 번들은 `node scripts/build-backend-acceptance.mjs <대상> <출력.js>`로 생성한다. 대상은 `costume`, `costume-sponsor`, `npc`, `parcel`, `production`, `refining`, `refining-mission`, `skillbook`, `split-service`, `substitute-hunt`, `traveler-barter`다. `production`과 `refining-mission`은 단일 생성으로 준비한다. 실행 기록은 위 실행별 폴더에 저장한다. 기능별 `build-*-browser-test.mjs`는 공용 빌더로 통합하여 폐기했으며 새 기능도 이 진입점에 등록한다.

`manifest.json`은 원본 Git 리비전·작업트리 상태, 검사 입력 환경변수 이름과 산출물 절대 경로, 각 파일 SHA-256을 제공한다. 검사 실행 측은 파일 해시를 검증한 뒤 `environment`의 값들을 해당 실행 프로세스에 전달한다. 비밀번호·토큰은 이 파일에 넣지 않는다. 리비전·작업트리 상태 기록은 변경 중인 소스의 원자적 스냅샷 보장이 아니다.

단계 로그와 5초 heartbeat는 `build.log`, 최종 상태는 `result.json`에 보존한다. 하나라도 실패하면 종료 코드 1로 끝내고 완성 manifest를 쓰지 않으며 실패 단계·로그 끝부분을 출력한다. 재실행은 새 경로를 사용한다. 번들 준비 성공과 서버 연결·게임 여정 검사 통과는 구분한다.

### 소포 알림 클라이언트

로그인한 캐릭터의 전역 알림 컴포넌트는 `GET /v1/game/parcels/notice`를 최초 렌더와 응답 완료 후 15초 간격으로 조회한다. 백엔드 해당 API를 먼저 배포한다. 텍스트 클라이언트는 `parcels notice`로 같은 조회를 제공한다. 검증은 `node scripts/run-regression.mjs tests/parcel-notice.test.mjs tests/parcel-notice-browser.test.mjs tests/parcel-panel-browser.test.mjs`로 실행한다.

텍스트 클라이언트의 `achievements`는 현재 업적 진행도·CP/SP 지급 이력과 보존 시즌 ID를 조회한다. `achievements <시즌ID>`는 해당 시즌의 보존 정의·진행도·지급 이력을 표시한다. 현재 잔고는 별도로 표시하며 조회는 보상을 지급하지 않는다. 두 명령은 기존 `/v1/characters/me/achievements`와 `/v1/achievements`의 GET 계약을 사용한다.

### 캐릭터 렌더링 품질

게임 캔버스는 CSS 표시 크기를 유지하고 내부 가로·세로 해상도를 2배로 렌더링합니다. 카메라 배율·줌 입력·드래그 임계값·화면 고정 표식을 함께 보정하며 리사이즈 시 Phaser 좌표 변환도 갱신합니다. 픽셀 수는 기존의 4배이므로 GPU 픽셀 처리량과 버퍼 메모리는 증가합니다. 서버·배포 구조 변경은 없습니다.

사람 캐릭터는 월드 기준 1px 회갈색(#655D54) 형태선과 바깥 1px 밝은 분리선(#FFF2CC)을 사용하며 배율에 비례합니다. 대기·걷기·휴식의 현재 프레임과 앵커를 따라갑니다. 접지 그림자는 기존 크기와 중성 회색(#242424), 기존 contrast 프로필 대비 층별 불투명도 1.2배를 적용합니다. 설정 원본은 src/game/renderQuality.ts입니다.


## 운영 로그 보관

- 로컬 개발 서버와 셸 실행 로그(`.local/logs`): 일 단위 회전, 7일 보관. `scripts/script_logging.sh`가 시작 시와 실행 중 매시간 `logrotate`를 호출한다. Linux의 `logrotate`와 `flock`(util-linux)이 필요하다. 계속 실행 중인 서버도 다음 점검부터 회전하며, 기존 프로세스에는 다음 실행부터 새 로거가 적용된다.
- `copytruncate`로 실행 중 로그 파일의 경로·열린 파일을 유지한다. 복사와 비우기 사이의 소량 로그가 유실될 수 있으므로 로컬 개발 로그에만 사용한다. 만료된 종료 실행의 로그도 같은 점검에서 정리한다. 서버를 중단한 동안에는 다음 시작 때 정리한다.
- 배포환경의 백엔드·프론트엔드 운영 로그: **AWS CloudWatch Logs 30일**. 각 배포 로그 그룹에 아래 정책을 적용하고 IaC를 추가할 때 `RetentionInDays: 30`으로 고정한다. 프로필·리전·그룹은 실제 배포 대상을 명시한다. 로컬 Docker 엔진 자체의 stdout 로그에는 파일 로거의 7일 규칙이 자동 적용되지 않는다.

```bash
aws --profile <배포프로필> --region <리전> logs put-retention-policy --log-group-name <로그그룹> --retention-in-days 30
aws --profile <배포프로필> --region <리전> logs describe-log-groups --log-group-name-prefix <로그그룹> --query 'logGroups[].{name:logGroupName,days:retentionInDays}'
```

CloudWatch의 만료 로그 실제 삭제에는 통상 최대 72시간이 추가로 걸릴 수 있다. [AWS 보관 정책 안내](https://docs.aws.amazon.com/cli/latest/reference/logs/put-retention-policy.html). 이 규칙은 게임 사건기록·채팅·DB 데이터 보존 기간을 변경하지 않는다. 로그 그룹의 수집·전송 방식이나 서비스 배포 구조는 변경하지 않으며 보관량을 제한해 저장 비용을 관리한다.

캐릭터·몬스터 공용 재생은 6fps를 사용한다. 등록된 대기·걷기·휴식 메타데이터와 게임 재생을 같은 기준으로 맞추고, 정수 밀리초는 누적 시각을 반올림한 167·166·167ms 간격으로 보존한다. 걷기 12프레임은 2초이며 세 칸 이동 표현과 동기화한다. 제작 원본의 과거 fps 기록과 개별 효과·영상 프레임률은 구분한다.

### 월드맵 썸네일

월드맵은 `/v2/maps/world`의 표시 좌표·관리 ID·이동 연결을 읽는다. `slime-assets/assets/ui/world-map/thumbnails.yaml`과 PNG를 `ui-assets.lock.yaml`로 검증하고 정적 import로 번들링한다. 이미지 파일은 해시 파일명으로 배포되며 런타임에 인접 저장소를 읽지 않는다. 모든 노드는 정사각형 썸네일·이름·도시/필드 구분을 표시하고 선택 상세에는 256px 원본을 표시한다. 확대·축소·드래그·연결 맵 이동은 유지한다. 에셋 또는 관리 ID 누락은 오류로 표시한다. 서버 v2 배포 후 클라이언트를 배포하고, 이전 클라이언트는 v1로 계속 동작한다. 신규 AWS 자원·DB 마이그레이션은 없다.

### 맵 배경음악

`slime-assets/assets/audio/map-bgm.yaml`의 schema 2에서 맵별 `instrumental`·`vocal` MP3를 읽습니다. `scripts/map-bgm-module.mjs`가 등록부 버전·경로·SHA-256을 검증하며 Vite가 해시 파일명으로 번들링합니다. 미등록 맵·없는 버전은 무음입니다. 게임 설정에서 버전과 음량을 변경하며 브라우저에 저장합니다. 기본값은 MR·50%이고, 사용자 입력 후 자동재생 제한을 해제하며 숨겨진 탭은 일시 정지합니다. 별도 백엔드 API나 고정 운영 자원은 추가하지 않습니다.

재생 전환 회귀검사: `node scripts/run-regression.mjs --with-checks tests/map-background-music.test.mjs`.

### 개발 서버 포트 충돌

`bash scripts/frontend.sh dev start`는 시작 전에 8080 포트 점유 PID·시작 시각·명령을 표시하고 종료 여부를 묻습니다(`lsof` 필요). `y` 또는 `yes`로 동의하면 표시한 프로세스에 TERM을 보내고 최대 10초 동안 포트 해제를 확인한 뒤 재시작합니다. Enter·거절·입력 종료 시 기존 서버를 유지하고 취소합니다. 확인 중 대상 변경이나 종료 실패 시 실행을 중단하며 강제 종료하지 않습니다. 자동 실행에서도 명시적인 동의 입력 없이는 기존 서버를 종료하지 않습니다. 직접 `npm run dev`를 실행하면 이 프롬프트는 적용되지 않습니다.

### 전장 미리보기 데이터

전장 검수 화면과 테스트는 공개 샘플 `src/dev/community-battlefield.json`을 사용한다. `npm run prepare:battlefield-preview`로 샘플을 읽어 확인한다.

### 커뮤니티 서버 모드

공개 서버의 API와 worker를 기동한 뒤 `npm ci`, `npm run dev -- --mode community`를 실행한다. 브라우저에서 서버 운영자가 만든 계정으로 월드에 입장해 탐사를 시작하고, 정산 후 잔액을 확인한다. 정적 빌드는 `npx vite build --mode community --outDir dist-community`로 생성한다. 공개 서버의 `SLIME_CLIENT_DIST`를 이 디렉터리로 지정하면 같은 주소에서 게임과 API를 제공한다.

공개 모드의 기본 글꼴은 jsDelivr의 Pretendard Variable 1.3.9 가변 동적 서브셋이다.
외부 요청이 차단되면 시스템 글꼴로 표시한다. 기본 운영 빌드는 같은 버전의
Pretendard와 장면·문서 제목용 Noto Serif KR을 자체 정적 에셋으로 제공한다.
재배포 시 dist의 ASSET_LICENSE.md와 licenses/fonts/를 함께 전달한다.
