import {
  ENCOUNTER_RESERVATION_PATH,
  BATTLE_COMMAND_PATH,
  PREPARING_BATTLE_STATUS,
  ACTIVE_BATTLE_STATUS,
  BATTLE_READY_ACTION,
  BATTLE_END_TURN_ACTION,
  BATTLE_SURRENDER_ACTION,
  BATTLE_AUTO_PLAY_ACTION
} from './encounter-contract.mjs';
import {SCOUT_COMMAND_PATH} from './scout-receipt.mjs';
import {PLAYER_SESSION_PATHS, SESSION_END_CODES, PROXY_CONNECTION_INTERRUPTED} from './player-session-contract.mjs';
import {EQUIPMENT_INVENTORY_PATH} from './equipment-paths.mjs';

// API 전송값을 화면 문구와 분리한다. 이동·스토리 재시도 계약은 travelContract에서 관리한다.
export const BATTLE_WIN = 'WIN';
export const GAME_API_PATH = {
  reviewBattle: '/v1/game/battle-reviews',
  studyKnowledge: '/v1/game/knowledge/study',
  practiceAction: '/v1/game/actions/practice',
  switchStoryCharacter: '/v2/players/me/story-characters',
  deleteWorldCharacter: '/v2/players/me/story-characters/open-world/delete',
  createPlayer: '/v2/players/me',
  seasonPoints: '/v1/world/season-points',
  seasonShop: "/v1/world/season-shop",
  equipmentPreview: '/v1/world/equipment-preview',
  inheritance: "/v1/world/inheritance",
  track: '/v1/world/tracks',
  deliveryOpen: '/v1/world/deliveries/open',
  deliverySubmit: '/v1/world/deliveries/submit',
  guildSettings: '/v1/world/guild-settings',
  regionReport: '/v1/world/region-reports',
  researchReport: '/v1/world/research-reports',
  explore: '/v1/game/skills/explore',
  scout: SCOUT_COMMAND_PATH,
  joinSpectator: '/v1/game/spectating/join',
  communityLogin: '/v1/auth/community/login',
  ...PLAYER_SESSION_PATHS,
  communityWorld: '/v1/community/world',
  communityMove: '/v1/community/move',
  communityAttack: '/v1/community/attack',
  communityExplorations: '/v1/community/explorations',
  battleCommands: BATTLE_COMMAND_PATH,
  worldDestination: '/v1/maps/destination',
  transitions: '/v1/maps/transitions',
  cancelEncounter: '/v1/game/encounters/cancel',
  reserveEncounter: ENCOUNTER_RESERVATION_PATH,
  readyEncounter: '/v1/game/encounters/ready',
  resume: '/v1/world/resume',
  away: '/v1/world/away',
  firstAid: '/v1/game/skills/first-aid',
  leaveSpectator: '/v1/game/spectating/leave',
  protectMaterial: '/v1/game/materials/protection',
  useConsumable: '/v1/game/consumables/use',
  partyCommands: '/v1/game/party/commands',
  messages: '/v1/game/messages',
  equipment: EQUIPMENT_INVENTORY_PATH,
  storyOpening: '/v1/game/story/opening',
  storyIllustrations: '/v1/game/story/illustrations/',
} as const;

export const DEVELOPER_MAP_PATH = {
  mapRestore: '/v1/developer/map-restore',
  mapMove: '/v1/developer/map-move',
} as const;

export const GAME_ERROR_CODE = {
  explorationCooldown: 'EXPLORATION_COOLDOWN',
  scoutOutOfRange: "SCOUTING_OUT_OF_RANGE",
  proxyRefused: 'DEV_API_REFUSED',
  proxyInterrupted: PROXY_CONNECTION_INTERRUPTED,
  workerUnavailable: 'WORKER_UNAVAILABLE',
  worldWorkshopPending: 'WORLD_WORKSHOP_PENDING',
  worldSettlementPending: 'WORLD_SETTLEMENT_PENDING',
  invalidResponse: 'INVALID_API_RESPONSE',
  ...SESSION_END_CODES,
} as const;

export {PREPARING_BATTLE_STATUS};
export {ACTIVE_BATTLE_STATUS};
export const PHYSICAL_ACTIVITY_SKILL = 'physical_activity';

export const BATTLE_ACTION_TYPE = {
  stance: 'STANCE',
  guard: 'GUARD',
  endTurn: BATTLE_END_TURN_ACTION,
  surrender: BATTLE_SURRENDER_ACTION,
  ready: BATTLE_READY_ACTION,
  move: 'MOVE',
  attack: 'ATTACK',
  skill: 'SKILL',
  autoPlay: BATTLE_AUTO_PLAY_ACTION,
} as const;

export const PLAYER_GAME_MODE = {
  lobby: 'LOBBY',
  reserved: 'RESERVED',
  inBattle: 'IN_BATTLE',
  away: 'AWAY',
} as const;

export const continuousBattleActions = [
  BATTLE_ACTION_TYPE.move, BATTLE_ACTION_TYPE.attack, BATTLE_ACTION_TYPE.skill,
] as const;
export type BattleOverlayMode = typeof continuousBattleActions[number];

// 개별 명령의 추가 응답은 해당 화면의 파서가 확인한다.
export type FieldCommandResult = {scouting?: unknown; tracking?: TrackReceipt};
export type TrackReceipt = {trackId:string; toolInstanceId?:string; fpCost:number; createdAt:number; fixed:boolean;
  direction:"column_positive"|"column_negative"|"row_positive"|"row_negative";
  speciesId?:string; nameTranslations?:Record<"ko"|"en",string>; groupMinimum?:1|2|4};
export type FieldCommandHandler = (currentCommandResult: FieldCommandResult) => void;

export const BATTLE_PREPARATION_FAILED = 'PREPARATION_FAILED';
export const ATTACK_SKILL_ID = {
  longswordGuard: 'longsword_guard', physicalGuard: 'physical_guard', longswordParry: 'longsword_parry',
  longswordPoint: 'longsword_point', longswordDouble: 'longsword_turn_cut', longswordDisengage: 'longsword_disengage',
  longswordWindPath: 'longsword_wind_path', longswordReturnWind: 'longsword_return_wind',
  longswordThrust: 'longsword_thrust',
  longswordCut: 'longsword_cut', longswordHarassingCut: 'longsword_harassing_cut',
  longswordGapThrust: 'longsword_gap_thrust', spearThrust: 'spear_thrust',
  longswordStrongStrike: 'longsword_strong_strike', longswordPushKick: 'longsword_push_kick',
} as const;
