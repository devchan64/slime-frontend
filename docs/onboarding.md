# 프런트엔드 코드 안내

문서 버전 main

[설치와 모드 선택](../README.md#실행-모드-선택)을 마친 뒤 [진입점](../src/main.tsx)에서 현재 모드를 확인한다. 화면이 비슷해도 공개 샘플과 기본 게임은 다른 API를 사용한다.

| 바꿀 동작 | 먼저 읽을 코드 | 다음에 확인할 경계 |
|---|---|---|
| 공개 샘플 로그인·이동·탐사 | [CommunityWorld](../src/ui/CommunityWorld.tsx) | 월드 리비전과 탐사 접수 ID, worker 정산 뒤 잔액 |
| 기본 게임 로그인·재접속 | [Client](../src/client/api.ts) | 세션 교체 전후 응답과 소켓이 같은 플레이어에 속하는지 확인 |
| 화면 전환과 이동 | [App](../src/ui/App.tsx) | 서버 상태 수신, [경로 선택](../src/ui/fieldNavigation.ts), 이동 중단 시 선택 상태 |
| 전투 명령 | [BattlePanel](../src/ui/BattlePanel.tsx) | [행동 후보](../src/client/battleAttacks.ts)와 [응답 타입](../src/client/types.ts)의 대상 ID, AP, 전투 버전 |
| 맵·개체 표시 | [렌더러 생성](../src/game/createGame.ts) → [MainScene](../src/game/scenes/MainScene.ts) | 텍스처 준비, 개체 재사용, 장면 종료와 재진입 |
| 터미널 명령 | [텍스트 클라이언트](../scripts/text-client-core.mjs) | [API 안내](../CLIENT_API.md)의 명령과 영수증 |

## 처음 변경할 때

1. 클릭이나 입력에서 요청 본문을 따라가며 서버가 결정하는 값과 화면에서만 쓰는 선택 상태를 구분한다. 참가자의 전투 화면은 서버가 제공한 후보와 예상치를 사용한다.
2. 명령이 거절된 경우와 접수 뒤 응답이 끊긴 경우를 따로 확인한다. 후자에서는 명령을 새로 만들기 전에 기존 요청과 결과를 확인한다.
3. 화면을 떠난 뒤 이전 응답이 도착하는 경우를 확인한다. 타이머·연결·렌더링 자원을 만든 코드와 정리하는 코드를 함께 읽는다.
4. 변경한 동작에 맞는 [선별 검사](validation.md#자동-회귀검사)를 실행한다. 예를 들어 경로 선택은 `tests/field-navigation.test.mjs`, 렌더러 해제는 `tests/world-renderer-lifecycle.test.mjs`로 확인한다.
