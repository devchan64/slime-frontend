# AGENTS.md

## 자료 버전 규칙

- 문서·기획안·맵·이미지·스프라이트·콘텐츠 원장 등 모든 작업 자료의 신규 채택본은 `main`으로 표기한다. 예를 들어 `meadow-r26.3.json`을 채택하면 `meadow-main.json`에 반영한다. 고정 파일명은 유지하고 본문이나 관리 기록에 채택 상태를 표시한다.
- 다음 신규 검수본부터 자료별로 한국 시각의 발급 연도 끝 두 자리와 순번을 붙인 `rYY.N`을 쓴다. 2026년 첫 번호는 `r26.1`이다. 같은 연도의 최대 순번에 1을 더하고 채택 후에도 이어간다. 새해에는 1부터 시작한다. 순번에 앞자리 0을 붙이지 않는다.
- 같은 후보의 파일과 재시도는 발급한 번호를 유지한다. 기존 `rN`·`v1-rN`은 읽기와 채택을 지원하며 연도별 순번 계산에서 제외한다. 표기는 문자열로 보존하고 연도와 순번은 각각 정수로 비교한다. DB·API의 정수 리비전과 불변 등록 버전은 유지한다.
- 기존 채택본도 수정 저장하거나 재채택할 때는 `main`으로 변경하고 참조 경로를 함께 갱신한다. 기존 리비전은 개명하거나 덮어쓰지 않는다. 검수 중에는 채택본을 유지하고 사용자가 선택한 내용만 반영한다.
- API·스키마 버전과 등록부의 불변 버전·해시·이력은 각 저장소 규칙을 따른다.

## 브라우저 검수 사전 승인

- 브라우저 검수는 선택 사항이며 작업 완료 조건에 포함하지 않는다. 기본 검증은 브라우저 없이 진행한다.
- 브라우저 검수는 토큰 소모가 크므로 수동 화면 확인, 브라우저 자동화, 다른 에이전트에 맡기는 화면 검수 전에 대상과 범위를 설명하고 사용자의 명시적 승인을 받는다. 사용자가 직접 요청하거나 이미 승인한 범위는 다시 묻지 않는다.

## 게임성 보강

- 게임성을 개선할 때는 플레이어가 망설이거나 선택의 의미가 약해지는 장면 하나를 찾는다. 플레이어가 무엇을 보고 판단하며, 각 선택에 어떤 비용·위험·보상이 따르는지 살핀다.
- 개선 가설 하나를 정해 필요한 규칙·피드백·콘텐츠를 보강한다.
- 변경 전후를 비교해 플레이어가 어떤 선택을 할 수 있게 되었고 그 결과를 플레이 중 어떻게 체감할 수 있는지 기록한다.

## 사용자 인터페이스 개선

- 게임과 관리자 화면에서 브라우저 기본 확인창·알림창·입력창(`confirm`, `alert`, `prompt`)을 사용하지 않는다. 확인이 필요하면 게임 내 대화상자(`ConfirmationButton` 등)에 대상과 결과를 표시하고 번역된 취소·실행 버튼을 제공한다. 취소와 Escape는 변경 없이 닫고 초점을 복귀시킨다. 명시적으로 확인한 경우에만 한 번 실행한다.

- 실제 플레이에서 다음 행동을 찾기 어렵거나, 선택한 대상·비용·결과를 오해한 지점을 한 번에 하나씩 개선한다. 행동 전에는 판단에 필요한 정보를 조작부 가까이에, 행동 후에는 결과와 다음에 가능한 행동을 표시한다.
- 로딩·비활성·실패 상태가 플레이를 가로막으면 이유와 가능한 다음 행동을 해당 위치에서 안내한다. 상태 차이는 문구나 아이콘으로도 구분하고, 키보드로 조작할 때 초점이 어디로 이동하는지 확인한다.

- 야외필드에서 대상을 선택하면 이름, 예상 FP 비용, 이동·조우 행동을 함께 표시한다. 보조 탐색은 펼쳐 볼 수 있게 하고, 같은 비활성 사유는 한 번만 표시한다.
- 좁은 화면에서는 메뉴가 한 개만 다음 줄에 남거나 조작 카드 위에 빈 맵이 크게 남는지 확인한다. 558px 폭에서도 몬스터 선택·해제와 보조 행동 펼치기 시 44px 이상의 터치 영역과 지도 가시성을 유지한다.

- 필드·메뉴의 짧은 보조 버튼은 텍스트 너비와 일정한 좌우 여백으로 배치하고, 남은 너비는 바깥 여백으로 둔다. 터치 영역은 최소 44×44px을 확보하고 긴 번역은 다음 줄에 배치한다.

## 승인된 브라우저 E2E 검수 환경
- 로컬 `test`는 사용자 전용이다. 에이전트는 기존 검수 DB에서 `test00`~`test09` 중 필요한 계정만 가입하고, 반복 검수 때 해당 번호의 본인 캐릭터 초기화를 사용한다. 가입 현황은 서버 저장소의 `.venv/bin/python -m scripts.local_player_accounts`로 확인한다.


- 브라우저 E2E 검수를 진행할 때는 프로젝트에 이미 구성된 검수 환경과 DB를 사용한다. E2E용 격리 실험환경, DB 사본, 임시 서버 또는 모의 화면을 만들거나 사용하지 않는다.
- 시나리오에 추가 사용자가 필요하면 같은 환경에 전용 테스트 계정을 정의한다. 실제 화면에서 재현할 수 없는 단계는 차단 사유와 함께 기록한다.
- E2E 실행·기록 코드는 스펙 테스트 코드와 별도 경로에 둔다.

## 장시간 스펙 테스트와 회귀 검사

- 전체 스펙 테스트와 오래 걸리는 회귀 검사는 Docker 작업으로 비동기 실행한다. 실행기는 작업을 접수한 뒤 실행 ID와 보고서 위치를 반환한다. 개발 중 빠르게 결과가 필요한 선별 단위 테스트는 로컬에서 실행할 수 있다.
- 테스트 실행기는 컨테이너가 종료된 뒤에도 읽을 수 있는 위치에 실행별 보고서를 저장한다. 보고서에는 검사 범위, 통과·실패·오류·건너뜀 수, 종료 코드, 소요 시간과 상세 로그 경로를 기록한다. 테스트 시작이나 집계에 실패하면 그 사유를 기록한다.
- 에이전트는 접수 후 다른 작업을 진행한다. 완료 통지나 사용자 요청이 있을 때 해당 실행 ID의 최종 보고서를 확인한다. 같은 검사를 중복 접수하거나 진행률과 로그를 반복 조회하지 않는다.

## Scope
- Web game project
- WebGL frontend
- AWS infrastructure
## Architecture
### Frontend
- Deliver static assets via **S3 + CloudFront**.
- Cache policy:
  - Use hashed filenames for immutable assets.
  - Use short TTL or invalidation for entry files (for example, `index.html`).
### Backend
- Provide API and database per service.
- Keep API versioning paths (for example, `/v1`, `/v2`).
### Deployment
- Default deployment is **Lambda + API Gateway (HTTP API)**.
- Ensure zero-downtime rollout and rollback path for both frontend and backend.
## Zero-Downtime
- DB migration order: **Expand → rollout → Contract**
- Preserve compatibility with at least one previous API version.
- Use release gates based on health checks, error rate, and latency.
## Cost (Minimum-Cost Operations)
- Target minimum cost without breaking required reliability/performance.
- Use serverless-first in early stages.
- Avoid fixed-cost resources unless clearly required.
- Maximize CDN cache hit ratio.
- 운영 로그는 로컬 개발환경에서 일 단위 회전·7일 보관, 배포환경에서는 AWS CloudWatch Logs 30일 보관을 적용한다. 게임 사건기록·채팅·업무 데이터의 별도 보존 정책과 구분한다.
- Remove idle resources regularly.
## Local Development Rules
- Local backend stack: `FastAPI + uvicorn`, `DynamoDB Local (Docker)`, optional `SAM local`.
- Separate environments by stage: `local/dev/prod`.
- Local default config must never point to production resources.
## Language Rules (Current default in this repository)
- Runtime output/comments/docstrings/markdown should be Korean-first.
- Keep identifiers (variables/functions/files), standard keywords, and AWS resource names in English.
- User/operation guidance should be Korean-first.
## Source Code Naming and Declaration Rules
- 프로젝트에서 정의하는 함수·변수·파라미터·상수의 이름은 의미 있는 영어 단어 **3개 이상**으로 구성한다.
- 언어 관례에 따라 `snake_case`, `camelCase`, `UPPER_SNAKE_CASE`를 사용한다. 예: `calculate_party_reward`, `currentPlayerHealth`, `FIELD_RECOVERY_PER_MINUTE`.
- 단어 수를 맞추기 위한 무의미한 접두사·접미사를 붙이지 않고 역할·대상·의미가 드러나도록 이름을 정한다.
- 선언부는 언어의 유효 범위와 의존 관계를 지키면서 코드 전반부에 처리 로직보다 앞서 배치한다. 공통 상수와 설정은 모듈 상단 또는 전용 constants/config 모듈에 모으고, 선언 목적과 사용 맥락을 이해하는 데 필요한 주석을 함께 둔다.
- 주석은 한국어로 작성하고 처음 참여하는 개발자의 온보딩을 기준으로 한다. 코드만으로 알기 어려운 목적·도메인 맥락·제약·주의할 부작용을 설명하고, 코드의 동작을 그대로 반복하는 주석은 피한다. 코드 식별자·표준 용어·고유명은 원문을 유지할 수 있으며, 변경 시 주석도 함께 갱신한다.
- 새로 작성하거나 수정하는 코드에 적용하며, 기존 전체 코드의 일괄 이름 변경은 별도 리팩터링으로 진행한다. 외부 API·DB 필드·프레임워크가 요구하는 식별자는 계약 변경 없이 임의로 바꾸지 않는다.
## Frontend Layout Rules
- Do not hard-code layout constants inside frequently called functions.
- Manage layout values as top-level constants or in a dedicated `constants` module.
- Layout functions should only combine constants and compute derived values.
## Commit Message Rules
- All commit messages must follow **Conventional Commits**.
- Default format: `type(scope): description` or `type: description`.
- `type`과 선택적 `scope`는 영어로 작성하고, 설명(description)과 본문(body)은 한국어로 작성한다. 코드 식별자·표준 용어·고유명은 원문 표기를 유지한다.
- 예: `feat(party): 파티원 보상 분배 규칙 추가`.
- AGENTS.md-related commits follow the same rule.
## Image Commit Rules
- For image commits, verify only:
  - File exists
  - Filename matches
  - Destination path matches
## Test and Script Maintenance
- 로컬 반복 검증은 `node scripts/run-regression.mjs tests/<대상>.test.mjs`로 관련 검사만 실행한다. 번역·전체 타입 검사까지 필요하면 `--with-checks`를 명시한다. 배포 빌드의 필수 검사는 유지하며 선택 검사 결과를 전체 검증 완료로 보고하지 않는다.
- 테스트·스크립트는 실제 회귀 위험과 반복 운영 필요를 해결할 때만 추가한다. 작업 완료 증빙이나 검사 수 증가만을 위한 영구 파일은 만들지 않는다.
- 추가 전에 기존 테스트·fixture·실행 명령·CI·스크립트를 검색하고 재사용 또는 확장을 우선한다. 같은 목적의 파일·실행기·명령 래퍼를 작업별·날짜별로 복제하지 않는다.
- 새 테스트는 보호할 사용자 동작·API 계약·실제 장애 재현 조건과 기존 검사로 잡지 못하는 실패를 명확히 한다. 구현 로직을 그대로 복제하거나 소스 문자열·함수명·내부 호출 순서의 존재만 확인하는 테스트는 추가하지 않는다. 정적 구조 자체가 명시적인 계약인 경우에만 그 근거를 설명한다.
- 문구·문서·단순 스타일·에셋 경로 등 영향이 작고 되돌리기 쉬운 변경은 기존 검사로 검증한다. 전용 테스트·스냅샷·검증 스크립트를 자동으로 추가하지 않는다. 동작·계약 위험이 있으면 해당 위험에 필요한 최소 검사를 보강한다.
- 같은 실패를 여러 계층에서 중복 검사하지 않는다. 가장 작고 안정적인 테스트 계층을 우선하고, 통합·브라우저 검사는 계층 간 연결이나 핵심 사용자 흐름을 검증할 필요가 있을 때만 추가한다. 유사 사례는 기존 테스트의 파라미터·fixture를 확장한다.
- 영구 스크립트는 반복 실행할 개발·배포·운영 절차와 호출 위치가 명확할 때만 추가한다. 기존 도구의 옵션이나 표준 명령으로 충분하면 별도 실행기·래퍼·병렬 실행 체계를 만들지 않는다. 목적·사용 명령·유지 필요성은 기존 사용 문서에 간단히 기록한다.
- 일회성 조사·디버깅·마이그레이션 보조·스크린샷 수집 코드는 Git에서 제외된 `.tmp/`에 두고 정식 테스트·스크립트 경로에 남기지 않는다. 실행 로그·스크린샷·임시 fixture도 자동으로 Git에 추가하지 않는다. 재사용이 필요해지면 위 기준을 충족할 때 정식 코드로 옮긴다.
- 관련 기능을 교체·삭제할 때는 그 변경으로 불필요해진 테스트·fixture·스크립트와 CI·패키지 명령·문서 참조를 함께 정리한다. 삭제 전 호출처와 보호하던 동작을 확인하고 필요한 회귀 검증은 유지한다. 현재 작업과 무관한 파일이나 사용자의 진행 중 변경은 임의로 정리하지 않는다.
- 검증은 변경 영향에 맞는 기존 명령으로 실행한다. 필수 CI·배포 검사는 유지하되, 통과 후 새 변경·실패·미해결 위험이 없으면 같은 검사나 전체 검사를 반복하지 않는다. 자동화·로그 규칙은 기존 실행기를 재사용하는 기준이며 작업마다 새 실행기를 만들라는 의미가 아니다.
- 변경 보고에는 추가·확장한 테스트와 영구 스크립트의 필요성, 기존 것으로 충족하지 못한 이유, 실행한 검증을 간단히 설명한다. 문서만 수정한 경우에는 문서 차이·형식 확인으로 마치며 새 테스트나 검사 스크립트를 만들지 않는다.

## Script Logging Rules
- Workflow scripts must emit stepwise trace logs.
- Keep a consistent log format including `timestamp/area/stage`.
- On failure, print failing line/command via `trap` or equivalent.
- Long-running jobs must emit heartbeat logs at least every **5 seconds**.
- Heartbeat should include progress summary; during stalls include recent logs/line count/warnings and resource/artifact changes.
- Persist execution logs to file and print tail on failure.
## Security/Ops Baseline
- Never commit secrets.
- Enforce least-privilege IAM.
- Maintain alerts, dashboards, and runbooks.
- Never store secrets/tokens/sensitive keys in `env` files including `.env.local`.
- Keep repository/workflows/tests free from `OPENAI_API_KEY` dependency.
## Change Management
- Explain architecture/deployment/cost-impacting changes against this document.
- For exceptions, document reason, duration, and mitigation.
- Default image commit review is filename/path check only.
## Workflow Model Policy
- Nodes must not select models from user input.
- Model selection must be fixed by code/pipeline configuration.
- Use `.model` only as model download/cache directory.
- Validate model input/output schemas strictly; fail fast on violations.
- Accept only allowed output formats; disallow permissive recovery parsing.
- If rules conflict, model card I/O policy takes precedence.
- For Musician-Llama nodes, prioritize natural-language input + pipe/comma MIDI tuple contract.
- CPU inference is not allowed; fail immediately when GPU (CUDA/MPS) is unavailable.
- GPU 상태 확인·모델 준비·GPU 추론은 샌드박스 밖에서 실행한다. 샌드박스 내부 접근 실패를 GPU 부재로 판단하지 않으며, 외부 실행에서도 GPU를 사용할 수 없을 때 명확한 원인으로 즉시 실패한다.
- All music pipelines must prepare model artifacts before execution.
- If prepare fails, fail immediately (no fallback) and print `model_id/model_root(or download_tmp_dir)/model_path(or bundle)/binary path` to stdout.
- On successful prepare, log resolved output path and reuse it in runtime.
- MIDI node defaults:
  - `MUSIC_MIDI_COMPOSER_MODEL_ID=Ghanibhuti/Musician-Llama-3.2-1B-Instruct`
  - `TEXT2MIDI_MODEL_ROOT=.model/music_midi_composer`
- Recommended model prepare entrypoints:
  - Ollama: `workflow.nodes.music_structure_plan.runtime.prepare`
  - Magenta: `workflow.nodes.music_midi_generate.runtime.prepare`
## Fail-Fast Rules
- Do not add/keep fallback logic by default.
- Unsupported input/missing dependency/invalid state must fail fast with explicit root-cause exception.
- Prefer explicit exceptions over implicit failure return values.
- Quality threshold misses (for example MIDI diversity) are not hard failures; record as `WARN` + `quality_warnings` and continue.
- Final quality approval is the user’s responsibility.
## Repository Boundary
- 이 저장소의 책임은 WebGL 프론트엔드 구현이다.
- 다른 저장소의 소스 또는 상대 경로를 런타임 의존성으로 사용하지 않는다.
- 프론트엔드와 백엔드는 버전이 있는 HTTP API로 연결한다.
- 워크플로 산출물은 검수 후 명시적으로 전달하며 프론트엔드에 직접 쓰지 않는다.
## Integrated Review Tool
- 사용자 검수는 `slime-workflow/gui/serve.py`가 제공하는 단일 워크플로 진입점에서 수행한다.
- 애니메이션, 타일 후보, 게임 UI, 기존 웹 검수 페이지는 같은 워크플로의 검색·분류·이동 화면에 통합한다.
- 개별 검수 HTML과 템플릿은 워크플로가 표시하는 내부 페이지 또는 생성 산출물이며, 사용자에게 독립 실행 경로로 제공하지 않는다.
- 워크플로는 검수 대상의 명시적 사본과 해시 기록만 사용하며, 프론트엔드 소스를 런타임 의존성으로 직접 로드하지 않는다.
## Design Document Ownership
- `slime-frontend`는 게임별 화면 구현, 입력·장면 전환, 서버 이벤트 해석, 번역, 타일·시트 선택, 엔진 연결과 클라이언트 검증 절차를 관리한다. 공개 기술 문서는 해당 저장소의 README와 `docs/`에 둔다.
- `slime-engine`은 공용 렌더링 API, 좌표·투영·카메라, 방향·앵커·셀 재생, 이동 보간과 전투 연출의 기술 규격을 소유한다. 소비자는 사용 중인 패키지 버전과 연결 방법을 기록하고 공용 규격은 엔진 문서로 연결한다.
- 게임 규칙과 화면 동작 명세는 `slime-system-docs`, 제작·보정·검수 도구의 기술 설계는 `slime-workflow`, 등록 에셋 원본과 출처는 `slime-assets`에서 관리한다. 예를 들어 어떤 정보를 화면에 공개할지는 시스템 명세에서 정하고, 서버가 공개한 값을 UI에 연결하는 방법은 프론트엔드에 기록한다.
- 이관 전에는 기존 원본에서만 수정한다. 구현과 대조해 공개 가능한 기술 내용만 옮기고, 참조·색인·소비 경로를 검증한 뒤 이전 원본을 정리한다. 비공개 기획·제작 지시·내부 프롬프트와 운영 정보는 원본이나 요약을 공개하지 않는다. 공개판 설치·실행·검증에 비공개 문서를 요구하지 않는다.
## Base Data Format
- 프로젝트의 기본 데이터·콘텐츠 테이블·설정 파일은 JSON보다 YAML(`.yaml`)을 우선 사용한다.
- 동일 데이터의 YAML·JSON 원본을 중복 관리하지 않는다.
- 데이터 로딩 시 필수 필드·자료형·허용 값·알 수 없는 필드·중복 키를 엄격히 검증하고, 오류는 명확한 원인과 함께 즉시 실패시킨다.
- API 요청·응답, DB 저장 표현, 도구·표준이 요구하는 JSON 파일과 생성 산출물은 해당 계약을 유지한다. 예: `package.json`, `tsconfig.json`, glTF 및 에셋 sidecar.
- 기존 파일은 관련 작업에서 소비 코드·검증·배포 구성을 함께 변경할 때 전환하며, 확장자만 일괄 변경하지 않는다.
## 맵 타일 소유권
- 에셋 종류별 상세 관리 규칙은 [에셋 저장소 지침](../slime-assets/AGENTS.md)을 따른다.
- 지형 타일 원본은 `slime-assets/assets/tiles/`이며 ID·버전·경로·출처·SHA-256은 `content.asset_registrations`와 소유자별 YAML 원장에서 관리한다. 생성·크롭·후보·로그는 `slime-workflow`에 두고 사용자가 선택한 결과만 에셋 저장소에 등록한다.
- 게임과 워크플로는 각각 등록 원본을 검증해 사용한다. 특정 맵에 적용할 때 양쪽의 선택·검수 경로를 갱신하고 에셋 버전·해시가 일치하는지 확인한다. 게임에만 적용한 상태를 검수 화면에도 반영한 것으로 보고하지 않는다.

## Asset Generation and Output Ownership
- `slime-workflow`는 에셋 생성 방식·모델 준비·제작 노드·파이프라인·검증·export를 관리한다.
- 채택된 에셋의 원본 위치는 에셋 종류별 소유권을 따른다. 에셋 보관과 게임 런타임 채택은 구분한다.
- 생성 과정의 중간 결과물(관절 모션·SMPL 피팅 결과·Depth·마스크·보정 전 프레임 등)은 `slime-workflow`에 보관한다. 실행별 경로와 출처를 유지하고 최종 전달 에셋과 구분한다.
- MoMask 모션과 SMPL 피팅 산출물은 `slime-workflow`의 재사용 가능한 제작 자산이다. 실행별 임시 파일로 취급하지 않고 식별자·불변 버전·출처·호환 정보를 관리하며 캐시 정리로 삭제하지 않는다.
- 동일 모션·피팅 산출물을 방향별 렌더와 호환되는 외형 생성에 재사용한다. 리그·관절·체형·좌표계·단위·프레임률 등의 호환 조건이 달라지면 재검증하고 필요 시 새 버전으로 피팅한다.
- 실행 기록은 재사용 자산의 식별자·버전·해시를 참조한다. 모델 다운로드·캐시만 `.model`에 두고 재사용 자산·실행 산출물·임시 캐시의 보관 경로와 정리 정책을 구분한다.
- 비공개 제작 지침·내부 프롬프트는 공개 저장소 밖의 비공개 작업공간에서 관리하고 공개 에셋과 함께 복제하지 않는다.
## Unregistered Asset Experiments
- 정식 등록 전 후보·실험 에셋은 해당 저장소의 `.tmp/YYYY-MM-DD_HH-mm-ss/`에 생성한다. 폴더명은 실험 시작 시각의 한국 시간(Asia/Seoul)을 사용하며 기존 실험 결과를 덮어쓰지 않는다.
- 날짜시간 폴더 안에 실험 프롬프트, 참조 이미지, 생성 결과, 실행 로그와 모델·파라미터·출처 기록을 함께 보관한다. 실험 프롬프트는 `.tmp`에서 작성·수정하고 커밋하지 않는다. 정식 채택된 제작 프롬프트·제작 지침은 공개 저장소 밖의 비공개 작업공간에서 관리한다.
- 후보는 정식 에셋 폴더·등록부·게임 런타임에 자동 등록하지 않는다. 사용자가 채택 또는 정식 등록을 지시하면 에셋 종류별 소유권에 따라 등록하고 관련 잠금 목록과 소비자를 갱신한다.
- `.tmp/`는 각 저장소의 `.gitignore`에 등록하며 후보·실험 산출물은 커밋하지 않는다.
- 이 규칙은 정식 등록되지 않은 후보·실험 에셋에 적용한다. 재사용 가능한 MoMask 모션·피팅·승인된 리그 및 버전이 고정된 제작 자산은 기존 보관 정책을 유지하며 `.tmp` 정리 대상에 포함하지 않는다.
- 재사용 근거가 없고 폐기된 실험 프롬프트는 삭제한다. 현재 실행·재사용 근거가 확인된 제작 방식·정식 채택 에셋의 출처 기록만 유지하며 동일 프롬프트의 불필요한 복사본을 남기지 않는다.

## 스프라이트 소유권
- 캐릭터 원본은 `slime-assets/assets/characters/<character>/`의 `animations/`과 `emotion-cutins/`에 둔다. 기본 캐릭터는 가람(프로필 ID `garam`)이다. 원본 폴더는 `garam`이며 기존 애니메이션 등록 ID는 보존한다. 몬스터·구조물·빌보드는 에셋 저장소의 `assets/sprites/monsters/`, `assets/buildings/`, `assets/billboards/`에서 관리한다. 애니메이션 시트·재생·앵커·출처 메타데이터와 불변 버전은 함께 관리한다. 등록부에 ID·불변 버전·출처·SHA-256을 보존한다.
- 전투 컷인은 폐기했다. 전용 원본·표시 매핑은 등록부의 retired 이력으로 보존하고 신규 제작·활성 소비와 전용 프롬프트·프리셋·빈 작업 폴더 생성을 하지 않는다.
- 신규 채택·수정은 에셋 저장소에 먼저 등록하고 소비자 잠금 목록과 참조를 갱신한다. 생성 중간 결과·후보·로그·모델은 워크플로의 보관 정책을 따른다.

## Direct Asset Consumption
- 에셋 원본은 인접 `slime-assets/assets/`를 직접 참조한다. 프론트엔드의 `src/assets/`·`assets/` 전달 사본은 폐기한다.
- 잠금 목록의 `path`는 논리 식별 경로이며 `source_path`와 SHA-256으로 원본을 검증한다. 준비 명령은 사본을 생성하지 않는다. UI 이미지·라벨·컷인 설정도 `assets/ui/`에서 관리하며 `ui-assets.lock.yaml`로 검증한다.
- Vite 개발 서버는 원본을 제공하고 배포 빌드는 해시 파일명으로 정적 파일을 번들링한다. 배포 후에는 로컬 저장소 경로에 의존하지 않는다.

## Building Sprite Standard
- 건물용 벽·문·창문·지붕 타일은 폐기한다. 신규 건물은 `slime-assets/assets/buildings/`의 완성형 스프라이트로 등록하고 사용한다.
- 지형용 바닥·절벽 타일과 건물 스프라이트는 구분하며, 블록 조립용 건물 타일 카탈로그·프리팹·로딩을 재도입하지 않는다.

## Terrain Tile Organization
- 지형 타일은 `slime-assets/assets/tiles/terrain/road/`(도로)·`slime-assets/assets/tiles/terrain/non-road/`(통행 가능한 비도로)·`slime-assets/assets/tiles/terrain/blocked/`(진입 불가)로 구분한다. 도로에는 흙길·벽돌길·석판·포장 타일을, 비도로에는 풀·노출 바위 지면 등을, 진입 불가에는 물·큰 바위·나무 밑동·절벽 벽면을 둔다. 실제 셀 통행 판정은 백엔드 맵 데이터를 따른다. 마을별 하위 경로는 만들지 않는다.
- 경로 변경 시 등록부·잠금 목록·게임과 검수 참조를 함께 갱신하고 기존 ID·버전·출처·SHA-256을 유지한다.

## Map Original Direct Consumption
- 맵 배치·통행·연결·시작점·이름의 관리 원본은 `slime-assets/assets/maps/`다. 기존 백엔드 `config/`의 맵 원본 및 워크플로 검수용 맵 JSON 사본은 폐기한다. 맵 데이터와 이미지의 소유권을 구분한다.
- 백엔드는 `map-data.lock.yaml`으로 해시를 검증하여 원본을 직접 읽고 버전이 있는 HTTP API로 게임에 제공한다. 워크플로도 에셋 등록부의 동일 원본 YAML과 타일 이미지를 직접 읽어 제공하며 맵·타일 사본을 만들지 않는다.
- 설계 문서와 생성·컴파일 결과는 기획·후보 자료다. 원본 갱신은 에셋 저장소 등록부와 소비자 잠금 목록을 함께 수정한다. 배포 시 원본 경로는 `SLIME_MAP_ASSET_ROOT`로 명시하며 누락 시 즉시 실패한다.

## Shared Map Renderer Ownership
- 필드 본체·지형 투영·공통 상수·맵 이미지 로더·셀 재생·건물 그리기·카메라 경계·뷰포트 캐시·개체 표현·필드 이동 보간·전투 무대 및 타격 시간축·결과 표시의 원본은 `slime-engine`이다. 내부 구현은 엔진 진입점을 직접 사용한다. 공개 패키지 경로와 게임별 설정 결합부는 유지한다. 구현 변경은 엔진에서 검증하고 새 버전의 npm 패키지와 잠금 파일을 함께 갱신한다.
- `slime-frontend`는 `packages/field-renderer/` 및 `packages/battle-renderer/` 배포 진입점, 전투 로그 동기화·체력 변화 해석·마을 안내 마커와 번역·타일 선택·리소스 계획·카탈로그·이동 요청 간격과 게임별 설정을 관리한다. 워크플로에 같은 규칙을 별도로 구현하지 않는다.
- 워크플로의 `ui/map/vendor/field-renderer/`는 버전이 고정된 빌드 산출물이다. 직접 편집하거나 별도 소스 원본으로 관리하지 않는다. 엔진 배포 API에 게임별 어댑터를 전달해 빌드하고 두 manifest의 엔진 버전과 파일별 SHA-256을 검증한다.
- 워크플로는 맵·에셋 조회, 검수 UI, 카메라 조작, 선택·캡처, 렌더 객체 수명 연결을 담당한다. 독립 렌더링 규칙이나 상수를 추가하지 않는다. 기존 어댑터의 중복 타일 선택·그리기 규칙을 변경할 때에는 엔진의 공용 함수 또는 프론트엔드의 게임별 어댑터로 통합한다.
- 맵·타일 관리 원본은 계속 `slime-assets`다. 렌더러 소유권 변경을 이유로 원본 에셋이나 맵을 프론트엔드·워크플로에 복제하지 않는다. 검수 실행 시 다른 저장소 소스를 직접 import하거나 빌드하는 런타임 의존성을 만들지 않는다.

- 워크플로에는 최신 채택 배포본 하나만 전달하고 과거 버전은 Git 이력에 보존한다. 소비 버전은 배포 manifest에서 읽으며 별도 field-surface vendor는 유지하지 않는다.

## Billboard Asset Organization
- 나무·식생·지면 장식 빌보드 원본은 `slime-assets/assets/billboards/`에서 관리한다. 구조물 경로와 구분하고 관리 ID·버전·출처·이미지 해시는 유지한다. 등록부·스프라이트 잠금 목록·카탈로그는 동일한 원본 경로를 참조한다.

## 매직 스트링 금지

- 신규·수정 코드에서 매직 스트링을 금지한다. 상태·이벤트·서비스·명령 ID, 경로, 저장 키, 오류 식별자처럼 동작을 결정하는 문자열은 한 번만 사용해도 의미가 드러나는 상수·열거형·등록표에 정의한다.
- 기존 정의를 먼저 찾고 같은 계약은 한 곳에서 관리한다. 한 모듈에서만 쓰면 해당 모듈 상단에, 여러 모듈이 공유하면 소유 도메인의 공용 모듈에 둔다. 등록표에서만 쓰는 키는 해당 표에 직접 선언할 수 있다. 값이 같아도 의미와 변경 주기가 다른 항목은 분리한다.
- 사용자에게 보여 주는 문구, 언어·프레임워크 표준값, 선언부의 API 필드명, 외부 계약을 독립 검증하는 테스트 기대값은 직접 쓸 수 있다. 화면 문구를 분기 조건으로 쓰지 않는다. 오류 코드가 없는 기존 연동은 호환 판정을 한 곳으로 모은다.
- 검토 시 문자열의 정의와 호출부를 함께 확인한다. 기존 코드는 해당 흐름을 수정할 때 순차 적용하고, 전송값·저장 형식과 알 수 없는 값의 처리 결과가 유지되는지 검증한다.
