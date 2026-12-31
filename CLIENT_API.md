# 공개 클라이언트 접속 안내

## 플레이어 API 호환성

플레이어 생성·성장·의상·자동전투·개인 저장은 `/v2/players/me` 아래에 있다. 저장 목록의 요약은 `slots[].player`, 대여 목록의 원본은 `entries[].sourcePlayerId`다. 개인 저장과 복구 신청에는 기존 `expectedRevision`을 사용한다.

길드의 `/v2/game/guilds/{guildId}/party-candidates` 응답은 `playerVersion`과 각 후보의 `playerId`를 제공한다. 같은 길드의 `party-members` 요청에 `playerId`를 보낸다. 계정 소포 목록 버전은 `playerVersion`, 도착 알림과 수령 영수증의 수신자는 `playerId`다. `/v2/game/guard-centers/{guardId}/traveler-permit-purchases`는 `receipt.permit.playerId`를 반환한다.

웹과 터미널은 v1·v2 HTTP 경로 모두에 `X-Slime-Protocol: 2`를 보낸다. 경로 버전은 기능을, 헤더는 지원하는 프로토콜 2를 명시한다. 헤더를 생략해도 2가 적용된다. 길드 편성 입력에는 `playerId`만 보낸다. 개발자 본인 초기화 경로는 `/v1/developer/player-reset`이다. 프록시는 헤더를 전달하고 `Vary: X-Slime-Protocol`을 보존해야 한다.

게임과 채팅 WebSocket은 첫 프레임의 `protocolVersion`으로 2를 선택한다. 재접속에도 같은 버전을 보낸다. 스냅샷과 이후 이벤트에는 동일한 플레이어 필드를 사용한다. 프로토콜 1은 지원이 종료됐다. 명시적으로 1을 보낸 HTTP 요청은 422, 게임·채팅 소켓은 INVALID_PROTOCOL과 종료 코드 1008을 받는다.

서버 판정·피해·보상은 서버 응답을 따른다. 요청 스키마는 연결한 서버의 `/openapi.json`, 웹 구현은 `src/client/api.ts`, 터미널 구현은 `scripts/text-client-core.mjs`에서 확인한다. 비공개 저장소나 이미지 파일 없이 터미널 클라이언트를 실행할 수 있다.

## 터미널 실행

Node.js 22 이상과 실행 중인 API, 기존 계정이 필요하다. 추가 패키지 설치나 프론트엔드 빌드는 필요 없다.

```bash
node scripts/text-client.mjs http://127.0.0.1:18080
```

라이브러리에서는 `new TextClient(gameBaseUrl)`로 게임 API 주소를 지정한다.

COGNITO_DOMAIN과 COGNITO_CLIENT_ID를 설정하고 터미널이 출력한 URL을 같은 컴퓨터의 브라우저에서 연다. 등록된 콜백은 http://127.0.0.1:8765/auth/callback 이다. 토큰은 메모리에만 유지한다. 원격 접속은 HTTPS 주소를 사용한다. 주소에 인증 정보·쿼리·프래그먼트를 포함할 수 없다. `quit` 또는 Ctrl+C에서 로그아웃을 시도한다. 강제 종료·네트워크 단절은 서버의 세션 만료 또는 다음 로그인 전환으로 처리한다. 동일 계정으로 다른 클라이언트에 로그인하면 기존 세션이 전환될 수 있다.

`help`로 전체 명령을 확인한다. 예:

```text
state
create 모험가
enter
move 1 2
encounter 표시된몬스터ID
ready
state
ready
use-skill longsword_cut 표시된적유닛ID
end
quit
```

길바람의 스킬 ID는 `longsword_technique`, 요구 장비 분류는 `longsword`다. 새 전투는 베기·방어·바람길·되바람를 제공한다. 신체활동 방어 또는 롱소드 방어는 서버가 제시한 guardActionId를 사용한다. 일반 종료에는 방어 효과가 없다.

- 방어는 `use-skill physical_guard` 또는 `use-skill longsword_guard`로 실행한다.
- 바람길은 `use-skill longsword_wind_path 대상ID`로 실행한다. 대상별 `affectedCells`와 `affectedTargetIds`가 직선 경로와 타격 순서를 나타낸다.
- 되바람은 `use-skill longsword_return_wind 대상ID`로 예약하고 턴을 끝낸다. 기존 지르기·흘리기 슬롯은 순서를 유지하며 자동전투 패턴은 재선택 전까지 기본 전술을 사용한다.
- 이전 전투의 돌려베기는 `use-skill longsword_turn_cut 첫대상ID 둘째ID`로 지정한다. 둘째 대상은 첫 대상에 딸린 후보 중에서 고른다.
- 검끝 겨누기는 `use-skill longsword_point 열 행`으로 빈 인접 칸을 지정한다.
- 나머지 검술은 `use-skill 액션ID 대상ID`를 사용한다. 기존 전투 사본은 해당 전투의 동작 ID를 유지한다.

전투 중 `tactics.skillActions[]`의 선택 필드 `unavailableReason`은 recovery(재사용 대기), requirements(장비·신체 조건), ap(AP 부족), target(대상 없음) 중 하나다. 되바람과 이전 흘리기의 `restTurns=1`은 예약 후 쉬는 자기 턴 수다. 현재 대기 여부는 recovery로 구별한다. 두 필드가 없는 이전 응답은 기존 대상 목록으로 판단한다. 사용자가 지정한 돌려베기 둘째 대상은 서버의 자동 선택으로 변경하지 않는다.

위 예시의 좌표·ID·순서는 실제 상태에 맞춰 바꾼다. `skill physical_activity` 등 스킬 성장 명령은 SP가 충분할 때 사용할 수 있다. 조우 예약 준비와 전투 공간 준비는 각각 `ready`로 명시하며, 솔로 조우가 바로 전투 준비로 전환되면 한 번만 입력한다. 이동은 `move 열 행`이며 좌표는 0부터 시작한다. 필드에서는 필드 이동, 전투에서는 전투 이동 요청으로 변환한다. `state`는 서버의 최신 상태·현재 턴·이동 가능한 좌표·공격 대상 ID를 표시한다. 몬스터 체력은 서버가 공개한 정보 범위만 표시한다. 롱소드 장착 중에는 파손 여부와 관계없이 일반 공격을 사용할 수 없다. 위 예시는 사용 가능한 롱소드와 전투 슬롯에 등록한 길바람 1레벨로 베기(3 AP)를 실행한다. 롱소드 미장착 시 신체활동 1레벨부터 일반 공격(`attack 대상ID`, 3 AP)을 사용할 수 있다. 이동은 경로 1칸당 1 AP를 소비한다. 현재 AP와 이동·공격 가능 목록은 서버 응답을 따른다. AP가 남으면 추가 행동이 가능하고, AP가 0이어도 `end`로 명시적으로 턴을 종료한다. 공격만으로 자동 턴 종료를 가정하지 않는다.

`gate`는 현재 좌표의 유일한 웨이포인트를 사용한다. `gate gate-east`처럼 상태에 표시된 ID를 지정할 수도 있다. 다른 좌표의 웨이포인트로 순간이동하지 않으며 전투 중에는 맵 전환을 요청하지 않는다.

텍스트 클라이언트는 10초마다 세션을 유지하고 토큰 수명의 80%가 지난 뒤 갱신한다. 게임 상태는 `state` 또는 명령 결과로 갱신한다. 실시간 WebSocket 구독·채팅·회원가입 UI는 포함하지 않는다. 웹과 같은 서버 명령 검증을 적용받으므로 이동 불가·턴 변경·자원 부족은 API 오류로 표시된다.

## 인증과 상태 계약

- Cognito의 `POST /oauth2/token`에서 PKCE 인증 코드를 교환한다. 클라이언트는 토큰을 메모리에 보관하고 같은 주소에서 `refresh_token` grant로 갱신한다.
- 게임 API의 `POST /v1/auth/session`에 Cognito 액세스 토큰을 Bearer 헤더로 보내면 `user_id`와 `generation`을 받는다. 이후 게임 요청에는 최신 액세스 토큰을 사용한다.
- `GET /v1/auth/me`로 현재 플레이어와 세대를 확인한다. 웹과 터미널의 Cognito 로그인에서는 첫 상태의 캐릭터 ID가 계정 ID와 다르면 같은 액세스 토큰으로 이 프로필을 조회한다. 프로필의 `user_id`는 선택 캐릭터 ID이며, 세션·프로필·상태의 `generation`이 일치해야 한다. 터미널은 이후 상태 조회에서도 같은 캐릭터만 허용한다. `POST /v1/auth/logout`은 해당 게임 세션을 종료한다.
- `GET /v1/game/state`의 `protocolVersion`은 항상 2다. `generation → epoch → cursor` 순서로 이전 스냅샷을 버린다.
- 터미널은 최초 상태 검증을 마친 뒤 로그인 정보를 교체한다. 검증이 실패하면 기존 상태와 미확정 명령을 메모리에 유지한다. 이전 토큰의 서버 유효 기간은 연장되지 않는다.
- 웹에서 캐릭터 전환이나 오픈월드 캐릭터 삭제의 응답을 잃으면 프로필과 상태를 다시 읽는다. 캐릭터가 달라지면 세대도 증가해야 한다. 원래 변경 요청은 재전송하지 않으며 재연결에 성공해도 최초 요청 오류는 호출자에게 전달한다.
- HTTP 세션 유지는 `POST /v1/sessions/heartbeat`에 빈 객체를 보낸다. 웹은 `/v1/realtime/tickets`로 일회용 티켓을 받아 WebSocket에 `{ticket, protocolVersion: 2}`을 보내며 토큰을 URL에 넣지 않는다.
- 오류는 HTTP 상태·`code`와 `messages.ko/en`을 확인한다. 이전 응답의 문자열 `message`도 표시할 수 있다. 상태 API가 HTML 또는 빈 응답을 반환하면 프록시·API 주소를 확인한다.

## 명령 전송

상태 변경 요청에는 새 UUID `requestId`와 `expectedVersion`이 필요하다. 필드·플레이어 명령은 `state.me.version`, 전투 명령은 `state.battle.version`을 사용한다. 결과의 `state`를 수락한 후 다음 명령을 만든다.

| 요청 경로 | 추가 본문 |
|---|---|
| `/v1/world/enter`, `/away`, `/resume` | 없음 (각 경로는 `/v1/world` 하위) |
| `/v2/players/me` | `nickname` |
| `/v2/players/me/skill-loadout` | `skills`: 보유 스킬 ID 배열 (서버의 `battleSkillSlotLimit` 이하, 중복 없음) |
| `/v2/players/me/skills` | 보유한 `skill` ID |
| `/v2/players/me/attributes` | `attribute`: body/intellect/spirit |
| `/v1/game/moves` | `position: {column, row}` |
| `/v1/maps/transitions` | `connectionId`: 현재 좌표에 등록된 웨이포인트 ID |
| `/v1/game/encounters/reserve` | `monsterId` |
| `/v1/game/encounters/ready`, `/cancel` | `reservationId` (각 경로는 `/v1/game/encounters` 하위) |
| `/v1/game/battle/commands` | `action: {type, battleId, turnId, ...}` |

전투 action은 MOVE의 `position`, ATTACK의 `targetId`, SKILL의 `actionId`·`targetId`, READY, END_TURN, SURRENDER를 사용한다. 일반 공격은 ATTACK 명령이며 피해량을 직접 보내지 않는다. 전송 결과를 알 수 없을 때만 **같은 requestId·본문**으로 재시도한다. `VERSION_CONFLICT`이면 상태를 다시 읽고 사용자에게 알린다. 변경된 턴에 같은 의도를 자동 재실행하지 않는다.

## 검증

```bash
node --test tests/text-client.test.mjs
node scripts/text-client.mjs --help
```

로그인·토큰 갱신·로그아웃은 요청 당시 인증 정보가 유지되는 경우에만 응답을 반영한다. 세션 전환 대기 중 인증 정보가 바뀌면 이전 작업의 후속 조회도 중단한다. 서버에서 이미 처리한 인증 결과를 되돌리는 기능은 아니며 새 로그인 상태를 보호하는 클라이언트 경계다.

재로그인 시 새 토큰으로 첫 상태와 필요한 프로필을 검증한 뒤 이전 계정의 상태와 미확정 명령을 교체한다. 입력 활동을 알리는 동안 계정·캐릭터·세대가 바뀌면 해당 입력은 실행하지 않는다. 서로 다른 계정의 로그인 세대를 비교하지 않는다. 상태 조회 도중 로그인 정보가 변경되면 늦게 도착한 응답을 거절하며, 현재 계정과 다른 플레이어의 조회 응답도 반영하지 않는다.

터미널에서 `hunts`, `journal`, `achievements`, `pattern show` 조회 도중 로그인 정보·캐릭터·세대가 바뀌면 이전 결과를 표시하지 않는다. 업적 진행 상황을 받은 시점에 세션이 달라졌다면 후속 카탈로그 조회도 하지 않는다.

텍스트 클라이언트의 공통 명령은 응답 상태의 플레이어 ID와 로그인 세대가 요청 당시 대상과 일치해야 반영한다. 불일치 응답은 기존 상태를 보존하고 결과 미확정으로 처리한다. 자동 재시도와 `retry`는 처음 보낸 본문과 식별자를 유지한다. 같은 요청이 진행 중이면 중복 전송을 막는다. 재로그인 후 이전 명령의 응답이 도착해도 새 명령의 재시도 잠금은 유지한다.

토큰 갱신 중 인증 서버가 HTTP 408·429·5xx를 반환하거나 연결이 일시적으로 끊기면 기존 토큰으로 세션 유지를 시도한다. 다음 10초 주기에 갱신을 다시 시도하며 기존 토큰의 만료 시각은 그대로 둔다. 인증이 거절되거나 만료 시점에도 갱신하지 못하면 종료한다.

`POST /v1/auth/logout`은 본문 없는 HTTP 204로 성공할 수 있다. 로그아웃 요청에 `SESSION_EXPIRED` 또는 `IDLE_DISCONNECTED`가 오면 세션 종료를 확인한 것으로 처리한다. 통신 실패만으로 로그아웃 성공을 표시하지 않는다.

테스트는 모의 HTTP 응답으로 세션 전환·명령 버전/턴·중복 재시도·정보 표시를 검증한다. 실제 서버의 조우부터 승패 정산까지 완료했다는 의미는 아니다.

## 채팅 연결

주인공 이름은 현재 스토리의 서버 응답에서 가져온다. 기존 플레이어의 `name`은 계정 닉네임으로 사용하며 채널·전투·관전 채팅과 귓속말에는 `닉네임 (주인공 이름)`으로 표시한다. 계정 식별에는 기존 ID를 사용한다.

`POST /v1/chat/tickets`로 일회용 티켓을 받고 `/v1/chat/realtime` 첫 프레임으로 `{ticket, protocolVersion: 2}`을 보낸다. `type: chat` 프레임의 `messages`만 대화 목록으로 사용한다. `{type: "heartbeat"}`를 10초 간격으로 보낸다. 일반 게임 상태의 `messages`는 빈 배열이며 게임 연결과 채팅 연결은 별개다. 채팅 송신은 기존 `POST /v1/game/messages`를 사용한다.

## 전투 재접속과 유휴 연결

진행 중 전투가 있는 계정으로 다시 로그인하면 서버가 참가 권한을 검증하고 기존 자기 플레이어의 조작을 복구한다. AP·HP·턴을 초기화하지 않는다. 자기 턴인지 `battle.tactics.canAct`를 확인하며 정산 완료 상태에서는 반환된 필드/로비 흐름을 따른다. 이전 로그인 세대의 상태·명령은 사용하지 않는다.

서버는 마지막 실제 입력으로부터 5분이 지나면 `IDLE_DISCONNECTED`를 반환한다. 자동 heartbeat·상태 조회·토큰 갱신은 입력이 아니다. 웹은 실제 입력을 `{type: "activity"}` 프레임으로 게임 WebSocket에 전송한다. 프레임에 클라이언트 시각을 추가하지 않는다. 같은 오류를 받은 클라이언트는 자동 재연결·생존 타이머를 중지하고 명시적인 재로그인으로 복귀한다. 텍스트 클라이언트는 연결 유지 실패 시 종료하며 다시 실행해 로그인한다. 텍스트의 직접 입력은 `POST /v1/sessions/activity`에 빈 객체 `{}`를 보내 활동을 알린다. `state`·`help` 입력도 포함하며, 자동 조회·heartbeat에서는 보내지 않는다. 임의 시각이나 추가 필드를 보내면 거절된다. 유휴 종료로 터미널이 종료될 때는 명시적 로그아웃을 자동 요청하지 않는다.

## 게임 소켓의 짧은 재연결

`POST /v1/realtime/tickets` 응답에 `resumeSupported: true`가 있으면, 이미 설치한 상태의 순번을 첫 프레임에 포함할 수 있다.

```json
{"ticket":"일회용 티켓","protocolVersion":2,"resume":{"generation":3,"epoch":4,"cursor":8}}
```

복구 marker는 추가 필드 없이 비음수 정수만 받는다. 서버가 `{type:"resumed", generation:3, epoch:4, cursor:8}`로 승인하면 기존 상태를 유지하고 이어지는 `state` 프레임을 적용한다. 승인 값은 요청과 일치해야 한다. 현재 권한·보존 범위가 달라졌으면 `snapshot`으로 현재 상태를 설치한다. 최초 접속이나 지원 표시가 없는 서버에는 `resume`을 보내지 않는다.

같은 세대·epoch의 이벤트는 마지막 적용 cursor 다음 순번만 적용한다. 중간 누락이면 연결을 닫고 마지막 설치 순번으로 재연결한다. 새 전체 스냅샷과 HTTP 명령의 전체 상태 응답은 순번을 건너뛸 수 있다. 이 복구는 채팅 소켓에 적용하지 않으며 유휴 종료 후 자동 재로그인을 허용하지 않는다.

게임 `heartbeat` 응답의 `epoch`·`cursor`가 현재 설치한 상태보다 앞서면 후속 이벤트를 5초간 기다린다. 그 안에 따라잡으면 복구 타이머를 취소하고, 여전히 누락되어 있으면 소켓을 닫고 마지막 설치 순번으로 재연결한다. 오래된 응답은 상태를 뒤로 돌리지 않는다. 이 대기는 네트워크 복구용이며 게임 턴·AP·FP를 진행시키지 않는다.

티켓 응답에 `ackSupported: true`가 있으면 서버 스냅샷·복구 승인·상태 이벤트를 적용한 뒤 `{type:"ack", epoch, cursor}`를 보낼 수 있다. 웹 클라이언트는 250ms 동안의 확인을 가장 높은 순번 하나로 합친다. HTTP 응답의 더 큰 cursor를 소켓 ACK에 대신 사용하지 않는다. 서버는 그 소켓에서 전송한 순번까지만 허용하며 ACK 자체에 응답 프레임을 보내지 않는다. 중복·낮은 ACK는 저장 값을 뒤로 돌리지 않는다. ACK는 생존 신호나 실제 사용자 입력을 대신하지 않으며 이벤트 보존 기간을 줄이지 않는다.

### 휴식과 대여 목록

텍스트 클라이언트에서 `rest start`로 필드 휴식을 시작하고 `rest stop`으로 중단한다. 기존 플레이어 상태 버전과 요청 ID를 포함하여 `POST /v1/game/rest/start`, `POST /v1/game/rest/stop`을 호출한다. HP 0도 요청할 수 있고 최종 허용 여부·회복은 서버가 판정한다. `state`는 현재 HP와 휴식 상태를 표시한다.

`loans`는 `GET /v2/players/me/loans`로 대여 목록을 조회한다. 이름·HP·전투 참가 여부·응답 서버 시각 기준 남은 기간을 표시하고 다음 페이지가 있으면 `loans 다음커서`를 안내한다. 조회 결과는 플레이어 상태를 덮어쓰지 않는다. 이 명령으로 대여를 생성하거나 파티를 편성하지 않는다.

### 전투불능 회복 대기 표시

`me.healthRecoveryPending`은 HP 0 이후 실제 회복이 최대 HP의 절반에 도달하기 전까지 `true`다. 단순히 HP가 절반 미만이라고 클라이언트에서 상태를 추정하지 않는다. `true`이면 필드 이동·웨이포인트 이동·접근 이동을 비활성화하고 휴식 안내를 표시한다. 휴식·메뉴·HP 양수 인접 조우를 이 플래그로 차단하지 않는다. 서버 거절 코드는 `PLAYER_RECOVERY_PENDING`이며 `messages.ko/en`을 제공한다.

새 전투의 아군 유닛에도 같은 선택 필드를 제공한다. 이동 가능 여부는 서버 `battle.tactics.moves`를 따르며 제자리 공격·턴 종료는 각자의 기존 조건을 따른다. 이전 진행 중 전투처럼 필드가 누락되면 과거 이력을 추정하지 않는다. 텍스트 `state`도 필드와 전투의 이동 제한 사유를 출력한다. 최대 HP 변화·재로그인 자체로 클라이언트가 플래그를 해제하지 않는다.

대여 목록 항목의 `healthRecoveryPending`은 복사본의 전투불능 회복 대기 여부다. 참이면 최대 HP의 50% 이상을 실제 회복할 때까지 이동할 수 없다. HP 비율만으로 이력을 추정하지 않는다. 이전 API 응답의 필드 누락은 허용하며, 필드가 있으면 boolean이어야 한다.

필드 `members[].fieldRestActive`는 해당 플레이어의 휴식 여부(boolean)다. 필드에서 참일 때 현재 위치에 앉은 자세로 표시한다. 이전 API 응답에서는 생략될 수 있다. 본인은 `me.fieldRest.active`를 사용한다.

### 플레이어 장비 화면

플레이어 설정의 장비 탭은 `GET /v1/game/equipment`를 사용한다. 응답은 `serverTime`, `playerVersion`, `items`, `slots`, `knownEquipmentWeightG`, `nextCursor`를 포함한다. `?after=<개체 UUID>`로 다음 페이지를 요청한다. `slots`는 페이지 밖의 장착물도 포함하며 전체 장비 무게는 장착물과 가방 목록을 중복 합산하지 않은 서버 값이다.

개체의 ID·품목/개체 버전·한영 이름·설명·슬롯·예약 여부·현재/최대 내구도·무게·공격/방어 보정을 표시한다. 목록 로딩 실패를 빈 가방으로 바꾸지 않고 오류를 표시한다. 서버의 `SCHEMA_REQUIRED`는 장비 스키마 갱신이 필요하다는 뜻이며 자동 마이그레이션하지 않는다. 인증 클라이언트가 없는 정적 미리보기에는 장비 탭을 제공하지 않는다.

장착·해제는 `POST /v1/game/equipment/loadout`에 `requestId`, `expectedVersion`, `slot`, `instanceId`, `expectedInstanceVersion`을 보낸다. 해제는 마지막 두 값을 null로 설정한다. 이 API는 일반 명령의 `result.state` 대신 거래 증명을 반환하므로 `Client.command`로 호출하지 않는다. 성공 후 장비 목록과 게임 상태를 다시 조회한다. 응답 유실·서버 오류로 결과가 불명확하면 같은 본문·요청 ID로 결과를 재확인하며 다른 변경 버튼을 잠근다. 확정된 규칙 거절은 서버 메시지를 표시하고 목록을 갱신한다.

가방 화면도 장비 목록 API를 사용하며 추가 `bag` 필드가 필요하다. `bag.items`는 재료 목록, `bag.knownWeightG`는 재료+장비 전체의 확인된 무게, `unknownWeightQuantity`는 미정 무게 재료 수량, `capacityG`는 신체 기반 소지 기준이다. 기존 `me.bag` 상태 필드는 재료 조회 표현을 유지한다. 장비 페이지를 합칠 때 `playerVersion` 일치와 개체 중복을 검사하며 불일치하면 새로고침한다. 조회 실패를 장비 0개로 대체하지 않는다. 서버의 추가 필드 배포 후 프론트엔드를 배포한다.

개인 장비 변경 이력은 `GET /v1/game/equipment/{instanceId}/history`로 조회한다. 항목의 `kind`, `createdAt`, 전후 내구도를 표시하며 `nextBefore`가 있으면 `?before=<버전>`으로 과거 기록을 요청한다. 현재 소유자의 권한은 서버가 검사한다. 과거 기록이 없으면 추정 이력을 만들지 않는다. 이력 API와 DB 마이그레이션을 프론트엔드보다 먼저 배포한다.

스킬 사용 레벨은 습득 레벨을 따른다. 서버에서 이관한 카드는 카드 보관함에서만 조회하며 습득 기록과 투자 SP는 유지한다.

응급처치 보유자는 선택 필드 `me.firstAid`로 서버 실행 조건을 받는다. 필드 버튼은 `POST /v1/game/skills/first-aid`에 일반 명령 ID·플레이어 버전만 전달한다. 가방 `items.kind`에는 `consumable`이 추가되며 붕대 수량과 미정 무게를 합계에 포함한다. 소모품 이해가 가능한 프론트를 먼저 배포하고 서버 기능을 활성화한다. 최종 행동 가능 여부·붕대 차감·HP 회복·재시도는 서버가 검증한다.

가방 소모품의 선택 필드 `useAction: {type: "RESTORE_HP", restorationHp, consumedOnSuccess}`는 직접 회복 사용 버튼을 제공한다. `/v1/game/consumables/use`에 일반 명령 ID·플레이어 버전·`itemId`를 보내며 회복량은 보내지 않는다. 성공 상태의 플레이어 버전 변경으로 가방을 새로 조회한다. 상태 오류와 재시도는 기존 명령 처리 계약을 따른다. `useAction` 없는 붕대·재료에 직접 사용 버튼을 만들지 않는다.

개인 표식은 `useAction: {type: "PLACE_MARKER", markerKind: "ROUTE" | "LIGHT", validSeconds, consumedOnSuccess}`로 같은 소모품 사용 명령을 호출한다. 서버가 현재 타일에 설치하므로 목적 좌표를 보내지 않는다. 선택 필드 `me.personalMarkers`는 본인·현재 맵의 유효 표식이며 서버 시각 기준 만료 시 제거한다. 과거 응답의 표식도 현재 시각으로 필터링되며 해당 응답의 `serverTime`은 공개 검사 시각이다. 표시만으로 몬스터·자원 정보를 추정하지 않는다.

### 텍스트 클라이언트 의뢰 기록

`journal`은 인증된 `GET /v1/game/main-events` 응답에서 수령·완료 상태, 전달 NPC의 도시/시설, 현재 재료 수량과 필요량, 보상 p를 표시한다. 별도 조회 결과로 출력하며 현재 게임 상태·버전을 덮어쓰지 않는다. 재료 충족은 전달 권한 승인을 의미하지 않는다. 이 명령은 의뢰를 수령하거나 완료하지 않는다. 터미널 직접 입력은 기존 활동 알림 경로를 사용한다.


전투 스킬은 `state`에 표시되는 액션 ID와 대상 ID로 `use-skill 액션ID 대상ID`를 입력한다. `skill 스킬ID`는 SP 성장 명령이며 전투 실행과 다르다. 비용·예상 피해·대상 목록은 서버의 `battle.tactics.skillActions`를 표시하고 직접 계산하지 않는다. 대상이 없는 액션은 현재 사용 불가로 표시한다. SKILL 요청에는 액션·대상 식별자와 현재 전투·턴·버전만 보내며 피해량이나 AP를 지정하지 않는다. 실제 실행 가능 여부는 서버가 다시 검증한다. 이전 응답에 선택적 `skillActions`가 없으면 해당 안내를 생략한다.

`scout 몬스터ID`는 `/v1/game/skills/scout`에 정찰 명령을 보낸다. 결과의 성공 여부·소비 FP·서버 관측 인원 구간·위험도·관측/만료 시각을 표시한 뒤 갱신된 상태를 출력한다. 정찰 실패도 FP를 소비한 정상 응답이므로 자동 반복하지 않는다. 다시 시도하려면 명령을 직접 입력한다. 관측값은 응답 시점의 기록이며 이후 상태 조회나 heartbeat에서 재사용하지 않는다. 거리·성공률·위험도는 클라이언트에서 추정하지 않는다.

텍스트 클라이언트의 `bag`는 최신 상태를 조회해 품목 ID·수량을 표시하고 `useAction`이 있는 회복·개인 표식 소모품에 `use-item 품목ID`를 안내한다. `first-aid`는 응급처치 API에 ID·버전만 보내고, `use-item 품목ID`는 소모품 사용 API에 `itemId`를 추가한다. 성공 시 최신 HP·상태를 표시한다. 사용 조건과 비용은 서버가 검증하며 클라이언트는 회복량·소비 수량을 지정하지 않는다. 붕대는 직접 사용 안내 대상이 아니며 `first-aid`로 사용한다.

`PLACE_MARKER` 가방 행동은 경로/광원 종류·유지 시간·현재 타일 설치를 안내한다. 같은 소모품 API를 사용하고 좌표를 보내지 않는다. 필드 상태 출력에는 본인의 현재 맵 표식 중 응답의 `serverTime`에 유효한 위치와 만료 시각만 표시한다. 터미널 출력은 해당 서버 시각의 기록이며 자동 갱신 화면이 아니다. 최신 유효 목록은 `state`로 다시 조회한다.

`skills`는 최신 보유 스킬의 ID·레벨과 전투 슬롯을 조회합니다. `loadout physical_activity`처럼 지정하면 슬롯 전체를 해당 목록으로 교체하고, `loadout clear`는 모두 해제합니다. 전투·조우 중에는 변경할 수 없습니다. 보유 여부와 슬롯 한도는 서버에서 최종 검증하며, 이 명령은 스킬 성장이나 즉시 실행 명령이 아닙니다.

`skills`에는 서버가 제공한 액션의 필요 레벨·AP·위력 배율·필요 장비도 표시됩니다. ‘레벨 조건 충족’은 현재 전투에서 즉시 사용할 수 있다는 뜻이 아닙니다. 실제 사용 여부는 전투 응답의 AP·장비·턴·대상 조건을 따릅니다. 0레벨의 효과 미활성 상태도 함께 표시합니다.

`hunts`는 본인 사냥 원장의 누적 수량과 기록 50개를 조회합니다. 다음 페이지가 있으면 표시된 `hunts 커서`를 입력합니다. 조회는 게임 상태를 교체하지 않습니다. 원장 도입 이전의 기록은 포함되지 않을 수 있으며, 처치량을 클라이언트에서 등록하거나 수정하지 않습니다.


`rewards [다음커서]`는 계정 보관함을 조회합니다. `rewards claim-all`은 아직 펼치지 않은 페이지를 포함한 유효 보상을 재료별 합산하여 수령하고 게임 상태를 갱신합니다. 만료 보상은 서버에서 제외합니다. 이미 수령한 보상은 재요청해도 중복 지급되지 않으며, 그사이 새로 입고된 보상은 다음 요청에 포함됩니다. 네트워크 오류 시 자동 재시도하지 않으므로 보관함을 다시 확인한 뒤 명령을 재실행하세요.

수령 건수와 함께 가방 갱신 실패가 표시되면 이미 수령이 확정된 상태입니다. 터미널에서 `state`를 실행하거나 게임 보관함에서 새로고침을 누르면 상태를 다시 조회합니다.

### 채널 조회와 이동

`channels`는 현재 맵의 채널 주소·ID·상태와 예약 좌석/정원·접속 인원을 조회합니다. 이전 서버가 인원 필드를 제공하지 않으면 미제공으로 표시합니다. `state`에도 현재 주소와 ID가 표시됩니다.

`channel address AA22`는 주소로, `channel id 채널ID`는 고유 ID로 같은 맵의 채널에 이동합니다. 주소는 대소문자를 구분하지 않고 앞쪽 0을 제거합니다. 파티 탈퇴와 전투·조우 종료가 필요하며, 정원·도시 출입 권한·이동 제한은 서버가 최종 확인합니다. 지정 채널이 만석이면 실패하며 다른 채널로 자동 변경하지 않습니다. 기존 명령과 동일하게 요청 ID·기대 버전을 보내고 전송 결과가 불명확할 때 같은 ID로 한 번 재시도합니다.

### 필드 경비센터에서 여행자증명서 발급

`guards`로 현재 필드의 경비센터 ID와 좌표를 확인합니다. 해당 좌표에 도착한 뒤 `permit quote 경비센터ID`로 5p·현실 7일 발급 견적을 확인하고, `permit buy 경비센터ID`로 결제를 확정합니다. 조회만으로 돈을 차감하지 않습니다.

견적은 플레이어·세션·채널·위치에 연결되며 만료되면 다시 조회해야 합니다. 전투·조우 중이나 다른 위치에서는 발급하지 않습니다. 기존 시민권·증서 중복과 잔고는 서버가 최종 확인합니다. 응답 유실 시 같은 요청 ID로 한 번 재시도합니다. 두 번 모두 결과를 받지 못하면 `retry`로 원래 요청을 확인하세요. 현금과 재료를 함께 납부하려면 아래의 `permit barter`를 사용합니다.

발급 후 `state` 또는 `bag`에서 증서별 도시·개별 ID·발급처·발급일·만료일·현재 유효 상태를 확인합니다. 발급처 이름이 있으면 식별자와 함께 표시하고 이전 형식에는 식별자만 표시합니다. 일시는 UTC의 ISO 형식으로 표시하며 유효 상태는 서버 시각을 기준으로 합니다. 만료된 증서도 이력으로 표시하며 조회로 삭제·소비·기간 연장하지 않습니다. 서버 정보 미제공은 증서가 없는 상태와 구분합니다.

## 공방 가공 메타데이터

`src/client/refining.ts`는 가공 목록·견적·저장 계약을 같은 규칙으로 검증한다. `processingMethod`가 있으면 `refining` 또는 `smelting`이어야 한다. 결과 재료의 `materialKind`와 `essenceAttribute`는 함께 제공하며 일반 재료는 `material`/`null`, 정수는 `essence`/영문 속성 ID 조합이다. 속성 ID는 `[a-z][a-z0-9-]*` 형식이며 정수의 한국어 이름은 `정수`로 끝난다. 알 수 없는 결과 재료 필드와 잘못된 조합은 거절한다.

이전 v1 응답·저장 계약에서 위 메타데이터가 모두 빠진 경우는 지원하며 값은 추측하거나 채우지 않는다. `ProcessingDetails`는 서버가 제공한 방식·종류만 목록 선택·견적·계약 내역에 표시한다. 이 표시는 정련/정제 비용·수량·수령 조건을 변경하지 않는다.

### 텍스트 클라이언트 가공 명령

`processing facilities`로 현재 맵의 작업장 ID·입구 좌표를 확인하고 입구로 이동합니다. 이후 다음 명령을 사용합니다.

- `processing catalog 시설ID`: 가공 목록·등급·원재료 수량·비용·소요 시간 조회
- `processing quote 시설ID 재료ID 등급 수량`: `low`·`medium`·`high`와 1~1000개로 견적 조회
- `processing create 시설ID`: 직전에 확인한 해당 시설의 견적으로 계약 확정
- `processing contracts 시설ID [다음커서]`: 계약 상태와 다음 페이지 조회
- `processing claim 시설ID 계약ID`: 완성 가공재 수령. 연속 응답 유실 시 공용 `retry`로 원래 계약·상태 버전의 결과를 재확인한다. 결과 확인 전에는 다른 변경 명령을 보내지 않는다.

조회는 상태·재료·돈을 변경하지 않습니다. 견적 이후 플레이어 버전·세션·채널·위치가 바뀌면 새 견적이 필요합니다. 작업장 접근과 실제 잔고·재료·완료 시각은 서버가 최종 검증합니다. 생성은 기존 명령의 요청 ID·기대 버전·동일 본문 재시도를 사용합니다. 수령 API는 계약 ID로 멱등 처리하므로 `expectedVersion`만 보내며 전송 오류 시 동일 본문으로 한 번 재시도합니다. HTTP 오류는 자동 재실행하지 않습니다.

GUI와 터미널은 `src/client/refining-validation.mjs`의 응답 검증을 공유합니다. 계약 생성 시 요청 ID·작업장·견적을, 수령 시 계약 ID·지급 재료·수량·수령 시각을 확인합니다. 영수증 없이 상태만 반환하는 이전 형식도 지원합니다. 성공 표시나 요청 ID가 있는데 영수증이 누락되면 오류로 처리합니다. 정련·정제 및 일반 가공재·속성 정수 구분은 서버 메타데이터가 있을 때 표시합니다. 이전 응답에 없는 분류를 추측하지 않습니다. 기존 v1 API 연결이며 서버·배포 자원 추가는 없습니다.

가공 GUI 브라우저 회귀는 `node --test tests/refining-panel-browser.test.mjs`로 실행합니다. `CHROME_BIN` 또는 `/usr/bin/google-chrome`이 필요합니다. 실제 Preact 패널·언어팩·스타일을 사용하며 HTTP 경계는 테스트 응답으로 대체합니다. 한국어·영어에서 수량 선택, 견적, 계약·수령 실패 후 재시도, 생성 후 목록 갱신, 수령 버튼 제거, 다른 시설 목록 거절을 검사합니다. 결과 DOM·스크린샷·로그는 `.tmp/test/refining-ui-browser/<한국시간>/`에 저장합니다. 실제 API 연결과 게임 전체 화면 검증은 별도입니다.

실제 API 연결용 GUI 번들은 `node scripts/build-backend-acceptance.mjs refining /tmp/slime-refining-live-browser.js`로 준비합니다. 테스트 서버가 같은 출처에서 `/test-context`(테스트 토큰), `/test-bundle.js`, `/test-result`를 제공하고, `/test-complete-contract`는 전용 테스트 DB의 해당 가공 계약만 완료 상태로 준비합니다. 이 경로는 제품 API에 추가하지 않습니다. 번들은 실제 `Client`·가공 패널·언어팩을 사용하며 `fetch` 응답을 대체하지 않습니다. 백엔드의 별도 통합 검사에 `SLIME_PROCESSING_BROWSER_BUNDLE`로 명시적으로 전달하고 `slime_test`에서만 실행합니다. 게임 전체 App·이동·로그인 화면과 시각적 배치 검증은 이 검사에 포함하지 않습니다.

### 텍스트 시민권 발급

`citizenship guilds`로 현재 맵의 길드 ID와 입구를 찾습니다. 입구에서 `citizenship quote 길드ID`로 해당 도시의 발급 견적을 확인하고 `citizenship buy 길드ID`로 발급합니다. 기존 `/v1/game/guilds/{id}/citizenship-quote`·`citizenship-purchases` API를 사용합니다. 발급 기간은 서버가 계산하는 현실 1년이며 유효 시민권 중복 발급·잔고·현장 접근은 서버가 판정합니다. 조기 갱신 기능은 제공하지 않습니다.

견적 조회만으로 결제하지 않습니다. 단조 시각을 기준으로 왕복 지연을 포함해 견적을 만료시키며, 플레이어·세션·채널·위치·상태 버전이 달라지면 새 견적을 요구합니다. 발급 전송 실패는 공용 명령 처리에서 동일 요청 ID·본문으로 한 번 재시도합니다. 폐지된 100~300p 추가금 응답은 사용하지 않습니다.

`citizenship list`는 최신 서버 상태를 조회해 도시·기본/유료 발급·유효 상태·시작/만료 시각을 UTC로 표시합니다. `state`와 발급 성공 뒤의 상태 출력에도 시민권이 포함됩니다. 상태는 마지막 서버 조회 시각 기준이며 로컬 시계로 기간을 연장하지 않습니다. 기간과 서버 상태가 모순되면 표시를 거절합니다. 이전 서버의 정보 미제공과 보유 기록이 없는 경우를 구분하며 GUI와 구조 검증을 공유합니다.

### 시설 거래의 공통 확인 절차

길드 재료 판매·시민권 발급·여행자증명서 발급은 최초 요청과 영수증을 대조합니다. 응답의 플레이어와 세대가 같고 상태 버전이 `expectedVersion + 1`이어야 합니다. 요청 ID·버전·커서가 응답 상위에도 있으면 본문과 대조합니다. 터미널은 이전 서버에서 `state`만 반환한 경우도 지원합니다. 거래 필드가 하나라도 포함된 응답에는 영수증이 필요합니다.

터미널에서 길드 판매·시민권·여행자증명서·가공 견적을 연달아 조회하면 같은 종류에서 마지막으로 요청한 견적만 사용할 수 있습니다. 인증 정보가 교체되거나 로그아웃하면 미사용 견적을 폐기합니다.

### 텍스트 길드 재료 판매

`citizenship guilds`로 길드 입구를 찾은 뒤 `materials list 길드ID`로 보유 원물·가공재의 매입 목록과 단가·회당 상한을 확인합니다. `materials quote 길드ID 재료ID 수량`으로 수령액을 확인하고 `materials sell 길드ID`로 판매합니다. 기존 길드 `/materials`, `/material-quote`, `/material-sales` API를 사용하며 GUI와 목록·견적 검증을 공유합니다.

조회·견적은 재료와 돈을 변경하지 않습니다. 견적의 재료·수량·단가·합계·버전을 검사하고 플레이어·세션·채널·위치·버전 변경 뒤에는 재견적을 요구합니다. 판매는 공용 요청 ID·기대 버전과 동일 본문 재시도를 사용합니다. 현장 접근·보유량·현재 가격·시민권 예외는 서버가 최종 확인합니다.

GUI에서 판매 결과가 불분명하면 `GET /v1/game/guild-sales/{requestId}`로 영수증을 조회합니다. 같은 시설 세션에서 HTTP 404와 `GUILD_SALE_NOT_FOUND`가 함께 반환되고 플레이어 버전이 더 올라가지 않은 경우에만 최초 요청을 다시 보냅니다. 판매가 확정되면 상태나 재료 목록을 다시 읽는 동안 판매 요청을 반복하지 않습니다.

### 결과 불명 명령 재확인

공용 변경 명령에서 네트워크·불완전 응답·HTTP 5xx가 발생하면 동일 ID·본문으로 한 번 자동 재시도합니다. 다시 결과를 확인하지 못하면 원래 경로·본문·요청 ID를 메모리에 보관하고 `retry`를 안내합니다. `retry`는 원래 기대 버전까지 그대로 재전송합니다. 상태 조회 뒤 서버 버전이 증가해도 새 명령으로 바꾸지 않습니다. 확정 성공 또는 확정 API 거절 뒤 대기 상태를 해제합니다.

미확인 명령이 있으면 다른 변경 명령은 차단하고 상태·목록 조회는 허용합니다. 계정·플레이어·세대가 바뀐 경우 이전 명령을 전송하지 않습니다. 이 보관은 현재 프로세스·세션에 한정되며 명시적 로그인·로그아웃으로 해제됩니다. 터미널 종료 후 영속 복구나 공용 `command`를 사용하지 않는 개별 수령 API까지 포함하는 기능은 아닙니다.

### 텍스트 NPC 대화와 의뢰

`npc list`는 현재 도시 건물에 등록된 NPC ID·입구를 표시합니다. 현장에 도착하여 `npc talk NPC_ID`로 현재 의뢰의 대사·소지/요구 재료·보상·차단 사유를 확인합니다. 실행 가능한 의뢰만 `quest accept NPC_ID 의뢰ID` 또는 `quest complete NPC_ID 의뢰ID`로 확정합니다. 목록/대화 조회가 자동 수령·전달이나 채널 메시지 전송을 실행하지 않습니다.

`/v1/game/npcs/{id}/main-events?language=ko`와 기존 의뢰 행동 API를 사용합니다. GUI와 대화·의뢰 응답 검증을 공유하며, 대화한 NPC와 현재 플레이어·세션·채널·위치·버전이 일치할 때만 확인한 행동을 보냅니다. 현장 접근·시민권·선행 조건·재료는 서버가 최종 검증합니다. 의뢰 행동 API는 `{npcId,expectedVersion}`만 받으므로 공용 `retry` 대상이 아닙니다. 응답이 불명확하면 `state`, `journal`, `npc talk`로 실제 상태를 확인하며 자동 재전송하지 않습니다.

### 여행자증명서 혼합 납부

경비센터 현장에서 `permit barter 경비센터ID 2 protein-jelly=4`처럼 현금 p와 재료별 수량을 지정합니다. 납부할 폰과 재료별 수량을 확인한 뒤 `permit buy 경비센터ID`로 발급합니다. 현금 0도 가능하며 재료는 하나 이상 필요합니다. 선택한 재료와 폰은 모두 납부하며 거스름돈은 없습니다. 서버가 납부 가치를 판정합니다. `permit quote`는 현금 전용 견적입니다. 위치·상태 변경 또는 만료 후에는 견적을 다시 받습니다.


### 계정 보관함의 시스템 소포

계정 보관함에서 대여 보상과 시스템 소포를 함께 확인한다. 소포 목록·커서·도착 알림은 같은 계정에서 공유한다. 캐릭터 삭제·재생성으로 기한이 연장되지 않는다. 돈과 아이템은 수령한 캐릭터에게 지급한다. 이미 수령한 소포를 다시 요청하면 서버는 원래 영수증과 조회 시점의 상태를 반환한다. 다른 캐릭터가 수령한 계정 영수증과 현재 플레이어 상태를 검증하면 재시도를 종료한다. 상태를 적용하지 않고 다음 명령을 허용한다. 영수증이 손상됐거나 조회한 첨부물과 다르면 재확인 요청을 유지한다. `rewards parcels list [다음커서]`로 소포 ID·첨부물·UTC 만료 시각을 조회하고 `rewards parcels claim 소포ID`로 해당 소포의 첨부물을 수령한다. 장소·시민권·길드 방문 조건은 없다. 대여 보상 모두 수령은 대여 보상 항목에만 적용하며 소포는 각각 명시적으로 수령한다. 결과가 불명확하면 `retry`로 같은 소포와 상태 버전을 재전송한다. 수령 API는 소포 ID로 중복 지급을 방지하므로 별도 요청 ID를 보내지 않는다.

소포는 발송 시각과 소포 ID의 오름차순이다. 다음 페이지는 이전 페이지의 마지막 항목보다 뒤에서 시작한다. 금액의 첨부 이름은 `null`이며 코스튬의 이름이 `null`이면 검증한 `costumeId`를 표시한다. 일반 아이템은 한국어·영어 이름을 모두 확인한다.

터미널은 계정·플레이어·로그인 세대가 유지되면 이동 후에도 조회한 첨부물로 수령 결과를 검증한다. 다음 페이지가 검증되면 이전 페이지의 첨부물도 유지한다. 첫 페이지나 다른 커서의 조회가 성공하면 대조 기준을 교체한다. 실패하거나 뒤늦게 도착한 과거 응답은 기존 기준을 지우지 않는다.

수령 시 영수증의 소포 ID·수령자와 상태의 플레이어·세대를 대조한다. 상태 버전은 최초 요청 버전 이상이어야 한다. 계정 보관함 영수증은 `storage=ACCOUNT`와 `facilityId=account-storage`를 함께 확인한다. 조회한 첨부물과 금액·수량·종류가 다르거나 누락되면 성공 상태를 적용하지 않는다. 재확인에도 처음 보관한 내역을 사용한다. 조회 없이 ID로 직접 수령하면 목록과의 대조만 생략한다.

### 대체 사냥 명령

`substitute list`는 `/v1/game/substitute-hunts/catalog`에서 대상 ID·적 수·FP 비용·실행 가능 여부를 조회합니다. `substitute run 조우ID`는 현재 플레이어 버전과 요청 ID를 포함하여 `/v1/game/substitute-hunts`를 호출하고, 영수증을 확인한 뒤 최신 상태를 조회하고 소비 FP와 획득한 재료 ID·수량을 표시합니다. 빈 드롭도 성공 응답으로 표시합니다.

전송 결과가 불명확하면 `retry`로 같은 요청을 확인합니다. 성공 영수증을 받은 뒤 상태 조회만 실패했다면 `retry`는 상태만 다시 조회합니다. 미확정 요청이 있는 동안 다른 변경 명령은 거절합니다. 요청과 영수증은 현재 프로세스·로그인 세션의 메모리에 보관하며 프로그램 종료 후 자동 복구는 지원하지 않습니다. 브라우저와 텍스트 클라이언트는 같은 응답 검증 모듈을 사용합니다.


## 텍스트 코스튬 소유 목록

획득한 코스튬은 계정에 귀속되며 오픈월드 전용 캐릭터만 이용한다. 전용 캐릭터를 삭제해도 새 전용 캐릭터의 옷장에서 다시 착용할 수 있다. 착용 상태는 초기화되며 미수령 소포와 대여 보상은 기존 만료 시각까지 계정 보관함에 남는다. `openWorldOnly`가 참이고 `playMode`가 `WORLD_STORY`, `worldSeries.serviceStatus`가 `OPEN`일 때만 옷장과 설명을 표시한다. 그 외에는 목록·착용 조회와 코스튬 포함 소포 수령을 403으로 거절한다.

`costumes`는 `/v2/costumes`의 공개 카탈로그를, `costumes owned`는 `/v2/players/me/costumes`의 본인 소유 목록을 조회합니다. 로그인 후 플레이어 상태가 필요하며 이름·획득 출처·UTC 획득 시각·획득 당시 설명·디자인 참조를 표시합니다. 빈 소유 목록과 기본 디자인 사용 가능 안내를 구분합니다. 착용 변경은 게임 메뉴에서 진행합니다.

옷장에서는 전투 중이 아닌 로비와 필드에서 `POST /v2/players/me/costume`에 `costumeId`, `requestId`, `expectedVersion`을 보냅니다. 요청 ID와 플레이어, 세대, epoch, 모드, 착용한 코스튬과 지원하는 디자인을 확인합니다. 반환된 플레이어 버전은 원 요청보다 1 높아야 합니다. 응답이 유실되면 같은 요청으로 재확인합니다.

GUI와 동일한 소유 목록 검증기를 사용합니다. 비공개 거래 ID 등 예상하지 않은 필드, 미지원 획득 출처, 잘못된 획득 시각은 거절합니다. 조회 중 로그인 정보·플레이어·세대·epoch가 변경되면 늦은 개인 응답을 표시하지 않습니다. 이 조회는 클라이언트 상태나 미확정 명령을 바꾸지 않으며 `retry` 대기 중에도 사용할 수 있습니다. 터미널의 직접 입력에 따른 기존 활동 통지는 별도로 유지합니다.


## 오픈월드 자격 조회

캐릭터 스토리 하나의 모든 에피소드와 엔딩을 완료하면 오픈월드 개방 후 계정당 전용 캐릭터 한 명을 생성할 수 있다. `GET /v2/players/me/story-characters`에서 `dedicated`와 `worldStory`가 모두 참인 항목만 오픈월드에 입장한다. 같은 경로의 POST에 `fromPlayerId`, `generation`, `seasonId: "open_world"`, `mode: "WORLD_STORY"`를 전달한다. 최초 생성 시에만 `nickname`(공백 제거 후 1~20자)을 추가한다. 이후 `worldBound`가 참인 전용 캐릭터로 재입장하며 삭제 후 다시 생성할 수 있다.

`POST /v2/players/me/story-characters/open-world/delete`에는 현재 세션의 `fromPlayerId`와 `generation`, 목록에서 확인한 전용 캐릭터의 `characterId`, 직접 입력한 이름 `confirmation`을 전달한다. 삭제 후 반환된 `user_id`와 `generation`으로 상태를 다시 확인한다. 사용 중인 전용 캐릭터를 삭제하면 FP를 공유하는 스토리 캐릭터로 복귀한다. 응답을 받지 못했다면 목록을 다시 조회한다. 같은 이름으로 재생성해도 이전 ID로는 삭제할 수 없다.

플레이어 상태의 `me.worldSeries`는 `seasonId`, `serviceStatus`, `qualified`, `unlocked`, `reason`, `remaining`을 제공한다. `serviceStatus`는 오픈월드 전체의 상태다. 현재 `PREPARING`이므로 완료 자격(`qualified`)과 관계없이 이용 가능 여부(`unlocked`)는 거짓이다. 화면에 준비 중 안내와 캐릭터 자격을 함께 표시한다. `OPEN`일 때만 자격을 갖춘 캐릭터가 이용할 수 있다. `reason`은 자격 미충족 사유다. `remaining`은 서버 순서의 미완료 에피소드 목록이며 각 항목은 `{id, ko, en}`이다. 이야기 진행 명령 응답과 재접속·스토리 전환 후 최신 상태로 표시를 갱신한다.

| reason | 표시 |
|---|---|
| `null` | 현재 스토리 저장 키가 일치하고 `qualified`가 참이며 남은 목록이 비어 있을 때만 자격 획득 |
| `INCOMPLETE` | 전체 완료 필요와 남은 편수·제목 |
| `CATALOG_UNAVAILABLE` | 스토리 편성 미등록 |
| `UNVERIFIED` | 현재 캐릭터의 완료 기록 확인 불가 |

응답 누락·스토리 불일치·모순된 값은 잠금으로 표시한다. 인증된 `GET /v2/players/me/world-series/access`는 본인의 현재 자격을 확인한다. 준비 중에는 자격과 관계없이 403 `WORLD_SERIES_PREPARING`을 반환한다. 개방 후 자격이 있으면 200과 위 객체를 반환하고 미자격이면 403 `WORLD_SERIES_LOCKED`를 반환한다. 세션 만료는 401이다. 조회에 성공해도 거래·레이드가 실행되거나 이후 명령의 권한이 발급되지 않는다.

## 스토리 주인공과 성장 기준

첫 번째 캐릭터 스토리(`CS-GARAM`)의 표시명은 가람편이다. `seasonId`와 `achievementSeasonId`는 기존 저장 키로 유지한다.

시작 맵·좌표·시민권·외형·소지금은 서버가 결정한다. 클라이언트는 최초 입장 응답의 현재 맵, `me.position`, `me.citizenshipSummary`, `me.costumeAppearance`, `me.coins`를 사용한다.

저장 슬롯 조회 `GET /v2/players/me/save-slots`의 `seasonId`는 `me.achievementSeasonId`와 같아야 한다. 스토리 정보를 양쪽 모두 생략하는 공개판도 지원한다. 계정·세대·스토리 전환 시 확인 창과 목록을 폐기한다. 다른 스토리의 응답은 표시하지 않고 재로그인을 안내한다. 목록에 중복 슬롯이나 잘못된 리비전이 있으면 저장과 복구 신청을 차단한다. 이전 저장본에서 값이 없는 능력치와 좌표는 `—`로 표시한다.

수동저장은 `PUT /v2/players/me/save-slots/{slot}`에 선택 시점의 `expectedRevision`을 보낸다. 빈 슬롯은 `null`을 보낸다. 복구 신청은 `POST /v2/players/me/save-slots/{slot}/restore-requests`에 선택한 저장본의 리비전을 보내 심사 대상으로 등록한다. 두 요청 모두 `ok: true`가 확인되면 목록만 다시 읽는다. 응답을 잃으면 같은 세션에서 목록을 확인하고 변경 요청을 자동으로 반복하지 않는다.

`me.protagonistNames`는 현재 스토리의 주인공 이름을 `{ko, en}`으로 제공한다. 선택·생성·설정 화면, 대화와 서사 화자 표시에 현재 언어의 이름을 사용한다. 구형 응답에서 이름이 없으면 일반 주인공 호칭을 쓴다. 사용자 별명과 구분한다.

시작 장비·슬롯·레벨·포인트는 서버 상태를 따른다. 성장 비용은 `attributeGrowthBaselines`와 `skillGrowthBaselines`에 기록된 지급 레벨을 기준으로 표시한다. 정찰 위험도 버전 2는 지급 기준을 반영한다. 기존 버전 1과 위험도가 없는 과거 응답도 표시한다.

## 스킬카드 서점·계정 보관함 연결

과거 보유분은 계정 보관함의 카드로 표시한다. `source=legacy_book`은 이관 출처이며 `learned=true`이면 습득 완료로 표시하고 사용 버튼을 제공하지 않는다. 이미 습득한 스킬의 레벨과 SP는 유지한다.
서점은 `SkillCardPanel`을 시설 ID와 함께 열고 계정 보관함은 같은 컴포넌트를 시설 ID 없이 사용한다. 가방의 구형 책 패널은 제거했다. `parseSkillCardInventory`와 `validateSkillCardCommandResponse`를 GUI·텍스트 클라이언트가 공유한다.

| 동작 | HTTP 경로 | 요청 |
| --- | --- | --- |
| 보관함 조회 | `GET /v1/accounts/me/skill-cards` | 없음 |
| 서점 목록 | `GET /v1/game/bookshops/{facilityId}/skill-cards` | 없음 |
| 구매 | `POST /v1/game/bookshops/{facilityId}/skill-card-purchases` | `requestId`, `expectedVersion`, `cardId`, `definitionVersion`, `priceP` |
| 사용 | `POST /v1/accounts/me/skill-cards/{cardId}/use` | `requestId`, `expectedVersion` |

목록의 `playerVersion`·`cards`와 서점의 `catalog`를 검증한다. 보관 항목은 `storage=ACCOUNT`, `expiresAt=null`, 사용 요구 `literacyRequired`, 현재 `currentLiteracy`, `learned`를 제공한다. 서점 최종 `priceP`는 서버 응답을 그대로 사용한다. 내부 정의 스냅샷이나 물가지수를 클라이언트에서 요구·계산하지 않는다. 최초 이관으로 조회 시 버전이 변경될 수 있으므로 텍스트 클라이언트는 필요하면 상태를 다시 읽어 동일한 세션·위치인지 확인한다.

구매·사용 응답은 `receipt`와 `state`다. 영수증의 `requestId`·`command`·`result`·`completedAt`, 반환 상태의 플레이어·세대·순번·버전을 검사한 뒤 적용한다. 사용 결과는 요청 카드와 습득 스킬 ID를 일치시킨다. 구매·사용 성공 응답 유실 또는 손상에서는 원래 요청 전체를 보존하고 재확인한다. GUI는 이때 새 조회·다른 변경을 막고 재확인 버튼을 표시한다. 확정 거절 시 자동 재구매하지 않고 새 목록을 요구한다.

터미널에서는 가장 최근에 요청한 목록만 구매·사용의 기준이 된다. 서점 조회 후 보관함을 열었다면 구매 전에 서점을 다시 조회한다. GUI는 목록을 읽은 뒤 자동 회복이 발생할 수 있어 새 명령을 보낼 때 목록과 현재 상태 중 높은 버전을 사용한다. 재확인에는 최초 요청 ID와 버전을 그대로 보낸다.

카드 응답의 `epoch`는 최초 요청 당시와 일치해야 한다. 불일치하면 상태를 적용하지 않고 같은 요청으로 재확인한다. 플레이어 버전은 최초 요청보다 1 높아야 한다. 응답에 `ok`, `requestId`, `version`, `cursor`가 있으면 성공 여부와 원 요청, 반환 상태에 맞는지 확인한다. GUI에서 처리가 확정된 뒤 목록만 갱신되지 않으면 새로고침으로 목록만 조회한다. 확정된 버전보다 오래된 목록은 표시하지 않는다.

- `cards list`: 본인 보관함 카드와 사용 조건을 조회한다.
- `cards shop 서점ID`: 현장 서점의 카드·최종 가격·보관/습득 여부를 조회한다.
- `cards buy 카드ID`: 조회한 견적으로 구매한다.
- `cards use 카드ID`: 조회한 사용 조건을 확인하고 소비한다. 결과 불명 시 공용 `retry`를 사용한다.

GUI는 사용 확인 화면을 거쳐 명령을 보낸다. 소포 응답 검증은 새 `skill_card` 첨부 종류를 수용한다. 구형 `books` 명령은 서버 요청 없이 `cards` 이용 안내로 종료한다. 구형 책 UI·명령 실행기·응답 검증·번역은 제거하고 기존 검사 파일은 카드 검증으로 전환했다. 서버의 이전 v1 구매·열람 경로는 과거 완료 요청의 재확인만 지원하며 새 요청은 `410 SKILL_CARD_REQUIRED`를 반환한다.

### 실제 카드 GUI 연동 검사

`node scripts/build-backend-acceptance.mjs skill-card <출력.js>`로 `SkillCardPanel`·`Client`를 사용하는 번들을 만들고, 백엔드의 `tests/test_skill-card_live_browser.py` 실행 시 `SLIME_SKILL_CARD_BROWSER_BUNDLE`로 절대 경로를 전달한다. 실제 Chrome·API·DB에서 구매·사용의 첫 성공 응답을 유실시키고 동일 요청으로 복구한다. 보관함 전환·소모 확인·단일 결제·카드 소비·스킬 저장을 확인한다. 검사 번들은 제품 런타임 의존성이 아니다.

전투 상태의 선택적 `apRecoveryPolicyVersion`은 자기 턴 AP 회복의 반올림 방식을 고정한다. `2`는 최대 AP의 절반을 내림하고 `1` 또는 필드가 없는 저장 전투는 기존 반올림을 유지한다. AP 패널의 회복량과 규칙 설명은 이 값을 함께 사용한다. 새 필드를 이해하는 클라이언트를 먼저 배포해야 신규 전투의 안내가 서버 판정과 일치한다.

### 텍스트 소모품 제작

`processing facilities`로 공방 입구를 찾은 뒤 다음 명령을 사용한다. 기존 공방 API의 `kind=consumable` 계약이며, GUI와 `workshop-validation.mjs`의 목록·견적·계약 검증을 공유한다.

- `consumables catalog 시설ID`: 제작 품목 ID·이름
- `consumables quote 시설ID 품목ID 수량`: 1~1000개 견적, 총 대금·시간·재료 소비·부족분 대체 구매 수량
- `consumables create 시설ID`: 확인한 견적으로 계약
- `consumables contracts 시설ID [다음커서]`: 제작 중·수령 가능·수령 완료 계약 조회
- `consumables claim 시설ID 계약ID`: 완성 소모품 수령

견적은 플레이어·세션·위치·상태 버전에 연결한다. 변경되면 다시 견적을 받아야 한다. 계약/수령 응답이 불명확하면 `retry`로 원래 본문을 재전송한다. 수령은 계약 ID로 중복 지급을 방지하므로 별도 요청 ID를 보내지 않는다. 공용 견적 검증기는 요청한 제작 품목·소모품 수량·수리 장비 개체와 응답의 일치를 확인한다. GUI는 재견적 시작 시 이전 견적을 지워 조회 실패 후 오래된 견적을 확정하지 않도록 한다. 가격 계산용 재료 배분이 포함된 견적은 표시 목록과 재료 ID·필요량·보유량·소비량·부족량을 대조한다. 누락·추가·불일치는 거절하며 목록 순서는 달라도 된다. 이전 API에 배분 정보가 없으면 기존 검증 계약을 유지한다. 시민권·가격·재료·완료 시각의 최종 판정은 서버가 담당한다.

### 텍스트 장비 제작·수리

`workshop 종류 동작 시설ID ...`를 사용한다. 종류는 `craft`(장비 제작), `repair`(수리), `consumable`(소모품 제작)이며 기존 `consumables` 명령은 소모품 제작의 호환 진입점으로 유지한다.

- `workshop craft catalog 시설ID`: 제작 품목 ID 조회
- `workshop repair catalog 시설ID [다음커서]`: 수리 가능한 본인 장비 개체 ID·내구도 조회
- `workshop craft quote 시설ID 품목ID`: 제작 견적
- `workshop repair quote 시설ID 개체ID`: 비용·시간·수리 전후 내구도 견적
- `workshop 종류 create 시설ID`: 확인한 견적 확정
- `workshop 종류 contracts 시설ID [다음커서]`: 계약 목록
- `workshop 종류 claim 시설ID 계약ID`: 완성품·수리 장비 수령

수리 목록은 장착·예약된 장비, 손상이 없거나 최대 내구도가 1 이하인 장비를 제외한다. 목록의 다음커서를 직접 조회하며 빈 페이지가 전체 목록의 끝을 의미하지 않는다. 장비 목록 검증은 GUI와 `equipment-validation.mjs`를 공유한다. 수리 계약에는 견적의 장비 개체 버전을 보내며, 다른 종류의 견적으로 계약하지 않는다. 견적에서 계약 후 취소 불가를 안내한다. 응답 유실 시 공용 `retry`가 원래 요청을 보존한다.

### 텍스트 장비 장착·해제

`equipment list [다음커서]`는 개체 ID·슬롯·내구도·장착/예약 상태와 현재 장착 슬롯을 표시한다. `equipment equip 개체ID`로 해당 페이지에서 확인한 미예약 장비를 장착하고, `equipment unequip 슬롯`으로 해제한다. 플레이어·세션·상태 버전이 바뀌면 목록을 다시 조회한다. 전투·조우 중 변경은 차단하며 슬롯 적합성과 장착 가능 조건은 서버가 최종 검사한다.

장착은 조회한 개체 버전, 해제는 개체 ID/버전 null을 기존 `/v1/game/equipment/loadout`에 보낸다. 상태를 포함한 응답은 `ok`, 요청 ID, 플레이어와 세대, `version = expectedVersion + 1`, 상태 내부 버전과 커서의 일치를 확인한다. 이전 형식의 영수증은 슬롯·선택 개체·변경 여부와 버전을 대조한다. 두 경우 모두 확정된 버전을 기준으로 최신 상태를 조회한다. 응답 유실은 같은 요청 ID로 재시도하며, 영수증 확인 후 상태 조회만 실패했으면 명령을 반복하지 않고 상태 조회만 재시도한다. 성공 후에는 `equipment list`로 목록을 갱신한다.

`equipment history 개체ID [이전버전]`은 해당 장비의 획득·장착·해제·수리 예약/완료·전투 마모 기록을 최신 버전부터 표시한다. UTC 시각·상태 버전·내구도 전후를 표시하고, `다음 이전버전`이 있으면 그 값을 다음 조회에 사용한다. GUI와 이력 응답 검증기를 공유한다. 텍스트는 현재 플레이어 소유 여부·요청한 이전버전 경계·다음 페이지 기준을 추가 확인하며, 조회 중 세션이나 상태가 바뀌면 응답을 표시하지 않는다. 빈 이력에서 과거 기록을 추정하지 않는다. 이력 조회는 장비 변경 명령이나 채널 채팅을 보내지 않는다.

`loans participation`은 `GET /v1/game/borrowed-party/participation`으로 편성된 대여의 전투 참가 예상 명단과 제외 사유를 조회한다. GUI와 동일한 응답 검증기를 사용하며 만료·다른 전투 참가·CP 조건·성장 기록 갱신 필요·회복 대기를 구분한다. 관측 시각을 표시하며 실제 참가 여부는 전투 시작 때 서버가 다시 검사한다. 조회 중 인증·플레이어·세대·공간 세대·플레이어 버전이 바뀌면 결과를 표시하지 않는다. 이 명령은 편성 변경이나 자동 전투 시작을 수행하지 않는다.

`loans remove 대여ID`는 필드에서 `POST /v1/game/borrowed-party/{대여ID}/remove`로 편성만 해제한다. 기존 대여 계약·복사본은 유지된다. UUID를 검증하며 전투·조우 중에는 전송하지 않는다. 요청 ID·기대 버전과 GUI 공용 영수증 검증을 사용하고, 응답 유실 시 자동 재시도 후 `retry`로 동일 본문을 복구한다. 결과 미확정 중에는 다른 편성 해제를 보낼 수 없다. 후보 조회·추가는 아래 명령을 사용한다.


`loans candidates 길드ID [다음커서]`는 현재 길드 입구에서 모집 후보를 조회한다. GUI와 같은 검증기로 유저·길드 기본 후보와 참가 상태를 읽는다. 기본 길드원은 무료 7일임을 표시한다. `loans add 길드ID 플레이어ID`는 가장 최근에 요청해 검증을 마친 페이지에서 참가 가능한 후보를 편성한다. 이전 응답이 늦게 도착해도 새 목록을 덮지 않는다. 페이지 이동 후에는 그 페이지의 후보만 선택할 수 있다. 인증·플레이어·세대·채널·지도·위치·버전이 바뀌면 목록을 다시 조회해야 한다. 서버가 시민권·CP·대여 정원·편성을 최종 확인하며, 응답 유실은 같은 요청으로 자동 재시도하고 이후 `retry`로 복구한다.

대여 편성의 추가·해제는 영수증의 요청 ID, 동작, 변경된 대여 ID, 최종 편성 목록과 완료 시각을 대조한다. 반환 상태는 현재 플레이어·로그인 세대·채널 세대와 일치해야 한다. 서버는 재확인 시 원래 영수증과 현재 상태를 반환하므로 플레이어 버전이 최초 요청보다 높으면 허용한다. 화면은 영수증 확인 이후 상태 조회만 재시도한다. 터미널에서는 미확정 요청의 ID와 본문을 그대로 사용한다.

`recruitment list`는 본인이 모집 후보로 등록된 도시·등록 시각을 조회한다. `recruitment register 길드ID`는 현지 길드 입구에서 등록하며 시민권 등 권한은 서버가 확인한다. `recruitment unregister 도시ID 길드ID`는 해당 도시의 모집만 해제하고 기존 대여를 유지하며 원격에서도 사용할 수 있다. GUI와 등록 응답 검증을 공유한다. API 계약에 따라 요청 ID 없이 등록 여부·기대 버전만 전송하며 동일 목표 상태의 재요청은 서버에서 변경하지 않는다. 성공 영수증 뒤 상태 조회가 실패하면 `retry`는 조회만 복구한다. 다른 작업에 의해 상태가 달라져 서버가 변경을 거절하면 새 버전으로 자동 실행하지 않는다.

채널 목록 조회 도중 인증 정보·플레이어·세대·공간 epoch·맵이 바뀌면 이전 응답을 표시하지 않고 재조회를 안내한다. 같은 맵에서 일반 상태 버전만 갱신된 경우에는 조회 결과를 표시한다. 조회 결과는 플레이어 상태를 변경하지 않는다.


### 과거 온라인 파티 기록 호환

현재 온라인 파티는 제공하지 않는다. `/v1/game/party/commands`의 CREATE·INVITE·ACCEPT는 `ONLINE_PARTY_UNAVAILABLE`(409)로 거절한다. 웹에서 신규 생성·초대·수락 진입은 제거했다. 기존 저장 기록의 LEAVE·KICK·DISBAND만 정리 호환으로 유지하며 텍스트의 `party list/leave/kick/disband`도 이 용도다. 길드의 모험가 대여·편성과는 별개다.

### 장비 중량 AP 미리보기

`GET /v1/game/equipment`는 현재 장착 구성의 `actionPoints`와 현재 페이지의 장착 후보별 `equipActionPoints`, 슬롯별 해제 결과 `unequipActionPoints`를 반환한다. 요약 필드는 `policyVersion`, `totalWeightG`, `baseMaxAp`, `penaltyAp`, `effectiveMaxAp`다. 클라이언트는 서버 계산값을 표시하고 장착 명령에 계산값을 보내지 않는다. 기본 최대 AP·최종 최대 AP는 기존 공개 정수 계약이다.

장착·해제 가능한 슬롯은 `main_hand`, `body`, `back`, `feet`, `tool`이다. 이전 응답과 이력의 `off_hand`는 읽기 전용으로 처리한다.

장비 메뉴와 `equipment list`에 현재 요약·장착/해제 후 최대 AP를 표시한다. 최대 AP 0에는 AP 비용 행동을 위해 장비를 가볍게 바꾸라는 안내를 제공한다. 미리보기 조회는 장비나 전투 AP를 변경하지 않는다. 예약 또는 파손으로 장착할 수 없는 후보에는 장착 미리보기가 없을 수 있다. 이전 API의 세 필드 전체 부재는 이전 목록으로 표시하되 일부 누락·잘못된 계산 응답은 거절한다.


### 정제 임무 기록과 무환불 취소

`missions list [조회위치]`는 본인의 저장된 정제 임무를 조회한다. 상태·임무 ID·목적 도시·전달 NPC·위탁 수량·결과 재료·등급·수량·담보·별도 정제비/시간·완료 보수를 표시한다. 다음 조회위치가 있으면 다음 페이지를 요청하고, 새로고침은 인수 없이 실행한다. 조회 중 플레이어·세션·상태 버전이 바뀌면 목록을 채택하지 않는다.

목록의 무환불 안내를 확인한 뒤 `missions cancel 임무ID`로 진행 중 임무를 취소한다. 담보와 보수는 지급되지 않고 위탁 물품은 자동 회수되지 않는다. 조우·전투 중 취소는 차단한다. 취소 API는 임무 ID로 멱등 처리하므로 본문에는 `expectedVersion`만 보내며, 응답 유실은 공용 `retry`로 같은 요청을 복구한다. 소유자·임무 ID·취소 상태·수락 시각·저장 견적을 검증한 후 반환 상태를 적용한다.

연결 범위는 기존 기록 조회·취소다. 새 임무 발생·수락·완료 명령은 제공하지 않는다.

의뢰 기록 메뉴의 `RefiningMissionPanel`은 같은 조회·취소 API를 사용한다. 결과 재료·등급·수량, 위탁 수량, 정제 시간·비용, 담보·보수를 표시하고 무환불 취소 확인을 받는다. 조회와 취소 응답은 `src/client/refining-mission-validation.mjs`로 검증하며 텍스트 클라이언트와 공유한다. 취소 영수증의 원래 견적 전체가 조회 기록과 일치해야 상태를 반영한다. 오래된 목록의 취소와 연속 클릭을 차단하고, 결과 불명 시 같은 임무 ID·버전으로만 재시도한다.

자동 검사는 `node scripts/run-regression.mjs tests/text-refining-missions.test.mjs tests/refining-missions-browser.test.mjs`로 실행한다. Chrome 검사에서는 실제 패널·언어팩을 사용하며 HTTP 응답은 테스트 대역이다. 신규 임무 수락·완료 UI는 이 변경에 포함하지 않는다. 기존 v1 API를 사용하므로 인프라·배포·운영 비용 변경은 없다.

정제 임무 목록 응답의 `destinations`는 해당 페이지의 임무 ID를 키로 정제 도시 번역명(`refiningCityNameTranslations`), 전달 도시 번역명(`receiverCityNameTranslations`), 전달 NPC 이름(`receiverName`)을 제공한다. 저장 견적과 분리된 현재 카탈로그 표시 정보다. 정제 도시와 전달 도시는 서로 다를 수 있다. 직전 v1 응답에 이 필드가 없으면 목적지 표시만 생략하며, 필드가 있으면 페이지 ID 집합과 두 언어 이름을 검증한다. 취소 확인창에는 선택한 임무의 결과 재료·목적지·수락 시각을 표시한다.

실제 서버 연결용 정제 임무 검사 번들은 `node scripts/build-backend-acceptance.mjs refining-mission /tmp/slime-refining-mission-live-browser.js`로 생성한다. 백엔드 전용 검사에 `SLIME_MISSION_BROWSER_BUNDLE`로 전달하며 소스 저장소를 런타임에 가져오지 않는다. 실제 Client·패널·API를 사용하고 최초 취소 성공 응답만 브라우저에서 유실시켜 동일 요청의 영수증·단일 버전 증가·무환불·재고 보존을 검사한다. `/test-context`·`/test-result` 등은 검사 서버 전용이며 제품 API가 아니다. 전체 App·신규 수락·운영 배포 검증과 구분한다.

장비 생산 레벨은 장비 목록의 선택적 `itemLevel`(1 또는 2)·`performanceVersion`(양의 정수) 쌍으로 표시한다. 둘 다 없는 기존 장비에는 레벨을 추정하지 않는다. 가방·장착 화면·텍스트 장비 목록은 서버가 제공한 레벨을 이름과 함께 표시한다. 공방 견적·계약의 선택적 `productionResult`도 검증하여 레벨을 표시한다.

혼합 등급 견적은 `POST /v1/game/workshops/{facilityId}/production-quote`에 `{targetId, materialInputs:[{materialId,quantity}]}`를 전송한다. 계약 생성의 기존 본문에 같은 `materialInputs`를 포함하고 반환된 quoteToken을 사용한다. 재시도는 최초 입력을 유지한다. 기존 GET 견적과 입력 생략 계약 생성은 유지한다. 서버가 소재 종류·총수량·품질·레벨·비용을 결정하며 클라이언트 레벨/성능 지정은 허용하지 않는다. 이번 UI는 레벨 표시까지 연결했으며 혼합 재료 선택 조작은 후속이다.

공방 제작 카탈로그는 선택적 `materialSelection`에 `requiredQuantity`, `defaultMaterialId`, `choices`를 제공한다. 각 선택지는 materialId·grade·nameTranslations·ownedQuantity이며 상인 내부 평가가치는 포함하지 않는다. 새 공방 GUI는 이 원본으로 등급별 수량을 입력받고 총수량이 맞을 때 혼합 견적 API를 호출한다. 재료 변경은 견적을 무효화하고 결과 불명 상태에서는 입력을 잠근다. 복구 영수증도 최초 요청의 소재 ID·수량과 일치해야 성공으로 처리한다. 이전 서버의 카탈로그에 선택 정보가 없으면 기존 지정 재료 견적 경로를 유지한다.

`node scripts/run-regression.mjs tests/workshop.test.mjs tests/text-workshop.test.mjs tests/production-selection-browser.test.mjs`는 계약 검증과 한국어·영어 실제 패널의 수량 합계 차단·혼합 선택·레벨 표시·동일 요청 재시도를 검사한다. 브라우저 검사의 HTTP 경계는 대역이며 실제 API 연결 검증과 구분한다.

텍스트 혼합 제작: `workshop craft quote 시설ID 품목ID 재료ID=수량 [재료ID=수량 ...]`. 예: `workshop craft quote iseulon-workshop leather-vest tanned-leather-low=2 tanned-leather-medium=2`. 견적을 확인한 뒤 `workshop craft create iseulon-workshop`로 확정한다. `catalog`는 등록 재료 ID·보유량·필요 총수량을 표시한다. 혼합 인자를 생략하면 기존 지정 재료 경로를 유지한다.

실제 혼합 제작 GUI 검사용 번들은 `node scripts/build-backend-acceptance.mjs production /tmp/slime-production-live-browser.js`로 생성한다. 백엔드 자동화 검사에 `SLIME_PRODUCTION_BROWSER_BUNDLE`로 절대 경로를 전달하고 `tests/test_production_live_browser.py`를 실행한다. 실제 Client·공방·장비 패널과 API를 연결하며 첫 제작 성공 응답 유실 후 저장 영수증 복구, 재료·비용 단일 차감, 수령 후 한국어·영어 레벨 표시를 확인한다. 시민권·재료는 테스트 플레이어에 준비하며 제작 대기는 테스트 전용 경로로 완료시킨다. 전용 `slime_test` DB에서만 실행하며 전체 App·재료 획득·실제 대기 시간·시각 배치 검증은 포함하지 않는다. 검사 번들은 명시적으로 전달하는 산출물이며 다른 저장소 소스는 런타임 의존성이 아니다.

생산 소모품 가방 항목은 `id: production-batch:<batchId>`와 `batchId`·`definitionId`·`itemLevel`(1/2)·`performanceVersion`을 함께 제공한다. 구형 품목별 항목과 ID를 분리하며 GUI·텍스트는 저장된 레벨을 이름 뒤에 표시한다. 배치 수량은 가방 무게 합계에 포함된다. 내부 원료 출처·품질·평가가치는 공개하지 않는다. 회복 배치는 고정 회복량의 `useAction`을 제공한다. 기존 `/v1/game/consumables/use`에 가방 항목 ID(`production-batch:<batchId>`)를 그대로 전달하며 텍스트는 `use-item production-batch:<batchId>`를 사용한다. 표식 배치도 같은 경로로 사용하며 `PLACE_MARKER`의 저장된 유지 시간을 적용한다. 응급처치 배치 사용은 별도 연결 전이다. 검증: `node scripts/run-regression.mjs tests/bag.test.mjs tests/bag-panel-session.test.mjs`.

`POST /v1/game/skills/first-aid`는 선택적 `batchId`로 생산 붕대를 지정할 수 있다. 가방 항목의 `batchId`를 전달하며 `production-batch:` 접두사가 붙은 항목 ID와 구분한다. 생략하면 기존 붕대 총수량을 소비하며 구형 명령 영수증 해시를 유지한다. 선택 배치가 없거나 붕대가 아니면 다른 재고를 대신 소비하지 않는다. 저장된 `first_aid_bonus_hp`를 기존 응급처치 회복량에 더하고 스킬·필드·안전지대·HP 조건을 유지한다. GUI는 구형 붕대 버튼과 생산 배치별 레벨·보유량 버튼을 분리한다. 생산 배치 버튼은 해당 batchId만 전송하며 소진되면 표시하지 않는다. 텍스트 명령은 `first-aid [배치ID]`이며 요청 재시도 시 선택 배치를 유지한다.

회복 소모품 제작 견적·계약에도 `productionResult`가 있을 수 있다. `usage: consumable`과 고정 `restoration_hp_value`를 검증하고 기존 품목명 뒤에 생산 레벨을 표시한다. 결과가 없는 구형 계약은 계속 허용한다. 서버가 생산 결과를 제공하기 전에 이 응답을 지원하는 클라이언트를 적용해야 한다. 검증: `node scripts/run-regression.mjs tests/workshop.test.mjs tests/text-workshop.test.mjs tests/bag.test.mjs`.

선택 재료 소모품 견적은 기존 `POST /v1/game/workshops/{facility}/production-quote`에 `kind: consumable`, `quantity`, `targetId`, `materialInputs`를 전달한다. 재료 수량은 주문 전체분이다. 기존 장비 요청은 kind 생략 시 craft·quantity 1로 유지된다. 생성 계약에도 동일한 kind·quantity·materialInputs·quoteToken을 전달해야 한다. 재료 목록 순서는 정규화하지만 동일 요청 ID의 수량·재료 구성 변경은 거절한다. 소모품 재료 선택은 GUI 슬롯 입력과 텍스트 명령에서 지원한다.

소모품 카탈로그의 선택 가능한 품목은 `materialSlots`를 제공한다. 각 슬롯은 `slotId`와 장비 `materialSelection`과 같은 `requiredQuantity`·`defaultMaterialId`·`choices` 구조를 가진다. 필요량은 제품 한 개 기준이며 주문량을 곱해 각 슬롯을 충족해야 한다. 동일 품목의 슬롯 사이에 선택 재료 ID가 중복되거나 빈 슬롯 목록이면 응답을 거절한다. 서버가 제공하지 않은 등급을 생성하지 않는다. GUI는 각 슬롯을 별도 입력란으로 표시하고 주문량을 곱한 슬롯별 합계를 검증한다. 주문량·선택 변경 시 기존 견적을 폐기하며 확인한 견적의 선택 재료와 수량을 그대로 계약에 보낸다. 텍스트는 `workshop consumable quote 시설ID 품목ID 주문수량 [재료ID=총수량 ...]`으로 선택한다. 재료 목록 생략은 기존 지정 재료 견적을 사용하고, catalog는 각 슬롯의 개당 필요량·허용 ID·보유량을 안내한다.

실제 생산 브라우저 번들은 장비 검사 뒤 소모품 공방의 슬롯 선택·견적·생성·수령과 `BagPanel`의 레벨 표시·회복 사용까지 검사한다. 전용 `/test-complete-consumable`은 시험 플레이어의 미수령 소모품 계약 완료 시각만 조정하며 제품 API가 아니다. 실제 사용 버튼은 기존 Client의 소모품 사용 명령을 실행한다. 서버 검사는 최종 비용·계약 수·회복 HP·소진 배치 제거를 확인한다.

표식 소모품의 생산 결과도 지원한다. 정의 효과가 `place_route_marker` 또는 `place_light_marker`일 때 `performance.effect_duration_seconds`의 양수 정수 하나를 검증한다. 회복 소모품에는 `restoration_hp_value`만 허용해 효과 종류와 맞지 않는 성능 응답을 거절한다.

텍스트 응급처치는 `first-aid <batchId>`와 `first-aid production-batch:<batchId>`를 모두 허용한다. 후자는 가방에 표시된 항목 ID를 그대로 복사하는 형식이며 API에는 접두사를 제거한 batchId만 보낸다. 생산 붕대 가방 항목은 해당 응급처치 명령을 안내한다. 빈 ID·중복 접두사·잘못된 문자는 전송 전에 거절하며 붕대를 일반 회복 use-item으로 안내하지 않는다.

생산 중간재 가방 응답도 `kind: material`과 `production-batch:<batchId>` 식별자, `definitionId`·`itemLevel`·`performanceVersion`을 사용한다. GUI·텍스트 가방은 같은 검증기로 레벨을 표시하며 중간재에 `useAction`이 붙으면 거절한다. 품질 분수·원료 출처·평가가치는 가방 공개 데이터에 포함하지 않는다. 서버 가방 투영이 연결되어 `/v1/game/equipment`의 `bag.items`에서도 같은 형식을 제공한다. 중간재 공방 메뉴·생성·수령은 아래 material 명령으로 연결한다. 검증: `node scripts/run-regression.mjs tests/bag.test.mjs`.

공방 공통 응답 검증기의 읽기 종류 `WorkshopReadKind`는 `material`을 포함한다. `parseWorkshopQuote(response, 'material', selection)`는 주문 수량과 입력 선택의 일치, `usage: material`, 품질 분수에 따른 레벨, 양의 정수 `material_strength_percent` 하나로 구성된 고정 성능을 검사한다. 중간재는 `productionResult` 누락을 허용하지 않는다. `parseWorkshopContracts(response, 'material')`도 같은 검증을 사용하며 과거 계약의 저장 성능 버전을 현재 표로 바꾸지 않는다. 명령 종류 `WorkshopContractKind`도 material을 지원하며 GUI·텍스트 명령에서 같은 응답 검증기를 사용한다.

중간재 서버 명령 API는 기존 공방 경로의 `kind: material`을 사용한다. `POST /v1/game/workshops/{facilityId}/contracts`에 `targetId`·`quantity`·선택 견적과 같은 `materialInputs`·`quoteToken`·`expectedVersion`·`requestId`를 전달한다. 수령은 `POST /v1/game/workshops/{facilityId}/contracts/{contractId}/claim`에 `{kind: 'material', expectedVersion}`를 보낸다. 생성 재시도는 최초 요청 ID와 입력을 유지한다. 새 계약에는 유효한 현지 시민권이 필요하며 기존 계약은 만료 후에도 계약한 공방에서 수령한다. GUI 공방의 중간재 제작 메뉴에서 슬롯별 재료와 주문량을 선택하고 견적·생성·계약 목록·수령을 실행한다. 텍스트는 `workshop material catalog 시설ID`, `workshop material quote 시설ID 품목ID 주문수량 [재료ID=총수량 ...]`, `workshop material create 시설ID`, `workshop material contracts 시설ID`, `workshop material claim 시설ID 계약ID`를 사용한다. GUI의 응답 유실 복구는 원래 요청의 종류·품목·수량·재료가 원장과 일치할 때만 성공으로 처리한다.


장비 카탈로그의 `batchSlots`는 중간재 품목·필요량·한영 이름과 보유 배치의 `batchId`·`ownedQuantity`·`itemLevel`을 제공한다. `materialSlots`는 정제 재료 선택이다. GUI는 배치별 수량을 직접 선택하며 슬롯 합계와 보유량을 검증한다. 빈 배치 목록도 유효한 미보유 상태이며 임의 배치를 만들거나 부족분을 구매하지 않는다.

배치 사용 장비의 `production-quote` 및 계약 생성 본문에는 동일한 `batchInputs: [{batchId, quantity}]`를 전달한다. 견적의 `requestedBatches`와 원장 복구의 `batches`가 원래 선택과 다르면 클라이언트는 성공으로 처리하지 않는다. 텍스트 명령은 `workshop craft quote 시설ID 품목ID 재료ID=수량 [batch:배치ID=수량 ...]`이며 카탈로그가 제공한 정제 재료와 배치를 함께 지정한다. 견적 확인 후 기존 `workshop craft create 시설ID`로 확정한다.


### 직물 소모품 배치 제작

배치 레시피가 등록된 소모품도 `batchSlots`와 `batchInputs`를 사용한다. `POST /v1/game/workshops/{facilityId}/production-quote`에 `kind: consumable`, `targetId`, `quantity`, `materialInputs`, `batchInputs`를 전달하고 계약 생성에도 같은 선택을 유지한다. 일반 재료·배치의 수량은 모두 주문 전체분이며 카탈로그의 `requiredQuantity`는 개당 수량이다. 선택 없는 옛 GET 견적은 배치가 필수인 새 계약에서 실패한다.

`materialSlots[].source: inventory_material`은 보유량만 사용할 수 있는 일반 재료다. 이 슬롯의 `choices[].grade`는 `null`이며 등급을 추정하지 않는다. GUI와 텍스트 카탈로그는 보유 재료만 사용할 수 있음을 안내한다. GUI는 입력 상한에 보유량을 반영하고 부족 시 주문량 축소 또는 재료 확보를 안내한다. 오류는 해당 슬롯에만 표시하며 일반 재료 보유량과 배치별 보유량, 슬롯 합계에 주문량을 곱한 값을 검증한다. 기존 등급별 정제 재료 슬롯의 계약은 유지한다.

텍스트 예: `consumables quote iseulon-workshop clean-bandage 2 clean-water=2 batch:배치ID=2`. 이어서 `consumables create iseulon-workshop`으로 확정한다. 견적의 `requestedBatches`와 복구 영수증의 `batches`를 원래 요청과 대조한다. 붕대의 `productionResult.performance.first_aid_bonus_hp`는 0 이상의 정수로 검증하며 `first_aid_reagent` 효과에서만 허용한다. 기존 생산 결과가 없는 계약도 읽을 수 있다.

이 응답을 지원하는 클라이언트를 서버의 신규 레시피 전환보다 먼저 적용한다. 롤백 때도 이미 저장된 생산 배치·계약 응답을 읽는 지원은 유지한다. 실제 GUI 검증은 기존 `production-live-browser.tsx`에서 두 소모품의 주문량별 입력·견적·제작·수령을 확인한다.

### 개인 메시지 HTTP API

개인 메시지는 게임 상태 응답·맵 채팅과 분리된 `/v1/direct-messages` 경로를 사용한다. Bearer 인증과 유효한 플레이어 세션이 필요하며 정상 응답은 `Cache-Control: no-store`다.

- `GET /request-id`: 서버가 만든 UUIDv7 `requestId`, `playerId`, `firstSendBefore`, `expiresAt` 반환. 새 발송은 `firstSendBefore` 전에 시작한다. 확정 여부가 불명확한 경우 새 ID로 자동 재발송하지 않고 원래 ID·상대·본문을 유지한다.
- `POST /messages`: `{requestId, recipientId, text}`. 성공은 `{messageId, sentAt}`이며 서버 저장 완료를 뜻한다. 동일 입력 재시도는 같은 영수증이다. 본문이 보관에서 제거된 뒤에도 영수증만 반환하고 본문을 복원하지 않는다. `messageId`는 문자열로 다뤄 정밀도 손실을 피한다.
- `GET /conversations?before=순번`: `{serverTime, entries:[{playerId,name,latestMessageId,sentAt}], nextCursor}`. 최신 대화부터 최대 50개. 본문 미리보기는 제공하지 않는다.
- `GET /conversations/{상대ID}/messages?before=순번`: `{serverTime,peer:{playerId,name},blocked,entries:[{messageId,senderId,recipientId,text,sentAt,expiresAt}],nextCursor}`. 최신 50개를 페이지 안에서는 오래된 순서로 반환한다. `nextCursor`는 더 오래된 페이지 조회용이다. `blocked`는 본인이 상대를 차단했는지이며 상대의 차단 목록은 노출하지 않는다.
- `PUT /blocks/{상대ID}`: `{blocked:true|false}`. `{playerId,blocked}` 반환. 같은 값을 재전송해도 동일한 상태다.
- `GET /blocks?after=플레이어ID`: 본인의 차단 목록 `{entries:[{playerId,name}],nextCursor}`, 최대 50개.
- `GET /notifications`: `{serverTime,count,latestMessageId}`. 유효한 미확인 수신 메시지만 센다. 본문은 포함하지 않는다.
- `POST /acknowledgements`: `{messageIds:[문자열순번]}` 최대 100개. 실제로 확인 처리한 본인 수신 메시지의 `{messageIds}`를 반환한다. 타인의 수신 메시지·만료·폐기된 메시지는 갱신하거나 복원하지 않는다. 이 처리는 상대에게 읽음 표시를 보내는 계약이 아니다.

본문은 일반 텍스트로 렌더링하고 브라우저 영구 저장소에 보관하지 않는다. 상대 변경 시 초안을 다른 상대에게 자동 전송하지 않는다. 만료 시각에 도달한 본문은 화면에서도 제거한다. 자동 알림 조회만으로 활동 기한을 연장하지 않는다. 웹 헤더의 편지 버튼으로 목록·플레이어 ID/현재 맵 상대 선택·발송·차단/해제를 이용한다. 상대별 초안을 분리하며 미확정 발송은 같은 ID·상대·본문으로 재확인한다. 본문은 `expiresAt`과 서버 시각 기준으로 제거하고 로그아웃·세션 교체 시 개인 상태를 해제한다. 알림은 30초 간격으로 조회하며 열린 최신 대화도 같은 주기에서 갱신한다. 이전 메시지 페이지·수동 작업 중에는 자동 조회를 멈추며 상대 선택·작성 초안을 유지한다. 상대 변경·닫기 후 도착한 이전 자동 조회는 폐기한다. 최신 대화 조회 버튼으로 즉시 갱신하거나 이전 페이지에서 돌아올 수 있다.

텍스트 명령은 `dm list [커서]`, `dm read 플레이어ID [이전커서]`, `dm send 플레이어ID 메시지`, `dm retry`, `dm notice`, `dm block 플레이어ID`, `dm unblock 플레이어ID`, `dm blocks [커서]`다. 개인 메시지의 결과 불명 복구는 게임 명령의 `retry`와 구분되는 `dm retry`를 사용한다. 터미널 명령 이력을 저장하지 않으며 개인 대화 화면은 가장 이른 표시 기한·다음 입력·종료 때 지운다. 터미널 제어 문자를 본문 명령으로 실행하지 않는다.

회귀는 기존 `tests/text-client.test.mjs`와 `tests/parcel-notice-browser.test.mjs`로 실행한다. 후자는 소포 알림과 개인 메시지 fixture를 같은 Chrome 실행기로 검증한다. 새 독립 검사 실행기는 추가하지 않았다. 실제 HTTP 여정용 텍스트 번들은 기존 `node scripts/build-backend-acceptance.mjs`에서 생성한다.

소포의 정식 경로는 `GET /v2/accounts/me/parcels?includeNames=true&after=...`, `POST /v2/accounts/me/parcels/{parcelId}/claim`와 `GET /v2/accounts/me/parcels/notice`다. 기존 목록·영수증 계약과 원본 소포 ID·기한·첨부물을 유지한다. 새 수령 영수증의 `storage`는 `ACCOUNT`이며 `facilityId: account-storage`는 기존 문자열 계약을 유지하는 출처 표식으로 실제 길드 ID가 아니다. 과거 길드 영수증의 값은 그대로 반환한다. 이전 `/v1/game/guilds/{facilityId}/parcels` 주소도 위치 검사 없이 같은 계정 보관함 처리에 연결한다. 서버를 먼저 적용한 뒤 새 클라이언트를 적용한다.

## 시즌·랜덤 의뢰 클라이언트

일일·주간 등 주기적 이벤트는 오픈월드 전용이다. `me.playMode`가 `WORLD_STORY`이고 `me.worldSeries.serviceStatus`가 `OPEN`일 때만 기간 의뢰를 표시한다. 다른 모드의 조회·수령·납품 요청은 403으로 거절한다.

`npc timed NPC_ID [다음 위치]`는 현장 NPC의 기간 의뢰를 조회한다. 표시된 기간별 의뢰 ID로 `quest accept NPC_ID 의뢰ID` 또는 `quest complete NPC_ID 의뢰ID`를 실행한다. 동일 콘텐츠라도 날짜·시즌이 다르면 ID가 다르므로 원래 표시한 ID를 유지한다. `journal timed [다음 위치]`는 수령·완료·만료 기록을 조회한다. 결과 불명 시 NPC 대화나 기록을 다시 확인하고 새 명령을 자동 전송하지 않는다.

웹은 기존 NPC 대화 안의 시즌·랜덤 의뢰와 개인 의뢰 기록을 사용한다. 수령·전달 마감을 표시하고 전달 전에 차감 재료를 확인한다. 명령 응답의 기간 ID·재료·보상·세션·완료 상태를 공통 검증기로 확인한 뒤 상태를 반영한다.

서버 경로는 `GET /v1/game/npcs/{npcId}/timed-events`, `GET /v1/game/timed-events`, `POST /v1/game/timed-events/{offerId}/{accept|complete}`다. 목록은 `language=ko|en`, `offset`과 응답의 `nextOffset`을 사용한다. 명령은 `{npcId, expectedVersion}`을 보내며 의뢰 ID는 URL 인코딩한다. 기존 메인 의뢰 API는 유지한다. 새 서버를 먼저 적용해야 한다.


계정 기능의 실제 브라우저 수용 번들은 기존 `parcel` 대상을 사용한다. `tests/fixtures/parcel-live-browser.tsx`는 `/test-context`의 `tokens`·`recipientTokens`·`locale`·`expectedMaterialName`을 받아 소포 수령 뒤 서로 다른 두 인증 클라이언트의 개인 메시지 발송·응답 유실 재시도·수신·차단을 확인한다. `node scripts/build-backend-acceptance.mjs parcel <출력.js>`로 생성하고 서버 검사에는 `SLIME_PARCEL_BROWSER_BUNDLE`로 전달한다. 테스트 계정 토큰은 실행 중에만 제공하며 번들·로그·저장소에 넣지 않는다.

### 자동전투와 등록 패턴 명령

`auto on` / `auto off`는 현재 전투의 본인 자동전투를 전환한다. 기존 전투 명령 API에 `action.type: AUTO_PLAY`, `enabled: boolean`, 현재 전투 ID·턴을 보낸다. 자동 상태에서는 수동 행동 전에 `auto off`를 실행한다. 전투 상태 출력에서 본인의 자동 여부를 확인할 수 있다.

`pattern show`는 `GET /v2/players/me/automatic-pattern`으로 등록 패턴을 조회한다. `pattern set JSON`과 `pattern clear`는 같은 경로에 POST하며 플레이어 버전·요청 ID와 각각 패턴 객체 또는 null을 보낸다. API를 지원하는 백엔드를 먼저 배포한다. 예시:

```text
pattern set {"version":1,"rules":[{"condition":"ALWAYS","action":"ATTACK"},{"condition":"ALWAYS","action":"APPROACH"},{"condition":"ALWAYS","action":"END_TURN"}]}
pattern show
pattern clear
```

규칙은 최대 10개이며 마지막 규칙은 `ALWAYS`/`END_TURN`이다. 조건은 `ALWAYS`, `SELF_HP`, `ALLY_HP`이며 HP 조건에는 정수 `hpPercent`(1~100)를 지정한다. 행동은 `ATTACK`, `APPROACH`, `END_TURN`, `SKILL`이고 `SKILL`에만 `actionId`를 지정한다. 등록 가능한 액션·필드·버전과 실행 조건은 서버가 검증한다. 저장 결과는 기존 명령 재시도 절차를 따르며, 결과 불명 상태에서는 `retry`로 확정한다.

### 경비센터 표시 에셋

필드 `map.guardCenters`의 `cityId`로 `slime-assets/assets/ui/guard-centers.yaml`의 외형을 선택합니다. 스프라이트와 UI 잠금 목록으로 원본 해시를 검증하며, 워크플로도 같은 설정을 읽습니다. 이미지는 기존 발급 좌표 옆에 표시하며 발급 위치·통행·도시 입장 API 계약은 변경하지 않습니다.

## 로컬 개발자 재산 명령

GUI와 텍스트 클라이언트는 [조정 영수증 검사](src/client/developer-adjustment.mjs)에서 계정·플레이어·요청 ID, 수량과 잔액 변화, 버전, 품목별 식별자를 대조한다. 생산 배치의 최상위 `batchId`와 `batch.batchId`가 다르면 두 클라이언트 모두 거절한다. 텍스트 클라이언트는 호환성을 위해 안쪽 ID가 생략된 기존 응답도 받는다.

개발자 테이블에 활성 등록된 로컬 계정으로 로그인하고 필드에 입장한 뒤 사용한다. 서버가 권한을 검사하며 대상 계정 지정은 지원하지 않는다.

```text
dev status
dev inventory
dev items
dev item add material protein-jelly 10
dev item remove material protein-jelly 2
dev item add skill_card monster-dissection-card 1
dev item add equipment iron-longsword 1
dev item remove equipment <개체ID>
dev permit issuers
dev permit add <도시ID> <경비센터ID>
dev permit remove <증서ID>
dev batch recipes
dev batch add leather-cord 2 3
dev batch remove <배치ID> 1
dev history
dev add cp 10
dev remove sp 1
dev add p 100
retry
```

수량은 1~1,000,000,000 정수다. 삭제는 보유량 이내만 가능하다. 응답이 유실되면 기존 공용 `retry`로 동일 요청을 확인한다. 영수증을 받은 뒤 최신 게임 상태를 다시 조회하며 조회만 실패한 경우 재산 변경을 다시 요청하지 않는다. 메뉴의 개발자 도구에서 같은 포인트 조정과 이력 조회를 사용할 수 있다. `dev items`는 등록 품목의 분류·ID·이름과 조정 지원 여부를 조회한다. `material`, `collection`, `refined_material`, `consumable`은 `dev item add|remove 분류 품목ID 수량`으로 조정한다. 빈 지원 목록은 조정 미지원으로 표시한다. 메뉴의 아이템 조정에서 품목 검색·선택·보유량 확인 후 같은 API를 사용한다. 전량 회수하면 재고 항목을 제거하고 변경 이력은 보존한다. 스킬카드는 `skill_card` 분류와 수량 1로 지급·회수한다. 계정 보관함에 developer 출처로 보관하며 자동 습득하지 않는다. 이미 보관·습득한 카드는 추가 지급할 수 없고 사용 시 기존 문해 조건을 따른다. 장비는 한 번에 1개 지급한다. `dev inventory`에서 활성 개체 ID·버전·회수 가능 여부를 확인하고 개체 ID로 회수한다. 메뉴에서도 보유 개체를 선택할 수 있으며 장착·수리 중인 장비는 먼저 해제·수령해야 한다. 회수해도 원본과 이력은 보존된다. 여행자증명서는 `dev permit issuers`에서 도시·발급처를 확인하고 전용 `dev permit` 명령으로 지급·회수한다. 증서 개체 ID는 `dev inventory`에서 확인한다. 메뉴의 여행자증명서 품목에서 지급할 도시·경비센터를 선택하거나, 도시·만료일·개체 ID로 보유 증서를 구분해 회수할 수 있다. `dev batch recipes`에서 지원 품목·레벨을 조회하고 `dev batch add 품목ID 레벨 수량`으로 지급한다. `dev inventory`에서 배치 ID를 확인한 뒤 `dev batch remove 배치ID 수량`으로 일부 또는 전량 회수한다. 개발자 지급 출처는 일반 제작 계약과 구분한다. 메뉴에서도 생산 레벨과 소유 배치를 선택할 수 있다. 코스튬 구현은 보류 중이다.

개발자 메뉴의 생산 배치 품목은 카탈로그의 `productionRecipes`에서 읽는다. 지급은 등록 레벨·수량을 선택하며, 회수는 보유 배치의 레벨·수량·ID를 확인해 일부 또는 전량을 지정한다. 변경 결과는 기존 조정 이력에서 배치 ID와 함께 확인한다.

### 파티 후보와 대여 원본

후보 목록의 `nextCursor`는 다음 페이지가 있을 때 마지막 유저 후보 ID입니다. 길드 NPC는 페이지 경계에서 제외합니다. 편성 추가 요청의 `expectedVersion`은 후보를 조회한 버전과 일치해야 합니다. 플레이어 상태가 바뀌면 목록을 다시 조회합니다.

길드의 `entries`는 등록 플레이어(`source=USER`), `guildEntries`는 계정이 없는 길드 NPC(`source=GUILD`)다. 기존 편성 요청의 `playerId`에는 선택한 후보 ID를 보낸다. `guild:novice`는 길드 NPC 전용 값이다. 대여 목록에서는 `sourceKind`와 `sourcePlayerId`로 원본을 구분하고 편성 해제에는 대여 계약 ID를 사용한다. 이름이나 외형으로 소유자를 추정하지 않는다.

### 관전 종료와 공개 연출

관전 중에는 `spectating.actionCount`를 다음 기록의 시작 번호로 쓴다. 정산이 마지막 공격과 함께 도착하면 `me.spectatorResult.finalActions`에서 같은 전투의 미수신 공격·스킬을 이어 받는다. 서버는 마지막 50개 기록 중 공개 연출이 있는 항목의 원래 순번, 턴, 행동 종류, 공개 유닛 인덱스, 동작과 타격 시각·판정만 보낸다. 피해량, HP, 내부 유닛 ID는 포함하지 않는다.

연출 중 상단에는 재생 중인 턴과 행동자를 표시하고, 대기열이 비면 실시간 차례 또는 승패를 표시한다. 종료 후 새로 접속한 경우와 연출을 끈 경우에는 결과를 바로 표시한다. 이전 서버에서 종료 연출 목록을 생략하면 이미 받은 연출만 마친다.
