import type {CharacterStep} from './characterStoryStep';
export type {StoryReadingBookmark} from './characterStoryStep';

export type GaramStep = CharacterStep;

// 기존 PLAY 화면은 그대로 두고 서버가 확정한 단일 명령만 변환한다.
export function garamStep(value:unknown):GaramStep | undefined {
  if (!value || typeof value !== 'object' || !('status' in value) || ('stage' in value && !('characterStory' in value))) return;
  return value as GaramStep;
}

const CHOICE_STEP = 'choice';

export {outsideStoryRegion} from '@slime/engine/story';

// 선택지 자체는 공개하지 않고, 원장에 목표가 없을 때만 현재 위치에 맞는 안내를 사용한다.
export function garamObjective(step:GaramStep, away:boolean, t:(key:string)=>string) {
  if (step.objective?.trim()) return step.objective;
  if (step.op!==CHOICE_STEP) return undefined;
  return away ? t('journal.garamChoiceTravel') : t('journal.garamChoiceHere');
}
