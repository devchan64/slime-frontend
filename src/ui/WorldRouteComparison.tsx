import {isHealthDepleted} from '../client/health-state.mjs';
import {useEffect,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import type {Position,State} from '../client/types';
import type {WorldMapNode} from '../client/worldMap';
import {canAffordFieldStep,fieldMovementEstimate} from './terrainMovementCost';
import {useTranslation} from '../i18n';

const ROUTE_QUERY='/v1/maps/route?destination=';
type Route = {firstExit:string;firstWalk:Position[];expectedFp:number;maximumFp:number;steps:number;exposedMaps:string[]};
type Option = {protected:Route|null;economy:Route;partial:boolean;maps:string[]};
// 다음 지역 이후의 보행 좌표는 제공되지 않아 직행 경로만 합친다.
function identicalDirectRoute({protected:safe,economy,partial,maps}:Option) {
  return !partial && maps.length===1 && !!safe && safe.firstExit===economy.firstExit &&
    safe.steps===safe.firstWalk.length && economy.steps===economy.firstWalk.length && safe.steps===economy.steps &&
    safe.expectedFp===economy.expectedFp && safe.maximumFp===economy.maximumFp &&
    !safe.exposedMaps.length && !economy.exposedMaps.length &&
    safe.firstWalk.every((cell,index)=>cell.column===economy.firstWalk[index].column && cell.row===economy.firstWalk[index].row);
}

type Quote = {origin:string;originProtected?:boolean;position:Position;destination:string;options:Option[]};
type Exit = State['map']['connections'][number];
export type RouteConnectionState = {online:boolean;revision:number};
/** 도착·해제 직후에는 이전 경로를 재조회하지 않는다. 이후 직접 선택한 지역은 미리 볼 수 있다. */
export function worldRoutePreview(origin: string, selected: string, previous: string | null | undefined,
                                  destination: State['me']['worldDestination']) {
  return previous && destination?.mapId === null ? origin : selected;
}

type RouteReply = {key:string; quote?:Quote};

/** 같은 칸에 머물러도 채널·시즌·지도 판본이 바뀌면 출구와 예상 비용을 다시 조회한다. */
function createRouteRequestKey(gameSessionClient:Client, originMapIdentifier:string, targetMapIdentifier:string, connection?:RouteConnectionState) {
  const currentGameState=gameSessionClient.state;
  if (connection?.online===false || !targetMapIdentifier || originMapIdentifier===targetMapIdentifier || !currentGameState ||
      currentGameState.battle || currentGameState.me.battleId || currentGameState.map.id!==originMapIdentifier) return null;
  const currentPlayerState=currentGameState.me;
  const currentFieldMap=currentGameState.map;
  return JSON.stringify([
    connection?.revision,currentPlayerState.id,currentGameState.generation,currentGameState.epoch,currentGameState.channel?.id,
    currentPlayerState.worldSeason?.startsAt,currentPlayerState.worldSeason?.policyVersion,
    originMapIdentifier,currentFieldMap.contentGeneration,currentFieldMap.movementCosts?.version,
    currentPlayerState.position.column,currentPlayerState.position.row,
    currentFieldMap.connections?.map(currentFieldExit=>[
      currentFieldExit.id,currentFieldExit.target,currentFieldExit.column,currentFieldExit.row,currentFieldExit.targetWaypointId,
    ]),
    targetMapIdentifier,currentPlayerState.worldDestination?.revision,
  ]);
}

/** 견적은 재사용하되 잔액은 표시와 클릭 시점에 읽는다. 출구 표시에는 보행 비용이 없다. */
function firstStepRestriction(state:State|null, route:Route) {
  const first=route.firstWalk[0];
  if (!state || !first) return;
  if (state.me.fieldRest?.active) return {key:'field.stopRestToMove'} as const;
  if (state.me.healthRecoveryPending) return {key:'field.recoveryPending'} as const;
  if (isHealthDepleted(state.me)) return {key:'field.healthDepleted'} as const;
  if (state.map.safeTown && state.me.fp != null && state.me.fp < 0) return {key:'field.debtHelp'} as const;
  if (state.me.fp == null || canAffordFieldStep(state.map,state.me.fp,first)) return;
  const {base}=fieldMovementEstimate(state.map,[first]);
  return base===0 ? {key:'field.debtHelp'} as const : {key:'field.worldStepRequired',base} as const;
}

/** 지도 선과 보행 버튼은 같은 조회 결과를 사용한다. 재접속·전투·목적지 변경 전 응답은 폐기한다. */
export function useWorldRoutes(client:Client,origin:string,target:string,connection?:RouteConnectionState) {
  const key=createRouteRequestKey(client,origin,target,connection);
  const [reply,setReply]=useState<RouteReply>();
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setReply(undefined);
    if (!key) return;
    void client.request(ROUTE_QUERY+encodeURIComponent(target)).then((quote:Quote)=>{
      if (!active || createRouteRequestKey(client,origin,target,connection)!==key) return;
      const position=client.state!.me.position;
      const valid=quote.origin===origin && quote.destination===target &&
        quote.position?.column===position.column && quote.position?.row===position.row &&
        Array.isArray(quote.options);
      setReply(valid ? {key,quote} : {key});
    }).catch(()=>{
      if (active && createRouteRequestKey(client,origin,target,connection)===key) setReply({key});
    });
    return ()=>{active=false};
  },[client,key,attempt]);
  return {
    quote:reply?.key===key ? reply?.quote : undefined,
    failed:reply?.key===key && !reply?.quote,
    retry:()=>{setReply(undefined);setAttempt(attempt+1)},
    firstStepRestriction:(route:Route)=>firstStepRestriction(client.state,route),
    current:()=>!!key && key===createRouteRequestKey(client,origin,target,connection),
  };
}

/** 출구 위에서 조회하면 첫 구간에 보행 칸이 없어 현재 위치가 곧 도착점이다. */
function reachesCurrentExit(firstRouteSegment:Route, currentFieldExit:Exit, startingFieldPosition:Position) {
  if (firstRouteSegment.firstExit!==currentFieldExit.id || !Array.isArray(firstRouteSegment.firstWalk)) return false;
  const firstWalkSteps=firstRouteSegment.firstWalk;
  if (!Number.isSafeInteger(firstRouteSegment.steps) || firstRouteSegment.steps < firstWalkSteps.length ||
      !Number.isSafeInteger(firstRouteSegment.maximumFp) || !Number.isFinite(firstRouteSegment.expectedFp) ||
      firstRouteSegment.expectedFp < 0 || firstRouteSegment.expectedFp > firstRouteSegment.maximumFp ||
      !Array.isArray(firstRouteSegment.exposedMaps)) return false;

  // 출구가 일치해도 중간 경로가 끊겨 있으면 첫 칸부터 이동을 시작하지 않는다.
  let previousWalkPosition=startingFieldPosition;
  for (const nextWalkPosition of firstWalkSteps) {
    if (!Number.isSafeInteger(nextWalkPosition?.column) || !Number.isSafeInteger(nextWalkPosition?.row)) return false;
    const distance=Math.abs(nextWalkPosition.column-previousWalkPosition.column) +
      Math.abs(nextWalkPosition.row-previousWalkPosition.row);
    if (distance!==1) return false;
    previousWalkPosition=nextWalkPosition;
  }
  return previousWalkPosition.column===currentFieldExit.column && previousWalkPosition.row===currentFieldExit.row;
}

/** 지도와 현장 출구가 같은 판본일 때만 경로와 보행을 함께 제공한다. */
export function routeLines(nodes:WorldMapNode[], exits:Exit[], origin:string, target:string, quote?:Quote) {
  const byId=new Map(nodes.map(node=>[node.id,node]));
  if (!quote || quote.origin!==origin || quote.destination!==target) return [];
  const lines:WorldMapNode[][]=[];
  for (const option of quote.options) {
    if (!Array.isArray(option?.maps) || option.maps.at(-1)!==target) return [];
    const exit=exits.find(gate=>gate.id===option.economy?.firstExit && gate.target===option.maps[0]);
    if (!exit || !reachesCurrentExit(option.economy,exit,quote.position) ||
        (option.protected && !reachesCurrentExit(option.protected,exit,quote.position))) return [];
    const line:WorldMapNode[]=[];
    let previous=byId.get(origin);
    for (const id of option.maps) {
      const node=byId.get(id);
      if (!node || !previous?.connections.some(link=>link.target===id)) return [];
      line.push(node);
      previous=node;
    }
    lines.push(line);
  }
  return lines;
}

type Props = {
  routes:ReturnType<typeof useWorldRoutes>; nodes:WorldMapNode[]; regionLabel:(node:WorldMapNode)=>string; exits:Exit[];
  disabled?:boolean; start:(exit:Exit,steps:Position[])=>void;
};

export function WorldRouteComparison({routes,nodes,regionLabel,exits,disabled,start}:Props) {
  const {t}=useTranslation();
  const {quote,failed,retry,current}=routes;
  const outsideRoad = quote?.originProtected===false && current()
    ? <span class="is-warning">{t('app.routeStartOutside')}</span> : null;
  if(failed || quote?.options.length===0) return <p role="status">
    {outsideRoad} {t('journal.destinationUnavailable')} <button class="secondary" onClick={retry}>{t('app.routeRetry')}</button>
  </p>;
  if(!quote || !current()) return <p role="status">{t('app.routeCalculating')}</p>;
  const name = (id:string) => {
    const node = nodes.find(candidate => candidate.id === id);
    return node ? regionLabel(node) : id;
  };
  const destination = nodes.find(node => node.id === quote.destination);
  const startsInTown = nodes.some(node => node.id === quote.origin && node.safeTown);
  const describe=(route:Route, safe:boolean, partial:boolean, combined=false)=>{
    const exit=exits.find(gate=>gate.id===route.firstExit);
    const restriction=routes.firstStepRestriction?.(route);
    const exposure = route.exposedMaps.map(id =>
      exit?.target===id && exit.roadProtection?.arrival===false
        ? t('app.routeOutsideArrival',{place:name(id)}) : name(id));
    return <div>
      <strong>{t(combined?'app.routeBothOptions':safe?'app.routeProtected':'app.routeEconomy')}</strong>
      <p>{t('app.routeEstimate',{steps:route.steps,expected:route.expectedFp.toFixed(2),maximum:route.maximumFp})}</p>
      {!partial && startsInTown && route.firstWalk.length > 0 && route.firstWalk.length < route.steps &&
        <p>{t('app.routeFreeStart', {steps: route.firstWalk.length})}</p>}
      {route.exposedMaps.length>0 && <p class="is-warning">{t('app.routeExposure',{maps:exposure.join(', ')})}</p>}
      {exit && restriction!==undefined && <p class="is-warning">
        {t(restriction.key,restriction.base===undefined ? undefined : {base:restriction.base})}
      </p>}
      {exit && <button class="secondary" disabled={disabled || restriction!==undefined} onClick={()=>{
        if (!disabled && current() && routes.firstStepRestriction?.(route)===undefined) start(exit,route.firstWalk);
      }}>
        {t(route.steps && route.firstWalk.length?'app.routeWalk':'app.worldMapSelectExit',{place:name(exit.target)})}
      </button>}
    </div>;
  };
  return <section aria-live="polite">
    {outsideRoad}
    {quote.options.map(option=>{
      const combined = identicalDirectRoute(option);
      return <div key={option.economy.firstExit}>
      <h4>{option.maps.map(name).join(' → ')}</h4>
      {option.partial ? <p>{t('app.routePartial')}</p> : <>
        <p>{t('app.routeToEntrance', {place: name(quote.destination)})}</p>
        {destination?.safeTown && <p>{t('app.routeTownFacilities')}</p>}
      </>}
      {option.protected ? describe(option.protected,true,option.partial,combined) : <p>{t('app.routeNoProtection')}</p>}
      {!combined && describe(option.economy,false,option.partial)}
    </div>;})}
  </section>;
}
