import type {t} from '../i18n';
import type {CharacterStep} from './characterStoryStep';
import type {StoryPlaybackScreen} from '../ui/StoryScreenPlayer';
import {SAENYEOK_SEASON} from './worldSeriesContract';

const ORDER_SCENE = '01.18';
const FIRST_NIGHT = /^05\.(?:0[1-9]|1[0-3])$/;
const PLACES = new Map([
  ['샘', 'journal.interviewSpring'],
  ['불', 'journal.interviewWorkshop'],
  ['별', 'journal.interviewRoof'],
]);

// 서버의 세 글자 선택값은 그대로 두고, 알려진 순열만 화면에 풀어 쓴다.
function interviewNames(order: string, translate: typeof t) {
  const symbols = Array.from(order);
  if (symbols.length !== PLACES.size || new Set(symbols).size !== PLACES.size) return;
  const names: string[] = [];
  for (const symbol of symbols) {
    const key = PLACES.get(symbol);
    if (!key) return;
    names.push(translate(key));
  }
  return {first:names[0], second:names[1], third:names[2]};
}

export function interviewScreen(step: CharacterStep, screen: StoryPlaybackScreen, translate: typeof t) {
  if (step.characterStory !== SAENYEOK_SEASON || step.sceneId !== ORDER_SCENE || !screen.options) return screen;
  const options: Record<string,string> = {};
  const optionDescriptions: Record<string,string> = {};
  for (const [id, order] of Object.entries(screen.options)) {
    const names = interviewNames(order, translate);
    if (!names) return screen;
    options[id] = translate('journal.interviewOrder', names);
    optionDescriptions[id] = translate('journal.interviewDays', names);
  }
  return {...screen, question:translate('journal.interviewQuestion'), options, optionDescriptions};
}

export function firstNightSchedule(step: CharacterStep, translate: typeof t) {
  if (step.characterStory !== SAENYEOK_SEASON || !FIRST_NIGHT.test(step.sceneId)) return;
  const order = step.traceJourney?.choices[0];
  const names = order && interviewNames(order, translate);
  if (names) return translate('journal.interviewSchedule', names);
}
