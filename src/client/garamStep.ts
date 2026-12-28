import type {ReadingBookmark} from '@slime/engine/story';
import type {StoryPlaybackScreen} from '../ui/StoryScreenPlayer';
import type {Position, State} from './types';
import {STORY_STEP_OPERATION} from './story-playback.mjs';


// 모달이 닫혀도 같은 플레이어의 같은 서버 요청 안에서만 읽던 위치를 유지한다.
export type StoryReadingBookmark = {current: ReadingBookmark | null};

type Option = {id:string; label:string};
export type GaramStep = {
  traceChapter?: string;
  traceLines?: Array<{actor?:string; text:string}>;
  tracePlace?: string;
  traceTravel?: boolean;
  traceAction?: string;
  traceSamples?: string[];
  traceTrap?: string;
  traceCards?: string[];
  firstEscort?:boolean;
  fieldPractice?:boolean;
  escortLearning?:boolean;
  eventMaze?:NonNullable<State['me']['storyPrologue']>['eventMaze'];
  fieldStage?:{mapId:string; pendingDirection?:boolean};
  recommendedPower?:number; playerPower?:number; releaseEnd?:boolean; finishLabel?:string;
  readingTurns?:StoryPlaybackScreen['readingTurns']; speakerPortrait?:string;
  sceneId:string; stepId:string; requestId?:string; status:string; op?:string; action?:string;
  text?:string; actor?:string; url?:string; durationMs?:number; label?:string; objective?:string;
  illustration?:{url:string; alt:string}; options?:Option[]; targets?:Option[]; findings?:Record<string,string>;
  completionReward?: {cp:number; sp:number; fp:number; heal:number};
  comparisonRecords?: {title:string; text:string}[];
  companions?: {id:string; nameTranslations:Record<'ko'|'en',string>; role:'defender'|'attacker'|'combatant'|'guardOnly'}[];
  region?:{mapNameTranslations?:Record<'ko'|'en',string>; position:Position & {mapId:string}; cells?:Position[]; label?:string};
};

// 기존 PLAY 화면은 그대로 두고 서버가 확정한 단일 명령만 변환한다.
export function garamStep(value:unknown):GaramStep | undefined {
  if (!value || typeof value !== 'object' || !('status' in value) || 'stage' in value) return;
  return value as GaramStep;
}

const CHOICE_STEP = 'choice';

export function outsideStoryRegion(step:GaramStep, mapId:string, position:Position) {
  const region=step.region;
  if (!region) return false;
  return mapId!==region.position.mapId || !(region.cells ?? [region.position])
    .some(cell=>cell.column===position.column && cell.row===position.row);
}

// 선택지 자체는 공개하지 않고, 원장에 목표가 없을 때만 현재 위치에 맞는 안내를 사용한다.
export function garamObjective(step:GaramStep, away:boolean, t:(key:string)=>string) {
  if (step.objective?.trim()) return step.objective;
  if (step.op!==CHOICE_STEP) return undefined;
  return away ? t('journal.garamChoiceTravel') : t('journal.garamChoiceHere');
}

export function garamScreen(step:GaramStep) {
  const choices=step.options ?? step.targets?.filter(item=>!Object.hasOwn(step.findings ?? {},item.id)) ?? [];
  return {
    sceneId:step.sceneId,
    speaker:step.actor,
    speakerPortrait:step.speakerPortrait,
    readingTurns:step.readingTurns,
    line:step.op===STORY_STEP_OPERATION.say?step.text:undefined,
    propImage:step.illustration && {...step.illustration,kind:'scene' as const},
    options:Object.fromEntries(choices.map(item=>[item.id,item.label])),
    optionOrder:choices.map(item=>item.id),
  };
}
