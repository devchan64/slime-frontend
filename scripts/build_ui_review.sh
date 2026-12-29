#!/usr/bin/env bash
# 검수 전용 빌드의 로그와 진행 상태를 기록한다.
set -Eeuo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/script_logging.sh"
cd "$SCRIPT_LOG_ROOT"
mkdir -p .tmp
# 검수 번들 선택과 정리가 겹치지 않도록 같은 잠금을 사용한다.
exec 8>>.tmp/ui-review-build.lock
flock -x 8
npm run prepare:map-assets
# 검수용 발행 사본에서는 배우 잠금을 다시 쓰지 않고 등록 세대와 대조한다.
if [[ -n "${SLIME_REVIEW_EXPECTED_PUBLICATION:-}" ]]; then
  npm run prepare:sprite-assets -- --require-lock
else
  npm run prepare:sprite-assets
fi
export UI_REVIEW_SOURCE_COMMIT="$(git rev-parse HEAD)"
if [[ -n "$(git status --porcelain)" ]]; then
  export UI_REVIEW_SOURCE_DIRTY=true
else
  export UI_REVIEW_SOURCE_DIRTY=false
fi
node scripts/build-ui-review.mjs
