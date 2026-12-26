# 프런트엔드 코드 안내

문서 버전 main

[설치와 모드 선택](../README.md#실행-모드-선택)을 마친 뒤 [진입점](../src/main.tsx)에서 현재 모드를 확인한다. 화면이 비슷해도 공개 샘플과 기본 게임은 다른 API를 사용한다.

| 바꿀 동작 | 먼저 읽을 코드 | 다음에 확인할 경계 |
|---|---|---|
| 공개 샘플 로그인·이동·탐사 | [CommunityWorld](../src/ui/CommunityWorld.tsx) | 월드 리비전과 탐사 접수 ID, worker 정산 뒤 잔액 |
| 기본 게임 로그인·재접속 | [Client](../src/client/api.ts) | 세션 교체 전후 응답과 소켓이 같은 플레이어에 속하는지 확인 |
| 화면 전환과 이동 | [App](../src/ui/App.tsx) | [화면 전환 판단](../src/ui/playerStateTransition.ts), [경로 선택](../src/ui/fieldNavigation.ts), [한 칸 이동 전제](../src/ui/fieldStep.ts), [연결 복구](../src/ui/fieldTravel.ts) |
| 전투 명령 | [BattlePanel](../src/ui/BattlePanel.tsx) | [행동 후보](../src/client/battleAttacks.ts) → [확정 판단](../src/ui/battleSelection.ts) → [요청 본문](../src/client/battleCommand.ts) |
| 필드 선택 | [선택 대상 ID](../src/client/fieldTarget.ts) → [FieldPanel](../src/ui/FieldPanel.tsx) | 이름·좌표가 같은 후보, 이동한 몬스터, 입구를 공유하는 시설 |
| 맵·개체 표시 | [렌더러 수명](../src/ui/worldRendererLifecycle.ts) → [렌더러 생성](../src/game/createGame.ts) → [MainScene](../src/game/scenes/MainScene.ts) | 텍스처 준비, 개체 재사용, 장면 종료와 재진입 |
| 개인 메시지 | [DirectMessages](../src/ui/DirectMessages.tsx) → [알림·수신 확인](../src/ui/directMessageSync.ts) | [메시지 클라이언트](../src/client/direct-messages.mjs)의 발송 대기, 서버 시각과 이전 페이지 경계 |
| 채널 이동 | [ChannelPanel](../src/ui/ChannelPanel.tsx) → [이동 제한](../src/client/channels.ts) | [공통 목록 검사](../src/client/channel-contract.mjs)와 [터미널 출력](../scripts/text-channel-commands.mjs) |
| 사냥 기록·일지·업적 | [사냥 기록](../src/ui/HuntLedgerPanel.tsx) · [일지](../src/ui/MainEventJournal.tsx) · [업적](../src/ui/AchievementsPage.tsx) | [공통 경로](../src/client/player-record-paths.mjs)에서 사냥 기록의 페이지 크기와 일지의 언어·상세 조회 조건을 확인한다. |
| 자동전투 패턴 | [패턴 편집](../src/ui/AutomaticBattlePatternPanel.tsx) · [터미널 명령](../scripts/text-client-core.mjs)의 `executeBattlePatternCommand` | 미등록 응답은 `pattern: null`이다. 손상된 응답과 구분하는 [조회 검사](../tests/text-command-session.test.mjs)를 확인한다. |
| 파티 모집·해제 | [PartyFormationPanel](../src/ui/PartyFormationPanel.tsx) → [편성 요청](../src/client/partyFormation.ts) | [후보 검증](../src/client/party-candidate-validation.mjs), [대여 목록](../src/client/borrowedLoans.ts), 영수증과 상태 조회 |
| 계정 보상 | [AccountRewardsPanel](../src/ui/AccountRewardsPanel.tsx) → [목록·전체 수령 검증](../src/client/account-rewards.mjs) | [개별 영수증과 만료 시각](../src/client/accountRewards.ts), 수령 후 가방 갱신 |
| 장착·해제와 수리 후보 | [장비 패널](../src/ui/EquipmentPanel.tsx)과 [공방 패널](../src/ui/WorkshopPanel.tsx) → [상태·수리 후보 조회](../src/client/equipment.ts) | [장비 API 경로](../src/client/equipment-paths.mjs)와 [변경 응답 검증](../src/client/equipment-validation.mjs)을 터미널과 공유 |
| 가공 견적·계약·수령 | [견적과 계약 생성](../src/ui/RefiningCreatePanel.tsx) → [계약 조회와 수령](../src/ui/RefiningContractsPanel.tsx) | [작업장별 경로](../src/client/workshop-paths.mjs), [견적과 영수증 대조](../src/client/refining-validation.mjs), [터미널 가공 명령](../scripts/text-processing-commands.mjs) |
| 길드 모집 후보 등록·해제 | [모집 패널](../src/ui/GuildRecruitmentPanel.tsx) → [목록·영수증 검증](../src/client/guild-recruitment-validation.mjs) | [시설 세션](../src/client/facilitySessionContext.ts)과 등록된 도시, 변경 직후의 최소 플레이어 버전 |
| 수동저장·복구 심사 신청 | [저장 슬롯 패널](../src/ui/PlayerSaveSlots.tsx) → [저장본과 심사 이력 검증](../src/client/playerSaveSlots.ts) | 계정·캐릭터·세대·스토리, 선택한 저장본의 리비전과 신청 이력 |
| 길드 재료 판매 | [판매 패널](../src/ui/GuildTradePanel.tsx) → [목록·견적·판매 영수증](../src/client/guild-trade-validation.mjs) | [터미널 판매](../scripts/text-guild-sales.mjs), 판매 결과 조회와 잔고·재료 동기화 |
| 시민권과 여행자증명서 | [길드 발급](../src/ui/CitizenshipPricePanel.tsx)과 [경비센터 발급](../src/ui/TravelerPermitPanel.tsx) → [시설별 API 경로](../src/client/facility-trade-paths.mjs) | [거래 상태와 요청 ID](../src/client/facility-trade-validation.mjs), [증서 목록·발급 영수증](../src/client/traveler-permit-validation.mjs), [혼합 납부](../src/client/traveler-barter-validation.mjs) |
| 대체 사냥 | [조우 선택](../src/ui/SubstituteHuntPanel.tsx) → [명령과 지급 결과 보관](../src/client/substituteHuntCommand.ts) | [공통 응답 검증](../src/client/substitute-hunt-validation.mjs), [터미널 지급 후 조회](../scripts/text-substitute-hunts.mjs) |
| 소포 알림·조회·수령 | [알림](../src/ui/ParcelArrivalNotice.tsx) → [수령 화면](../src/ui/ParcelPanel.tsx) 또는 [터미널](../scripts/text-parcel-commands.mjs) | [소포 검증](../src/client/parcel-validation.mjs)에서 다음 페이지의 첫 행과 수령 영수증을 확인한다. |
| 서점 구매·보관함 카드 사용 | [카드 화면](../src/ui/SkillCardPanel.tsx) 또는 [터미널](../scripts/text-skill-card-commands.mjs) → [요청 조립·영수증 검증](../src/client/skill-card-validation.mjs) | [거래 응답](../src/client/facility-trade-validation.mjs)의 버전과 구매 가격 또는 습득 스킬을 대조한다. |
| 보유 의상·착용 | [옷장](../src/ui/CostumeInventoryPanel.tsx) → [착용 결과](../src/client/costumeInventory.ts) | [보유 목록](../src/client/costume-inventory-validation.mjs)은 획득 당시 정의를 적용한다. [터미널](../scripts/text-costume-catalog.mjs)은 조회만 제공한다. |
| 터미널 명령 | [텍스트 클라이언트](../scripts/text-client-core.mjs) | [API 안내](../CLIENT_API.md)의 명령과 영수증 |

## 처음 변경할 때

1. 클릭이나 입력에서 요청 본문을 따라가며 서버가 결정하는 값과 화면에서만 쓰는 선택 상태를 구분한다. 참가자의 전투 화면은 서버가 제공한 후보와 예상치를 사용한다.
2. 명령이 거절된 경우와 접수 뒤 응답이 끊긴 경우를 따로 확인한다. 후자에서는 명령을 새로 만들기 전에 기존 요청과 결과를 확인한다.
3. 화면을 떠난 뒤 이전 응답이 도착하는 경우를 확인한다. 타이머·연결·렌더링 자원을 만든 코드와 정리하는 코드를 함께 읽는다.
4. 변경한 동작에 맞는 [선별 검사](validation.md#자동-회귀검사)를 실행한다. 예를 들어 경로 선택은 `tests/field-navigation.test.mjs`, 렌더러 해제는 `tests/world-renderer-lifecycle.test.mjs`로 확인한다.

## 렌더링과 검수 화면을 변경할 때

- 게임 재진입 후 화면이 중복되면 [게임 생성](../src/game/createGame.ts)과 [메인 장면](../src/game/scenes/MainScene.ts)에서 생성과 해제를 짝지어 확인한다. [월드 수명 검사](../tests/world-renderer-lifecycle.test.mjs)와 [전투 수명 검사](../tests/battle-renderer-lifecycle.test.mjs)를 나누어 실행한다.
- 필드 표시가 다르면 [필드 렌더러 안내](../packages/field-renderer/README.md)와 [필드 검사](../tests/field-renderer.test.mjs)를 먼저 읽는다. 검수 화면에서만 재현되면 [검수 런타임](../review/battlefield-runtime.ts)에서 입력을 비교하고 [번들 재사용](../tests/reuse-review-bundle.test.mjs)과 [에셋 공유](../tests/share-review-assets.test.mjs) 조건을 확인한다.
- 언어별로 표시가 다르면 [번역 원본](../src/i18n/locales/)에서 같은 영역의 키를 비교하고 저장소 루트에서 `node scripts/check-locales.mjs`를 실행한다. 키 검사를 통과해도 실제 화면에서 선택한 키와 전달한 변수는 호출부에서 따로 확인한다.

## 오류를 따라가는 순서

- **공개 월드 탐사**  접수 응답이 유실되면 최초 요청 ID와 리비전을 함께 재사용한다. 접수 자체가 409로 거절되면 최신 월드를 읽은 뒤 새 요청을 만든다. 접수 뒤 월드 조회만 실패한 경우는 원래 요청을 유지한다. [탐사 회귀 검사](../tests/community-exploration.test.mjs)에서 두 상황을 비교한다.
- **기본 게임 요청**  [공용 경로와 상태](../src/client/gameContract.ts)와 [이동 계약](../src/client/travelContract.ts)을 먼저 확인한다. [Client](../src/client/api.ts)의 `request`는 개발 프록시 재시도를, `command`는 명령 ID 보존과 최신 상태 확인을 담당한다. 세션이 바뀌면 이전 응답을 반영하지 않는다.
- **시설 견적**  GUI는 [시설 세션](../src/client/facilitySessionContext.ts)에서 위치와 조우 여부를 확인한다. 터미널은 [견적 요청 시점](../scripts/text-facility-context.mjs)에 인증 정보와 플레이어 버전까지 기록한다. 같은 종류의 견적을 다시 요청하면 최신 요청만 저장한다. 인증이 교체되면 이전 견적은 폐기한다.
- **명령 응답**  HTTP 200이어도 본문이 잘리면 서버가 이미 변경을 반영했을 수 있다. [공통 응답 처리](../src/client/response.ts)의 `isCommandOutcomeUncertain`으로 판정한 뒤 각 명령의 결과 조회 또는 재전송 경로를 따라간다. [편성 오류 검사](../tests/party-formation.test.mjs)에서 명시적인 거절과 비교할 수 있다.
- **렌더러**  [App](../src/ui/App.tsx)의 월드 진입 조건과 [mountWorldRenderer](../src/ui/worldRendererLifecycle.ts)를 함께 읽는다. 초기화 실패와 화면 이탈은 `releaseWorldRenderer`에서 정리한다. [MainScene](../src/game/scenes/MainScene.ts)의 `queueBattleActors`와 `queueFieldActors`는 `SceneActorInput`을 만들고 `drawSceneActor`는 화면에 필요한 객체를 그린다.
- **채팅과 세션**  [채팅 세션 키](../src/client/chatSession.ts)는 플레이어·세대·epoch·위치·채팅방을 함께 구분한다. [ChatGate](../src/ui/ChatGate.tsx)가 기다리던 승인은 방이 바뀌면 폐기한다. 같은 세션의 재접속에서는 입력을 보존한다. 플레이어 변경이나 로그아웃 확정 시 `clearPlayerInputs`에서 초안을 비운다.
- **전투 표시**  [전투 후보 계산](../src/game/battle/overlaySelection.ts)은 서버의 도달 가능 거리까지만 경로를 표시한다. 원래 요청 좌표는 유지한다. 장면에 없는 예상 공격 대상은 건너뛴다. 준비 알림은 `scheduleLocationReady`가 렌더링 후 전달하고, [전투 준비 판정](../src/ui/playerStateTransition.ts)이 채팅과 접속 상태까지 확인한 뒤 `READY` 전송을 허용한다.
- **거래 복구**  [공방 거래](../src/client/workshop.ts)는 응답이 불확실할 때 최초 요청 ID로 결과를 조회한다. 기록이 없다는 응답을 받고 시설 세션이 유지된 경우에만 원래 요청을 재전송한다. 영수증을 확인한 뒤에는 상태 조회가 실패해도 거래를 반복하지 않는다. [개발자 조정](../src/client/developer-adjustment.mjs)은 GUI와 텍스트 클라이언트가 같은 영수증 검사를 사용한다.
- **화면별 응답**  [스토리](../src/ui/StoryProloguePanel.tsx)의 구버전 응답, [가방](../src/ui/BagPanel.tsx)의 페이지 버전, [공방](../src/ui/WorkshopPanel.tsx)의 수리 후보와 세션, [개발 도구](../src/ui/DeveloperToolsPanel.tsx)의 권한과 카탈로그를 각각 확인한다.
- **텍스트 명령**  [TextClient](../scripts/text-client-core.mjs)의 `canReadWhilePending`에서 미확정 명령과 함께 허용할 조회를 정한다. `retry`는 보관한 요청을 재사용한다. 직접 메시지는 별도 처리기로 전달한다.

다음 명령은 서버나 브라우저 없이 탐사, 화면 전환, 전투 선택과 전송값을 확인한다.

```sh
node scripts/run-regression.mjs --with-checks tests/community-exploration.test.mjs tests/player-state-transition.test.mjs tests/battle-selection.test.mjs tests/battle-command.test.mjs
```

## 늦은 응답과 재시도 판단

| 증상 | 먼저 확인할 내용 | 재현하는 검사 |
|---|---|---|
| 개인 메시지를 확인한 뒤 알림이 되돌아옴 | `createMessageNoticeReader`는 마지막에 시작한 조회만 반영한다. `acknowledgeReceivedMessages`는 수신 확인 영수증에 없는 ID를 다음 갱신에서 다시 확인한다. | [알림 순서와 부분 확인](../tests/chat-panel.test.mjs) |
| 대화가 사라지거나 이전 페이지가 반복됨 | `validateMessageSequenceWindow`는 본문을 숨기기 전의 가장 오래된 ID를 검사한다. 잘못된 응답의 시각은 발송 재시도 기한에 반영하지 않는다. | [개인 메시지와 텍스트 명령](../tests/text-client.test.mjs) |
| 채널이나 길드 후보 조회 도중 이동함 | `channelListingContext`는 플레이어·세대·epoch·맵·위치를 비교한다. 편성은 좌표와 전투·조우 여부도 검사한다. 후보 조회 후 플레이어 버전이 바뀌면 목록을 새로 읽는다. | [시설 전환](../tests/facility-channel-context.test.mjs)과 [후보 버전](../tests/party-formation.test.mjs) |
| 대여 목록의 다음 페이지에서 같은 계약이 보임 | [공통 요약 검사](../src/client/borrowed-loan-summary.mjs)에서 대여 ID와 커서를 확인한다. GUI는 앞서 읽은 계약과 편성용 상세 필드까지 검증한 뒤 목록을 갱신한다. | [대여 페이지](../tests/borrowed-loans.test.mjs) |
| 먼저 조회한 후보가 나중에 도착함 | [후보 조회](../scripts/text-party-candidates.mjs)는 가장 최근 요청에 대해서만 [길드 입구·세션 조건](../scripts/text-facility-context.mjs)을 다시 확인한다. 새 조회가 실패하면 이전 목록으로 편성할 수 없다. | [후보 조회 순서와 전투 전환](../tests/text-party-candidates.test.mjs) |
| 편성 영수증은 맞지만 상태가 오래됨 | [영수증과 상태 검증](../src/client/party-formation-receipt.mjs)에서 원 요청의 플레이어 버전보다 높아야 한다. 화면은 상태 조회만 다시 하고 터미널은 같은 ID로 재확인한다. | [편성 상태 복구](../tests/text-party-candidates.test.mjs) |
| 편성 요청의 결과를 받지 못함 | `submitPartyFormation`은 원래 요청 ID로 결과를 조회한다. 같은 세션에서 HTTP 404와 `PARTY_FORMATION_NOT_FOUND`가 함께 온 경우에만 원래 요청을 다시 보낸다. 영수증이 확인되면 상태 조회 실패 시에도 편성 명령을 반복하지 않는다. | [편성 결과 복구](../tests/party-formation.test.mjs) |
| 보상 수령은 확정됐지만 가방이 그대로임 | GUI에서 새로고침하면 `refreshClaimedInventory`가 상태부터 다시 읽는다. 터미널에서는 `state`로 확인한다. `rewards claim-all`을 다시 실행하면 새로 입고된 보상까지 수령할 수 있다. | [보관함 새로고침](../tests/account-rewards-panel.test.mjs) |
| 장착 후 상태나 목록을 읽지 못함 | 변경 응답이 확인되면 기존 목록을 비운다. 새로고침은 미완료된 상태 조회부터 이어가고 장착 명령은 반복하지 않는다. | [두 가지 장비 응답](../tests/text-equipment.test.mjs)과 [상태 복구](../tests/equipment.test.mjs) |
| 수리 후보를 모으던 중 장비가 바뀜 | `loadRepairCandidates`는 계약과 각 장비 페이지의 플레이어 버전을 대조한다. 버전이 다르거나 개체 ID 또는 커서가 반복되면 부분 목록을 표시하지 않는다. 계약 목록부터 다시 조회한다. | [수리 목록](../tests/equipment.test.mjs) |
| 견적이 늦게 도착하거나 수령 결과가 다름 | 견적을 요청한 시설과 현재 세션을 대조한다. 생성 영수증은 원래 견적과, 수령 영수증은 요청한 계약 ID와 비교한다. 계약 내역이 있으면 지급 품목과 수량도 확인한다. | [터미널 견적](../tests/text-processing.test.mjs)과 [가공 영수증](../tests/refining.test.mjs) |
| 모집 변경 직후 이전 목록이 도착함 | GUI는 등록 영수증과 현재 플레이어 중 더 높은 버전 이상인 목록만 받는다. 변경이 확정된 경우 상태 확인으로 목록만 다시 조회한다. | [등록 버전과 시각](../tests/guild-recruitment.test.mjs) |
| 저장·복구 신청 후 목록을 읽지 못함 | 처리 결과를 먼저 확인하고 새로고침으로 목록만 읽는다. 계정이 바뀌면 후속 조회를 중단한다. 같은 슬롯의 과거 신청은 새 저장본의 신청을 막지 않는다. | [저장 확인·계정 전환·복구 이력](../tests/account-rewards-panel.test.mjs) |
| 재료 판매 후 잔고와 재료 수량이 다름 | GUI에서 결과 확인을 누르면 먼저 원래 요청 ID로 영수증을 찾는다. 판매가 확인되면 이전 목록을 숨긴다. 상태를 읽은 뒤 재료를 조회하며, 새로고침은 실패한 조회부터 이어간다. | [판매 후 복구](../tests/guild-trade-panel.test.mjs) |
| 수량을 바꿨는데 이전 견적이 도착함 | 뒤늦은 응답이 새 선택을 덮지 못하도록 요청 시점을 대조한다. 시민권은 사용자가 확인할 때 남은 시간과 플레이어 버전을 다시 확인한다. | [견적 순서](../tests/text-guild-sales.test.mjs)와 [시민권 만료](../tests/guild-trade.test.mjs) |
| 여행자증명서 발급 결과가 선택과 다름 | 경비센터·도시·소유자·발급 시각을 확인한다. 혼합 납부는 선택한 폰과 모든 재료의 수량까지 대조한다. | [혼합 납부](../tests/text-barter.test.mjs) |
| 대체 사냥 도중 다른 조우를 선택함 | 같은 조우에 대한 중복 실행만 진행 중인 결과를 공유한다. 이전 사냥의 지급이 확인되면 상태만 다시 읽는다. 세션이 바뀌면 후속 조회를 중단한다. | [동시 실행과 세션 교체](../tests/substitute-hunt-command.test.mjs) |
| 소포의 다음 페이지가 실패하거나 응답 순서가 뒤바뀜 | 직전에 검증한 첨부물과 다음 커서를 유지한다. 같은 발송 시각이면 소포 ID까지 대조한다. | [터미널 조회·수령](../tests/text-parcels.test.mjs)과 [수령 화면](../tests/parcel-panel-session.test.mjs) |
| 카드 구매 후 목록이 비어 보임 | 영수증이 미확정이면 같은 요청을 재확인한다. 확정 후에는 목록만 새로고침한다. | [구매 후 조회 실패](../tests/skill-card-panel-session.test.mjs)와 [서점·보관함 전환](../tests/text-skill-cards.test.mjs) |
| 옷장 조회 중 재로그인하거나 착용 응답이 늦게 도착함 | 이전 로그인의 개인 목록을 폐기한다. 착용 결과는 최초 요청과 같은 플레이어·세대·외형인지 확인한다. | [개인 목록](../tests/text-costumes.test.mjs)과 [착용 결과](../tests/costume-inventory-contract.test.mjs) |

경로를 바꿀 때는 [소포·카드·코스튬 API 경로](../src/client/account-inventory-paths.mjs)에서 시작한다. GUI와 터미널이 공유하는 주소를 바꾼 뒤 양쪽 요청의 경로와 본문을 확인한다.

### 계정과 선택 캐릭터가 다른 경우

[세션 계약](../src/client/player-session-contract.mjs)에서 세션 발급과 프로필 조회가 반환하는 `user_id`의 의미를 먼저 확인한다. 세션 발급 응답은 계정을, 프로필은 현재 선택한 캐릭터를 가리킨다.

- [웹 로그인과 캐릭터 전환](../src/client/api.ts)에서는 `loginWithCognito`와 `changeCharacter`에서 검증한 상태만 `activatePlayerSession`에 넘긴다. 연결 복구 뒤에도 원래 변경 요청의 오류가 남을 수 있다. [응답 유실과 세대 변경 검사](../tests/user-activity.test.mjs)를 참고한다.
- [터미널 로그인](../scripts/text-client-core.mjs)은 `readVerifiedSnapshot`에서 새 토큰으로 첫 상태를 확인한다. 검증이 끝날 때까지 기존 계정의 상태와 미확정 명령을 지우지 않는다. [로그인 중복과 실패 검사](../tests/text-command-session.test.mjs)에서 응답 순서를 바꿔 확인할 수 있다.

- 다른 캐릭터가 이미 받은 소포는 [계정 영수증 검증](../src/client/parcel-validation.mjs)을 마치면 재시도를 끝낸다. 지급 내용이 다르거나 응답이 유실된 경우에는 원 요청을 유지한다.
- 카드 구매·사용은 최초 요청의 epoch를 보관한다. [구매 복구 검사](../tests/text-skill-cards.test.mjs)에서 잘못된 상태를 폐기하고 같은 요청 ID로 결과를 확인하는 과정을 볼 수 있다.

### 터미널에서 입력이 실행되지 않을 때

[터미널 실행부](../scripts/text-client.mjs)에서 입력과 연결 유지 작업이 대기열에 들어가는 순서를 확인한다. [텍스트 클라이언트](../scripts/text-client-core.mjs)의 다음 함수와 [세션 전환 회귀 검사](../tests/text-command-session.test.mjs)를 함께 읽는다.

| 관찰한 현상 | 확인할 함수와 동작 |
|---|---|
| 활동 알림 뒤 명령이 전송되지 않음 | `interact`는 알림 전후의 토큰·캐릭터·세대를 대조한다. 계정이 바뀌면 새 계정에서 입력 내용을 다시 확인한다. |
| 재로그인 직후 명령과 이전 응답이 겹침 | `submitPendingCommand`는 전송 중인 요청을 기준으로 중복을 차단한다. 이전 명령이 끝나도 새 명령의 잠금을 풀지 않는다. |
| 인증 장애 이후 갱신이 지연됨 | `refreshSessionIfDue`는 일시 장애와 인증 거절을 구분한다. 갱신을 미뤘을 때는 마지막 성공 시각과 미확정 요청을 유지한다. |
| 로그아웃 결과가 비어 있음 | `request`는 로그아웃 경로에서만 HTTP 204를 허용한다. `logout`은 세션 종료를 확인하고 요청 당시의 로그인 정보가 유지될 때만 상태를 정리한다. |
