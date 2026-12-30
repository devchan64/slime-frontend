import type {CharacterStep} from '../client/characterStoryStep';
import {FEINN_COURT, FEINN_SEASON} from '../client/worldSeriesContract';

export const fieldOverview: Readonly<Record<string, string>> = {
  'starwell-terrace': new URL('../../../slime-assets/assets/ui/story/starwell-terrace-eagle-eye-main.png', import.meta.url).href,
  'dry-ridge': new URL('../../../slime-assets/assets/ui/story/dry-ridge-eagle-eye-main.png', import.meta.url).href,
  [FEINN_COURT]: new URL('../../../slime-assets/assets/ui/story/feinn-court-eagle-eye-main.png', import.meta.url).href,
};

const trainingHall = new URL('../../../slime-assets/assets/ui/story/feinn-court-dojang-main.png', import.meta.url).href;
const tournamentCourt = new URL('../../../slime-assets/assets/ui/story/feinn-court-maroo-main.png', import.meta.url).href;
const arrivalBackgrounds = new Map<string, string>([
  ['01.01', trainingHall], ['01.02', trainingHall], ['01.03', trainingHall],
  ['01.04', trainingHall], ['01.05', trainingHall], ['01.06', trainingHall], ['01.07', trainingHall],
  ['01.08', fieldOverview[FEINN_COURT]], ['01.09', fieldOverview[FEINN_COURT]],
  ['01.10', tournamentCourt], ['01.11', tournamentCourt], ['01.12', tournamentCourt],
  ['02.01', tournamentCourt], ['02.02', tournamentCourt], ['02.03', tournamentCourt],
  ['02.04', tournamentCourt], ['02.05', tournamentCourt], ['02.06', tournamentCourt],
  ['02.07', tournamentCourt], ['02.08', tournamentCourt], ['02.09', tournamentCourt],
  ['02.10', tournamentCourt], ['02.11', fieldOverview[FEINN_COURT]], ['02.12', tournamentCourt],
]);

// 이동 중에는 비어 있는 시설만 보여 주고, 도착한 뒤의 삽화 공개는 서버에 맡긴다.
export function travelBackground(step: CharacterStep) {
  if (!step.traceTravel || step.characterStory !== FEINN_SEASON ||
      step.region?.position.mapId !== FEINN_COURT || !step.sceneId) return;
  return arrivalBackgrounds.get(step.sceneId);
}
