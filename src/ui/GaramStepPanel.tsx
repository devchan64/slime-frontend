import {createCharacterStory} from '@slime/engine/story';
import {OPENING_SCENE_ID} from '../client/story-playback.mjs';
import {garamObjective} from '../client/garamStep';
import {depotDestination} from './depotLocation';
import type {StoryPanelConfig} from './CharacterStoryStepPanel';

export const garamStoryPanel: StoryPanelConfig = {
  story: createCharacterStory({
    openingSceneId: OPENING_SCENE_ID,
    legacyReleaseEnd: 'CS-GARAM-SC0033',
    endingSceneId: 'CS-GARAM-SC0413',
    endingImage: new URL('../../../slime-assets/assets/ui/story/garam-ending-main.webp', import.meta.url).href,
  }),
  openingAction: 'journal.meetDoyun',
  completedMessage: 'journal.garamComplete',
  mazeBookmark: 'slime.maze.reading',
  objective: garamObjective,
  destination: depotDestination,
};
