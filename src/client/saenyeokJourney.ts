import type {t} from '../i18n';
import type {CharacterStep} from './characterStoryStep';
import {SAENYEOK_SEASON} from './worldSeriesContract';

const SPRING_INVESTIGATION = new Set(['51.05', '51.06', '51.07']);

// 장면 속 장소는 독서 중에만 표시한다. 이동 목표와 저장 좌표는 서버 값을 유지한다.
export function journeyLocation(step: CharacterStep, translate: typeof t) {
  const place = step.tracePlace;
  if (step.characterStory !== SAENYEOK_SEASON || !SPRING_INVESTIGATION.has(step.sceneId) ||
      !place || step.traceTravel !== false || !step.traceLines?.length) {
    return {summary: place, field: place};
  }
  return {
    summary: translate('journal.saenyeokSpringInvestigation'),
    field: translate('journal.journeyFieldLocation', {place}),
  };
}
