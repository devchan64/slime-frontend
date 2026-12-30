import type {CharacterStep} from './characterStoryStep';
export type {StoryReadingBookmark} from './characterStoryStep';

export type GaramStep = CharacterStep;

const GARAM_SCENE_NUMBER = /^CS-GARAM-SC(\d{4})$/;
export function garamSceneNumber(sceneId?: string) {
  const digits = sceneId?.match(GARAM_SCENE_NUMBER)?.[1];
  return digits && `1-${Number(digits).toString().padStart(2, '0')}`;
}

// 기존 PLAY 화면은 그대로 두고 서버가 확정한 단일 명령만 변환한다.
export function garamStep(value:unknown):GaramStep | undefined {
  if (!value || typeof value !== 'object' || !('status' in value) || ('stage' in value && !('characterStory' in value))) return;
  return value as GaramStep;
}

const QUARRY_LOOKOUT_SCENE = 'CS-GARAM-SC0043';
// 어느 바위를 먼저 선택하든 현재 이동할 관측점만 안내한다.
const lookoutObjectives = new Map([
  ['s04', 'journal.garamHighRock'],
  ['s06', 'journal.garamSplitRock'],
  ['s07', 'journal.garamSplitRock'],
  ['s09', 'journal.garamHighRock'],
]);

export const CHOICE_STEP = 'choice';

export {outsideStoryRegion} from '@slime/engine/story';

export const VALLEY_SCENE = 'CS-GARAM-SC0306';
export const ROCK_PATH_INSPECTION = {
  scene:'CS-GARAM-SC0309', step:'rock', target:'rock',
  prompt:'journal.inspectRockFootholds', message:'journal.rockFootholdsFinding',
} as const;
export const CART_TRACKS = {
  scene:'CS-GARAM-SC0311', step:'marks', target:'marks',
  prompt:'journal.inspectCartTracks', message:'journal.cartTracksFinding',
  resumeStory:true,
} as const;
export const CLEAR_CART_ROUTE = {
  scene:CART_TRACKS.scene, step:'move', message:'journal.checkCartRoute',
} as const;
export const REAR_FLAG_SCENE = 'CS-GARAM-SC0323';
const DETENTION_SCENE = 'CS-GARAM-SC0328';
export const ESCORT_TO_ROCK = {
  scene:DETENTION_SCENE, step:'open', message:'journal.escortToRock',
} as const;
const ROUTE_ACTIONS = [
  ESCORT_TO_ROCK,
  CLEAR_CART_ROUTE,
  {scene:REAR_FLAG_SCENE, step:'visitDesk', message:'journal.confirmLastArrival'},
] as const;
const SUPPLY_SCENE = 'CS-GARAM-SC0335';
export const CUT_SUPPLY_LINE = {
  scene:SUPPLY_SCENE, step:'cut', message:'journal.cutFlashingLine',
} as const;
const VOICE_BOUNDARY_SCENE = 'CS-GARAM-SC0330';
const APPROACH_MAP_SCENE = 'CS-GARAM-SC0326';
export const DOOR_ROUTE_INSPECTION = {scene:APPROACH_MAP_SCENE, step:'door', target:'door',
    prompt:'journal.checkDoorRoute', message:'journal.doorRouteFinding', resumeStory:true} as const;
// 필드 목표와 조사 버튼에서 같은 문구를 쓰되, 결과는 해당 단서를 확인한 뒤에만 표시한다.
export const VOICE_COMPARISON = {
  scene:VOICE_BOUNDARY_SCENE, step:'compare', target:'compare',
  prompt:'journal.compareVoiceSpots', message:'journal.voiceBoundaryFinding', resumeStory:true,
} as const;
export const FIELD_INSPECTIONS = [
  VOICE_COMPARISON,
  {scene:SUPPLY_SCENE, step:'compare', target:'compare',
    prompt:'journal.compareSupplySignal', message:'journal.supplySignalFinding', resumeStory:true},
  ROCK_PATH_INSPECTION,
  CART_TRACKS,
  {scene:'CS-GARAM-SC0329', step:'compare', target:'compare',
    prompt:'journal.compareTwoVoices', message:'journal.twoVoicesFinding', resumeStory:true},
  {scene:APPROACH_MAP_SCENE, step:'compare', target:'compare',
    prompt:'journal.compareApproachRecords', message:'journal.approachRecordFinding', resumeStory:true},
  DOOR_ROUTE_INSPECTION,
  {scene:DETENTION_SCENE, step:'match', target:'match',
    prompt:'journal.matchTrialRoute', message:'journal.trialRouteFinding', resumeStory:true},
] as const;
export const ROOT_CORRIDOR_SCENE = 'CS-GARAM-SC0308';
export const SLOPE_SCENE = 'CS-GARAM-SC0307';
// 필드 목표와 이야기 버튼은 도착한 뒤 같은 행동을 안내한다.
export const TEST_SITE_APPROACH = {
  scene:'CS-GARAM-SC0327', step:'go', message:'journal.keepPartyInSight',
} as const;
const VOICE_DEVICE_SCENE = 'CS-GARAM-SC0331';
export const DISCONNECT_VOICE_DEVICE = {
  scene:VOICE_DEVICE_SCENE, step:'cut', message:'journal.disconnectVoiceDevice',
} as const;
export const WALK_WITH_RAON = {
  scene:'CS-GARAM-SC0332', step:'move', message:'journal.walkWithRaon',
} as const;
export const REGROUP_AFTER_RAON = {
  scene:'CS-GARAM-SC0340', step:'move', message:'journal.regroupAfterRaon',
} as const;
export const DEPART_FOR_FORK = {
  scene:'CS-GARAM-SC0395', step:'go', message:'journal.departForFork',
} as const;
export const CONFIRM_HIGH_ROAD_ARRIVAL = {
  scene:'CS-GARAM-SC0396', step:'high', message:'journal.confirmHighRoadArrival',
} as const;
export const CONFIRM_CENTER_ARRIVAL = {
  scene:'CS-GARAM-SC0401', step:'center', message:'journal.confirmCenterArrival',
} as const;
export const READ_RETURN_TO_ISEULON = {
  scene:'CS-GARAM-SC0410', step:'home', message:'journal.readReturnToIseulon',
} as const;
export const CONFIRM_PARTY_RALLY = {
  scene:'CS-GARAM-SC0394', step:'move', message:'journal.confirmPartyRally',
} as const;
export const PARTY_DESCENT = {
  scene:'CS-GARAM-SC0379', step:'down', message:'journal.partyDescendsAlone',
} as const;
export const EXPEDITION_VALLEY_SURVEY = {
  scene:'CS-GARAM-SC0375', step:'go', message:'journal.surveyExpeditionValley',
} as const;
export const EXPEDITION_FORMATION_ACTION = {
  scene:'CS-GARAM-SC0375', step:'guild', message:'journal.confirmExpeditionParty',
} as const;
// 원고 속 지명은 대화에 유지하고 이동 안내에는 현장 역할만 표시한다.
const TRAVEL_LABELS = [
  {scene:'CS-GARAM-SC0407', step:'s01', message:'journal.findHandoverPoint'},
  {scene:'CS-GARAM-SC0409', step:'s01', message:'journal.findReturnMeeting'},
] as const;

export function garamTravelLabel(step: GaramStep, t:(key:string)=>string) {
  const guide = TRAVEL_LABELS.find(entry=>entry.scene === step.sceneId && entry.step === step.stepId);
  return guide ? t(guide.message) : step.region?.label;
}

export const ARCHIVE_RETURN = {scene:'CS-GARAM-SC0406', step:'return', message:'journal.enterRecordDesk'} as const;
export const GARAM_ARRIVAL_ACTIONS = [
  ARCHIVE_RETURN,
  EXPEDITION_FORMATION_ACTION,
  WALK_WITH_RAON,
  REGROUP_AFTER_RAON,
  {scene:'CS-GARAM-SC0345', step:'arrive', message:'journal.receiveMissingShipmentReport'},
  {scene:'CS-GARAM-SC0346', step:'road', message:'journal.loadingSiteArrival'},
  {scene:'CS-GARAM-SC0351', step:'up', message:'journal.upperGalleryLook'},
  {scene:'CS-GARAM-SC0352', step:'go', message:'journal.cuttingExitLook'},
  {scene:'CS-GARAM-SC0357', step:'road', message:'journal.prepareLookoutRoute'},
  {scene:'CS-GARAM-SC0358', step:'rear', message:'journal.prepareRearHandover'},
  {scene:'CS-GARAM-SC0361', step:'road', message:'journal.prepareOuterLookout'},
  {scene:'CS-GARAM-SC0367', step:'go', message:'journal.checkLookoutRetreat'},
  {scene:'CS-GARAM-SC0367', step:'return', message:'journal.reviewLookoutReport'},
  {scene:'CS-GARAM-SC0373', step:'return', message:'journal.prepareMapHandover'},
  EXPEDITION_VALLEY_SURVEY,
  {scene:'CS-GARAM-SC0377', step:'go', message:'journal.meetPassageOfficer'},
  {scene:'CS-GARAM-SC0378', step:'road', message:'journal.prepareRockAscent'},
  DEPART_FOR_FORK,
  CONFIRM_HIGH_ROAD_ARRIVAL,
  CONFIRM_CENTER_ARRIVAL,
  READ_RETURN_TO_ISEULON,
  CONFIRM_PARTY_RALLY,
  PARTY_DESCENT,
  {scene:'CS-GARAM-SC0381', step:'quietFirst', message:'journal.checkCallBoundary'},
  {scene:'CS-GARAM-SC0381', step:'hearLast', message:'journal.callBackForHelp'},
  {scene:'CS-GARAM-SC0381', step:'hearFirst', message:'journal.callBackForHelp'},
  {scene:'CS-GARAM-SC0381', step:'quietLast', message:'journal.checkCallBoundary'},
  {scene:'CS-GARAM-SC0383', step:'go', message:'journal.checkClothSightline'},
  {scene:'CS-GARAM-SC0385', step:'go', message:'journal.guardEssentialPassage'},
  {scene:'CS-GARAM-SC0389', step:'visit', message:'journal.confirmLowerRoadReception'},
  {scene:'CS-GARAM-SC0393', step:'secondCarry', message:'journal.sendEvacuationTeamNext'},
  {scene:'CS-GARAM-SC0393', step:'secondEnter', message:'journal.sendEntryTeamNext'},
  {scene:'CS-GARAM-SC0402', step:'move', message:'journal.confirmSideStep'},
  {scene:'CS-GARAM-SC0403', step:'side', message:'journal.checkSideFoothold'},
  {scene:'CS-GARAM-SC0404', step:'side', message:'journal.checkSwarmFlank'},
  {scene:'CS-GARAM-SC0405', step:'walk', message:'journal.meetHandoverTeam'},
  {scene:'CS-GARAM-SC0348', step:'road', message:'journal.speakToShelteredWorkers'},
  CUT_SUPPLY_LINE,
  {scene:VOICE_DEVICE_SCENE, step:'reach', message:'journal.approachVoiceDevice'},
  DISCONNECT_VOICE_DEVICE,
  TEST_SITE_APPROACH,
  {scene:VOICE_BOUNDARY_SCENE, step:'silentFirst', message:'journal.listenForSilence'},
  {scene:VOICE_BOUNDARY_SCENE, step:'silentLast', message:'journal.listenForSilence'},
  {scene:VOICE_BOUNDARY_SCENE, step:'voiceFirst', message:'journal.listenForWords'},
  {scene:VOICE_BOUNDARY_SCENE, step:'voiceLast', message:'journal.listenForWords'},
  ...ROUTE_ACTIONS,
  {scene:ROOT_CORRIDOR_SCENE, step:'road', message:'journal.crossLastRoot'},
  {scene:SLOPE_SCENE, step:'side', message:'journal.checkBeastSlope'},
  {scene:SLOPE_SCENE, step:'stop', message:'journal.agreeReturnPoint'},
  {scene:VALLEY_SCENE, step:'leftFirst', message:'journal.locateLeftRock'},
  {scene:VALLEY_SCENE, step:'leftLast', message:'journal.locateLeftRock'},
  {scene:VALLEY_SCENE, step:'rightFirst', message:'journal.locateRightRock'},
  {scene:VALLEY_SCENE, step:'rightLast', message:'journal.locateRightRock'},
] as const;

export const FOREST_LOOKOUT = {
  scene:'CS-GARAM-SC0305', step:'high', message:'journal.forestLookout',
} as const;

// 선택지 자체는 공개하지 않고, 원장에 목표가 없을 때만 현재 위치에 맞는 안내를 사용한다.
export function garamObjective(step:GaramStep, away:boolean, t:(key:string)=>string) {
  const inspection = FIELD_INSPECTIONS.find(entry=>entry.scene === step.sceneId && entry.step === step.stepId);
  if (inspection) return t(inspection.prompt);
  const routeAction = ROUTE_ACTIONS.find(entry=>entry.scene === step.sceneId && entry.step === step.stepId);
  if (routeAction) return t(routeAction.message);
  // 관측 바위에 도착한 뒤에는 필드 경로를 다시 선택하지 않는다.
  if (step.sceneId === FOREST_LOOKOUT.scene && step.stepId === FOREST_LOOKOUT.step) {
    return t(FOREST_LOOKOUT.message);
  }
  // 이야기 속 지명과 현재 맵 이름이 달라 길 안내는 실제 목적지에 맞춘다.
  if (away && step.sceneId === ARCHIVE_RETURN.scene && step.stepId === ARCHIVE_RETURN.step) {
    return t('journal.findRecordDesk');
  }
  if (!away) {
    const arrival = GARAM_ARRIVAL_ACTIONS.find(entry=>entry.scene === step.sceneId && entry.step === step.stepId);
    if (arrival) return t(arrival.message);
  }
  if (step.objective?.trim()) return step.objective;
  if (away && step.sceneId === QUARRY_LOOKOUT_SCENE && step.stepId && !step.region?.label) {
    const objectiveKey = lookoutObjectives.get(step.stepId);
    if (objectiveKey) return t(objectiveKey);
  }
  if (step.op!==CHOICE_STEP) return undefined;
  return away ? t('journal.garamChoiceTravel') : t('journal.garamChoiceHere');
}
