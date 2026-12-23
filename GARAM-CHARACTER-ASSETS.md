# 가람 캐릭터 에셋

게임의 기본 캐릭터 가람(`garam`)은 에셋 저장소의 `ledger/actors/player-garam.yaml`에서 동작별 시트 버전과 클립을 선택한다. 이미지 파일은 `assets/characters/garam/animations/` 아래에 등록한다. 출처와 프레임 좌표, 앵커는 원장에서 복원한다.

| 구분 | 걷기 시트 | 관리 위치 |
|---|---|---|
| 게임 채택본 | 9프레임, 6fps | `slime-assets/ledger/actors/player-garam.yaml` |
| 제작 기준 | 13프레임, 12fps | `slime-workflow/ledger/baselines/player-garam.yaml` |

제작 기준을 수정해도 게임에서 재생하는 시트는 유지된다. 게임에 반영하려면 에셋 DB에서 해당 버전과 동작 연결을 등록하고, [애니메이션 빌드 입력](src/game/animation/README.md#애니메이션-빌드-입력)을 갱신한다. 게임 내 접지 상태는 별도로 검수한다.

생성 실험과 미채택 후보는 워크플로우 작업 공간에 보관한다. 게임에 필요한 원본 버전은 [스프라이트 잠금 파일](sprite-assets.lock.yaml)에서 확인한다.
