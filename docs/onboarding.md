# 프런트엔드 코드 안내

문서 버전 main

[설치와 모드 선택](../README.md#실행-모드-선택)을 마친 뒤 [진입점](../src/main.tsx)에서 현재 모드를 확인한다. 화면이 비슷해도 공개 샘플과 기본 게임은 다른 API를 사용한다.

| 바꿀 동작 | 먼저 읽을 코드 | 다음에 확인할 경계 |
|---|---|---|
| 공개 샘플 로그인·이동·탐사 | [CommunityWorld](../src/ui/CommunityWorld.tsx) | 월드 리비전과 탐사 접수 ID, worker 정산 뒤 잔액 |
| 기본 게임 로그인·재접속 | [Client](../src/client/api.ts) | 세션 교체 전후 응답과 소켓이 같은 플레이어에 속하는지 확인 |
| 화면 전환과 이동 | [App](../src/ui/App.tsx) | [화면 전환 판단](../src/ui/playerStateTransition.ts), [경로 선택](../src/ui/fieldNavigation.ts), [한 칸 이동 전제](../src/ui/fieldStep.ts), [연결 복구](../src/ui/fieldTravel.ts) |
| 전투 명령 | [BattlePanel](../src/ui/BattlePanel.tsx) | [행동 후보](../src/client/battleAttacks.ts) → [확정 판단](../src/ui/battleSelection.ts) → [요청 본문](../src/client/battleCommand.ts) |
| 맵·개체 표시 | [렌더러 생성](../src/game/createGame.ts) → [MainScene](../src/game/scenes/MainScene.ts) | 텍스처 준비, 개체 재사용, 장면 종료와 재진입 |
| 터미널 명령 | [텍스트 클라이언트](../scripts/text-client-core.mjs) | [API 안내](../CLIENT_API.md)의 명령과 영수증 |

## 처음 변경할 때

1. 클릭이나 입력에서 요청 본문을 따라가며 서버가 결정하는 값과 화면에서만 쓰는 선택 상태를 구분한다. 참가자의 전투 화면은 서버가 제공한 후보와 예상치를 사용한다.
2. 명령이 거절된 경우와 접수 뒤 응답이 끊긴 경우를 따로 확인한다. 후자에서는 명령을 새로 만들기 전에 기존 요청과 결과를 확인한다.
3. 화면을 떠난 뒤 이전 응답이 도착하는 경우를 확인한다. 타이머·연결·렌더링 자원을 만든 코드와 정리하는 코드를 함께 읽는다.
4. 변경한 동작에 맞는 [선별 검사](validation.md#자동-회귀검사)를 실행한다. 예를 들어 경로 선택은 `tests/field-navigation.test.mjs`, 렌더러 해제는 `tests/world-renderer-lifecycle.test.mjs`로 확인한다.

## 오류를 따라가는 순서

- **공개 월드 탐사**  접수 응답이 유실되면 최초 요청 ID와 리비전을 함께 재사용한다. 접수 자체가 409로 거절되면 최신 월드를 읽은 뒤 새 요청을 만든다. 접수 뒤 월드 조회만 실패한 경우는 원래 요청을 유지한다. [탐사 회귀 검사](../tests/community-exploration.test.mjs)에서 두 상황을 비교한다.
- **기본 게임 요청**  [공용 경로와 상태](../src/client/gameContract.ts)와 [이동 계약](../src/client/travelContract.ts)을 먼저 확인한다. [Client](../src/client/api.ts)의 `request`는 개발 프록시 재시도를, `command`는 명령 ID 보존과 최신 상태 확인을 담당한다. 세션이 바뀌면 이전 응답을 반영하지 않는다.
- **렌더러**  [App](../src/ui/App.tsx)의 `initializeWorldRenderer`부터 읽는다. 초기화 실패와 화면 이탈은 `releaseWorldRenderer`에서 정리한다. [MainScene](../src/game/scenes/MainScene.ts)의 `queueBattleActors`와 `queueFieldActors`는 `SceneActorInput`을 만들고 `drawSceneActor`는 화면에 필요한 객체를 그린다.
- **화면별 응답**  [스토리](../src/ui/StoryProloguePanel.tsx)의 구버전 응답, [가방](../src/ui/BagPanel.tsx)의 페이지 버전, [공방](../src/ui/WorkshopPanel.tsx)의 수리 후보와 세션, [개발 도구](../src/ui/DeveloperToolsPanel.tsx)의 권한과 카탈로그를 각각 확인한다.
- **텍스트 명령**  [TextClient](../scripts/text-client-core.mjs)의 `canReadWhilePending`에서 미확정 명령과 함께 허용할 조회를 정한다. `retry`는 보관한 요청을 재사용한다. 직접 메시지는 별도 처리기로 전달한다.

다음 명령은 서버나 브라우저 없이 탐사, 화면 전환, 전투 선택과 전송값을 확인한다.

```sh
node scripts/run-regression.mjs --with-checks tests/community-exploration.test.mjs tests/player-state-transition.test.mjs tests/battle-selection.test.mjs tests/battle-command.test.mjs
```
