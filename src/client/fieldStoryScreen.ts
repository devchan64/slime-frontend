import type {CharacterStep} from './characterStoryStep';
import type {StoryPlaybackScreen} from '../ui/StoryScreenPlayer';
import {CONTINUE_STORY_ACTION} from './story-playback.mjs';

// 읽기 중에는 로컬 페이지만 바뀐다. 마지막 대사에서만 서버의 계속 명령을 사용한다.
// 분기나 전투가 있는 장면은 대사를 모두 읽은 뒤 별도 선택 화면에서 입력을 기다린다.
export function fieldStoryScreen(step:CharacterStep):StoryPlaybackScreen {
  const turns = (step.traceLines ?? []).filter(line=>line.text.trim()).map(line=>({
    speaker:line.actor ?? '', line:line.text, ...(line.textOnly ? {textOnly:true} : {}),
    ...(line.propImage ? {propImage:line.propImage} : {}),
  }));
  const options = step.options ?? [];
  const read = options.length === 1 && options[0].id === CONTINUE_STORY_ACTION && turns.length > 0;
  const choices = read ? [] : options;
  return {
    sceneId:step.sceneId,
    readingTurns:read ? turns.slice(0,-1) : turns,
    ...(read ? {
      speaker:turns.at(-1)?.speaker, line:turns.at(-1)?.line,
      finalTextOnly:turns.at(-1)?.textOnly, finalPropImage:turns.at(-1)?.propImage,
    } : {}),
    textOnly:step.textOnly,
    propImage:step.illustration && {...step.illustration,kind:'scene'},
    question:step.inquirySkill && step.traceQuestion
      ? `${step.inquirySkill} · ${step.traceQuestion}`
      : step.traceQuestion,
    options:Object.fromEntries(choices.map(option=>[option.id,option.label])),
    optionOrder:choices.map(option=>option.id),
  };
}
