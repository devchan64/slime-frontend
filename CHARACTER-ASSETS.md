# 캐릭터 에셋 파일

게임은 `slime-assets/assets/characters/`의 원본을 읽는다. 아래 경로는 `sprite-assets.lock.yaml`에서 `assets/characters/`를 생략한 소비자 경로다. 생성 도구와 파이프라인 구현은 `slime-workflow`에서 관리한다.

| 경로 | 내용 | 사용 상태 |
|---|---|---|
| `default/idle-v1/` | 라이트 레더 대기 시트 `idle-26frames-v1.png`와 반복 메타데이터 | 필드·전투 대기 및 캐릭터 설정·선택 초상화 |
| `default/walk-cropped-v1/` | 라이트 아머 걷기 6프레임·6fps 시트 및 메타데이터 | 기본 캐릭터 걷기 v1 채택, 머리 기준 신체 높이 905px·중형 기준 80px |

라온의 채택 걷기는 `raon/animations/walk/walk-cycle-v1.png`와 동일한 이름의 애니메이션 메타데이터를 사용한다. 이전 걷기 시트는 원장에 이력으로 남긴다. 잿빛여우(`ash-fox`)의 야외 대기는 `idle-v1`, 전투 대기는 `idle-battle-v1`이다. 두 폴더 모두 확정본 v1을 사용한다. 원장의 field와 battle 연결 및 시트 경로로 구분한다.

프로토타입 기본 이미지와 런타임 사용 금지였던 걷기 초안은 삭제했다. 구버전 4방향 정지 이미지도 폐기하고 현재 대기 시트를 유지한다.

기본 외형 단일 이미지 v1은 폐기했다. 기본 대기 시트는 256×256 셀 12개를 6fps로 재생한다. 정지 초상화는 `down_right.0` 셀을 사용하며 별도 이미지를 복제하지 않는다.

파일을 보관하는 것만으로 게임에 등록되지 않는다. 채택한 파일은 프론트엔드 로더에서 명시적으로 참조한다. 비공개 설계와 내부 생성 프롬프트는 이 디렉터리에 포함하지 않는다.

걷기 v2·v3 및 개별 프레임 생성 실험은 사용자 요청으로 폐기했다. 채택된 걷기 v1의 원본은 `slime-assets/assets/characters/default/animations/light-leather/walk/`에서 관리한다. 게임 내 발 접지는 추가 검수가 필요하다.

단일 베이스라인은 폐기했다. 애니메이션 외형 참조는 승인된 2×2 베이스라인 시트 전체를 사용한다. 신규 캐릭터는 최대 지원 크기의 2×2 시트로 한 번에 생성한다.

기본 캐릭터 자료는 `default/`에 모은다. `default/rest-v1/`은 휴식, `default/cutins/`는 Action Cut-in이다. 이미지 관리 ID와 애니메이션 ID는 경로 이동으로 변경하지 않는다.

제작용 기본복장 4방향 시트는 `slime-workflow/baseline/player/default/default-outfit-four-directions-v1.png`다. 같은 이름의 YAML에서 셀 좌표와 출처를 확인한다. 장비별 기준은 해당 폴더의 README를 따른다.
