# SLIME 프론트엔드

문서 버전: main

Preact·TypeScript·Phaser WebGL 클라이언트다. 코드의 비영리 운영과 수정판 소스 게시 조건은 [소프트웨어 라이선스](LICENSE), 프로젝트 에셋의 수정 원본 게시 조건과 개별 고지는 [에셋 라이선스](ASSET_LICENSE.md)를 따른다. 정적 배포에는 코드 라이선스 `LICENSE.txt`, 기존 MIT 고지 `LICENSES/MIT.txt`, 제3자 소프트웨어 고지 `THIRD-PARTY-NOTICES.txt`가 포함된다.

[필드 개체와 전투 이동 표시](docs/actor-animation.md) · [지면 데칼 합성](docs/ground-decals.md)

## 실행 모드 선택

워크스페이스에서는 `./slime.sh dev-commands`의 frontend 행을 확인한다. 이 저장소에서는 아래 공개 접속 절차에 따라 의존성을 준비한 뒤 `bash scripts/frontend.sh dev start --mode community`처럼 한 모드만 실행한다. 스크립트에는 Bash, lsof, logrotate와 flock이 필요하다. npm 직접 실행은 `npm run dev -- --mode community`와 같다.

| 모드 | 연결 대상 |
|---|---|
| `community` | 공개 샘플 API와 worker |
| `game-dev` | PostgreSQL 게임 API와 자체 계정 |
| `game-cognito` | 개발 인증 서비스와 세션 교환 API |

모드를 생략하면 기존 Vite 기본 설정을 사용한다. 8080 포트가 사용 중이면 표시된 프로세스를 확인하고 중복 실행을 취소한다. Ctrl+C로 종료하며 `dev stop`은 종료 방법만 안내한다.

## 공용 엔진

[slime-engine](https://github.com/devchan64/slime-engine)의 버전 고정 패키지를 `vendor/`에 포함한다. `npm ci`는 잠금 파일의 SHA-512를 검증한다. 엔진 저장소를 별도로 복제할 필요가 없다. 게임 에셋 준비 절차는 기존과 같다.

0.2.0부터 건물 렌더링은 `@slime/engine/town`, 카메라 경계와 가시 영역 관리는 `@slime/engine/camera`, 개체 표시와 이동 보간은 `@slime/engine/actor`에서 관리한다. 게임은 번역, 배경 색상, 캐릭터별 시트, 서버 이동 요청 및 장면 수명을 담당한다.

0.5.0부터 [배경음악 재생](https://github.com/devchan64/slime-engine#배경음악)은 `@slime/engine/audio`에서 관리한다. 게임은 필드·미로·전투 상황에 맞는 음원 URL과 설정 음량을 전달한다. 전투 종료 연출 중에는 전투곡을 유지하고 리포트가 열릴 때 필드곡으로 복귀한다.

0.3.0부터 전투 무대와 전투자 배치, 다단 타격 재생, 피격 효과와 결과 표시는 `@slime/engine/battle`에서 제공한다. 클라이언트는 서버 로그 중복 제거와 체력 변화 해석, 번역, 시트 선택을 담당한다. 워크플로용 번들은 `npm run build:battle-renderer`로 생성한다.

1.1.0부터 엔진과 필드·마을·전투·표면은 하나의 배포 번호를 사용한다. `packages/renderer-release.lock.json`의 `version`으로 채택본을 확인한다. 필드와 표면 어댑터는 엔진의 버전 상수를 그대로 재수출한다. 새 배포를 만들 때는 엔진에서 결정한 공통 버전으로 압축 파일과 npm 잠금, 세 패키지와 매니페스트를 함께 갱신한다. 기존 채택본은 이 저장소의 `npm ci` 후 아래 명령으로 각각 빌드할 수 있다.

```sh
npm run build:field-renderer
npm run build:battle-renderer
```

두 명령은 엔진의 `@slime/engine/renderers`를 사용한다. 게임별 로더와 카탈로그를 반영한 결과는 `.tmp/field-renderer/<버전>/`과 `.tmp/battle-renderer/<버전>/`에 저장한다. 각 버전 디렉터리와 manifest를 같은 상대 경로로 묶어 전달한다. 게임 데이터가 포함된 번들은 독립 엔진 패키지에 넣지 않는다.

## 공개 커뮤니티 서버에 접속하기

같은 상위 디렉터리에 `slime-frontend/`, `slime-assets/`, `slime-server/`를 준비한다. 공개 서버 README에 따라 API와 worker를 실행하고 계정을 만든다. 기본 API 주소는 `http://127.0.0.1:18080`이다.

모든 실행 모드에 Node.js 22와 npm, Python 3의 venv, LibYAML을 지원하는 PyYAML이 필요하다. 엔진은 vendor에 포함된 패키지를 사용하므로 별도 엔진 빌드는 생략한다. [원장 로더](scripts/asset-catalog.mjs)가 `python3`로 인접 에셋 저장소의 등록 정보를 읽으므로 개발과 빌드 모두 PyYAML이 설치된 환경에서 실행한다.

```bash
python3 -m venv .local/asset-reader
source .local/asset-reader/bin/activate
python3 -m pip install PyYAML==6.0.3
python3 -c 'from yaml import CSafeLoader'
npm ci
# 여기까지는 공통 준비다. 아래 한 줄만 원하는 모드에 맞게 선택한다.
npm run dev -- --mode community
```

[로컬 클라이언트](http://127.0.0.1:8080)에서 로그인하고 탐사를 시작한다. 정산 후 다시 접속해 잔액이 유지되는지 확인한다. 새 터미널에서는 위 `source` 명령으로 환경을 다시 활성화한다. Vite가 열리기 전에 실패하면 `npm run predev`로 맵·스프라이트·UI 검사를 따로 실행한다. `../slime-assets/ledger/manifest.yaml`과 현재 python3의 CSafeLoader를 확인한다.

### 공개 정적 빌드

```bash
npx vite build --mode community --outDir dist-community
```

공개 API를 시작하기 전에 `SLIME_CLIENT_DIST`를 위 출력 디렉터리의 절대 경로로 지정한다. Docker로 API를 실행할 때는 서버의 `compose.client.yaml`도 함께 사용한다.

공개 모드의 기본 글꼴은 jsDelivr의 Pretendard Variable 1.3.9 가변 동적 서브셋이다.
외부 요청이 차단되면 시스템 글꼴로 표시한다. 기본 운영 빌드는 같은 버전의
Pretendard와 장면·문서 제목용 Noto Serif KR을 자체 정적 에셋으로 제공한다.
운영 글꼴과 라이선스의 등록 버전은 `v1`이다. 공급 버전은 원장 `source.upstream_version`에
Pretendard 1.3.9와 Noto Serif KR의 Fontsource 5.3.2로 기록한다.
`ui-assets.lock.yaml`의 `path`는 v1 논리 경로이며 CSS와 배포 파일은 `source_path`의 원본을 사용한다.
재배포 시 dist의 ASSET_LICENSE.md와 licenses/fonts/를 함께 전달한다.

## 코드와 검증

처음 수정할 때는 [업무별 코드 안내](docs/onboarding.md)에서 실행 모드, 상태 소유자, 실패 시 확인할 값과 관련 테스트를 찾는다.

- `src/`에는 클라이언트 코드, `packages/`에는 공용 렌더러, `scripts/`와 `tests/`에는 빌드 도구와 테스트가 있다.
- `npm run build`는 기본 클라이언트의 에셋·언어팩·타입 검사와 배포 빌드를 수행한다. [빌드·회귀 검사와 운영 안내](docs/validation.md)에서 검수 빌드, Docker 검증, 서버 수용 검사와 로그 보관 방법을 확인한다.

### 전투필드 미리보기 데이터

공개 전장 미리보기는 `src/dev/community-battlefield.json`의 플레이어·유닛·턴·전술과 공개 에셋 저장소의 `assets/samples/community-battlefield-main.yaml` 지형을 결합한다. `npm run prepare:battlefield-preview`는 `terrainRef`의 관리 ID·버전·SHA-256을 발행 등록부 및 실제 파일과 대조한다. 에셋 DB와 관리 API를 실행할 필요가 없다. Node 검사에서는 `scripts/battlefield-preview-data.mjs`의 `readBattlefieldPreviewStates()`로 완성된 상태를 읽는다.

## 개발용 Cognito 로그인

비공개 개발 환경은 npm run dev -- --mode game-cognito로 실행한다. 127.0.0.1의 18765 포트에서 로컬 인증 서비스를 실행하고 18080 포트에는 개발 세션 교환이 가능한 게임 API를 연결한다. localhost:8080과 127.0.0.1:8080만 허용하며 VITE_API_BASE_URL은 비워 둔다.

로그인과 회원가입은 /v1/auth/local/ready에서 준비 완료를 확인한 경우에만 인증 페이지를 연다. 오류가 발생하면 TUI의 cognito와 api 상태를 확인하고 다시 시도한다. 로컬 로그아웃은 인증 서버에 다시 접속하지 않는다.

PKCE 인증 결과는 /v1/auth/local/session에서 한 번만 교환한다. 게임 요청에는 발급된 게임 세션만 사용하며 한 시간 후 다시 로그인한다. 기존 캐릭터가 없는 계정은 이름을 확인한 뒤 직접 생성한다. 사용자 전용 test에는 비밀번호가 필요하고 가입된 검수용 test00~test09는 아이디만 입력한다. 공식 Cognito와 공개 샘플은 각각 기존 모드를 사용한다.

## PostgreSQL 개발 서버 자체 계정

slime-server의 개발 API와 worker를 준비하고 아래 명령으로 기존 게임 화면을 연다.

~~~bash
npm run dev -- --mode game-dev
~~~

http://localhost:8080/ 또는 http://127.0.0.1:8080/ 에서만 사용한다. VITE_API_BASE_URL은 비워 두고 Vite의 로컬 프록시를 사용한다. 개발 서버에 계정이 없다면 slime-server에서 관리자가 bash scripts/dev_game.sh account visitor를 실행하고 비밀번호를 입력한다. visitor는 예시 이름이다.

첫 로그인에서 캐릭터가 없으면 이름을 입력해 생성한다. 토큰은 메모리에만 보관하고 만료 시 다시 로그인한다. 이 모드는 로컬 Cognito나 기존 Cognito 계정을 사용하지 않는다. community 모드는 공개 샘플 화면을 유지한다.

## 공식 서버 연결과 기본 개발 모드

아래 명령은 기본 게임 API와 Cognito 설정을 사용하는 개발 환경용이다. 커뮤니티 계정은 위 `--mode community`로 접속한다.

### 통합 관리 명령

`bash scripts/frontend.sh --help`에서 개발 및 로컬 서비스 빌드·검증 명령을 확인한다. 명령별 도움말은 `bash scripts/frontend.sh dev test --help`처럼 조회한다. 서비스 명령은 운영 배포를 수행하지 않는다. 기존 npm 빌드 명령과 회귀 실행기도 사용할 수 있다.

```bash
bash scripts/frontend.sh dev setup
bash scripts/frontend.sh dev start
bash scripts/frontend.sh dev test tests/field-navigation.test.mjs
bash scripts/frontend.sh service build
bash scripts/frontend.sh service preview
```

### 개발 실행

```bash
# 최초 1회 및 package-lock.json 변경 때만
bash scripts/frontend.sh dev setup
# 매일 실행: 배포 빌드 없이 Vite HMR
./scripts/frontend.sh dev start
```

http://localhost:8080 으로 접속한다. 소스 저장 시 Vite가 즉시 반영하며 `npm run build`나 Docker 이미지 빌드는 필요 없다. `npm run dev`로 직접 실행해도 같다. Ctrl+C로 종료한다. 스크립트는 포트 충돌 시 대상 PID를 표시하고 종료 여부를 묻는다. npm 직접 실행은 이 확인 절차를 거치지 않는다. Docker 웹이 실행 중이면 `docker compose -f docker-compose.local.yml stop web`으로 먼저 종료한다. 기본 `/v1/`·`/v2/` HTTP·WebSocket 프록시는 http://127.0.0.1:18080 의 별도 백엔드를 사용한다. 다른 API를 쓸 때는 비밀이 아닌 빌드 설정 `VITE_API_BASE_URL`을 지정하고 서버에 해당 웹 origin을 등록한다.

Linux 개발 서버는 시스템 inotify 한도(`ENOSPC: System limit for number of file watchers reached`)의 영향을 받지 않도록 폴링 감시를 사용한다. 소스는 500ms, 바이너리 에셋은 1초 간격으로 변경을 확인하며 `.local/`, `.tmp/`, `report/`는 감시하지 않는다. HMR은 유지되며 폴링에 따른 소량의 CPU·파일 조회 비용이 발생한다.

### Docker

백엔드의 로컬 서비스가 실행 중일 때 다음 명령으로 정적 빌드를 제공한다. Vite와 같은 8080 포트를 쓰므로 둘을 동시에 실행하지 않는다.

```bash
docker compose -f docker-compose.local.yml up -d --build
```

기본 외부 Docker 네트워크는 `slime_default`, API 서비스 이름은 `api`다. 네트워크 이름은 `SLIME_NETWORK`로 지정한다. 빌드에는 BuildKit과 인접 `../slime-assets`가 필요하다. 최종 nginx 이미지는 빌드 산출물만 제공한다. `nginx.conf`의 업스트림을 배포 환경에 맞게 지정할 수 있다. 운영 TLS는 배포 진입점에서 구성한다.

### 사용과 검증

로컬 검수에서는 웹과 텍스트 클라이언트 모두 브라우저 로그인 폼에 아이디와 비밀번호를 입력한다. 사용자 전용 계정은 `test`, 검수용 계정은 `test00`~`test09`이다. 미가입 번호는 회원가입으로 만들고, 기존 계정의 비밀번호 변경은 로컬 운영자가 담당한다.

- 웹 빌드에 VITE_COGNITO_DOMAIN과 VITE_COGNITO_CLIENT_ID를 지정한다. 로그인 버튼은 Cognito Managed Login을 열고 첫 인증 시 새 게임 계정을 생성한다. 터미널은 COGNITO_DOMAIN과 COGNITO_CLIENT_ID를 읽고 브라우저 인증을 기다린다.
- 계정 닉네임만 입력하고 입장한다. 고정 역할·성별 선택은 없다.
- 맵에서 셀을 선택하고 이동 버튼을 누른다. 방향키로 셀 선택, 휠로 확대·축소, 시점 복귀로 플레이어를 찾을 수 있다.
- 연결점 위에서 다른 맵으로 이동한다. 조우 가능한 몹 옆에서는 조우 버튼을 사용한다.
- 전투는 선택 셀 이동·대상 공격·턴 종료 버튼으로 조작한다. 행동하지 않고 턴을 마치면 자동 방어한다.
- 파티 생성·초대·수락·준비·취소·탈퇴와 채널/전투 채팅을 지원한다.
- 통신이 끊기면 입력을 잠그고 재연결한다. 토큰은 메모리에만 보관하므로 페이지를 새로 고치면 다시 로그인한다.

`npm run build`로 이미지 관리 ID·언어팩·TypeScript 검사와 배포 빌드를 수행한다. 웹은 `slime-assets`의 이미지 자산을 사용하며 자산 고지는 `ASSET_LICENSE.md`를 따른다. 비공개 설계 문서는 실행 의존성이 아니다.
창고 미로는 @slime/engine/maze의 재생 결과를 기존 배우 시트와 미로 좌표계에 그린다.

가람편 대사 진행과 책갈피는 [엔진의 대사 재생](https://github.com/devchan64/slime-engine#대사-재생)을 사용한다. 미로 심문에서만 탭 저장소를 연결하며 나머지 장면은 메모리에 기록한다.
미로 심문은 배우의 등장과 이동 중에도 같은 ReadingPlayback을 유지한다. 수동 진행은 자동 재생을 멈추며 미로 탐색으로 돌아가면 설정을 초기화한다.
캐릭터 스토리 단계는 `@slime/engine/story`의 `createCharacterStory`로 작품별로 구성한다. `CharacterStoryStepPanel`에 `StoryPanelConfig`를 전달하면 선택지·조사 기록·장면 마무리와 연출 대기를 같은 방식으로 처리한다. 번역, 목적지와 에셋 경로는 게임이 지정한다. 가람편 설정은 `src/ui/GaramStepPanel.tsx`에 있으며 마지막 장면의 완료 단계에만 엔딩 그림을 전체 비율로 표시한다.

같은 탭에서 심문에 재접속하면 같은 캐릭터와 대본 요청에 한해 읽던 문장, 자동 재생 여부와 배속을 복원한다. 문장 타이머는 처음부터 시작한다.
