import {garamTravelLabel, ARCHIVE_RETURN, CHOICE_STEP, CLEAR_CART_ROUTE, DEPART_FOR_FORK, CONFIRM_HIGH_ROAD_ARRIVAL, CONFIRM_CENTER_ARRIVAL, READ_RETURN_TO_ISEULON, CONFIRM_PARTY_RALLY, PARTY_DESCENT, EXPEDITION_VALLEY_SURVEY, CUT_SUPPLY_LINE, DISCONNECT_VOICE_DEVICE, DOOR_ROUTE_INSPECTION, ESCORT_TO_ROCK, FIELD_INSPECTIONS, FOREST_LOOKOUT, GARAM_ARRIVAL_ACTIONS, REAR_FLAG_SCENE, REGROUP_AFTER_RAON, ROOT_CORRIDOR_SCENE, SLOPE_SCENE, TEST_SITE_APPROACH, VALLEY_SCENE, VOICE_COMPARISON, WALK_WITH_RAON} from '../client/garamStep';
import {OpeningImage} from './OpeningImage';
import {openReading, outsideStoryRegion, scheduleStoryAdvance, type ReadingPlayback, type createCharacterStory} from '@slime/engine/story';
import {BATTLE_STEP} from './depotLocation';
import {DepotField} from './StoryEventMaze';
import {useEffect, useRef, useState} from 'preact/hooks';
import {storyObjectiveLines, storyScreen, type CharacterStep, type StoryReadingBookmark} from '../client/characterStoryStep';
import {STORY_TRAVEL_ACTION} from '../client/travelContract';
import type {Position} from '../client/types';
import {useTranslation} from '../i18n';
import {StoryScreenPlayer} from './StoryScreenPlayer';
import {STORY_STEP_OPERATION, STORY_PLAYBACK_STATUS} from '../client/story-playback.mjs';

const COMPLETED = STORY_PLAYBACK_STATUS.completed;

const ROUTE_ACTIONS = new Set(['route', 'walk', 'arrival']);
const FRAME_SHOWN = 'SHOWN';
const FINISH_STORY_INSPECTION = 'FINISH_INSPECTION';

const companionRoleLabels = {
  defender: 'journal.escortRole',
  attacker: 'journal.attackRole',
  combatant: 'journal.combatRole',
  guardOnly: 'journal.guardRole',
} as const;

export function renderStoryCompanions(
  {companions: members, companionsText: names}: CharacterStep,
  t: ReturnType<typeof useTranslation>['t'],
  locale: ReturnType<typeof useTranslation>['locale'],
) {
  if (!members?.length) {
    return names?.length ? <p>{t('app.storyTeam')} · {names.join(' · ')}</p> : null;
  }
  return <p>
    <strong>{t('journal.storyCompanions')} · </strong>
    {members.map(member =>
      `${member.nameTranslations[locale] ?? member.nameTranslations.ko} (${t(companionRoleLabels[member.role])})`
    ).join(', ')}
  </p>;
}

export interface StoryPanelConfig {
  story: ReturnType<typeof createCharacterStory>;
  openingAction: string;
  completedMessage: string;
  mazeBookmark: string;
  objective: (step:CharacterStep, away:boolean, t:(key:string)=>string)=>string | undefined;
  destination?: (step:CharacterStep, away:boolean)=>string | null;
}

const WITHDRAWAL_SCENE = 'CS-GARAM-SC0171';
const SIGNAL_INVESTIGATION_STEP = 'signal';
const MEETING_SCENE = 'CS-GARAM-SC0173';
const MEETING_RECORD_STEPS = new Set([
  'proof', 's05', 's06', 's07', 's08', 's09', 's10', 's11', 's12',
  's13', 's14', 's15', 's16', 'submit',
]);
const CORRECTION_SCENE = 'CS-GARAM-SC0188';
const GUILD_RECORD_SCENE = 'CS-GARAM-SC0203';
const GUILD_REQUEST_LABELS = new Map<string, 'journal.requestReedRecords' | 'journal.requestWheelRecords'>([
  ['reed', 'journal.requestReedRecords'],
  ['wheel', 'journal.requestWheelRecords'],
] as const);
const LOST_CART_SCENE = 'CS-GARAM-SC0198';
const RECORD_NOTE_STEP = 'note';
const CORRIDOR_SCENE = 'CS-GARAM-SC0267';
const CORRIDOR_STEP = 'route';
const ROUTE_COMPARISON_STEPS = new Map([
  ['CS-GARAM-SC0178', 'route'],
  ['CS-GARAM-SC0228', 'stop'],
  [CORRIDOR_SCENE, CORRIDOR_STEP],
]);
const SIGNAL_SCENE = 'CS-GARAM-SC0168';
const SIGNAL_POST_STEP = 'post';
// 다른 장면에서 같은 단계 ID가 물품 반환이나 조사에 쓰이므로 이동 전용 단계만 지정한다.
const OLD_ROUTE_SCENE = 'CS-GARAM-SC0204';
const SAMPLE_CART_SCENE = 'CS-GARAM-SC0212';
const SLUICE_SCENE = 'CS-GARAM-SC0261';
const REFLECTOR_SCENE = 'CS-GARAM-SC0266';
const CHOICE_QUESTIONS = [
  {scene: SLUICE_SCENE, step: 'order', message: 'journal.chooseSluiceOrder'},
  {scene: REFLECTOR_SCENE, step: 'first', message: 'journal.chooseReflectorOrder'},
  {scene: CORRIDOR_SCENE, step: CORRIDOR_STEP, message: 'journal.chooseCargoRoute'},
] as const;
// 조사 결과에 행동명만 돌아온 경우에 한해 완료 문구를 표시한다.
const EXIT_ROUTE_INSPECTION = {scene: 'CS-GARAM-SC0298', step: 'split', target: 'split', message: 'journal.exitRouteFinding', prompt: 'journal.inspectExitRoute'} as const;
// 마지막 목표가 고정된 장면만 조작 화면과 같은 문구로 마무리한다.
const WRAP_UP_OBJECTIVES = new Map<string,string>([
  [CUT_SUPPLY_LINE.scene, CUT_SUPPLY_LINE.message],
  [ESCORT_TO_ROCK.scene, ESCORT_TO_ROCK.message],
  [DISCONNECT_VOICE_DEVICE.scene, DISCONNECT_VOICE_DEVICE.message],
  [WALK_WITH_RAON.scene, WALK_WITH_RAON.message],
  [DEPART_FOR_FORK.scene, DEPART_FOR_FORK.message],
  [CONFIRM_HIGH_ROAD_ARRIVAL.scene, CONFIRM_HIGH_ROAD_ARRIVAL.message],
  [CONFIRM_CENTER_ARRIVAL.scene, CONFIRM_CENTER_ARRIVAL.message],
  [READ_RETURN_TO_ISEULON.scene, READ_RETURN_TO_ISEULON.message],
  [CONFIRM_PARTY_RALLY.scene, CONFIRM_PARTY_RALLY.message],
  [PARTY_DESCENT.scene, PARTY_DESCENT.message],
  [EXPEDITION_VALLEY_SURVEY.scene, EXPEDITION_VALLEY_SURVEY.message],
  [REGROUP_AFTER_RAON.scene, REGROUP_AFTER_RAON.message],
  [VOICE_COMPARISON.scene, VOICE_COMPARISON.prompt],
  [TEST_SITE_APPROACH.scene, TEST_SITE_APPROACH.message],
  [DOOR_ROUTE_INSPECTION.scene, DOOR_ROUTE_INSPECTION.prompt],
  [EXIT_ROUTE_INSPECTION.scene, EXIT_ROUTE_INSPECTION.prompt],
  [SLOPE_SCENE, 'journal.agreeReturnPoint'],
  [CLEAR_CART_ROUTE.scene, CLEAR_CART_ROUTE.message],
]);
const MEETING_NOTE_SCENE = 'CS-GARAM-SC0363';
const FOREST_WATCH_SCENE = 'CS-GARAM-SC0312';
const HIGH_LOOKOUT_SCENE = 'CS-GARAM-SC0314';
const MULTI_INSPECTION_NOTES = [
  {scene:'CS-GARAM-SC0347', step:'lock', notes:new Map([
    ['lock', 'journal.sharedCargoLock'],
    ['check', 'journal.ownerCargoCheck'],
    ['exit', 'journal.emergencyCargoLane'],
  ])},
  {scene:'CS-GARAM-SC0320', step:'highGate', notes:new Map([
    ['highGate', 'journal.highGateView'],
    ['lowGate', 'journal.lowGateView'],
  ])},
  {scene:'CS-GARAM-SC0315', step:'rock', notes:new Map([
    ['rock', 'journal.glintRock'],
    ['ridge', 'journal.glintRidge'],
    ['gap', 'journal.glintGap'],
    ['light', 'journal.glintLight'],
  ])},
  {scene:FOREST_WATCH_SCENE, step:'depth', notes:new Map([
    ['depth', 'journal.deepFootprint'],
    ['stone', 'journal.displacedStone'],
    ['water', 'journal.remainingStream'],
  ])},
  {scene:HIGH_LOOKOUT_SCENE, step:'below', notes:new Map([
    ['below', 'journal.blockedLowerSteps'],
    ['above', 'journal.upperLanding'],
  ])},
];
const FOREST_ROUTE_SCENE = 'CS-GARAM-SC0321';
const FOREST_DEVICE_SCENE = 'CS-GARAM-SC0319';
const FOREST_COVER_SCENE = 'CS-GARAM-SC0318';
const BEAST_LEDGE_SCENE = 'CS-GARAM-SC0316';
const INSPECTION_SUMMARIES = [
  {scene:'CS-GARAM-SC0337', step:'otherFirst', target:'otherFirst', message:'journal.cellReply', resumeStory:true},
  {scene:'CS-GARAM-SC0337', step:'otherLast', target:'otherLast', message:'journal.cellReply', resumeStory:true},
  {scene:'CS-GARAM-SC0337', step:'listedFirst', target:'listedFirst', message:'journal.listedCells', resumeStory:true},
  {scene:'CS-GARAM-SC0337', step:'listedLast', target:'listedLast', message:'journal.listedCells', resumeStory:true},
  {scene:'CS-GARAM-SC0337', step:'extra', target:'extra', message:'journal.unlistedCaptive', resumeStory:true},
  {scene:'CS-GARAM-SC0352', step:'match', target:'match', message:'journal.supplyMarkFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0354', step:'check', target:'check', message:'journal.missingReceiptFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0356', step:'compare', target:'compare', message:'journal.supplyDetourFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0357', step:'cart', target:'cart', message:'journal.guardedCartFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0358', step:'check', target:'check', message:'journal.handoverDutiesFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0358', step:'support', target:'support', message:'journal.overlappingRostersFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0359', step:'compare', target:'compare', message:'journal.proposalEvidenceFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0359', step:'scope', target:'scope', message:'journal.proposalRecipientsFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0360', step:'compare', target:'compare', message:'journal.conflictingTermsFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0361', step:'watch', target:'watch', message:'journal.cartWidthFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0361', step:'line', target:'line', message:'journal.waitingLineFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0365', step:'plan', target:'plan', message:'journal.narrowApproachFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0366', step:'goods', target:'goods', message:'journal.returnedCargoFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0367', step:'watch', target:'watch', message:'journal.divergingSupplyRoutes', resumeStory:true},
  {scene:'CS-GARAM-SC0369', step:'check', target:'check', prompt:'journal.checkHandoverRoles', message:'journal.handoverLookoutFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0372', step:'compare', target:'compare', message:'journal.valleyCartDirectionFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0372', step:'mark', target:'mark', message:'journal.bridgeEvacuationFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0375', step:'check', target:'check', message:'journal.expeditionHandoverFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0376', step:'bridge', target:'bridge', message:'journal.bridgeTrafficFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0376', step:'path', target:'path', message:'journal.cliffPassageFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0377', step:'track', target:'track', message:'journal.lowerExitTracksFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0378', step:'look', target:'look', message:'journal.singleFileFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0378', step:'test', target:'test', message:'journal.frameWidthFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0378', step:'mark', target:'mark', message:'journal.frameDropoffFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0379', step:'record', target:'record', message:'journal.highObservationRecord', resumeStory:true},
  {scene:'CS-GARAM-SC0380', step:'width', target:'width', message:'journal.handoffFrameClearance', resumeStory:true},
  {scene:'CS-GARAM-SC0381', step:'compare', target:'compare', message:'journal.repeatedRescueCall', resumeStory:true},
  {scene:'CS-GARAM-SC0382', step:'check', target:'check', message:'journal.workerAcrossRoad', resumeStory:true},
  {scene:'CS-GARAM-SC0383', step:'watch', target:'watch', message:'journal.upperGuardRoute', resumeStory:true},
  {scene:'CS-GARAM-SC0383', step:'empty', target:'empty', message:'journal.cartClearToMove', resumeStory:true},
  {scene:'CS-GARAM-SC0385', step:'match', target:'match', message:'journal.lookoutStaffShortage', resumeStory:true},
  {scene:'CS-GARAM-SC0386', step:'check', target:'check', message:'journal.evacuationPassage', resumeStory:true},
  {scene:'CS-GARAM-SC0387', step:'compare', target:'compare', message:'journal.turningWheelTracks', resumeStory:true},
  {scene:'CS-GARAM-SC0387', step:'gate', target:'gate', message:'journal.civilianExitClear', resumeStory:true},
  {scene:'CS-GARAM-SC0388', step:'compare', target:'compare', message:'journal.convoyLoadingGap', resumeStory:true},
  {scene:'CS-GARAM-SC0390', step:'compare', target:'compare', message:'journal.centralResponseUncertainty', resumeStory:true},
  {scene:'CS-GARAM-SC0390', step:'scout', target:'scout', message:'journal.coveredRetreatPath', resumeStory:true},
  {scene:'CS-GARAM-SC0391', step:'list', target:'list', message:'journal.missingCargoReceiver', resumeStory:true},
  {scene:'CS-GARAM-SC0393', step:'mark', target:'mark', message:'journal.crossingSingleTeam', resumeStory:true},
  {scene:'CS-GARAM-SC0394', step:'cover', target:'cover', message:'journal.openFlankPath', resumeStory:true},
  {scene:'CS-GARAM-SC0394', step:'compare', target:'compare', message:'journal.visibleLightLimit', resumeStory:true},
  {scene:'CS-GARAM-SC0395', step:'change', target:'change', message:'journal.returnTeamStopSignal', resumeStory:true},
  {scene:'CS-GARAM-SC0395', step:'ready', target:'ready', message:'journal.evacuationClothRaised', resumeStory:true},
  {scene:'CS-GARAM-SC0396', step:'compare', target:'compare', message:'journal.convoyEscortPassword', resumeStory:true},
  {scene:'CS-GARAM-SC0397', step:'exit', target:'exit', message:'journal.openReturnExit', resumeStory:true},
  {scene:'CS-GARAM-SC0400', step:'record', target:'record', message:'journal.rescueLedgerEnd', resumeStory:true},
  {scene:'CS-GARAM-SC0400', step:'compare', target:'compare', message:'journal.residualReaction', resumeStory:true},
  {scene:'CS-GARAM-SC0401', step:'watch', target:'watch', message:'journal.rescuePathPebbles', resumeStory:true},
  {scene:'CS-GARAM-SC0402', step:'look', target:'look', message:'journal.centralLinkGap', resumeStory:true},
  {scene:'CS-GARAM-SC0402', step:'center', target:'center', message:'journal.stablePathToCenter', resumeStory:true},
  {scene:'CS-GARAM-SC0403', step:'back', target:'back', message:'journal.brightStoneRetreat', resumeStory:true},
  {scene:'CS-GARAM-SC0403', step:'check', target:'check', message:'journal.sharedReturnRoute', resumeStory:true},
  {scene:'CS-GARAM-SC0405', step:'reaction', target:'reaction', message:'journal.swarmPassageClosed', resumeStory:true},
  {scene:'CS-GARAM-SC0406', step:'scope', target:'scope', message:'journal.archiveConsentChecked', resumeStory:true},
  {scene:'CS-GARAM-SC0349', step:'check', target:'check', message:'journal.workRosterFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0350', step:'floor', target:'floor', message:'journal.sharedStairFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0348', step:'compare', target:'compare', message:'journal.attendanceConsentFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0346', step:'watch', target:'watch', message:'journal.loadingSiteFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0346', step:'parts', target:'parts', message:'journal.cargoToolsFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0345', step:'compare', target:'compare', message:'journal.cargoRecipientFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0345', step:'route', target:'route', message:'journal.unreportedRouteFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0344', step:'plan', target:'plan', message:'journal.returnEscortFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0342', step:'compare', target:'compare', message:'journal.basinReceiptFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0342', step:'last', target:'last', message:'journal.finalShipmentFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0340', step:'compare', target:'compare', message:'journal.simultaneousSignalFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0339', step:'compare', target:'compare', message:'journal.supportLineFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0339', step:'path', target:'path', message:'journal.arrayPathFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0336', step:'compare', target:'compare', message:'journal.residualLightFinding', resumeStory:true},
  {scene:'CS-GARAM-SC0324', step:'test', target:'test', message:'journal.stretcherTurn', resumeStory:true},
  {scene:REAR_FLAG_SCENE, step:'check', target:'check', message:'journal.rearFlagSignal', resumeStory:true},
  {scene:FOREST_ROUTE_SCENE, step:'far', target:'far', message:'journal.distantRockView', resumeStory:true},
  {scene:FOREST_ROUTE_SCENE, step:'width', target:'width', message:'journal.corridorClearance', resumeStory:true},
  {scene:FOREST_ROUTE_SCENE, step:'match', target:'match', message:'journal.evacuationCandidate', resumeStory:true},
  {scene:FOREST_DEVICE_SCENE, step:'compare', target:'compare', message:'journal.deviceDirectionFinding', resumeStory:true},
  {scene:FOREST_COVER_SCENE, step:'tool', target:'tool', message:'journal.platformShavings', resumeStory:true},
  {scene:FOREST_COVER_SCENE, step:'cover', target:'cover', message:'journal.coveredDevice', resumeStory:true},
  {scene:BEAST_LEDGE_SCENE, step:'base', target:'base', message:'journal.whiteStoneEdge', resumeStory:true},
  {scene:BEAST_LEDGE_SCENE, step:'stay', target:'stay', message:'journal.whiteStoneCrossing', resumeStory:true},
  {scene: HIGH_LOOKOUT_SCENE, step:'base', target:'base', message:'journal.lookoutReferenceRock'},
  {scene: FOREST_WATCH_SCENE, step:'compare', target:'compare', message:'journal.sunlightReports'},
  EXIT_ROUTE_INSPECTION,
  ...FIELD_INSPECTIONS,
  {scene: ROOT_CORRIDOR_SCENE, step: 'ground', target: 'ground', message: 'journal.rootGroundFinding', resumeStory:true},
  {scene: ROOT_CORRIDOR_SCENE, step: 'compare', target: 'compare', message: 'journal.rootCarvingFinding', resumeStory:true},
  {scene: VALLEY_SCENE, step: 'map', target: 'map', message: 'journal.kiranRockFinding'},
  {scene: SLOPE_SCENE, step: 'mark', target: 'mark', message: 'journal.slopeBearingFinding'},
  {scene: VALLEY_SCENE, step: 'eastLast', target: 'eastLast', message: 'journal.trunkOffsetFinding'},
  {scene: VALLEY_SCENE, step: 'eastFirst', target: 'eastFirst', message: 'journal.trunkOffsetFinding'},
  {scene: VALLEY_SCENE, step: 'westLast', target: 'westLast', message: 'journal.branchOffsetFinding'},
  {scene: VALLEY_SCENE, step: 'westFirst', target: 'westFirst', message: 'journal.branchOffsetFinding'},
  {scene: FOREST_LOOKOUT.scene, step: 'compare', target: 'compare', message: 'journal.forestPathFinding'},
  {scene: 'CS-GARAM-SC0304', step: 'base', target: 'base', message: 'journal.firstMarkerFinding', prompt: 'journal.alignTelescope'},
  {scene: 'CS-GARAM-SC0304', step: 'range', target: 'range', message: 'journal.sightRangeFinding'},
  {scene: 'CS-GARAM-SC0301', step: 'check', target: 'check', message: 'journal.repairHandoverFinding'},
  {scene: 'CS-GARAM-SC0302', step: 'compare', target: 'compare', message: 'journal.ridgeMarkerFinding'},
  {scene: 'CS-GARAM-SC0303', step: 'check', target: 'check', message: 'journal.custodyDeskFinding'},
  {scene: SAMPLE_CART_SCENE, step: 'ledge', target: 'ledge', message: 'journal.cartFootingFinding'},
  {scene: 'CS-GARAM-SC0224', step: 'handle', target: 'handle', message: 'journal.loadingDoorInspected'},
  {scene: 'CS-GARAM-SC0225', step: 'compare', target: 'compare', message: 'journal.handleComparisonFinding'},

  {scene: 'CS-GARAM-SC0253', step: 'work', target: 'work', message: 'journal.repairQueueFinding'},
  {scene: 'CS-GARAM-SC0254', step: 'trace', target: 'trace', message: 'journal.grassTracksFinding'},
  {scene: 'CS-GARAM-SC0254', step: 'water', target: 'water', message: 'journal.blockedDrainFinding'},
  {scene: 'CS-GARAM-SC0255', step: 'level', target: 'level', message: 'journal.deepToeFinding'},
  {scene: 'CS-GARAM-SC0256', step: 'observe', target: 'observe', message: 'journal.ledgeViewFinding'},
  {scene: 'CS-GARAM-SC0257', step: 'flow', target: 'flow', message: 'journal.herdFlowFinding'},
  {scene: 'CS-GARAM-SC0258', step: 'gate', target: 'gate', message: 'journal.lowerWorkshopFinding'},
  {scene: 'CS-GARAM-SC0259', step: 'maps', target: 'maps', message: 'journal.warningForkFinding'},
  {scene: 'CS-GARAM-SC0260', step: 'people', target: 'people', message: 'journal.returningWorkersFinding'},
  {scene: SLUICE_SCENE, step: 'handle', target: 'handle', message: 'journal.sluiceHandleFinding'},
  {scene: 'CS-GARAM-SC0263', step: 'trace', target: 'trace', message: 'journal.boxDustFinding'},
  {scene: 'CS-GARAM-SC0264', step: 'direction', target: 'direction', message: 'journal.landingStairsFinding'},
  {scene: 'CS-GARAM-SC0264', step: 'back', target: 'back', message: 'journal.returnRockFinding'},
  {scene: 'CS-GARAM-SC0265', step: 'feet', target: 'feet', message: 'journal.ledgeEndFinding'},
  {scene: REFLECTOR_SCENE, step: 'frame', target: 'frame', message: 'journal.reflectorBeamFinding'},
  {scene: 'CS-GARAM-SC0271', step: 'mark', target: 'mark', message: 'journal.handoffMarkFinding'},
  {scene: 'CS-GARAM-SC0272', step: 'sign', target: 'sign', message: 'journal.floodedPassageFinding'},
  {scene: 'CS-GARAM-SC0273', step: 'terms', target: 'terms', message: 'journal.trialLoadFinding'},
  {scene: 'CS-GARAM-SC0275', step: 'compare', target: 'compare', message: 'journal.mapCopyFinding'},
  {scene: 'CS-GARAM-SC0278', step: 'path', target: 'path', message: 'journal.cartReturnFinding'},
  {scene: 'CS-GARAM-SC0278', step: 'match', target: 'match', message: 'journal.shelterRouteFinding'},
  {scene: 'CS-GARAM-SC0279', step: 'sign', target: 'sign', message: 'journal.hoistSupportFinding'},
  {scene: 'CS-GARAM-SC0281', step: 'wear', target: 'wear', message: 'journal.metalEdgeFinding'},
  {scene: 'CS-GARAM-SC0281', step: 'watch', target: 'watch', message: 'journal.guardRouteFinding'},
  {scene: 'CS-GARAM-SC0281', step: 'match', target: 'match', message: 'journal.fittingSiteFinding'},
  {scene: 'CS-GARAM-SC0283', step: 'compare', target: 'compare', message: 'journal.blankLineFinding'},
  {scene: 'CS-GARAM-SC0284', step: 'compare', target: 'compare', message: 'journal.observationSourceFinding'},
] as const;
const ROAD_STEP = 'road';
const ROAD_DESTINATIONS = new Map<string, string>([
  [OLD_ROUTE_SCENE, 'journal.oldRouteObservation'],
  ['CS-GARAM-SC0209', 'journal.sharedRouteCheckpoint'],
  [SAMPLE_CART_SCENE, 'journal.sampleCartLedge'],
  ['CS-GARAM-SC0213', 'journal.sampleCartEntrance'],
] as const);
const CUSTODIAN_MEETINGS = new Set(['goReed', 'goWheel']);
const DESTINATION_ACTION_LABELS = [
  {scene: FOREST_WATCH_SCENE, step: 'receive', message: 'journal.receiveWitnessTimes'},
  {scene: 'CS-GARAM-SC0222', step: 'exit', message: 'journal.inspectWorkerExit'},
  {scene: 'CS-GARAM-SC0222', step: 'entry', message: 'journal.inspectConvoyEntrance'},
  {scene: 'CS-GARAM-SC0257', step: 'dry', message: 'journal.inspectCatchmentExit'},
  {scene: 'CS-GARAM-SC0268', step: 'divide', message: 'journal.prepareCargoSpace'},
  {scene: 'CS-GARAM-SC0268', step: 'width', message: 'journal.checkCargoClearance'},
  {scene: 'CS-GARAM-SC0268', step: 'compare', message: 'journal.compareCrateHeight'},
  {scene: 'CS-GARAM-SC0269', step: 'check', message: 'journal.checkReturnMarker'},
  {scene: 'CS-GARAM-SC0270', step: 'ground', message: 'journal.handOverLocalMap'},
  {scene: 'CS-GARAM-SC0270', step: 'size', message: 'journal.planTrialLoad'},
  {scene: 'CS-GARAM-SC0283', step: 'home', message: 'journal.enterArchiveWithOriginal'},
  {scene: 'CS-GARAM-SC0284', step: 'enter', message: 'journal.enterStarwellArchive'},
  FOREST_LOOKOUT,
  ...GARAM_ARRIVAL_ACTIONS,
  {scene: 'CS-GARAM-SC0296', step: 'ridge', message: 'journal.prepareRidgeTravel', hint: 'journal.ridgeTravelHint'},
] as const;
const ESCORT_RETURN = {scene: 'CS-GARAM-SC0251', step: 'return', origin: 'crystal-cut'} as const;
const ARRIVAL_STEPS = new Map([
  [SIGNAL_SCENE, new Set([SIGNAL_POST_STEP])],
  ['CS-GARAM-SC0177', new Set(['return'])],
  ['CS-GARAM-SC0179', new Set(['near', 'next', 'far'])],
  ['CS-GARAM-SC0194', new Set(['reed', 'wheel'])],
  ['CS-GARAM-SC0200', new Set(['travel'])],
  ['CS-GARAM-SC0218', new Set(['return'])],
  ['CS-GARAM-SC0220', new Set([ROAD_STEP])],
  ['CS-GARAM-SC0221', new Set(['return'])],
  ['CS-GARAM-SC0229', new Set(['walkHigh', 'walkLow'])],
  ['CS-GARAM-SC0230', new Set(['meetup'])],
  ['CS-GARAM-SC0233', new Set(['wide', 'side'])],
  ['CS-GARAM-SC0236', new Set(['return'])],
  ['CS-GARAM-SC0238', new Set(['arrive'])],
  ['CS-GARAM-SC0240', new Set([ROAD_STEP])],
  ['CS-GARAM-SC0243', new Set(['return'])],
  ['CS-GARAM-SC0245', new Set(['meet'])],
  ['CS-GARAM-SC0247', new Set(['rear'])],
  ['CS-GARAM-SC0248', new Set(['fork'])],
  ['CS-GARAM-SC0249', new Set(['arrive'])],
  [ESCORT_RETURN.scene, new Set<string>([ESCORT_RETURN.step])],
  ['CS-GARAM-SC0253', new Set(['meet'])],
  ['CS-GARAM-SC0254', new Set([ROAD_STEP, 'hall'])],
  ['CS-GARAM-SC0255', new Set(['arrive'])],
  ['CS-GARAM-SC0257', new Set(['reach'])],
  ['CS-GARAM-SC0258', new Set(['back'])],
  [SLUICE_SCENE, new Set([ROAD_STEP, 'toHigh', 'toLow', 'return'])],
  ['CS-GARAM-SC0263', new Set(['bridge'])],
  ['CS-GARAM-SC0268', new Set(['long', 'short'])],
  ['CS-GARAM-SC0269', new Set(['outer', 'inner'])],
  ['CS-GARAM-SC0270', new Set(['return'])],
  ['CS-GARAM-SC0273', new Set(['back', 'start'])],
]);
const BEFORE_SIGNAL_GUIDE = new Set([SIGNAL_POST_STEP, 's02', 's03', 's04']);

export function CharacterStoryStepPanel({onReadLine, commandPending=false, counter, previousOpening, config, needsRepair, brokenLongsword, entryCell, readingPlayback, preparationControls, needsRecovery=false, resting, step, hero, disabled, failed, submit, position, mapId, resume, storyReadingBookmark, currentPlayerId}:{
  onReadLine?: (page:number, speaker:string, line:string) => void;
  commandPending?:boolean;
  counter?: {number:number; total:number};
  previousOpening?: {current:string};
  config:StoryPanelConfig;
  needsRepair?:boolean;
  brokenLongsword?:boolean;
  entryCell?:Position;
  readingPlayback?:ReadingPlayback;
  needsRecovery?:boolean;
  preparationControls?:import('preact').ComponentChildren;
  storyReadingBookmark?:StoryReadingBookmark; currentPlayerId:string;
  resting:boolean; step:CharacterStep; hero:string; disabled:boolean; failed:boolean; submit:(action:string)=>void;
  position:Position; mapId:string; resume:()=>void;
}) {
  const {t, locale}=useTranslation();
  const [guideOpen,setGuideOpen] = useState(false);
  const showGuide = step.sceneId === SIGNAL_SCENE && !!step.stepId &&
    !BEFORE_SIGNAL_GUIDE.has(step.stepId) && step.op !== STORY_STEP_OPERATION.complete;
  const [loaded,setLoaded]=useState(false);
  const [broken,setBroken]=useState(false);
  const region=step.region;
  const destination=entryCell ?? region?.position;
  const multipleEntries=(region?.cells?.length ?? 0)>1;
  const inspectionIsComplete = step.action === FINISH_STORY_INSPECTION;
  const inspectionHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    if (inspectionIsComplete) inspectionHeadingRef.current?.focus();
  },[inspectionIsComplete,step.requestId]);
  const away=outsideStoryRegion(step,mapId,position);
  const summary = INSPECTION_SUMMARIES.find(entry => entry.scene === step.sceneId && entry.step === step.stepId);
  // 결과 대조와 서버 전송에는 원본을 쓰고 화면에만 구체적인 조사 방법을 표시한다.
  const prompt = step.op === STORY_STEP_OPERATION.inspect && summary && 'prompt' in summary
    ? t(summary.prompt) : undefined;
  const displayStep = prompt ? {
    ...step, objective:prompt,
    targets:step.targets?.map(target=>target.id === summary?.target
      ? {...target,label:prompt} : target),
  } : step;
  const frame = config.story.present(displayStep, currentPlayerId, step.op === STORY_STEP_OPERATION.complete, away);
  const objective = config.objective(displayStep,away,t);
  const indoorName = config.destination?.(step, away);
  const opening=step.op===STORY_STEP_OPERATION.show;
  const animate=step.status===STORY_PLAYBACK_STATUS.waitAnimation && !step.readingTurns?.length;
  const fieldCue=animate && step.fieldStage?.pendingDirection && step.fieldStage.mapId===mapId;
  const canAdvance = !step.eventMaze?.stage && animate && !disabled && !failed && !away && (!opening || loaded);
  useEffect(() => scheduleStoryAdvance(step, canAdvance, !!fieldCue, submit),
    [step.requestId, step.action, step.durationMs, canAdvance, fieldCue]);
  const reading = openReading(frame.readingKey, {
    playback: readingPlayback,
    memory: storyReadingBookmark,
    storage: step.eventMaze?.stage ? {key: config.mazeBookmark, open: () => sessionStorage} : undefined,
  });
  // 요청별 첫 렌더에서만 복원한다. 배우 연출로 넘어가도 새 요청에 설정을 이어 저장한다.
  const initialPage = useRef<number | undefined>(undefined);
  const page = initialPage.current ??= reading.restore();
  useEffect(()=>{
    if (readingPlayback && step.requestId) reading.save(page);
  },[readingPlayback, step.requestId]);
  if (step.status === COMPLETED) {
    if (!frame.ending) return <p>{t('journal.storyNextScenePending')}</p>;
    return <p class="story-ending-banner" role="status">{t(config.completedMessage)}</p>;
  }
  if (!step.requestId) return <p role="alert">{t('journal.storyPending')}</p>;
  const base=import.meta.env.VITE_API_BASE_URL || '';
  if (opening) return <section class="story-opening">
    <div class="opening-playback-controls">
      {counter && <span aria-live="polite">{counter.number} / {counter.total}</span>}
      <button disabled={disabled} onClick={()=>submit(FRAME_SHOWN)}>{t('journal.nextFrame')}</button>
    </div>
    {!broken && <OpeningImage source={base + step.url} description={step.illustration?.alt || t(counter ? 'journal.openingTitle' : 'journal.storyTitle')}
      previous={previousOpening ?? {current:''}} ready={loaded}
      onLoad={()=>setLoaded(true)} onError={()=>setBroken(true)} />}
    {broken && <button onClick={()=>setBroken(false)}>{t('journal.retryImage')}</button>}
  </section>;
  // 필드 연출의 길이는 서버 승인 후 Phaser에서 한 번만 소비한다.
  if (fieldCue && step.action && !away && !failed)
    return <p role="status">{t('journal.fieldDirection')}</p>;
  const stage=step.eventMaze?.stage && <DepotField maze={step.eventMaze} disabled={disabled || failed || !!away}
    onComplete={()=>{if (animate && step.action) submit(step.action)}}/>;
  if (stage && animate && !failed) return stage;
  const returnToRest = resting && !away && step.op === BATTLE_STEP;
  const battleBlocked = needsRecovery && !away && !returnToRest && step.op === BATTLE_STEP;
  const reward = step.completionReward;
  const wrapUpObjective = step.sceneId && WRAP_UP_OBJECTIVES.get(step.sceneId);
  const {summary: closingStoryScene, final: finalStoryScene, orderedFindingIds} = frame;
  const currentActionLabel = inspectionIsComplete ? step.finishLabel : step.label || (away ? garamTravelLabel(step, t) : region?.label);
  const currentInspectionFindings = step.findings ?? {};
  const inspecting = !away && step.op === STORY_STEP_OPERATION.inspect;
  const showTimeline = !away && step.sceneId === WITHDRAWAL_SCENE && step.stepId === SIGNAL_INVESTIGATION_STEP;
  const showInspectionSummary = inspecting && inspectionIsComplete;
  const remaining = Object.keys(frame.options ?? {}).length;
  const showInspectionProgress = inspecting && !inspectionIsComplete && remaining > 0;
  const choiceQuestion = !away && step.op === CHOICE_STEP && !step.objective?.trim() && remaining === 2
    ? CHOICE_QUESTIONS.find(entry => entry.scene === step.sceneId && entry.step === step.stepId)
    : undefined;
  const question = commandPending && remaining > 0 ? t('app.commandBusy')
    : showInspectionProgress ? t('journal.inspectionProgress', {completed:orderedFindingIds.length, remaining})
    : choiceQuestion ? t(choiceQuestion.message)
    : undefined;
  const observationNotes = inspecting ? MULTI_INSPECTION_NOTES.find(
    entry => entry.scene === step.sceneId && entry.step === step.stepId,
  )?.notes : undefined;
  const findingRows = orderedFindingIds.map(id => {
    const label = step.targets?.find(target => target.id === id)?.label;
    const result = currentInspectionFindings[id];
    // 일부 장면은 관찰문 대신 행동명과 완료 버튼 문구만 돌려준다.
    const labelOnly = !!label && (result === label ||
      (inspecting && !!step.finishLabel && result === `${label} · ${step.finishLabel}`));
    const useSummary = labelOnly && showInspectionSummary && summary && id === summary.target;
    // 선택 순서와 무관하게 서버가 확인한 단서에만 관찰 내용을 붙인다.
    const observation = labelOnly ? observationNotes?.get(id) : undefined;
    const finding = observation ? t(observation) : useSummary ? t(summary.message) : labelOnly ? label : result;
    return {id, label, finding, labelOnly: labelOnly && !useSummary, useSummary};
  });
  const singleFinding = showInspectionSummary && findingRows.length === 1 ? findingRows[0] : undefined;
  const singleFindingLabel = singleFinding?.useSummary && prompt ? prompt : singleFinding?.label;
  const findingsPanel = findingRows.length > 0 && <section class="story-inspection">
    <h4 ref={inspectionHeadingRef} tabIndex={-1} autoFocus={showInspectionSummary}>
      {t(singleFinding?.labelOnly ? 'journal.completedInspection' : 'journal.storyInspectionRecords')}
    </h4>
    <ul role="list" class={observationNotes ? "story-observations" : undefined}>{findingRows.map(({id, label, finding, useSummary}) => {
      if (useSummary) return <li key={id}>{finding}</li>;
      const includesLabel = label && (finding === label || finding.startsWith(label + ' '));
      return <li key={id}>{label && !includesLabel
        ? <><strong class="story-finding-label">{label}</strong> {finding}</>
        : finding}</li>;
    })}</ul>
  </section>;
  // 길 안내를 마친 뒤에는 기존 목표를 본문에 남기고 서버의 동일한 행동을 확인한다.
  const roadDestination = step.stepId === ROAD_STEP && step.sceneId
    ? ROAD_DESTINATIONS.get(step.sceneId) : undefined;
  const arrivalStep = step.sceneId && step.stepId && ARRIVAL_STEPS.get(step.sceneId)?.has(step.stepId);
  // 호송 시작 전에는 서버가 출발지를, 구판 귀환 저장에는 인수 지점을 내려준다.
  const escortDeparture = step.sceneId === ESCORT_RETURN.scene && step.stepId === ESCORT_RETURN.step &&
    region?.position.mapId === ESCORT_RETURN.origin;
  const reachedRoute = !escortDeparture && !away && !!region && step.op === STORY_STEP_OPERATION.interact &&
    !!step.action && (roadDestination || arrivalStep || ROUTE_ACTIONS.has(step.action)) && !!objective;
  const atDestination = !away && !indoorName && region?.position.mapId === mapId &&
    destination?.column === position.column && destination.row === position.row;
  const destinationLabel = escortDeparture && atDestination ? 'journal.escortDeparture'
    : (reachedRoute || atDestination) && !multipleEntries ? 'journal.garamReachedEntry'
    : away && !indoorName && region?.position.mapId === mapId ? 'journal.garamLocalDestination'
    : away && !indoorName && region ? 'journal.garamTravelMap'
    : 'journal.garamDestination';
  const destinationAction = atDestination && step.op === STORY_STEP_OPERATION.interact
    ? DESTINATION_ACTION_LABELS.find(entry => entry.scene === step.sceneId && entry.step === step.stepId)
    : undefined;
  const destinationActionLabel = destinationAction?.message;
  const guildRequest = !away && step.sceneId === GUILD_RECORD_SCENE && step.stepId &&
    step.op === STORY_STEP_OPERATION.interact && GUILD_REQUEST_LABELS.get(step.stepId);
  const label = closingStoryScene ? t(finalStoryScene ? 'journal.garamFinishStory' : 'journal.garamNextScene')
    : frame.opening ? t(config.openingAction)
    : returnToRest ? t('journal.returnToRest')
    : step.op === BATTLE_STEP ? t('journal.garamBattle')
    : singleFinding?.useSummary && summary && 'resumeStory' in summary && summary.resumeStory ? t('journal.garamResumeHere')
    : destinationActionLabel ? t(destinationActionLabel)
    : guildRequest ? t(guildRequest)
    : reachedRoute ? t('journal.confirmRouteArrival')
    : currentActionLabel || (step.op === STORY_STEP_OPERATION.arrive ? t('journal.garamArrive') : step.objective || t('journal.nextLine'));
  // 표시 중인 단일 행동이 목표 전체를 담으면 삽화 아래에서 같은 문장을 반복하지 않는다.
  const singleAction = !away && step.action && !step.readingTurns?.length && !remaining &&
    !closingStoryScene && !inspecting && !frame.opening && step.op !== BATTLE_STEP && step.op !== STORY_STEP_OPERATION.say;
  const onlyInspection = showInspectionProgress && remaining === 1 && !step.readingTurns?.length
    ? Object.values(frame.options ?? {})[0] : undefined;
  const visibleAction = singleAction ? label : onlyInspection ?? singleFindingLabel;
  const archiveApproach = away && step.sceneId === ARCHIVE_RETURN.scene && step.stepId === ARCHIVE_RETURN.step;
  const actionDetail = archiveApproach ? objective : visibleAction || currentActionLabel;
  const objectiveLines = storyObjectiveLines(objective, actionDetail, step.op === BATTLE_STEP);
  // 장면에 적힌 지명과 실제 필드가 다를 수 있어 이동 좌표를 먼저 안내한다.
  const showSceneGuide = away && region && destination && !stage &&
    (step.op === STORY_STEP_OPERATION.arrive || (!step.label && region.label && step.op === STORY_STEP_OPERATION.say));
  const showCorrection = step.sceneId === CORRECTION_SCENE && step.stepId === RECORD_NOTE_STEP;
  const showCartRecord = step.sceneId === LOST_CART_SCENE && step.stepId === RECORD_NOTE_STEP;
  const showMeetingRecord = step.sceneId === MEETING_SCENE && step.stepId && MEETING_RECORD_STEPS.has(step.stepId);
  const compareRoutes = !!step.sceneId && !!step.stepId && ROUTE_COMPARISON_STEPS.get(step.sceneId) === step.stepId;
  const choicePromptVisible = step.op === CHOICE_STEP && !away && remaining > 0 && !step.objective?.trim();
  // 접점에서는 만남 버튼으로 다음 행동을 안내하고, 관측 지점에는 장소만 남긴다.
  const arrivedOnOldRoute = step.sceneId === OLD_ROUTE_SCENE && atDestination && singleAction;
  const meetingCustodian = arrivedOnOldRoute && step.stepId && CUSTODIAN_MEETINGS.has(step.stepId);
  const objectiveText = atDestination && singleAction && roadDestination
    ? t(roadDestination) : objectiveLines.objective;
  const showObjective = !observationNotes && !destinationActionLabel && !meetingCustodian && !guildRequest && !choicePromptVisible && objective && (!visibleAction || objectiveLines.detail !== undefined);
  return <>
    {guildRequest && <p class="garam-objective">{t('journal.guildRecordFields')}</p>}
    {!away && showCartRecord &&
      <section class="story-meeting" aria-label={t('journal.cartRecord')}>
        <strong>{t('journal.cartRecord')}</strong>
        <dl>
          <dt>{t('journal.cartIdentityLabel')}</dt><dd>{t('journal.cartIdentity')}</dd>
          <dt>{t('journal.cartDateLabel')}</dt><dd>{t('journal.cartDate')}</dd>
        </dl>
      </section>}
    {!away && (showMeetingRecord || showCorrection) &&
      <section class="story-meeting" aria-label={t('journal.meetingRecord')}>
        <strong>{t('journal.meetingRecord')}</strong>
        {showCorrection ? <dl>
          <dt>{t('journal.observedSignalLabel')}</dt><dd>{t('journal.observedSignal')}</dd>
          <dt>{t('journal.correctedReportLabel')}</dt><dd>{t('journal.correctedReport')}</dd>
          <dt>{t('journal.pendingHandoverLabel')}</dt><dd>{t('journal.pendingHandover')}</dd>
        </dl> : <dl>
          <dt>{t('journal.meetingDateLabel')}</dt><dd>{t('journal.meetingDate')}</dd>
          <dt>{t('journal.meetingObservationLabel')}</dt><dd>{t('journal.meetingObservation')}</dd>
          <dt>{t('journal.meetingMessengerLabel')}</dt><dd>{t('journal.meetingMessenger')}</dd>
        </dl>}
      </section>}
    {showGuide && <details onToggle={event=>setGuideOpen(event.currentTarget.open)}>
      <summary>{t('journal.signalGuide')}</summary>
      <dl>
        <dt>{t('journal.signalDaily')}</dt><dd>{t('journal.signalDailyMeaning')}</dd>
        <dt>{t('journal.signalStop')}</dt><dd>{t('journal.signalStopMeaning')}</dd>
      </dl>
    </details>}
    {stage}
    <StoryScreenPlayer pauseAutomaticPlayback={showGuide && guideOpen} currentStoryScreen={{...storyScreen(step,frame,away),question,compareRoutes}} heroName={hero} imageBaseUrl={base}
      onReadLine={onReadLine} readingPlayback={readingPlayback}
      initialReadingPage={page}
      onPlaybackChange={readingPlayback ? reading.save : undefined}
      onReadingPageChange={reading.save}
      showCommandProgress={commandPending && !remaining && !closingStoryScene}
      actionsAreDisabled={disabled} onStoryAction={action=>{
        if (away || returnToRest) resume();
        else if (!battleBlocked) submit(action);
      }}
      allowAutomaticPlayback={!failed && step.op===STORY_STEP_OPERATION.say && !away}
      beforePrimaryAction={brokenLongsword && step.op === BATTLE_STEP ? <>
        <p role="status" class="story-weapon-warning">{t('journal.storyBrokenLongsword')}</p>
        {preparationControls}
      </> : step.fieldPractice && !away ? <>{preparationControls}
        <button disabled={disabled} onClick={resume}>{t("journal.escortPractice")}</button>
      </> : showInspectionSummary ? <>{findingsPanel}{preparationControls}</> : showTimeline ? <>
        {preparationControls}
        <section style={{width:'100%'}}>
          <strong>{t('journal.signalTimeline')}</strong>
          <ol>
            <li>{t('journal.signalShutdown')}</li>
            <li>{t('journal.signalWithdrawal')}</li>
            <li>{t('journal.signalObservation')}</li>
          </ol>
          <p>{t('journal.signalSuspicion')}</p>
        </section>
      </> : preparationControls} showControlsWhileReading
      afterChoices={showInspectionProgress && findingsPanel}
      primaryStoryAction={away ? {
          id:STORY_TRAVEL_ACTION.returnToObjective,
          label:t('journal.storyShowArrival'),
          autoFocus:!preparationControls && !resting && !needsRecovery && !disabled,
        }
        : step.action && step.op!==STORY_STEP_OPERATION.say ? {
          id:step.action,label,disabled:battleBlocked,
          autoFocus:!!region && !step.fieldPractice && !closingStoryScene && !inspecting &&
            step.op !== BATTLE_STEP && !remaining && !preparationControls,
        } : undefined}>
      {closingStoryScene ? <section class="garam-summary">
        {frame.endingImage && <img class="story-ending-art" src={frame.endingImage} alt="" width="960" height="540"/>}
        <div class="garam-summary-body">
          <h4>{t('journal.garamWrapUp')}</h4>
          {!step.objective && step.sceneId === MEETING_NOTE_SCENE && <p>{t('journal.meetingNoteSummary')}</p>}
          {step.objective && <dl>
            <dt>{t('journal.garamObjective')}</dt>
            <dd>{wrapUpObjective ? t(wrapUpObjective) : step.objective}</dd>
          </dl>}
          {reward && <div>
            <strong>{t('journal.garamCompletionReward')}</strong>
            <p>{[reward.cp && `+${reward.cp} CP`, reward.sp && `+${reward.sp} SP`,
              reward.fp && `+${reward.fp} FP`, reward.heal && t('journal.garamRecovery',{percent:reward.heal})]
              .filter(Boolean).join(' · ')}</p>
            {!!reward.fp && <p>{t('journal.garamTravelSupport')}</p>}
          </div>}
          <p role="status">{commandPending ? t('app.commandBusy')
            : t(finalStoryScene ? 'journal.garamFinishHint' : 'journal.garamContinueHint')}</p>
        </div>
      </section> : showObjective && <p class="garam-objective"><strong>{t('journal.garamObjective')} · </strong>{objectiveText}</p>}
      {singleAction && destinationAction && 'hint' in destinationAction &&
        <p class="garam-objective">{t(destinationAction.hint, {button: t('journal.storyShowArrival')})}</p>}
      {!away && !!step.comparisonRecords?.length && <dl class="garam-comparison">
        {step.comparisonRecords.map(record=><div key={record.title}>
          <dt>{record.title}</dt>
          <dd>{record.text}</dd>
        </div>)}
      </dl>}
      {!showSceneGuide && (away || step.op===BATTLE_STEP) && objectiveLines.detail && <p>{objectiveLines.detail}</p>}
      {region && destination && !stage && <p>
        <strong>{t(destinationLabel)} · </strong>
        {indoorName ? t(indoorName) : <>
          {region.mapNameTranslations?.[locale] ?? region.mapNameTranslations?.ko ?? region.position.mapId}
          {(!multipleEntries || entryCell) && <> ({destination.column}, {destination.row})</>}
          {multipleEntries && <> · {t(entryCell ? (away ? 'journal.garamRouteEntry' : 'journal.garamReachedEntry') : 'journal.garamMultipleEntries')}</>}
        </>}
      </p>}
      {showSceneGuide && objectiveLines.detail && <p>
        <strong>{t('journal.storySceneGuide')} · </strong>{objectiveLines.detail}
      </p>}
      {renderStoryCompanions(step, t, locale)}
      {needsRepair && step.op === BATTLE_STEP &&
        <details class="story-weapon-warning">
          <summary>{t('journal.storyRepairSummary')}</summary>
          <p>{t('journal.storyRepairRoute')}</p>
        </details>}
      {step.recommendedPower != null && <div class="story-power">
        <strong>{step.playerPower == null
          ? t('journal.storyRecommendedPower', {recommended:step.recommendedPower})
          : t('journal.storyPower', {recommended:step.recommendedPower, current:step.playerPower})}</strong>
        {step.playerPower != null && step.playerPower < step.recommendedPower &&
          <p>{t('journal.storyPowerHint', {gap:step.recommendedPower - step.playerPower})}</p>}
      </div>}
      {!showInspectionSummary && !showInspectionProgress && findingsPanel}
    </StoryScreenPlayer>
  </>;
}
