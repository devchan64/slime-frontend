import {type BattleOverlayMode, continuousBattleActions, GAME_API_PATH, BATTLE_ACTION_TYPE, PLAYER_GAME_MODE} from '../client/gameContract';
import {ENTER_WORLD_PATH, FIELD_MODE, STORY_COMMAND_PATH} from '../client/travelContract';
import {recoveryGuide} from './recoveryGuide';
import {rendererFailureNotice} from '../game/rendererFailure';
import {garamObjective, outsideStoryRegion, garamStep, type StoryReadingBookmark} from '../client/garamStep';
import {withFinalAction} from '../game/battle/actionTimeline';
import {depotBattleName} from './depotLocation';
import {canUseCostumes} from '../client/costumeAccess';
import {protagonistName} from '../client/protagonist';
import {SpectatorBattleChat, SpectatorBattleView} from './SpectatorBattle';
import {EquipmentPanel} from './EquipmentPanel';
import type {BagEquipmentSelection} from '../client/equipment';
import {CityFacilityGuide} from './CityFacilityGuide';
import {PartyFormationPanel} from './PartyFormationPanel';
import {resumeBattleActions,canRevealBattleOutcome,readBattleActionSettings,skipPendingBattleActions} from '../game/battle/actionSettings';
import {BattleActionSettings,useBattleActionSettings} from './BattleActionSettings';
import {observeBattleMapLayout} from './battleMapLayout';
import {MapViewportReturn} from './MapViewportReturn';
import {useRenderPerformanceSettings,RenderPerformanceSettings,RenderPerformanceOverlay} from './RenderPerformance';
import {playbackMusicKey, useMapBackgroundMusic, MapMusicSettingsControl} from './MapBackgroundMusic';
import {DeveloperToolsPanel} from './DeveloperToolsPanel';
import {AutomaticBattlePatternPanel} from './AutomaticBattlePatternPanel';
import {DirectMessages} from './DirectMessages';
import {ParcelArrivalNotice} from './ParcelArrivalNotice';
import {CostumeInventoryPanel} from './CostumeInventoryPanel';
import {ChannelPanel} from './ChannelPanel';
import {WorldMapPanel} from './WorldMapPanel';
import {MainEventJournal} from './MainEventJournal';
import {PlayerSaveSlots} from './PlayerSaveSlots';
import { FieldRestControls } from './FieldRestControls';
import { FieldFirstAid } from './FieldFirstAid';
import { BorrowedLoansPanel } from './BorrowedLoansPanel';
import { AccountRewardsPanel, type AccountStorageCategory } from "./AccountRewardsPanel";
import { BagPanel } from "./BagPanel";
import { noticeText, LocalizedError, type Notice } from '../client/notice';
import { FieldInterruptionNotice } from './FieldInterruptionNotice';
import { fieldTravel } from './fieldTravel';
import {isHealthDepleted} from '../client/health-state.mjs';
import { localizedMonsters } from '../client/monsterText';
import { BattleReport } from "./BattleReport";
import { ChatGate } from "./ChatGate";
import { LanguageSelect } from './LanguageSelect';
import { useTranslation, getLocale } from '../i18n';
import { localizedFieldMap, localizedMapName } from '../client/mapText';
import { FieldPoints } from "./FieldPoints";
import { AchievementsPage } from "./AchievementsPage";
import { approachMonster } from "./encounterNavigation";
import { ChatPanel } from "./ChatPanel";
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { useMinimumLoading } from "./useMinimumLoading";
import { FieldPanel, FieldSelection, FieldEventShortcuts, resolveTrackedFieldMonster, type Walking } from "./FieldPanel";
import { canAffordFieldStep, storyRouteSummary } from "./terrainMovementCost";
import { enteredGaramDestination, storyFieldDestination, storyMovementLocked, arrivalAfterDirection, activatedStoryMarker, fieldRoute, storyDestinationRoute, storyDestinationRegion, shouldConfirmStoryArrival, sameCell as same } from "./fieldNavigation";
import { FieldMapHelp, FieldSelectionHelp } from "./FieldMapHelp";
import { PlayerSettings } from "./PlayerSettings";
import { PlayerSelectionCard } from "./PlayerSelectionCard";
import {observedStoryReturn} from "../game/storyDirector.mjs";
import { StoryProloguePanel, isStoryBattlePreparation, requiresStoryAction, storyDefeatId, prepareStoryRetry } from "./StoryProloguePanel";
import { WorldDrawer } from "./WorldDrawer";
import { BattlePanel, BattleTurnOrder } from "./BattlePanel";
import { consumeCognitoCallback, finishCognitoLogout, InvalidAuthorizationRequestError, startCognitoLogin } from "../client/cognitoLogin";
import { Client, usesDevelopmentAccounts } from "../client/api";
import { watchBrowserResume } from "../client/browserResume";
import type { Position, State } from "../client/types";
import type { createGame } from "../game/createGame";
import { calculateFieldMovementPause } from '../game/terrain/movementTransition';
const loginIllustration = new URL("../../../slime-assets/assets/ui/login/slime-welcome-v1.png", import.meta.url).href;
const RESULT_NAMES: Record<string, string> = {
  WIN: "battle.resultWin",
  LOSE: "battle.resultLose",
  TIMEOUT: "battle.resultTimeout",
  SURRENDER: "battle.resultSurrender",
  PREPARATION_FAILED: "battle.resultPreparationFailed",
};
const BATTLE_OUTCOME_READING_MS = 2500;
const STORY_DRAWER = 'story';
const STORY_GROWTH_DRAWER = 'storyGrowth';
const MAP_ZOOM_STEP = 0.15;
const client = new Client();
const allowedEquipmentModes: readonly string[] = [PLAYER_GAME_MODE.lobby, FIELD_MODE, PLAYER_GAME_MODE.away];
let lastFrontendErrorTime = 0;
function reportFrontendError(currentErrorStage:"terrain-validation"|"renderer-init"|"asset-load"|"runtime",currentErrorValue:unknown,currentMapIdentifier?:string) {
  const currentReportTime=Date.now();
  if(!client.tokens || currentReportTime-lastFrontendErrorTime<5000)return;
  lastFrontendErrorTime=currentReportTime;
  const currentErrorObject=currentErrorValue instanceof Error?currentErrorValue:new Error('알 수 없는 오류');
  const currentErrorMessage=currentErrorObject.message.replace(/https?:\/\/\S+/g,'[주소 제거]').replace(/[\r\n]/g,' ').slice(0,500) || '오류 내용 없음';
  const currentErrorType=/^[A-Za-z][A-Za-z0-9]{0,79}$/.test(currentErrorObject.name)?currentErrorObject.name:'Error';
  void client.request('/v1/client-errors',{stage:currentErrorStage,mapId:currentMapIdentifier || "unknown",errorType:currentErrorType,message:currentErrorMessage}).catch(()=>{});
}

function readFieldPickTargets(state: State, fallbackMonsterName: string) {
  return [
    ...state.monsters.filter(monster => monster.state !== 'COOLDOWN').map(monster => ({id:'monster:'+monster.id,name:monster.name ?? fallbackMonsterName,position:monster.position})),
    ...state.members.filter(member => member.mode !== 'IN_BATTLE').map(member => ({id:'member:'+member.id,name:member.name,position:member.position})),
    ...(state.map.buildings ?? []).map(building => ({id:'building:'+building.id,name:building.name,position:building.entrance})),
  ];
}

export function App() {
  const currentBattleActionSettings=useBattleActionSettings();
  const { t, locale } = useTranslation();
  useEffect(() => {
    const handleWindowError = (currentErrorEvent:ErrorEvent) => reportFrontendError("runtime",currentErrorEvent.error || new Error(currentErrorEvent.message),client.state?.map.id);
    const handleUnhandledRejection = (currentRejectionEvent:PromiseRejectionEvent) => reportFrontendError("runtime",currentRejectionEvent.reason,client.state?.map.id);
    window.addEventListener("error",handleWindowError);
    window.addEventListener("unhandledrejection",handleUnhandledRejection);
    return () => {window.removeEventListener("error",handleWindowError);window.removeEventListener("unhandledrejection",handleUnhandledRejection);};
  }, []);

  const battleReportSceneSnapshot = useRef<State | null>(null);
  const [synchronizedOutcome, setSynchronizedOutcome] = useState<string>();
  const [battleReportOpened, setBattleReportOpened] = useState(false);
  const [battleReport, setBattleReport] = useState<NonNullable<State["me"]["lastResult"]> | null>(null);
  const [chatReadyKey, setChatReadyKey] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<State['messages']>([]);
  const [state, setState] = useState<State | null>(null),
    [connected, setConnected] = useState(false),
    [requiresSessionLogin, setRequiresSessionLogin] = useState(false),
    [statusNotice, setStatus] = useState<Notice>(""),
    [busy, setBusy] = useState(false);
  const [verifiedDeveloperSession, setVerifiedDeveloperSession] = useState<string | null>(null);
  const currentDeveloperSession = state && client.tokens ? JSON.stringify([client.tokens.user_id, state.generation]) : null;
  const currentPerformanceSettings = useRenderPerformanceSettings(!!currentDeveloperSession && currentDeveloperSession === verifiedDeveloperSession);
  const [needsDevelopmentPlayer, setNeedsDevelopmentPlayer] = useState(false);
  const [nickname, setNickname] = useState("");
  const [selected, setSelected] = useState<Position | null>(null),
    [chat, setChat] = useState("");
  const [playerPage, setPlayerPage] = useState<"select" | "create" | "settings">("select");
  const [acknowledgedDefeat,setAcknowledgedDefeat]=useState<string>();
  const defeatId=state && storyDefeatId(state.me);
  const showDefeatGuide=!!defeatId && defeatId!==acknowledgedDefeat;
  const storyReadingBookmark: StoryReadingBookmark = useRef(null);
  const [storyEntryGeneration, setStoryEntryGeneration] = useState<number | null>(null);
  const [worldGeneration, setWorldGeneration] = useState<number | null>(null);
  const [playerRoute, setPlayerRoute] = useState(location.hash);
  function navigatePlayerPage(route: string) {
    history.pushState(null, "", route);
    setPlayerRoute(route);
  }
  function openRestartedStory(generation: number) {
    setWorldGeneration(generation);
    setStoryEntryGeneration(generation);
    navigatePlayerPage("#/world");
  }
  useEffect(() => {
    const sync = () => setPlayerRoute(location.hash);
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const settingsAvailable = !battleReport && !!state && !state.battle && !state.me.battleId && state.me.mode !== "IN_BATTLE";
  const automaticPatternPage=settingsAvailable&&playerRoute==='#/menu/automatic-pattern';
  const costumesAvailable=canUseCostumes(state?.me);
  const costumeInventoryPage=settingsAvailable&&costumesAvailable&&playerRoute==='#/menu/costumes';
  const automaticPatternDraft=useRef<{identity:string;rules:NonNullable<State['me']['automaticPattern']>['rules']}|null>(null);
  const currentDraftIdentity=`${client.tokens?.user_id}:${state?.generation}:${state?.epoch}:${state?.me.id}`;
  if(automaticPatternDraft.current?.identity!==currentDraftIdentity)automaticPatternDraft.current=null;
  const menuPage = settingsAvailable && (playerRoute === "#/menu" || (!costumesAvailable && playerRoute === '#/menu/costumes'));
  const userTermsPage = settingsAvailable && playerRoute === "#/terms";
  const gameSettingsPage = settingsAvailable && playerRoute === "#/settings/game";
  const settingsPage = settingsAvailable && playerRoute === "#/players/settings";
  const [selectedBagEquipment,setSelectedBagEquipment] = useState<BagEquipmentSelection | null>(null);
  const [drawer, setDrawer] = useState<typeof STORY_GROWTH_DRAWER | "snapshots" | "channels" | "worldMap" | "nearby" | "party" | "chat" | "player" | "skills" | "bag" | "rewards" | "loans" | "journal" | "story" | "facilities" | "equipment" | null>(null);
  const escortStorage = useRef<string | undefined>(undefined);
  const [initialStorageCategory, setInitialStorageCategory] = useState<AccountStorageCategory>('cards');
  function openAccountStorageCategory(selectedStorageCategory: AccountStorageCategory = 'cards') {
    setInitialStorageCategory(selectedStorageCategory);
    setDrawer("rewards");
  }
  const [journalDestinationOpen,setJournalDestinationOpen]=useState(false);
  const [selectedWorldDestination,setSelectedWorldDestination]=useState<string|undefined>(undefined);
  useEffect(() => { setDrawer(null);setJournalDestinationOpen(false); }, [state?.location.id, state?.battle?.id]);
  useEffect(() => { if (state?.reservation) setDrawer("nearby"); }, [state?.reservation?.id]);
  const [renderedLocation, setRenderedLocation] = useState("");
  const [transferPending, setTransferPending] = useState(false);
  const [preparationNotice, setPreparationError] = useState<Notice>("");
  const [renderNotice, setRenderError] = useState<Notice>("");
  const status = noticeText(statusNotice, locale, t);
  const preparationError = noticeText(preparationNotice, locale, t);
  const renderError = noticeText(renderNotice, locale, t);
  const [fieldPlayback,setFieldPlayback]=useState<"playing"|"paused"|null>(null);
  const pendingStoryReturn=useRef<State|null>(null);
  const [walking, setWalking] = useState<Walking | null>(null);
  const stopWalking = useRef(false);
  const travelConnection = useRef({revision:0, online:false, ready:false});
  function cancelWalking() {
    stopWalking.current = true;
    setWalking(w => w && { ...w, stopping: true });
  }
  const readyRequest = useRef<string | null>(null);
  const [clock, setClock] = useState(Date.now()),
    [renderFailed, setRenderFailed] = useState(false);
  const container = useRef<HTMLDivElement>(null),
    renderer = useRef<ReturnType<typeof createGame> | null>(null);
  const currentBattleAttackId = useRef<string | null>(null);
  const currentBattleOverlayMode = useRef<BattleOverlayMode | null>(null);
  const [pendingArrival,setPendingArrival]=useState<{generation:number;scene:string;beat:number}|null>(null);
  const selectedFieldCommands = useRef<HTMLDivElement>(null);
  const serverOffset = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    client.onState = (s) => {
      serverOffset.current = s.serverTime * 1000 - Date.now();
      const previous = stateRef.current;
      if (previous && previous.me.id !== s.me.id) { setPlayerPage("select"); setNickname(""); }
      if (s.me.lastFieldInterruption?.battleId
          && s.me.lastFieldInterruption.battleId !== previous?.me.lastFieldInterruption?.battleId) {
        stopWalking.current = true;
        setWalking(null);
      }
      // 서버가 확정한 진행 전투는 로컬 플레이어 선택 상태보다 우선한다.
      // 새 필드 입장 명령 없이 기존 전투의 렌더·READY·조작을 복구한다.
      if (s.battle && s.me.mode === "IN_BATTLE" && s.me.battleId === s.battle.id) {
        battleReportSceneSnapshot.current = null;
        setBattleReport(null);
        setWorldGeneration(s.generation);
        if (location.hash !== "#/world") navigatePlayerPage("#/world");
      }
      const result = s.me.lastResult;
      if (previous?.me.id === s.me.id && s.me.mode === FIELD_MODE && !s.me.battleId && result?.battleId
          && result.battleId !== previous.me.lastResult?.battleId) {
        const observedBattle = previous.battle;
        const finalAction = result.finalAction;
        const canObserveResult = observedBattle?.id === result.battleId && previous.generation === s.generation;
        battleReportSceneSnapshot.current = canObserveResult && observedBattle ? {
          ...previous,
          battle: withFinalAction(observedBattle, finalAction),
        } : null;
        setDrawer(null);
        setSynchronizedOutcome(undefined);
        setBattleReportOpened(!canObserveResult);
        setBattleReport(result);
      }
      stateRef.current = s;
      setState(s);
    };
    client.onStatus = (ready, msg, requiresLogin = false) => {
      setRequiresSessionLogin(requiresLogin);
      travelConnection.current.online = ready;
      if (!ready) {
        travelConnection.current.revision++;
        if (requiresLogin) stopWalking.current = true;
      }
      setConnected(ready);
      setStatus(msg);
    };
    client.onChat = setChatMessages;
    client.onChatStatus = ready => { if (!ready) setChatReadyKey(null); };
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const stopResume = watchBrowserResume(document, window, () => {
      void client.resumeSession();
    });
    return () => {
      stopWalking.current = true;
      stopResume();
      clearInterval(timer);
      client.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!usesDevelopmentAccounts && location.pathname === "/auth/callback") {
      void run(async () => {
        const currentAuthorizationRequest = consumeCognitoCallback();
        navigatePlayerPage("#/players");
        setNeedsDevelopmentPlayer(await client.loginWithCognito(currentAuthorizationRequest) === "create");
      });
    }
  }, []);
  const [pickedFieldPositions,setPickedFieldPositions] = useState<Map<string,Position>>(new Map());
  const [chosenFieldTarget,setChosenFieldTarget] = useState('');
  const [trackedMonsterId, setTrackedMonsterId] = useState<string>();
  const trackedFieldMonster = state && trackedMonsterId ? resolveTrackedFieldMonster(state.monsters, trackedMonsterId) : undefined;
  const activeStoryDestination = storyFieldDestination(state?.me.storyPrologue);
  const activeGaramStep = garamStep(state?.me.storyPrologue);
  const storyTravelDestination = activeStoryDestination ?? state?.me.storyPrologue?.destination;
  const storyObjective = activeGaramStep && state
    ? garamObjective(activeGaramStep, outsideStoryRegion(activeGaramStep,state.map.id,state.me.position), t)
    : undefined;
  const storyTravelLabel = storyObjective ?? activeGaramStep?.region?.label ?? activeGaramStep?.label
    ?? state?.me.storyPrologue?.objectiveLabel ?? t('journal.storyShowArrival');
  const selectedStoryDestination = storyTravelDestination && selected && same(selected, storyTravelDestination)
    && state?.map.id === storyTravelDestination.mapId ? storyTravelDestination : null;
  const storyTravelRoute = useMemo(() => state && selectedStoryDestination ?
    storyDestinationRoute(state.me.position, selectedStoryDestination, state.map, storyDestinationRegion(state.me.storyPrologue)) : null,
    [state?.me.position, state?.map, selectedStoryDestination, state?.me.storyPrologue]);
  const activeFieldPosition = trackedMonsterId ? trackedFieldMonster?.position ?? null : selected;
  useEffect(() => {
    if (!trackedMonsterId) return;
    renderer.current?.scene.selectCell(trackedFieldMonster?.position ?? null);
    if (!trackedFieldMonster) {
      setSelected(null);
      setTrackedMonsterId(undefined);
      setChosenFieldTarget(`monster:${trackedMonsterId}`);
    }
  }, [trackedMonsterId, trackedFieldMonster?.position.column, trackedFieldMonster?.position.row]);
  function clearFieldCandidates() {
    setTrackedMonsterId(undefined);
    setPickedFieldPositions(new Map());
    setChosenFieldTarget('');
  }
  const pendingFieldFocus = useRef<Position | null>(null);
  useEffect(() => {
    pendingFieldFocus.current = null;
    clearFieldCandidates();
    setSelected(null);
    renderer.current?.scene.selectCell(null);
  }, [state?.generation, state?.location.id, state?.map.id, state?.battle?.id, state?.battle?.turnId]);
  const [storyCaption,setStoryCaption]=useState("");
  const [storyPictures,setStoryPictures]=useState<import("../game/storyDirector.mjs").StoryPicture[]>([]);
  const [playingStoryMusic,setPlayingStoryMusic]=useState<string|null>(null);
  const storyMusicMap=fieldPlayback?playingStoryMusic:state?.me.storyPrologue?.fieldStage?.music;
  const revealOutcome = canRevealBattleOutcome(battleReport?.battleId, synchronizedOutcome, currentBattleActionSettings.busy);
  const battleReportIsReady = !!battleReport && battleReportOpened;
  const outcomeScene = battleReport ? battleReportSceneSnapshot.current : null;
  const musicKey = state && worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby && state.me.mode !== PLAYER_GAME_MODE.away
    ? playbackMusicKey(state, outcomeScene, battleReportIsReady, storyMusicMap, activeGaramStep)
    : null;
  const currentMusicController = useMapBackgroundMusic(musicKey);
  const storyVolume=useRef(0);
  storyVolume.current=(currentMusicController.currentMusicPreference?.volume??0)/100;
  useEffect(()=>{
    if(renderer.current)renderer.current.scene.storyVolume=storyVolume.current;
  },[currentMusicController.currentMusicPreference?.volume]);
  const inWorld = !battleReportIsReady && !menuPage && !automaticPatternPage && !costumeInventoryPage && !userTermsPage && !settingsPage && !gameSettingsPage && !!state && worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby && state.me.mode !== PLAYER_GAME_MODE.away;
  useEffect(() => {
    if (!inWorld || !container.current) return;
    setRenderFailed(false);
    setRenderError("");
    setRenderedLocation("");
    let disposed = false;
    let canvas: HTMLCanvasElement | null = null;
    const lost = (e: Event) => {
      if (disposed) return;
      e.preventDefault();
      stopWalking.current = true;
      setRenderFailed(true);
      client.disconnect();
      setConnected(false);
      setRenderError({key:"app.webglReconnect"});
      setStatus({key:"app.webglReconnect"});
    };
    let rendererModuleLoaded = false;
    void import("../game/createGame")
      .then(({ createGame }) => {
        if (disposed || !container.current) return;
        rendererModuleLoaded = true;
        renderer.current = createGame(container.current, (position, pickedFieldTargets) => {
          if (disposed) return;
          const pickedGameState = stateRef.current;
          const pickedTargets = pickedGameState && pickedFieldTargets && pickedFieldTargets.length > 1
            ? readFieldPickTargets(pickedGameState, '').filter(target => pickedFieldTargets.includes(target.id)) : [];
          setTrackedMonsterId(undefined);
          setPickedFieldPositions(new Map(pickedTargets.map(target => [target.id, {...target.position}])));
          setChosenFieldTarget('');
          setSelected(position);
        }, currentReadyLocation => {
          if (disposed) return;
          setRenderedLocation(currentReadyLocation);
          if (pendingFieldFocus.current && stateRef.current?.location.id === currentReadyLocation) {
            const selectedFieldFocus = pendingFieldFocus.current;
            pendingFieldFocus.current = null;
            renderer.current?.scene.selectCell(selectedFieldFocus, true);
          }
        }, (message,currentFailureDetail) => {
          if (disposed) return;
          if(currentFailureDetail) reportFrontendError(currentFailureDetail.stage,currentFailureDetail.error,stateRef.current?.map.id);
          stopWalking.current = true;
          setRenderFailed(true);
          setRenderError(message);
          setStatus(message);
        });
        renderer.current.scene.storyVolume=storyVolume.current;
        renderer.current.scene.onStoryCaption=(text,pictures)=>{if(!disposed){setStoryCaption(text);setStoryPictures(pictures);}};
        renderer.current.scene.onStoryMusic=asset=>{if(!disposed)setPlayingStoryMusic(asset);};
        renderer.current.scene.onFieldPlayback=status=>{
          if(disposed)return;
          if(!status)setPlayingStoryMusic(null);
          setFieldPlayback(status);
          if(status==="playing"){
            setDrawer(old=>old==="story"?null:old);
            setStoryEntryGeneration(stateRef.current?.generation??null);
          }
        };
        renderer.current.scene.battlePlaybackBlocked = battlePlaybackBlocked.current;
        renderer.current.scene.setBattleMode(currentBattleOverlayMode.current,currentBattleAttackId.current);
        const initialSceneSnapshot = (battleReport ? battleReportSceneSnapshot.current : null) ?? stateRef.current;
        if (initialSceneSnapshot && renderer.current) {
          renderer.current.scene.setState(localizedMonsters({...initialSceneSnapshot,
          map: localizedFieldMap(initialSceneSnapshot.map, getLocale())}, getLocale()), observedStoryReturn(pendingStoryReturn.current,initialSceneSnapshot));
          pendingStoryReturn.current=null;
        }
        canvas = renderer.current.game.canvas;
        canvas.addEventListener("webglcontextlost", lost);
      })
      .catch((worldInitializationError) => {
        if (disposed) return;
        console.error(`[${new Date().toISOString()}/world/renderer-init] 월드 렌더러 초기화 실패`, worldInitializationError);
        reportFrontendError("renderer-init",worldInitializationError,stateRef.current?.map.id);
        stopWalking.current = true;
        setRenderFailed(true);
        client.disconnect();
        const failure = rendererFailureNotice(worldInitializationError, rendererModuleLoaded);
        setRenderError(failure);
        setStatus(failure);
        setConnected(false);
      });
    return () => {
      disposed = true;
      canvas?.removeEventListener("webglcontextlost", lost);
      setPlayingStoryMusic(null);
      setStoryPictures([]);
      setStoryCaption("");
      setFieldPlayback(null);
      renderer.current?.game.destroy(true);
      renderer.current = null;
    };
  }, [inWorld]);
  useEffect(() => {
    const currentSceneSnapshot = (battleReport ? battleReportSceneSnapshot.current : null) ?? state;
    if (currentSceneSnapshot && renderer.current) {
          renderer.current?.scene.setState(localizedMonsters({...currentSceneSnapshot, map: localizedFieldMap(currentSceneSnapshot.map, locale)}, locale), observedStoryReturn(pendingStoryReturn.current,currentSceneSnapshot));
          pendingStoryReturn.current=null;
        }
    if (battleReport) setSynchronizedOutcome(battleReport.battleId);
  }, [state, locale, battleReport]);
  useEffect(() => {
    if (!revealOutcome || battleReportOpened) return;
    const reportOpeningTimer = window.setTimeout(() => {
      if (!readBattleActionSettings().busy) setBattleReportOpened(true);
    }, BATTLE_OUTCOME_READING_MS);
    return () => window.clearTimeout(reportOpeningTimer);
  }, [battleReport, battleReportOpened, revealOutcome]);
  useEffect(() => {
    if (inWorld && selected && state && !state.battle && !renderer.current?.scene.isPlayingFieldDirection && renderedLocation === state.location.id) {
      selectedFieldCommands.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  }, [selected, inWorld, state?.battle?.id, state?.location.id, renderedLocation]);
  useLayoutEffect(()=>{
    if(!inWorld || !fieldPlayback)return;
    const focus=()=>container.current?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    focus();
    const frame=requestAnimationFrame(focus);
    return ()=>cancelAnimationFrame(frame);
  },[inWorld,fieldPlayback,drawer]);

  const chatKey = state ? `${state.generation}:${state.epoch}:${state.location.id}` : '';
  const chatPending = inWorld && chatReadyKey !== chatKey;
  const loadingRequested = !battleReport && (transferPending || (inWorld &&
    (renderFailed || chatPending || renderedLocation !== state.location.id || !connected || !state.location.roomReady || state.battle?.status === "PREPARING")));
  const { loading, minimumElapsed } = useMinimumLoading(loadingRequested);
  useLayoutEffect(() => {
    travelConnection.current.ready = inWorld && connected && !loading && !loadingRequested;
    if (!inWorld) stopWalking.current = true;
  }, [inWorld, connected, loading, loadingRequested]);
  const battlePlaybackBlocked = useRef(false);
  useLayoutEffect(() => {
    // 재연결 중 수신한 전투 결과는 로딩 창이 사라진 뒤에만 재생한다.
    battlePlaybackBlocked.current = !battleReport && (loading || loadingRequested);
    if (renderer.current) renderer.current.scene.battlePlaybackBlocked = battlePlaybackBlocked.current;
  }, [loading, loadingRequested, battleReport]);
  useEffect(() => {
    if (pendingArrival || fieldPlayback || !state || storyEntryGeneration !== state.generation || !inWorld || loading || transferPending) return;
    if (busy || walking || state.me.mode !== FIELD_MODE) return;
    const currentFieldScene = renderer.current?.scene;
    if (!currentFieldScene || currentFieldScene.isPlayingFieldDirection) return;
    return currentFieldScene.afterPlayerMovement(() => {
      if (currentFieldScene.isPlayingFieldDirection || stateRef.current !== state) return;
      setStoryEntryGeneration(null);
      if (!showDefeatGuide && requiresStoryAction(state.me)) setDrawer("story");
    });
  }, [showDefeatGuide, busy, walking, pendingArrival, fieldPlayback, storyEntryGeneration, inWorld, loading, transferPending, state]);
  const currentLoadingSteps = [
    {label:'app.loadingDestination', complete:!!state && !transferPending},
    {label:'app.loadingMap', complete:!!state && renderedLocation===state.location.id && !renderFailed},
    {label:'app.loadingConnection', complete:connected && !!state?.location.roomReady},
    {label:'app.loadingChat', complete:!!state && !chatPending},
    {label:'app.loadingPreparation', complete:minimumElapsed && state?.battle?.status!=='PREPARING'},
  ];
  const currentCompletedSteps = currentLoadingSteps.filter(currentLoadingStep=>currentLoadingStep.complete).length;

  useEffect(() => {
    const battle = state?.battle;
    if (!battle || battle.status !== "PREPARING" || chatPending || !minimumElapsed || !connected || renderFailed ||
        renderedLocation !== state.location.id || !state.location.roomReady ||
        state.me.requiresStartSpawn || battle.ready?.includes(state.me.id) || readyRequest.current) return;
    const id = battle.id;
    readyRequest.current = id;
    setPreparationError("");
    void client.command(GAME_API_PATH.battleCommands, { action: { type: BATTLE_ACTION_TYPE.ready, battleId: id, turnId: battle.turnId } })
      .catch(e => { if (stateRef.current?.battle?.id === id) setPreparationError(e as Error); })
      .finally(() => { if (readyRequest.current === id) readyRequest.current = null; });
  }, [state, connected, renderedLocation, renderFailed, clock, minimumElapsed, chatPending]);
  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      setStatus(e instanceof InvalidAuthorizationRequestError ? {key: "auth.requestExpired"} : e as Error);
    } finally {
      setBusy(false);
    }
  }
  const command = (path: string, body: Record<string, unknown> = {}, currentResultHandler?: (currentCommandResult: any) => void) =>
    run(async () => {
      const transfer = [ENTER_WORLD_PATH, GAME_API_PATH.transitions, GAME_API_PATH.reserveEncounter, GAME_API_PATH.readyEncounter].includes(path);
      if (transfer) setTransferPending(true);
      try {
        const result = await client.command(path, body);
        currentResultHandler?.(result);
        if (path === "/v2/players/me") {
          setPlayerPage("select");
          setNickname("");
          const entry = await client.command(ENTER_WORLD_PATH);
          openRestartedStory(entry.state.generation);
        }
        if (path === ENTER_WORLD_PATH) {
          setWorldGeneration(result.state.generation);
          setStoryEntryGeneration(result.state.generation);
          navigatePlayerPage("#/world");
        }
        if (path === GAME_API_PATH.transitions && state && (result.state.me.storyPrologue?.lastMarkerActivation !== state.me.storyPrologue?.lastMarkerActivation
            || enteredGaramDestination(state.me.storyPrologue, result.state.me.storyPrologue,
              state.map.id, state.me.position, result.state.map.id, result.state.me.position))) {
          setStoryEntryGeneration(result.state.generation);
        }
        if (path === GAME_API_PATH.resume) navigatePlayerPage("#/menu");
        return result;
      }
      finally { if (transfer) setTransferPending(false); }
    });
  async function walk(requestedWalkingDestination: Position | null = selected, requestedWalkingRoute?: Position[]) {
    if (!state || !requestedWalkingDestination) return;
    clearFieldCandidates();
    setSelected(requestedWalkingDestination);
    renderer.current?.scene.selectCell(requestedWalkingDestination);
    const steps = requestedWalkingRoute ?? fieldRoute(state.me.position, requestedWalkingDestination, state.map);
    if (!steps) throw new LocalizedError("app.noRouteError");
    const travel = fieldTravel(state, client, travelConnection.current, () => stopWalking.current);
    stopWalking.current = false;
    setWalking({ completed: 0, total: steps.length, stopping: false });
    try {
      for (let i = 0; i < steps.length;) {
        const current = await travel.sync();
        if (!current) return false;
        if (current.me.fieldRest?.active) throw new LocalizedError("field.stopRestToMove");
        if (current.me.healthRecoveryPending) throw new LocalizedError("field.recoveryPending");
        if (isHealthDepleted(current.me)) throw new LocalizedError('field.healthDepleted');
        if (!canAffordFieldStep(current.map, current.me.fp, steps[i])) throw new LocalizedError("app.movementFpError");
        const moved = await travel.move(steps[i]);
        if (moved === null) return false;
        if (moved === false) continue;
        setWalking({ completed: i + 1, total: steps.length, stopping: stopWalking.current });
        if (moved.me.mode === FIELD_MODE && enteredGaramDestination(current.me.storyPrologue, moved.me.storyPrologue,
            current.map.id, current.me.position, moved.map.id, moved.me.position)) {
          setSelected(null);
          setStoryEntryGeneration(moved.generation);
          return false;
        }
        if (activatedStoryMarker(current.me.storyPrologue, moved.me.storyPrologue,
            current.map.id, current.me.position, moved.me.position)) {
          setStoryEntryGeneration(moved.generation);
          return false;
        }
        if (i + 1 < steps.length) await new Promise(resolve => setTimeout(resolve, calculateFieldMovementPause(i + 1, true)));
        i++;
      }
      return true;
    } finally { setWalking(null); }
  }
  async function approachEncounter(monsterId: string) {
    if (!state) return;
    const travel = fieldTravel(state, client, travelConnection.current, () => stopWalking.current);
    stopWalking.current = false;
    try {
      await approachMonster(monsterId, {
        state: () => client.state, stopped: () => stopWalking.current,
        move: travel.move, sync: travel.sync,
        reserve: async id => {
          setTransferPending(true);
          try { await client.command(GAME_API_PATH.reserveEncounter, {monsterId:id}); }
          finally { setTransferPending(false); }
        },
        progress: (completed,total) => setWalking({completed,total,stopping:false}),
        pause: (currentCompletedSteps,currentHasNextStep) => new Promise(resolve => setTimeout(resolve,calculateFieldMovementPause(currentCompletedSteps,currentHasNextStep))),
      });
    } finally { setWalking(null); }
  }
  const storyNeedsFp = !!state && !!storyTravelRoute?.length && !canAffordFieldStep(state.map, state.me.fp, storyTravelRoute[0]);
  const selectField = (position: Position | null, selectedMonsterId?: string) => {
    clearFieldCandidates();
    setTrackedMonsterId(selectedMonsterId);
    setSelected(position);
    renderer.current?.scene.selectCell(position, true);
  };

  const disabled = !!battleReport || busy || !connected || renderFailed || loading;
  useEffect(()=>{
    if(!pendingArrival || !state || disabled || fieldPlayback || renderer.current?.scene.isPlayingFieldDirection)return;
    const story=state.me.storyPrologue;
    setPendingArrival(null);
    if(state.generation!==pendingArrival.generation || story?.sceneId!==pendingArrival.scene
      || story.beatIndex!==pendingArrival.beat || !story.markerRegion || story.markerRegion.trigger==='exit'
      || !shouldConfirmStoryArrival(story,state.map.id,state.me.position,0))return;
    setStoryEntryGeneration(null);
    void run(async()=>{
      try { await client.command(STORY_COMMAND_PATH,{action:'ARRIVE'}); }
      finally { if(inWorld)setStoryEntryGeneration(state.generation); }
    });
  },[pendingArrival,state,disabled,fieldPlayback,inWorld]);
  const battle = (battleReport ? battleReportSceneSnapshot.current : state)?.battle;
  useEffect(() => {
    const battleId = battle?.id;
    if (battleId) return () => resumeBattleActions(battleId);
  }, [battle?.id]);
  const indoorBattleName = depotBattleName(battle?.storySceneId);
  const interruption = state?.me.lastFieldInterruption;
  useLayoutEffect(() => {
    if (inWorld && battle && container.current) return observeBattleMapLayout(container.current);
  }, [inWorld, battle?.id, loading, interruption?.battleId, interruption?.reason]);

  const currentFieldCandidates = state && pickedFieldPositions.size ? readFieldPickTargets(state, t('field.monster')).filter(target => {
    const pickedTargetPosition = pickedFieldPositions.get(target.id);
    return pickedTargetPosition && same(target.position, pickedTargetPosition);
  }) : [];
  const selectedPickCandidate = currentFieldCandidates.find(target => target.id === chosenFieldTarget);
  const fieldSelectionExpired = (!!chosenFieldTarget && !selectedPickCandidate) || (!!trackedMonsterId && !trackedFieldMonster);
  const battleCommand = (type: string, targetId?: string, selectedActionIdentifier?: string, requestedAutomaticState?: boolean) =>
    !readBattleActionSettings().busy && command(GAME_API_PATH.battleCommands, {
      action: {
        type,
        battleId: battle?.id,
        turnId: battle?.turnId,
        ...(battle?.rulesVersion === '1.4.0' && continuousBattleActions.some(actionTypeValue => actionTypeValue === type) ? {endTurn:false} : {}),
        ...(requestedAutomaticState !== undefined ? { enabled: requestedAutomaticState } : {}),
        ...(targetId ? { targetId } : {}),
        ...(selectedActionIdentifier ? { actionId: selectedActionIdentifier } : {}),
        ...(type === BATTLE_ACTION_TYPE.move ? { position: selected } : {}),
      },
    }, () => {
      // 좁은 화면에서 확정 버튼까지 스크롤해도 다음 행동은 전장에서 볼 수 있게 한다.
      if (type === BATTLE_ACTION_TYPE.autoPlay ? requestedAutomaticState : [BATTLE_ACTION_TYPE.move, BATTLE_ACTION_TYPE.attack, BATTLE_ACTION_TYPE.skill, "GUARD", "END_TURN"].includes(type)) {
        container.current?.scrollIntoView({block:"nearest", inline:"nearest", behavior:"instant"});
      }
    });
  const sessionRecoveryButton = <button class="subtle" disabled={busy} onClick={() => {
    if (requiresSessionLogin) {
      client.disconnect();
      client.tokens = null;
      client.state = null;
      setState(null);
      setRequiresSessionLogin(false);
      setBattleReport(null);
      setWorldGeneration(null);
      setStatus({key: "app.sessionRelogin"});
      if (!usesDevelopmentAccounts) void run(() => startCognitoLogin("login", locale));
    } else {
      void run(() => client.connect());
    }
  }}>{t(requiresSessionLogin ? 'common.relogin' : 'app.reconnect')}</button>;
  if (requiresSessionLogin && state) return <div class="location-loading" role="alertdialog" aria-modal="true" aria-label={t('app.loginRequired')}>
        <section class="loading-card">
          <h2>{t('app.loginRequired')}</h2>
          <p>{t('app.sessionRelogin')}</p>
          {battle && <p>{t('app.sessionBattle')}</p>}
          {sessionRecoveryButton}
        </section>
      </div>;
  return (
    <div class={`app-shell ${!state ? "login-shell" : inWorld ? "world-shell" : ""}`}>
      {loading && !battleReport && <div class="location-loading" role="dialog" aria-modal="true" aria-label={t('app.loadingRegion')}>
        <section class="loading-card" aria-live="polite">
          <h2>{renderFailed ? t('app.loadingFailed') : t('app.loading')}</h2>
          <FieldInterruptionNotice interruption={state?.me.lastFieldInterruption} battleId={battle?.id} />
          {preparationError && <p role="alert">{preparationError}</p>}
          {state && connected && <ChatGate key={chatKey} client={client}
            generation={state.generation} epoch={state.epoch} room={state.location.chatRoomId} approved={!chatPending}
            onReady={() => {
              const current = stateRef.current;
              if (current && `${current.generation}:${current.epoch}:${current.location.id}` === chatKey)
                setChatReadyKey(chatKey);
            }} onExit={() => void run(async () => {
              if (!await client.logout()) return;
              if (!usesDevelopmentAccounts) finishCognitoLogout();
              setBattleReport(null); setState(null); setWorldGeneration(null);
              setConnected(false);
            })} />}
          <div class="loading-progress" role="status">
            <p>{t('app.loadingStepCount',{completed:currentCompletedSteps,total:currentLoadingSteps.length})}</p>
            <progress max={currentLoadingSteps.length} value={currentCompletedSteps} aria-label={t('app.loadingStepCount',{completed:currentCompletedSteps,total:currentLoadingSteps.length})}/>
            <ul>{currentLoadingSteps.map(currentLoadingStep=><li key={currentLoadingStep.label}>{t(currentLoadingStep.label)} · {t(currentLoadingStep.complete?'app.loadingStepDone':'app.loadingStepWaiting')}</li>)}</ul>
            {state?.battle?.status==='PREPARING'&&<p>{t('app.loadingParticipants',{ready:state.battle.ready?.length??0,total:state.battle.participants.length})}</p>}
          </div>
          {!connected && !requiresSessionLogin && !renderFailed && battle && <p>{t('network.battleRecovery')}</p>}
          {walking && !walking.stopping && !connected && !renderFailed && !requiresSessionLogin && <p>{t('field.resumeAfterConnection')}</p>}
          {walking && !renderFailed && !requiresSessionLogin && <button disabled={walking.stopping} onClick={cancelWalking}>
            {t(walking.stopping ? 'field.stopRequested' : 'field.stop')}</button>}
          {renderFailed || !connected ? <><p>{renderError || status}</p>{renderFailed ? <button onClick={() => location.reload()}>{t('app.reconnect')}</button> : sessionRecoveryButton}</> : null}
        </section>
      </div>}
      {connected && state?.me.name && <ParcelArrivalNotice key={`${state.me.id}:${state.generation}`}
        currentGameClient={client} currentPlayerIdentifier={state.me.id} openAccountStorage={()=>openAccountStorageCategory('parcels')} />}
      <header>
        <LanguageSelect />
        {state?.me.name && <DirectMessages key={`direct:${state.me.id}:${state.generation}`} currentGameClient={client} currentGameState={state} />}
        <a class="brand" href="/">
          SLIME<span>{t('common.brand')}</span>
        </a>
        <div class="connection">
          {state && <i class={connected ? "online" : ""} aria-hidden="true" />}
          {state ? (connected ? t('common.connected') : t('common.connecting')) : t('common.start')}
        </div>
        {state && !connected && !loading && sessionRecoveryButton}
        {state && (
          <button
            class="subtle"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (!await client.logout()) return;
                if (!usesDevelopmentAccounts) finishCognitoLogout();
                setBattleReport(null);
                setState(null);
                setWorldGeneration(null);
                navigatePlayerPage("#/players");
                setConnected(false);
                setStatus({key:"app.loggedOut"});
              })
            }
          >
            {t('common.logout')}</button>
        )}
      </header>
      {!loading && <FieldInterruptionNotice interruption={state?.me.lastFieldInterruption} battleId={battle?.id} />}
      {!state ? (
        <main class="welcome">
          <section class="intro" aria-labelledby="welcome-title">
            <img class="login-illustration" src={loginIllustration}
              alt={t('auth.illustration')} width="1536" height="1024" />
            <div class="intro-copy">
              <h1 id="welcome-title">{t('common.brand')}</h1>
              <p>{t('auth.intro')}</p>
            </div>
          </section>
          <section class="card auth" aria-labelledby="login-title">
            <h2 id="login-title">{t('auth.welcome')}</h2>
            {usesDevelopmentAccounts || needsDevelopmentPlayer ? <form class="welcome-actions" aria-busy={busy} onSubmit={currentLoginEvent => {
              currentLoginEvent.preventDefault();
              const currentLoginForm = currentLoginEvent.currentTarget;
              if (busy) return;
              const currentLoginFields = new FormData(currentLoginForm);
              currentLoginForm.reset();
              void run(async () => {
                setStatus("");
                const currentLoginResult = needsDevelopmentPlayer
                  ? await client.createDevelopmentPlayer(String(currentLoginFields.get("nickname")).trim())
                  : await client.loginDevelopmentAccount(String(currentLoginFields.get("username")).trim(),
                      String(currentLoginFields.get("password")));
                if (currentLoginResult === "create") setNeedsDevelopmentPlayer(true);
                else if (currentLoginResult) {
                  setNeedsDevelopmentPlayer(false);
                  if (needsDevelopmentPlayer && client.state) openRestartedStory(client.state.generation);
                  else navigatePlayerPage("#/players");
                }
              });
            }}>
              {needsDevelopmentPlayer ? <>
                <h3>{t("player.garamStory")}</h3>
                <label>{t("auth.firstNickname")}<input name="nickname" autoComplete="nickname" required pattern={String.raw`.*\S.*`} maxLength={20} disabled={busy} /></label>
                <button disabled={busy}>{t("app.playerCreate")}</button>
                <button type="button" class="secondary" disabled={busy} onClick={() => {
                  client.disconnect(); setNeedsDevelopmentPlayer(false); setStatus("");
                }}>{t("auth.backToLogin")}</button>
              </> : <>
                <p class="welcome-subtitle">{t("auth.localAccount")}</p>
                <label>{t("auth.username")}<input name="username" autoComplete="username" required maxLength={80} disabled={busy} /></label>
                <label>{t("auth.password")}<input name="password" type="password" autoComplete="current-password" required maxLength={256} disabled={busy} /></label>
                <button disabled={busy}>{t("auth.login")}</button>
              </>}
            </form> : <>
            <p class="welcome-subtitle">{t('auth.subtitle')}</p>
            <div class="welcome-actions" aria-busy={busy}>
              <button disabled={busy} onClick={() => void run(async () => { setStatus(""); await startCognitoLogin("login", locale); })}>{t('auth.login')}</button>
              <button class="secondary" disabled={busy} onClick={() => void run(async () => { setStatus(""); await startCognitoLogin("signup", locale); })}>{t('auth.register')}</button>
            </div>
            </>}
            <p class="welcome-status" role="status" aria-live="polite">{busy ? t('auth.busy') : status}</p>
          </section>
        </main>
      ) : battleReportIsReady ? (
        <main aria-label={t('app.reportRegion')} />
      ) : state.me.mode === PLAYER_GAME_MODE.away ? (
        <AchievementsPage key={`${client.tokens?.user_id}:${state.me.id}:${state.generation}:${state.epoch}`} client={client} disabled={busy || !connected} onReturn={() => command(GAME_API_PATH.resume)} />
      ) : menuPage ? (
        <main class="lobby field-menu-page">
          <section class="card">
            <div class="field-card-heading"><h1>{t('app.menu')}</h1><button class="secondary" onClick={() => navigatePlayerPage("#/world")}>{t('app.backToMap')}</button></div>
            {state.me.lastPartyDisband?.reason === "LEADER_OFFLINE" && <p role="status">{t("terms.partyDisbandNotice")}</p>}
            <nav class="field-menu-actions" aria-label={t('app.gameMenu')}>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("player")}>{t("player.identity")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("skills")}>{t("player.skills")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => {setSelectedBagEquipment(null);setDrawer("bag");}}>{t("app.bag")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => openAccountStorageCategory()}>{t("rewards.title")}</button>
              <button class="secondary" onClick={()=>navigatePlayerPage('#/menu/automatic-pattern')}>{t('battle.patternTitle')}</button>
              {costumesAvailable && <button class="secondary" onClick={()=>navigatePlayerPage('#/menu/costumes')}>{t('wardrobe.title')}</button>}
              <button class="secondary" disabled={disabled || state.me.mode !== FIELD_MODE} onClick={() => command(GAME_API_PATH.away)}>{t('common.achievements')}</button>
            </nav>
          </section>
          <section class="card">
            <h2>{t('app.adventureMenu')}</h2>
            <nav class="field-menu-actions" aria-label={t('app.adventureMenu')}>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("journal")}>{t("journal.title")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => {
                // 대사를 넘기기 전에 필드 렌더러가 이전 장면을 관찰할 수 있어야 한다.
                if(state.me.mode===FIELD_MODE && !state.battle){
                  setRenderedLocation("");
                  navigatePlayerPage("#/world");
                }
                setDrawer("story");
              }}>{t("journal.storyTitle")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("party")}>{t("app.partyHeading")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("loans")}>{t("loans.title")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("facilities")}>{t("city.guideTitle")}</button>
            </nav>
          </section>
          <section class="card">
            <h2>{t('app.preferencesHeading')}</h2>
            <nav class="field-menu-actions" aria-label={t('app.preferencesHeading')}>
              <button class="secondary" onClick={() => navigatePlayerPage("#/settings/game")}>{t("app.gameSettings")}</button>
              <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("snapshots")}>{t("app.snapshotTitle")}</button>
              <button class="secondary" onClick={() => navigatePlayerPage("#/terms")}>{t("terms.title")}</button>
            </nav>
          </section>
          <DeveloperToolsPanel key={`developer:${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client} onStoryRestarted={openRestartedStory} onAccessVerified={() => setVerifiedDeveloperSession(currentDeveloperSession)} actionsAreDisabled={disabled}><RenderPerformanceSettings {...currentPerformanceSettings}/></DeveloperToolsPanel>
        </main>
      ) : automaticPatternPage ? (
        <main class="lobby field-menu-page">
          <div class="field-card-heading"><h1>{t('battle.patternTitle')}</h1><button class="secondary" onClick={()=>navigatePlayerPage('#/menu')}>{t('app.menu')}</button></div>
          <p>{t('app.patternDraftHelp')}</p>
          <AutomaticBattlePatternPanel showPanelHeading={false} key={`pattern:${currentDraftIdentity}`} currentPlayerState={state.me} currentActionsDisabled={disabled} submitPatternCommand={command}
            initialDraftRules={automaticPatternDraft.current?.rules} onDraftRulesChange={currentDraftRules=>{automaticPatternDraft.current=currentDraftRules?{identity:currentDraftIdentity,rules:structuredClone(currentDraftRules)}:null;}}/>
        </main>
      ) : costumeInventoryPage ? (
        <main class="lobby field-menu-page">
          <div class="field-card-heading"><h1>{t('wardrobe.title')}</h1><button class="secondary" onClick={()=>navigatePlayerPage('#/menu')}>{t('app.menu')}</button></div>
          <CostumeInventoryPanel showPanelHeading={false} key={`wardrobe:${state.generation}:${state.epoch}:${state.me.id}:${state.me.mode}`} gameSessionClient={client} actionsAreDisabled={disabled}/>
        </main>
      ) : userTermsPage ? (
        <main class="lobby field-menu-page"><article class="card" aria-labelledby="user-terms-title">
          <div class="field-card-heading"><h1 id="user-terms-title">{t('terms.title')}</h1>
            <button class="secondary" onClick={() => navigatePlayerPage("#/menu")}>{t('terms.backToMenu')}</button></div>
          <h2>{t('terms.operationHeading')}</h2>
          <p>{t('terms.operationPolicy')}</p>
          <h2>{t('terms.connectionLimitHeading')}</h2>
          <p>{t('terms.connectionLimitPolicy')}</p>
          <h2>{t('terms.seasonLoginHeading')}</h2>
          <p>{t('terms.seasonLoginPolicy')}</p>
          <p>{t('terms.currentSeason')}</p>
          <h2>{t('terms.partyInactivityHeading')}</h2>
          <p>{t('terms.partyInactivityPolicy')}</p>
          <p>{t('terms.pendingNotice')}</p>
          <h2>{t('terms.reportHeading')}</h2>
          <p>{t('terms.reportPolicy')}</p>
          <p>{t('terms.reportDetails')}</p>
          <h2>{t('terms.retentionHeading')}</h2>
          <p>{t('terms.retentionPolicy')}</p>
          <p>{t('terms.supportLimits')}</p>
          <h2>{t('terms.dataLossHeading')}</h2>
          <p>{t('terms.dataLossPolicy')}</p>
          <p>{t('app.snapshotReviewPolicy')}</p>
        </article></main>
      ) : gameSettingsPage ? (
        <main class="lobby field-menu-page"><section class="card">
          <div class="field-card-heading"><h1>{t('app.gameSettings')}</h1>
            <button class="secondary" onClick={() => navigatePlayerPage("#/menu")}>{t('app.menu')}</button></div>
          <MapMusicSettingsControl currentMusicController={currentMusicController}/>
          <BattleActionSettings/>
        </section></main>
      ) : settingsPage ? (
        <main class="lobby player-lobby">
          <section class="card">
            <h1>{t('common.settings')}</h1>
            <nav class="player-settings-navigation" aria-label={t('app.playerNavigation')}>
            <button class="secondary" aria-haspopup="dialog" onClick={() => openAccountStorageCategory()}>{t("rewards.title")}</button>
            <button class="secondary" disabled={busy} onClick={() => {
              setPlayerPage("select");
              navigatePlayerPage(worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby ? "#/menu" : "#/players");
            }}>{worldGeneration === state.generation && state.me.mode !== PLAYER_GAME_MODE.lobby ? t('app.back') : t('app.playerSelectLink')}</button>
            </nav>
            <PlayerSettings me={state.me} disabled={disabled} command={command} gameSessionClient={client} expanded />
          </section>
        </main>
      ) : !inWorld ? (
        <main class={`lobby ${state.me.name ? "player-lobby" : ""}`}>
          <section class="card">
            <h1>{playerPage === "select" ? t('app.playerSelect') : playerPage === "create" ? t('app.playerCreate') : t('common.settings')}</h1>
            {playerPage === "select" ? (
              state.me.name ? <>
                <PlayerSelectionCard currentPlayerState={state.me} actionsAreDisabled={disabled}
                  openPlayerSettings={() => navigatePlayerPage("#/players/settings")}
                  openAccountRewards={() => openAccountStorageCategory()}
                  enterCurrentWorld={() => command(ENTER_WORLD_PATH)} />
                <p class="growth-help">{t('app.playerLimit')}</p>
              </> : <div class="player-select-empty">
                <p>{t('app.noPlayer')}</p>
                <button disabled={disabled} onClick={() => { setNickname(state.me.nickname ?? ""); setPlayerPage("create"); }}>{t('app.playerCreate')}</button>
                <p class="growth-help">{t('app.createLimit')}</p>
              </div>
            ) : playerPage === "create" && !state.me.name ? (
              <form onSubmit={event => { event.preventDefault(); if (!disabled && nickname.trim()) void command("/v2/players/me", { nickname: nickname.trim() }); }}>
                <h2>{protagonistName(state.me, locale, t('common.heroName'))}</h2>
                <label>{t('common.accountNickname')}<input aria-label={t('common.accountNickname')} maxLength={20} value={nickname}
                  disabled={busy} onInput={event => setNickname(event.currentTarget.value)} autoFocus /></label>
                <button type="submit" disabled={disabled || !nickname.trim()}>{busy ? t('app.creating') : t('app.playerCreate')}</button>
                <button type="button" class="secondary" disabled={busy} onClick={() => setPlayerPage("select")}>{t('app.playerSelectLink')}</button>
              </form>
            ) : <>
              <button class="secondary" disabled={busy} onClick={() => setPlayerPage("select")}>{t('app.playerSelectLink')}</button>
              <PlayerSettings me={state.me} disabled={disabled} command={command} gameSessionClient={client} expanded />
            </>}
            {state.me.lastResult && (
              <p class="result">
                {t('app.resultSummary',{result:RESULT_NAMES[state.me.lastResult.result] ? t(RESULT_NAMES[state.me.lastResult.result]) : state.me.lastResult.result,coins:state.me.lastResult.coins})}
              </p>
            )}
          </section>
        <DeveloperToolsPanel key={`developer-selection:${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client} onStoryRestarted={openRestartedStory} onAccessVerified={() => setVerifiedDeveloperSession(currentDeveloperSession)} actionsAreDisabled={disabled}><RenderPerformanceSettings {...currentPerformanceSettings}/></DeveloperToolsPanel>
        </main>
      ) : (
        <main class="world-layout world-layout--immersive">
          <section class={`world ${battle ? "is-battle" : "is-field"}`}>
            <div class="world-title">
              <div>
                <div class="eyebrow">
                  {battle ? "ENCOUNTER / BATTLE" : "EXPLORE / CHANNEL"}
                </div>
                <h2>
                  {battle
                    ? t('app.battleHeading',{name:indoorBattleName ? t(indoorBattleName) : battle.field.name || t('app.battlefield'),round:battle.round})
                    : localizedMapName(state.map.name, state.map.nameTranslations, locale)}
                </h2>
                {!battle && state.channel && <small class="current-channel-address">{t('channels.current',{address:state.channel.address})}</small>}
              </div>
            {!battle && fieldPlayback ? <nav class="story-playback-controls" aria-label={t('journal.fieldDirection')}>
              <button class="secondary compact" onClick={()=>renderer.current?.scene.controlFieldPlayback(fieldPlayback==="paused"?"resume":"pause")}>
                {t(fieldPlayback==="paused"?"journal.resumeDirection":"journal.pauseDirection")}
              </button>
              <button class="secondary compact" disabled={renderer.current?.scene.canSkipFieldDirection===false} onClick={()=>renderer.current?.scene.controlFieldPlayback("skip")}>{t('journal.skipDirection')}</button>
            </nav> :
              <nav class="map-menu" aria-label={t('app.mapMenu')}>
                {battle && <BattleActionSettings compact battleId={battle.id}/>}
                {!battle && <button class="secondary compact" aria-haspopup="dialog" onClick={() => setDrawer("player")}>{state.me.name} · {t("player.identity")}</button>}
                <span class="world-resources">{battle && `${state.me.name} · `}CP {state.me.cp} · ◈ {state.me.coins}P</span>
              </nav>}
              {!battle && <FieldPoints fieldRest={state.me.fieldRest} fp={state.me.fp} max={state.me.fpMax} hp={state.me.hp} maxHp={state.me.maxHp} healthRecoveryPending={!showDefeatGuide && state.me.healthRecoveryPending} nextChargeAt={state.me.fpNextChargeAt} now={(clock + serverOffset.current) / 1000} />}
            </div>
            <div class={`map-stage card ${battle ? "battle-map-card" : "field-map-card"}`} role="region" aria-label={battle ? t('app.battleMap') : state.map.safeTown ? t('app.townMap') : t('app.fieldMap')}>
              {!battle && fieldPlayback && (storyCaption||storyPictures.length>0)&&<div role="status" class="story-field-caption">
                {storyPictures.map(picture=><img key={JSON.stringify([picture.actor, picture.asset])} alt={picture.alt}
                  class={picture.actor?"story-portrait":"story-illustration"}
                  src={(import.meta.env.VITE_API_BASE_URL||"")+GAME_API_PATH.storyIllustrations+encodeURIComponent(picture.asset)}/>)}
                {storyCaption}
              </div>}
              {(battle || !fieldPlayback) && !currentBattleActionSettings.busy && <nav class="map-camera-controls" aria-label={t('app.cameraControls')}>
                <button class="secondary compact" aria-label={t('app.zoomOut')} onClick={() => renderer.current?.scene.adjustZoom(-MAP_ZOOM_STEP)}>−</button>
                <button class="secondary compact" aria-label={t('app.zoomIn')} onClick={() => renderer.current?.scene.adjustZoom(MAP_ZOOM_STEP)}>＋</button>
                <button class="secondary compact camera-focus-player" onClick={() => renderer.current?.scene.focusPlayer()}>
                  {t('app.focusPlayer')}
                </button>
                <button
                  class="secondary compact"
                  aria-label={t('app.resetView')} title={t('app.resetView')}
                  onClick={() => renderer.current?.scene.resetCameraView()}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /><circle cx="12" cy="12" r="1" /></svg>
                </button>
              </nav>}
              {battle && currentBattleActionSettings.busy && <div class="map-camera-controls">
                <button class="secondary compact battle-skip-action" onClick={()=>skipPendingBattleActions(battle.id)}>{t('app.battleActionSkip')}</button>
              </div>}
              <div class="canvas-wrap" ref={container} tabIndex={0} role="region" aria-label={t('app.mapExplore')} />
</div>
            {battle?.status === 'ACTIVE' && !battleReport && <BattleTurnOrder battle={battle} selected={selected}
              disabled={disabled || currentBattleActionSettings.busy}
              select={position => { renderer.current?.scene.selectCell(position, true); setSelected(position); }} />}
            <MapViewportReturn currentMapReference={container}/>
      {inWorld&&currentPerformanceSettings.currentDisplayEnabled&&<RenderPerformanceOverlay currentLoadingActive={loading} currentMovementRequested={!!walking}/>}

            {!battle && <section class="card field-command-dock field-control-card" aria-label={t('app.fieldControls')}>
              {showDefeatGuide && <div class="story-defeat-guide">
                <div role="status">
                  <strong>{t('journal.storyDefeat')}</strong>
                  {(isHealthDepleted(state.me) || state.me.healthRecoveryPending) && <p>{recoveryGuide(state.me,t)}</p>}
                  <p>{t(isHealthDepleted(state.me) || state.me.healthRecoveryPending
                    ? 'journal.storyDefeatRest' : 'journal.storyDefeatReady')}</p>
                </div>
                <FieldRestControls currentPlayerState={state.me}
                  actionsAreDisabled={disabled || !!walking} submitRestCommand={commandPathValue => command(commandPathValue)} />
                <button class="secondary" onClick={()=>setDrawer('player')}>{t('journal.storyGrow')}</button>
                <button disabled={disabled || !!walking || isHealthDepleted(state.me) || state.me.healthRecoveryPending}
                  onClick={()=>void run(async()=>{
                    if (!defeatId || !await prepareStoryRetry(client,defeatId)) return;
                    setAcknowledgedDefeat(defeatId);
                    setDrawer(STORY_DRAWER);
                  })}>{t(state.me.fieldRest?.active ? 'journal.storyRetryAfterRest' : 'journal.storyRetry')}</button>
                <button class="secondary" onClick={()=>setAcknowledgedDefeat(defeatId)}>{t('journal.storyLater')}</button>
              </div>}
              <FieldEventShortcuts state={state} selectedMonsterId={trackedMonsterId} selected={activeFieldPosition} select={selectField} disabled={loading || !!walking} />
              {activeGaramStep?.firstEscort && !activeStoryDestination && <div class="story-arrival-objective">
                <strong>{storyTravelLabel}</strong>
                <button class="secondary compact" disabled={disabled || !!walking}
                  onClick={() => setDrawer(STORY_DRAWER)}>{t('journal.garamResumeHere')}</button>
              </div>}
              {!storyTravelDestination && state.me.storyPrologue?.markerRegion?.trigger==="exit" &&
                <strong role="status">{state.me.storyPrologue.currentRequirement?.label}</strong>}
              {activeStoryDestination && state.me.storyPrologue && <div class="story-arrival-objective">
                <strong>{t('journal.storyArrivalObjective', {objective:storyTravelLabel})}</strong>
                {state.me.storyPrologue.arrivalReward && <p>{state.me.storyPrologue.arrivalReward.alreadyClaimed
                  ? t('journal.storyArrivalRewardClaimed') : t(state.me.storyPrologue.arrivalReward.status === 'PENDING' ? 'journal.storyArrivalRewardAlreadyPending' : 'journal.storyArrivalReward', {amount:state.me.storyPrologue.arrivalReward.moneyP})}</p>}
                <button class="secondary compact" disabled={disabled || !!walking} onClick={() => {
                  if (state.map.id === activeStoryDestination.mapId) selectField(activeStoryDestination);
                  else { setSelectedWorldDestination(activeStoryDestination.mapId); setJournalDestinationOpen(false); setDrawer('worldMap'); }
                }}>{t('journal.storyShowArrival')}</button>
              </div>}
              <div ref={selectedFieldCommands} class="field-selected-commands">
              {selectedStoryDestination && storyTravelRoute && !walking && <div class="story-route-summary">
                <div>
                {!['RETURN_TO_OBJECTIVE', 'RETURN_TO_ENCOUNTER'].includes(state.me.storyPrologue?.objectiveAction ?? '') &&
                  <strong>{storyTravelLabel}</strong>}
                {state.me.storyPrologue?.observations?.map(finding => <p key={finding}>{finding}</p>)}
                <p>{storyRouteSummary(t, state.map, state.me.position, storyTravelRoute)}</p>
                {state.me.fieldRest?.active && storyTravelRoute.length > 0 && <p role="status">{t('field.stopRestToMove')}</p>}
                {storyNeedsFp && <p role="status">{t('field.insufficientFp')}</p>}
                </div>
                <button disabled={disabled || storyNeedsFp || storyMovementLocked(state.me, storyTravelRoute.length)} onClick={() => void run(async () => {
                  const currentRouteDestination = storyTravelRoute.at(-1) ?? state.me.position;
                  const reached = await walk(currentRouteDestination, storyTravelRoute);
                  if (reached && client.state?.me.mode === FIELD_MODE && same(client.state.me.position, currentRouteDestination)) {
                    if (shouldConfirmStoryArrival(client.state.me.storyPrologue, client.state.map.id,
                        client.state.me.position, storyTravelRoute.length)) {
                      await client.command(STORY_COMMAND_PATH, {action:"ARRIVE"});
                    }
                    setSelected(null);
                    if (defeatId) setAcknowledgedDefeat(defeatId);
                    setStoryEntryGeneration(client.state.generation);
                  }
                })}>{activeGaramStep && !storyTravelRoute.length ? t('journal.garamResumeHere') : t('journal.confirmRoute')}</button>
                {activeGaramStep && <button class="secondary compact" onClick={() => selectField(null)}>{t('field.clear')}</button>}
              </div>}
              {selectedStoryDestination && !storyTravelRoute && !walking && <div role="status">
                <strong>{storyTravelLabel}</strong>
                <p>{t('field.noApproach')}</p>
                <button class="secondary compact" onClick={() => selectField(null)}>{t('field.clear')}</button>
              </div>}
              {!walking && currentFieldCandidates.length > 0 && <nav class="field-control-actions" aria-label={t('field.pickTarget')}>
                {currentFieldCandidates.map(target => <button key={target.id} class="secondary compact" aria-pressed={chosenFieldTarget === target.id}
                  onClick={() => {setChosenFieldTarget(target.id);setSelected(target.position);renderer.current?.scene.selectCell(target.position);}}>{target.name}</button>)}
              </nav>}
              {fieldSelectionExpired && <p role="status">{t('field.targetChanged')}</p>}
              {(!selectedStoryDestination || walking) && <>
              <FieldSelectionHelp currentFieldState={state} selectedFieldPosition={fieldSelectionExpired ? null : activeFieldPosition} />
              <FieldSelection chosenFieldTarget={trackedMonsterId ? `monster:${trackedMonsterId}` : selectedPickCandidate?.id} chosenTargetName={selectedPickCandidate?.name} state={state} selected={fieldSelectionExpired ? null : activeFieldPosition} disabled={disabled} gameSessionClient={client} now={(clock + serverOffset.current) / 1000}
                disabledReason={renderFailed ? t('app.reconnectHelp') : !connected ? t('app.connectingHelp') : loading ? t('app.preparingMap') : t('app.processing')}
                select={selectField} command={command} walking={walking} walk={requestedWalkingDestination => void run(()=>walk(requestedWalkingDestination))} encounter={id => void run(() => approachEncounter(id))}
                stop={cancelWalking} />
              </>}
              </div>
              <div class="field-travel-actions">
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("nearby")}>{state.reservation ? t('common.encounter') : t('common.nearby')}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => {setSelectedWorldDestination(activeStoryDestination?.mapId);setJournalDestinationOpen(false);setDrawer("worldMap");}}>{t('app.worldMap')}</button>
                {!showDefeatGuide && <FieldRestControls currentPlayerState={state.me}
                  actionsAreDisabled={disabled || !!walking} submitRestCommand={commandPathValue => command(commandPathValue)} />}
              </div>
              <nav class="field-player-actions" aria-label={t('app.gameMenu')}>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("player")}>{t("player.identity")}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("skills")}>{t("player.skills")}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => {setSelectedBagEquipment(null);setDrawer("bag");}}>{t("app.bag")}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("chat")}>{t('common.channelChat')}</button>
                <button class="secondary" aria-haspopup="dialog" onClick={() => setDrawer("channels")}>{t('channels.open')}</button>
                <button class="secondary" disabled={loading} onClick={() => navigatePlayerPage("#/menu")}>{t('app.menu')}</button>
              </nav>
              <div class="field-support-actions"><FieldFirstAid currentGameState={state} actionsAreDisabled={disabled || !!walking}
                submitFirstAidCommand={(currentBatchIdentifier) => command(GAME_API_PATH.firstAid,currentBatchIdentifier?{batchId:currentBatchIdentifier}:{})} /></div>

</section>}
            {!battle && <SpectatorBattleView currentGameState={state} gameSessionClient={client}
              leaveSpectatorBattle={battleId => command(GAME_API_PATH.leaveSpectator, {battleId})}/>}
            {battle && battleReport && revealOutcome && <section class="card battle-outcome" aria-label={t('app.reportRegion')}>
              <strong role="status">{t(RESULT_NAMES[battleReport.result] ?? battleReport.result)}</strong>
              {battleReport.finalAction?.damage != null && <span>{t('battle.finalHitSummary', {
                actor: battle.units.find(unit => unit.id === battleReport.finalAction?.unitId)?.name ?? '',
                target: battle.units.find(unit => unit.id === battleReport.finalAction?.targetId)?.name ?? '',
                damage: battleReport.finalAction.damage,
              })}</span>}
              <button onClick={() => { if (!readBattleActionSettings().busy) setBattleReportOpened(true); }}>{t('battle.openBattleReport')}</button>
            </section>}
            {battle && !battleReport && <BattlePanel me={state.me} battle={battle} actor={state.me.id} monsterLoreLevel={state.me.skills.monster_lore ?? 0} selected={selected}
              disabled={disabled || currentBattleActionSettings.busy || state.me.requiresStartSpawn} onMode={(mode, selectedAttackId) => {
                currentBattleOverlayMode.current=mode;
                currentBattleAttackId.current=selectedAttackId;
                renderer.current?.scene.setBattleMode(mode,selectedAttackId);
              }}
              select={p => { renderer.current?.scene.selectCell(p); setSelected(p); }} execute={battleCommand} />}
            {!battleReport && battle?.status === 'ACTIVE' && <SpectatorBattleChat heroName={protagonistName(state.me, locale, t('common.heroName'))} key={battle.id} gameSessionClient={client}
              currentBattleIdentifier={battle.id} latestMessageIdentifier={state.spectatorChatRevision}/>}
            {!battle && <>
            <FieldMapHelp currentFieldState={state} />
            </>}
            {state.me.requiresStartSpawn && <p class="result">{t('app.settlementHelp')}</p>}
          </section>
        </main>
      )}
          {state && drawer && !(drawer === "nearby" && (state.spectating || state.me.spectatorResult)) && !(drawer === "story" && (fieldPlayback || loading)) && (inWorld || menuPage || drawer === "rewards") && <WorldDrawer key={drawer === STORY_GROWTH_DRAWER ? STORY_GROWTH_DRAWER : undefined} preventDismissal={drawer === STORY_DRAWER && !defeatId && !activeGaramStep?.firstEscort && requiresStoryAction(state.me) && !isStoryBattlePreparation(state.me)} title={drawer === "snapshots" ? t("app.snapshotTitle") : drawer === "equipment" ? t("equipment.title") : drawer === "story" ? t((garamStep(state.me.storyPrologue)?.sceneId === "opening" || (!state.me.storyPrologue && state.me.storyProloguePending)) ? "journal.openingTitle" : "journal.storyTitle") : drawer === "facilities" ? t("city.guideTitle") : drawer === "player" || drawer === STORY_GROWTH_DRAWER ? t("player.identity") : drawer === "skills" ? t("player.skills") : drawer === "channels" ? t("channels.title") : drawer === "worldMap" ? t("app.worldMap") : drawer === "journal" ? t("journal.title") : drawer === "loans" ? t("loans.title") : drawer === "rewards" ? t("rewards.title") : drawer === "bag" ? t("app.bag") : drawer === "nearby" ? t('app.nearbyHeading') : drawer === "party" ? t('app.partyHeading') : t('app.chat')} onClose={() => {
              const returnFromGrowth = drawer === STORY_GROWTH_DRAWER && (isStoryBattlePreparation(state.me) || activeGaramStep?.fieldPractice);
              const returnFromCards = drawer === "rewards" && escortStorage.current && escortStorage.current === activeGaramStep?.requestId;
              escortStorage.current = undefined;
              setDrawer(returnFromGrowth || returnFromCards ? STORY_DRAWER : null);
              setJournalDestinationOpen(false);
            }}>
            {drawer === "snapshots" && <PlayerSaveSlots key={JSON.stringify([state.me.id,state.generation,state.me.achievementSeasonId])} client={client} seasonId={state.me.achievementSeasonId}/>}
            {drawer === "facilities" && <CityFacilityGuide currentGameState={state}
              onSelectFacilityEntrance={state.me.mode === FIELD_MODE && !battle ? currentEntrancePosition => {
                setDrawer(null);
                navigatePlayerPage("#/world");
                clearFieldCandidates();
                pendingFieldFocus.current = currentEntrancePosition;
                setSelected(currentEntrancePosition);
              } : undefined}/>}
            {drawer === "story" && <section class="story-reader">{!state.me.storyProloguePending && !state.me.storyPrologue && <p>{t('journal.storyPremise')}</p>}
              <StoryProloguePanel openEscortCards={() => {
                  escortStorage.current = activeGaramStep?.requestId;
                  openAccountStorageCategory();
                }} openBattleGrowth={() => setDrawer(STORY_GROWTH_DRAWER)}
                changeBattleRest={path => client.command(path)} storyReadingBookmark={storyReadingBookmark} resumeFieldMovement={() => {
                navigatePlayerPage('#/world');
                if (activeGaramStep && activeStoryDestination) {
                  if (state.map.id !== activeStoryDestination.mapId) {
                    setSelectedWorldDestination(activeStoryDestination.mapId);
                    setJournalDestinationOpen(false);
                    setDrawer('worldMap');
                    return;
                  }
                  if (!inWorld) pendingFieldFocus.current = activeStoryDestination;
                  selectField(activeStoryDestination);
                }
                setDrawer(null);
              }} openQuestJournal={() => setDrawer("journal")} currentPlayerData={state.me} currentFieldMap={state.map} actionsAreDisabled={disabled || !!walking || !!fieldPlayback}
                advanceStoryScene={async action => {
                  if ((action === 'ARRIVE' || action === 'RETURN_TO_ENCOUNTER' || action === 'RETURN_TO_OBJECTIVE') && state.me.storyPrologue?.destination) {
                    const target = state.me.storyPrologue.destination;
                    if (state.map.id !== target.mapId) {
                      setSelectedWorldDestination(target.mapId);
                      setJournalDestinationOpen(false);
                      setDrawer("worldMap");
                      return;
                    }
                    if (!inWorld) pendingFieldFocus.current = target;
                    navigatePlayerPage("#/world");
                    setDrawer(null);
                    selectField({column:target.column, row:target.row});
                    return;
                  }
                  const step = garamStep(state.me.storyPrologue);
                  const result = await client.command(STORY_COMMAND_PATH, step ? {action, stepRequestId:step.requestId} : {action});
                  if (step) {
                    if (result.state.battle) setDrawer(null);
                    return;
                  }
                  const previousStory = state.me.storyPrologue;
                  const updatedStory = result.state.me.storyPrologue;
                  if(updatedStory && arrivalAfterDirection(previousStory,updatedStory,result.state.map.id,result.state.me.position)){
                    // 도착 확인 전의 중간 화면이 연출 종료 직후 다시 열리지 않게 한다.
                    if (inWorld) setDrawer(null);
                    setStoryEntryGeneration(result.state.generation);
                    setPendingArrival({generation:result.state.generation,scene:updatedStory.sceneId,beat:updatedStory.beatIndex!});
                  }
                  const returnChoice = previousStory?.presentation?.returnToField;
                  if (action === 'CONTINUE' && previousStory && returnChoice &&
                      updatedStory?.sceneChoices?.[previousStory.sceneId] === returnChoice &&
                      (previousStory.sceneId !== updatedStory.sceneId || updatedStory.releaseComplete)) {
                    setDrawer(null);
                    if (updatedStory.releaseComplete && menuPage) navigatePlayerPage('#/world');
                  }
                  if (action === 'BEGIN_ENCOUNTER') {
                    setDrawer(null);
                    setWorldGeneration(result.state.generation);
                    navigatePlayerPage("#/world");
                  }
                }} />
              </section>}
            {(drawer === "player" || drawer === STORY_GROWTH_DRAWER || drawer === "skills") && !battle && <PlayerSettings key={drawer} expanded initialPlayerCategory={drawer === "skills" || (drawer === STORY_GROWTH_DRAWER && activeGaramStep?.fieldPractice) ? "skills" : "attributes"} me={state.me} gameSessionClient={client} disabled={disabled || !!walking} command={command} />}
            {drawer === "channels" && <ChannelPanel key={`${state.me.id}:${state.generation}:${state.epoch}:${state.location.id}`} gameSessionClient={client}
              currentGameState={state} actionsAreDisabled={disabled || !!walking} onChannelTransferChange={setTransferPending} />}
            {drawer === "worldMap" && journalDestinationOpen && <button class="secondary" onClick={()=>{setDrawer("journal");setJournalDestinationOpen(false);}}>{t('journal.returnToJournal')}</button>}
            {drawer === "worldMap" && <WorldMapPanel key={`${state.me.id}:${state.generation}`} gameSessionClient={client} currentMapIdentifier={state.map.id} initialSelectedMapIdentifier={selectedWorldDestination}
              fieldConnections={state.map.connections} onSelectExit={exit => {
                if (!inWorld) pendingFieldFocus.current = exit;
                navigatePlayerPage("#/world");
                setDrawer(null);
                selectField(exit);
              }} />}
            {drawer === "equipment" && selectedBagEquipment && <EquipmentPanel key={`${state.generation}:${state.epoch}:${state.me.id}`} gameSessionClient={client}
              actionsAreDisabled={disabled || !!walking || !!state.me.battleId || !allowedEquipmentModes.includes(state.me.mode)}
              playerStateVersion={state.me.version} initialBagSelection={selectedBagEquipment} returnToBagSelection={() => setDrawer("bag")}/>}
            {drawer === "bag" && <BagPanel initialBagSelection={selectedBagEquipment} openEquipmentLoadout={currentBagSelection => {setSelectedBagEquipment(currentBagSelection);setDrawer("equipment");}} key={`${state.me.id}:${state.generation}`} me={state.me} gameSessionClient={client}
              actionsAreDisabled={disabled || !!walking} submitConsumableUse={currentItemIdentifier => command(GAME_API_PATH.useConsumable,{itemId:currentItemIdentifier})} />}
            {(drawer === "journal" || drawer === "worldMap" && journalDestinationOpen) && <div hidden={drawer !== "journal"} key={`${client.tokens?.user_id}:${state.generation}:${state.epoch}:${state.me.id}`}><MainEventJournal playerStateVersion={state.me.version} gameSessionClient={client} actionsAreDisabled={busy || !connected} onShowDestinationCity={currentCityIdentifier=>{setSelectedWorldDestination(currentCityIdentifier);setJournalDestinationOpen(true);setDrawer("worldMap");}} /></div>}
            {drawer === "loans" && <BorrowedLoansPanel key={`${client.tokens?.user_id}:${state.generation}`} gameSessionClient={client} actionsAreDisabled={busy || !connected} />}
            {drawer === "rewards" && <AccountRewardsPanel initialStorageCategory={initialStorageCategory} key={`${client.tokens?.user_id}:${state.generation}`} gameSessionClient={client} actionsAreDisabled={busy || !connected} />}
            {drawer === "nearby" && !battle && <FieldPanel state={state} selectedMonsterId={trackedMonsterId} selected={activeFieldPosition} disabled={disabled} now={(clock + serverOffset.current) / 1000}
              select={(position, monsterId) => { selectField(position, monsterId); setDrawer(null); }} command={command} />}
            {drawer === "party" && !battle && (
              <section class="card">
                <PartyFormationPanel key={JSON.stringify([state.generation,state.epoch,state.me.id,state.location.id,state.me.position.column,state.me.position.row])}
                  gameSessionClient={client} actionsAreDisabled={disabled || !!walking || state.me.mode !== FIELD_MODE} embeddedPanelEnabled/>
                {state.party ? (
                  <>
                    <p>
                      {t('app.partySummary',{count:state.party.members.length,leader:state.members.find(currentPartyMember => currentPartyMember.id === state.party?.leader)?.name ?? t('app.unknownPartyMember')})}
                    </p>
                    <button
                      class="secondary"
                      disabled={disabled}
                      onClick={() =>
                        command(GAME_API_PATH.partyCommands, { action: "LEAVE" })
                      }
                    >
                      {t('app.leaveParty')}
                    </button>
                    {state.party.leader === state.me.id && (
                      <button
                        class="secondary"
                        disabled={disabled}
                        onClick={() =>
                          command(GAME_API_PATH.partyCommands, {
                            action: "DISBAND",
                          })
                        }
                      >
                        {t('app.disbandParty')}
                      </button>
                    )}
                  </>
                ) : <p>{t('app.onlinePartyUnavailable')}</p>}

              </section>
            )}
            {drawer === "chat" && <ChatPanel heroName={protagonistName(state.me, locale, t('common.heroName'))} title={battle ? t('common.battleChat') : state.channel
              ? t('channels.chatLocation', {map: localizedMapName(state.map.name, state.map.nameTranslations, locale), address: state.channel.address})
              : t('common.channelChat')}
              messages={chatMessages} value={chat} disabled={disabled || chatReadyKey !== chatKey} onChange={setChat}
              onSubmit={() => void run(async () => {
                await client.command(GAME_API_PATH.messages, { text: chat });
                setChat(currentDraftText => currentDraftText === chat ? "" : currentDraftText);
              })} />}

            {drawer === "nearby" && !battle && state.me.lastResult && (
              <p class="result">
                {t('app.recentBattle')} {t('app.resultSummary',{result:RESULT_NAMES[state.me.lastResult.result] ? t(RESULT_NAMES[state.me.lastResult.result]) : state.me.lastResult.result,coins:state.me.lastResult.coins})}
              </p>
            )}
          </WorldDrawer>}
      {battleReportIsReady && battleReport && <BattleReport key={battleReport.battleId} result={battleReport} onReturn={() => {
        pendingStoryReturn.current=battleReportSceneSnapshot.current;
        battleReportSceneSnapshot.current = null;
        setRenderedLocation("");
        setChatReadyKey(null);
        setBattleReport(null);
        if (battleReport.storySceneId && state && (state.me.storyPrologue?.stage === 'PLAY' || garamStep(state.me.storyPrologue))) setStoryEntryGeneration(state.generation);
        navigatePlayerPage("#/world");
      }} />}
      <footer role="status">
        <span class={connected ? "status-light" : ""}>●</span>{" "}
        {busy ? t('app.commandBusy') : status}
      </footer>
    </div>
  );
}
