# 지면 데칼 합성

문서 버전: main

[MainScene](../src/game/scenes/MainScene.ts)은 야외 맵과 전투 필드의 선택 항목 `groundDecals`를 [필드 타일 렌더러](../src/game/terrain/fieldTileRendering.ts)에 전달한다. 마을의 `resolveCityTileTextures` 호출에는 이 목록을 전달하지 않는다.

## 입력과 단위

[GroundDecalRecord](../src/game/terrain/groundDecals.ts) 한 건은 한 셀 안에 그리는 정사각형 이미지다. 아래 예시는 해당 텍스처가 로드된 경우에 사용할 수 있다.

```json
{
  "id": "sample-1", "textureKey": "boar-hoof-pair-v1",
  "position": {"column": 2, "row": 3},
  "offsetX": 0.5, "offsetY": 0.5, "scale": 0.7,
  "rotation": 45, "opacity": 0.85, "order": 0
}
```

- position은 대상 셀이다. offsetX와 offsetY는 지면 텍스처 왼쪽 위를 (0, 0), 오른쪽 아래를 (1, 1)로 둔 이미지 중심이다.
- scale은 타일 한 변에 대한 양수 비율이다. rotation은 캔버스에서 도 단위로 입력하며 양수는 시계 방향이다. opacity는 0부터 1까지다. 이 다섯 값과 order는 유한수여야 한다.
- 회전각을 라디안 θ로 환산하면 필요한 가장자리 여유는 `scale × (|sin θ| + |cos θ|) / 2`다. 중심에서 네 변까지의 거리 중 하나라도 이 값보다 작으면 거부한다. 예시에서 scale만 0.8로 바꾸면 경계를 넘는다.

## 합성 순서와 확인 방법

1. 기본 지면 또는 교체 지면을 정한 뒤 같은 column과 row의 레코드만 선택한다. 선택 결과가 비면 원래 지면 키를 반환한다.
2. order 오름차순으로 그린다. 동률이면 id의 `localeCompare` 순서를 따른다. 나중에 그린 이미지가 앞선 이미지 위에 합성된다.
3. 256×256 캔버스에 지면을 먼저 그리고 각 이미지를 이동·회전·알파 합성한다. 이 크기는 합성 해상도다. 지형 경계 판정에는 기존 지면 재질을 사용한다.
4. 지면 키와 정렬된 레코드를 직렬화한 값으로 합성 텍스처를 재사용한다. 새로 합성할 때 캔버스 생성 실패, 누락된 텍스처, 잘못된 속성은 오류로 처리한다.

검증 시 빈 목록과 다른 셀은 원래 키를 유지하는지 확인한다. 같은 셀의 입력 순서를 바꿔도 서로 다른 id와 동일한 속성으로 구성한 목록은 같은 키를 반환해야 한다. [전투 도로 검사](../tests/battle-road-edges.test.mjs)는 저장소 루트에서 `node --test tests/battle-road-edges.test.mjs`로 실행한다.
