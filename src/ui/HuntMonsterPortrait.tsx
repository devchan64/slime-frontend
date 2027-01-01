import {ACTOR_CLIP_ACTION} from '../game/animation/clipContract';
import {registeredFieldUrls, registeredMonsterSheets} from '../game/animation/monster-field-catalog';

const idleSheets = new Map<string, typeof registeredMonsterSheets[number]>(
  registeredMonsterSheets.filter(sheet => sheet.action === ACTOR_CLIP_ACTION.idle)
    .map(sheet => [sheet.id, sheet]),
);

// 이전 기록에만 있는 종은 다른 몬스터로 대체하지 않고 이름과 수량만 표시한다.
export function HuntMonsterPortrait({species}: {species: string}) {
  const idle = idleSheets.get(species);
  if (!idle) return null;
  const {frames, sheet} = idle.meta;
  const {x, y, width, height} = frames[0].rect;
  return <svg aria-hidden="true" width="40" height="40" viewBox={`${x} ${y} ${width} ${height}`}>
    <image href={registeredFieldUrls[idle.urlIndex]()} width={sheet.width} height={sheet.height} />
  </svg>;
}
