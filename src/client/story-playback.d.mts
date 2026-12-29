export const OPENING_SCENE_ID: 'opening';
export const CONTINUE_STORY_ACTION: 'CONTINUE';
export const BEGIN_ENCOUNTER_ACTION: 'BEGIN_ENCOUNTER';
export const PENDING_ARRIVAL_REWARD: 'PENDING';

export const STORY_STEP_OPERATION: {
  readonly say: 'say';
  readonly appear: 'appear';
  readonly disappear: 'disappear';
  readonly camera: 'camera';
  readonly moveVisual: 'moveVisual';
  readonly motion: 'motion';
  readonly face: 'face';
  readonly emote: 'emote';
  readonly show: 'show';
  readonly sound: 'sound';
  readonly fade: 'fade';
  readonly music: 'music';
  readonly moveActor: 'moveActor';
  readonly arrive: 'arrive';
  readonly interact: 'interact';
  readonly choice: 'choice';
  readonly inspect: 'inspect';
  readonly complete: 'complete';
};
export const STORY_PLAYBACK_STATUS: {
  readonly waitAnimation: 'WAIT_ANIMATION';
  readonly completed: 'COMPLETED';
  readonly waitBattle: 'WAIT_BATTLE';
};
export const STORY_PROGRESS_STAGE: {
  readonly play: 'PLAY';
  readonly complete: 'COMPLETE';
  readonly choice: 'CHOICE';
  readonly result: 'RESULT';
};
export const STORY_REQUIREMENT_KIND: {
  readonly inspection: 'inspection';
  readonly arrival: 'arrival';
  readonly interaction: 'interaction';
  readonly choice: 'choice';
  readonly battle: 'battle';
  readonly dialogue: 'dialogue';
};
export const STORY_CAMERA_MODE: {
  readonly follow: 'follow';
};
export const STORY_REGION_TRIGGER: {
  readonly exit: 'exit';
};
export const STORY_ACTOR_DIRECTION: {
  readonly left: 'left';
};
export const STORY_BATTLE_RESULT: {
  readonly win: 'WIN';
  readonly lose: 'LOSE';
};
