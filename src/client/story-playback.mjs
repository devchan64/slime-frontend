export const OPENING_SCENE_ID = 'opening';
export const CONTINUE_STORY_ACTION = 'CONTINUE';
export const BEGIN_ENCOUNTER_ACTION = 'BEGIN_ENCOUNTER';
export const PENDING_ARRIVAL_REWARD = 'PENDING';

export const STORY_STEP_OPERATION = Object.freeze({
  say: 'say',
  appear: 'appear',
  disappear: 'disappear',
  camera: 'camera',
  moveVisual: 'moveVisual',
  motion: 'motion',
  face: 'face',
  emote: 'emote',
  show: 'show',
  sound: 'sound',
  fade: 'fade',
  music: 'music',
  moveActor: 'moveActor',
  arrive: 'arrive',
  interact: 'interact',
  choice: 'choice',
  inspect: 'inspect',
  complete: 'complete',
});
export const STORY_PLAYBACK_STATUS = Object.freeze({
  waitAnimation: 'WAIT_ANIMATION',
  completed: 'COMPLETED',
  waitBattle: 'WAIT_BATTLE',
});
export const STORY_PROGRESS_STAGE = Object.freeze({
  play: 'PLAY',
  complete: 'COMPLETE',
  choice: 'CHOICE',
  result: 'RESULT',
});
export const STORY_REQUIREMENT_KIND = Object.freeze({
  inspection: 'inspection',
  arrival: 'arrival',
  interaction: 'interaction',
  choice: 'choice',
  battle: 'battle',
  dialogue: 'dialogue',
});
export const STORY_CAMERA_MODE = Object.freeze({
  follow: 'follow',
});
export const STORY_REGION_TRIGGER = Object.freeze({
  exit: 'exit',
});
export const STORY_ACTOR_DIRECTION = Object.freeze({
  left: 'left',
});
export const STORY_BATTLE_RESULT = Object.freeze({
  win: 'WIN',
  lose: 'LOSE',
});
