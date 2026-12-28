import type {CharacterStoryStep, ReadingBookmark, createCharacterStory} from '@slime/engine/story';
import type {StoryPlaybackScreen} from '../ui/StoryScreenPlayer';
import type {Position, State} from './types';
import {STORY_STEP_OPERATION} from './story-playback.mjs';


// 모달이 닫혀도 같은 플레이어의 같은 서버 요청 안에서만 읽던 위치를 유지한다.
export type StoryReadingBookmark = {current: ReadingBookmark | null};

export type CharacterStep = CharacterStoryStep & {
  characterStory?: string;
  companionsText?: string[];
  traceChapter?: string;
  traceReview?: boolean;
  traceReplayTravel?: boolean;
  traceReplayAction?: string;
  traceJourney?: {completed:number;total:number;captures:number;endingReached:boolean;choices:string[]};
  traceQuestion?: string;
  traceLines?: Array<{actor?:string; text:string}>;
  tracePlace?: string;
  traceTravel?: boolean;
  traceAction?: string;
  traceSamples?: string[];
  traceTrap?: string;
  traceCards?: string[];
  firstEscort?:boolean;
  fieldPractice?:boolean;
  restBeforeTravel?:boolean;
  escortLearning?:boolean;
  eventMaze?:NonNullable<State['me']['storyPrologue']>['eventMaze'];
  fieldStage?:{mapId:string; pendingDirection?:boolean};
  recommendedPower?:number; playerPower?:number; finishLabel?:string;
  readingTurns?:StoryPlaybackScreen['readingTurns']; speakerPortrait?:string;
  status:string; op?:string;
  text?:string; actor?:string; url?:string; label?:string; objective?:string;
  illustration?:{url:string; alt:string};
  completionReward?: {cp:number; sp:number; fp:number; heal:number};
  comparisonRecords?: {title:string; text:string}[];
  companions?: {id:string; nameTranslations:Record<'ko'|'en',string>; role:'defender'|'attacker'|'combatant'|'guardOnly'}[];
  region?:{mapNameTranslations?:Record<'ko'|'en',string>; position:Position & {mapId:string}; cells?:Position[]; label?:string};
};

type StoryFrame = ReturnType<ReturnType<typeof createCharacterStory>['present']>;

export function storyScreen(step:CharacterStep, frame:StoryFrame, away:boolean) {
  return {
    sceneId:step.sceneId,
    speaker:step.actor,
    speakerPortrait:step.speakerPortrait,
    readingTurns:step.readingTurns,
    line:!away && step.op===STORY_STEP_OPERATION.say?step.text:undefined,
    propImage:step.illustration && {...step.illustration,kind:'scene' as const},
    options:frame.options,
    optionOrder:frame.optionOrder,
  };
}
