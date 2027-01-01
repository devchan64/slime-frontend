import {readWorldCatalog} from '../client/remote-delivery.mjs';
import type {State,Position} from '../client/types';
import {WorldRouteComparison,routeLines,useWorldRoutes,worldRoutePreview,type RouteConnectionState} from './WorldRouteComparison';
import {useEffect,useRef,useState} from 'preact/hooks';
import type {Client} from '../client/api';
import {useTranslation} from '../i18n';
import baseThumbnailUrls from '../../../slime-assets/assets/ui/world-map/thumbnails.yaml';
import {MapKindIcon} from './MapKindIcon';
import {fieldOverview} from './fieldStoryArt';
import {noticeText,type Notice} from '../client/notice';
import {hasDeliveryCitizenship,routeEntryDocument,deliveryRequirementKey,needsMapKind,findWorldMapRoute,parseWorldMapCatalog,type WorldMapNode} from '../client/worldMap';

const registeredThumbnailUrls: Record<string,string> = {
  ...baseThumbnailUrls,
  ...Object.fromEntries(Object.entries(fieldOverview).map(([mapId, url]) => [`image.ui.world-map.${mapId}`, url])),
};

const WORLD_MAP_CELL_WIDTH=190;
const WORLD_MAP_CELL_HEIGHT=210;
const WORLD_MAP_NODE_WIDTH=160;
const WORLD_MAP_NODE_HEIGHT=184;
const WORLD_MAP_ZOOM_MINIMUM=0.6;
const WORLD_MAP_ZOOM_MAXIMUM=1.8;
const WORLD_MAP_ZOOM_STEP=0.2;
const WORLD_MAP_WHEEL_ZOOM_FACTOR=0.001;
type WorldMapDragState={pointerId:number;startClientX:number;startClientY:number;startScrollLeft:number;startScrollTop:number;dragged:boolean};
export function WorldMapPanel({now,previewDestination,onClearPreview,deliveryCityId,gameSessionClient,currentMapIdentifier,initialSelectedMapIdentifier=currentMapIdentifier,focusInitialExit=false,fieldConnections=[],onSelectExit,destination,destinationDisabled,onDestinationChange,onWalkRoute,routeConnectionState}:{
  now?:number;
  previewDestination?:string;
  onClearPreview?:()=>void;
  deliveryCityId?:string;
  routeConnectionState?:RouteConnectionState;
  onWalkRoute?:(exit:State['map']['connections'][number],steps:Position[])=>void;
  destination?:State['me']['worldDestination'];
  destinationDisabled?:boolean;
  onDestinationChange?:(mapId:string|null,expectedRevision:number)=>void;
  gameSessionClient:Client;currentMapIdentifier:string;initialSelectedMapIdentifier?:string;focusInitialExit?:boolean;fieldConnections?:State['map']['connections'];onSelectExit?:(exit:State['map']['connections'][number], routeIds:string[],destinationNames?:WorldMapNode['nameTranslations'])=>void}) {
  const {t:translateWorldText,locale:currentWorldLocale}=useTranslation();
  const worldScrollContainer=useRef<HTMLDivElement>(null);
  const worldMapDragState=useRef<WorldMapDragState|null>(null);
  const dragSelectionSuppressed=useRef(false);
  const [worldMapNodes,setWorldMapNodes]=useState<WorldMapNode[]>([]);
  const [previewMap,setSelectedMapIdentifier]=useState(initialSelectedMapIdentifier);
  const previousDestination = useRef(destination?.mapId);
  const selectedMapIdentifier = worldRoutePreview(currentMapIdentifier, previewMap, previousDestination.current, destination);
  useEffect(() => {
    if (selectedMapIdentifier !== previewMap) setSelectedMapIdentifier(selectedMapIdentifier);
    previousDestination.current = destination?.mapId;
  }, [destination?.mapId, selectedMapIdentifier, previewMap]);
  const [worldMapZoom,setWorldMapZoom]=useState(1);
  const [worldRequestNotice,setWorldRequestNotice]=useState<Notice>('');
  const [worldRequestAttempt,setWorldRequestAttempt]=useState(0);
  useEffect(()=>{
    let worldRequestActive=true;
    setWorldRequestNotice('');setWorldMapNodes([]);
    void readWorldCatalog(gameSessionClient).then(receivedWorldCatalog=>{
      const parsedWorldNodes=parseWorldMapCatalog(receivedWorldCatalog);
      if(parsedWorldNodes.some(currentWorldNode=>!currentWorldNode.thumbnailId||!Object.hasOwn(registeredThumbnailUrls,currentWorldNode.thumbnailId)))throw new Error('등록된 월드맵 썸네일이 없습니다. 에셋 버전을 확인하세요.');
      if(worldRequestActive)setWorldMapNodes(parsedWorldNodes);
    }).catch(currentRequestError=>{if(worldRequestActive)setWorldRequestNotice(currentRequestError as Error);});
    return ()=>{worldRequestActive=false;};
  },[gameSessionClient,worldRequestAttempt]);
  function regionLabel(node: WorldMapNode) {
    const name = node.nameTranslations[currentWorldLocale];
    if (!needsMapKind(worldMapNodes, node, currentWorldLocale)) return name;
    const kind = node.safeTown ? translateWorldText('app.mapTown') : translateWorldText('app.mapField');
    return `${name} (${kind})`;
  }

  const minimumMapColumn=Math.min(...worldMapNodes.map(currentWorldNode=>currentWorldNode.column));
  const minimumMapRow=Math.min(...worldMapNodes.map(currentWorldNode=>currentWorldNode.row));
  const worldCanvasWidth=(Math.max(...worldMapNodes.map(currentWorldNode=>currentWorldNode.column))-minimumMapColumn+1)*WORLD_MAP_CELL_WIDTH;
  const worldCanvasHeight=(Math.max(...worldMapNodes.map(currentWorldNode=>currentWorldNode.row))-minimumMapRow+1)*WORLD_MAP_CELL_HEIGHT;
  const previewNode=worldMapNodes.find(node=>node.id===previewDestination);
  const savedNode=worldMapNodes.find(node=>node.id===destination?.mapId);
  const selectedWorldNode=worldMapNodes.find(currentWorldNode=>currentWorldNode.id===selectedMapIdentifier);
  const routes=useWorldRoutes(gameSessionClient,currentMapIdentifier,
    destination && selectedWorldNode ? selectedMapIdentifier : '',routeConnectionState);
  const lines=destination
    ? routeLines(worldMapNodes,fieldConnections,currentMapIdentifier,selectedMapIdentifier,routes.quote)
    : [findWorldMapRoute(worldMapNodes,currentMapIdentifier,selectedMapIdentifier)];
  const route=lines[0] ?? [];
  const nextStops=new Set(lines.filter(line=>line.length>1).map(line=>line[0].id));
  const deliveryRequirement = selectedWorldNode && deliveryRequirementKey(selectedWorldNode, deliveryCityId, destination);
  const hasDeliveryRights = deliveryRequirement && hasDeliveryCitizenship(gameSessionClient.state, selectedWorldNode.id, now);
  const routeCities = destination ? [] : route.filter(node => node.safeTown).map(node => ({
    node, document: routeEntryDocument(gameSessionClient.state, node.id, now),
  }));
  const routeCityNames = routeCities.filter(city => !city.document).map(city => regionLabel(city.node));
  const nextStop = route[0];
  const hasIntermediateStop = route.length > 1;
  const nextExit = nextStop && fieldConnections.find(exit => exit.target === nextStop.id);
  const exitButton=useRef<HTMLButtonElement>(null);
  const showExitButton = !destination && nextExit && onSelectExit && <button ref={exitButton} class="secondary compact"
    onClick={() => onSelectExit(nextExit, route.map(node => node.id), route.at(-1)?.nameTranslations)}>
    {translateWorldText('app.worldMapSelectExit', {place:regionLabel(nextStop)})}
  </button>;
  const pendingExitFocus=useRef(focusInitialExit);
  // 최초 경로를 불러온 뒤 한 번만 이동한다. 직접 지도를 탐색하면 초점을 유지한다.
  useEffect(()=>{
    if(!pendingExitFocus.current || !worldMapNodes.length)return;
    pendingExitFocus.current=false;
    if(selectedMapIdentifier===initialSelectedMapIdentifier && initialSelectedMapIdentifier!==currentMapIdentifier){
      exitButton.current?.focus();
    }
  },[worldMapNodes,selectedMapIdentifier,initialSelectedMapIdentifier,currentMapIdentifier]);

  const worldNodeCenter=(currentWorldNode:WorldMapNode)=>({x:(currentWorldNode.column-minimumMapColumn+0.5)*WORLD_MAP_CELL_WIDTH,y:(currentWorldNode.row-minimumMapRow+0.5)*WORLD_MAP_CELL_HEIGHT});
  const originNode=worldMapNodes.find(node=>node.id===currentMapIdentifier);
  const routePoints=(line:WorldMapNode[])=>[originNode,...line].flatMap(node=>{
    if(!node)return [];
    const {x,y}=worldNodeCenter(node);
    return [`${x},${y}`];
  }).join(' ');
  const focusWorldMapRegion=(targetMapIdentifier:string)=>{
    const targetWorldNode=worldMapNodes.find(currentWorldNode=>currentWorldNode.id===targetMapIdentifier);
    const currentScrollContainer=worldScrollContainer.current;
    if(!targetWorldNode||!currentScrollContainer)return;
    const targetNodeCenter=worldNodeCenter(targetWorldNode);
    currentScrollContainer.scrollTo({left:Math.max(0,targetNodeCenter.x*worldMapZoom-currentScrollContainer.clientWidth/2),
      top:Math.max(0,targetNodeCenter.y*worldMapZoom-currentScrollContainer.clientHeight/2),behavior:'auto'});
  };
  useEffect(()=>setSelectedMapIdentifier(initialSelectedMapIdentifier),[initialSelectedMapIdentifier]);
  useEffect(()=>focusWorldMapRegion(selectedMapIdentifier),[worldMapNodes,selectedMapIdentifier]);
  useEffect(()=>{
    const currentScrollContainer=worldScrollContainer.current;
    if(!currentScrollContainer)return;
    const worldViewportObserver=new ResizeObserver(()=>focusWorldMapRegion(selectedMapIdentifier));
    worldViewportObserver.observe(currentScrollContainer);
    return ()=>worldViewportObserver.disconnect();
  },[worldMapNodes,selectedMapIdentifier]);
  const selectWorldMapRegion=(targetMapIdentifier:string)=>{
    setSelectedMapIdentifier(targetMapIdentifier);
    // 같은 지역이 선택돼 있어도 수동 스크롤 후 다시 찾아갈 수 있다.
    focusWorldMapRegion(targetMapIdentifier);
  };
  const updateWorldMapZoom=(nextWorldZoom:number,focusClientX?:number,focusClientY?:number)=>{
    const clampedWorldZoom=Math.min(WORLD_MAP_ZOOM_MAXIMUM,Math.max(WORLD_MAP_ZOOM_MINIMUM,nextWorldZoom));
    const currentScrollContainer=worldScrollContainer.current;
    if(!currentScrollContainer||clampedWorldZoom===worldMapZoom)return;
    const containerBounds=currentScrollContainer.getBoundingClientRect();
    const relativeFocusX=focusClientX===undefined?currentScrollContainer.clientWidth/2:focusClientX-containerBounds.left;
    const relativeFocusY=focusClientY===undefined?currentScrollContainer.clientHeight/2:focusClientY-containerBounds.top;
    const worldFocusX=(currentScrollContainer.scrollLeft+relativeFocusX)/worldMapZoom;
    const worldFocusY=(currentScrollContainer.scrollTop+relativeFocusY)/worldMapZoom;
    setWorldMapZoom(clampedWorldZoom);
    requestAnimationFrame(()=>currentScrollContainer.scrollTo({left:Math.max(0,worldFocusX*clampedWorldZoom-relativeFocusX),top:Math.max(0,worldFocusY*clampedWorldZoom-relativeFocusY)}));
  };
  const panWithArrowKey=(event:KeyboardEvent)=>{
    if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)return;
    const offsets:Record<string,[number,number]>={ArrowLeft:[-64,0],ArrowRight:[64,0],ArrowUp:[0,-64],ArrowDown:[0,64]};
    const offset=offsets[event.key];
    if(!offset)return;
    event.preventDefault();
    worldScrollContainer.current?.scrollBy(offset[0],offset[1]);
  };
  const beginWorldMapDrag=(currentPointerEvent:PointerEvent)=>{
    if(currentPointerEvent.button!==0 || !currentPointerEvent.isPrimary)return;
    const currentScrollContainer=worldScrollContainer.current;
    if(!currentScrollContainer)return;
    worldMapDragState.current={pointerId:currentPointerEvent.pointerId,startClientX:currentPointerEvent.clientX,startClientY:currentPointerEvent.clientY,startScrollLeft:currentScrollContainer.scrollLeft,startScrollTop:currentScrollContainer.scrollTop,dragged:false};
    dragSelectionSuppressed.current=false;
  };
  const moveWorldMapDrag=(currentPointerEvent:PointerEvent)=>{
    const currentDragState=worldMapDragState.current;
    const currentScrollContainer=worldScrollContainer.current;
    if(!currentDragState||!currentScrollContainer||currentDragState.pointerId!==currentPointerEvent.pointerId)return;
    const movementX=currentPointerEvent.clientX-currentDragState.startClientX;
    const movementY=currentPointerEvent.clientY-currentDragState.startClientY;
    if(!currentDragState.dragged && Math.abs(movementX)+Math.abs(movementY)>4){
      currentDragState.dragged=true;
      currentScrollContainer.setPointerCapture(currentPointerEvent.pointerId);
    }
    if(currentDragState.dragged){currentScrollContainer.scrollLeft=currentDragState.startScrollLeft-movementX;currentScrollContainer.scrollTop=currentDragState.startScrollTop-movementY;}
  };
  const finishWorldMapDrag=(currentPointerEvent:PointerEvent)=>{
    const currentDragState=worldMapDragState.current;
    const currentScrollContainer=worldScrollContainer.current;
    if(!currentDragState||currentDragState.pointerId!==currentPointerEvent.pointerId)return;
    if(currentScrollContainer?.hasPointerCapture(currentPointerEvent.pointerId))currentScrollContainer.releasePointerCapture(currentPointerEvent.pointerId);
    worldMapDragState.current=null;
    if(currentDragState.dragged){dragSelectionSuppressed.current=true;requestAnimationFrame(()=>{dragSelectionSuppressed.current=false;});}
  };
  return <section class="world-map-panel" onPointerDownCapture={()=>{pendingExitFocus.current=false;}} onKeyDownCapture={()=>{pendingExitFocus.current=false;}}>
    <p>{translateWorldText('app.worldMapHelp')}</p>
    {!destination && worldMapNodes.length > 0 && previewDestination && onClearPreview && <div class="world-map-next-action">
      <button class="secondary compact" disabled={!previewNode} onClick={()=>selectWorldMapRegion(previewDestination)}>
        {translateWorldText('app.worldMapDestination')} · {previewNode ? regionLabel(previewNode) : translateWorldText('journal.destinationUnavailable')}
      </button>
      <button class="secondary compact" disabled={destinationDisabled} onClick={()=>{
        onClearPreview();
        selectWorldMapRegion(currentMapIdentifier);
        worldScrollContainer.current?.focus({preventScroll:true});
      }}>{translateWorldText('app.clearDestination')}</button>
    </div>}
    {destination && onDestinationChange && <div class="world-map-next-action">
      {destination.mapId && <>
        <button class="secondary" disabled={!savedNode} onClick={()=>selectWorldMapRegion(destination.mapId!)}>
          {translateWorldText('app.worldMapDestination')} · {savedNode ? regionLabel(savedNode) : translateWorldText('journal.destinationUnavailable')}
        </button>
        <button class="secondary" disabled={destinationDisabled} onClick={()=>onDestinationChange(null,destination.revision)}>
          {translateWorldText('app.clearDestination')}
        </button>
      </>}
      {selectedWorldNode && selectedMapIdentifier!==currentMapIdentifier && selectedMapIdentifier!==destination.mapId &&
        <button disabled={destinationDisabled||!nextStop} onClick={()=>onDestinationChange(selectedMapIdentifier,destination.revision)}>
          {translateWorldText(destination.mapId?'app.replaceDestination':'app.setDestination')} · {regionLabel(selectedWorldNode)}
        </button>}
    </div>}
    <div class="world-map-legend"><span><MapKindIcon targetMapSafeTown={true}/>{translateWorldText('app.mapTown')}</span><span><MapKindIcon targetMapSafeTown={false}/>{translateWorldText('app.mapField')}</span></div>
    {worldRequestNotice ? <div role="alert"><p>{noticeText(worldRequestNotice,currentWorldLocale,translateWorldText)}</p><button onClick={()=>setWorldRequestAttempt(worldRequestAttempt+1)}>{translateWorldText('app.worldMapRetry')}</button></div> : !worldMapNodes.length ? <p role="status">{translateWorldText('app.worldMapLoading')}</p> : <>
      <div class="world-map-controls"><button class="secondary compact" disabled={worldMapZoom<=WORLD_MAP_ZOOM_MINIMUM} aria-label={translateWorldText('app.zoomOut')} onClick={()=>updateWorldMapZoom(worldMapZoom-WORLD_MAP_ZOOM_STEP)}>−</button><output aria-live="polite">{Math.round(worldMapZoom*100)}%</output><button class="secondary compact" disabled={worldMapZoom>=WORLD_MAP_ZOOM_MAXIMUM} aria-label={translateWorldText('app.zoomIn')} onClick={()=>updateWorldMapZoom(worldMapZoom+WORLD_MAP_ZOOM_STEP)}>＋</button><button class="secondary compact" onClick={()=>selectWorldMapRegion(currentMapIdentifier)}>{translateWorldText('app.worldMapCurrent')}</button></div>
      <div ref={worldScrollContainer} class="world-map-scroll" tabIndex={0} role="region" onKeyDown={panWithArrowKey} aria-label={translateWorldText('app.worldMap')} onPointerDown={beginWorldMapDrag} onPointerMove={moveWorldMapDrag} onPointerUp={finishWorldMapDrag} onPointerCancel={finishWorldMapDrag} onWheel={currentWheelEvent=>{currentWheelEvent.preventDefault();updateWorldMapZoom(worldMapZoom-currentWheelEvent.deltaY*WORLD_MAP_WHEEL_ZOOM_FACTOR,currentWheelEvent.clientX,currentWheelEvent.clientY);}}>
        <div class="world-map-zoom-surface" style={{width:worldCanvasWidth*worldMapZoom,height:worldCanvasHeight*worldMapZoom}}>
          <div class="world-map-canvas" style={{width:worldCanvasWidth,height:worldCanvasHeight,transform:`scale(${worldMapZoom})`}}>
          <svg width={worldCanvasWidth} height={worldCanvasHeight} aria-hidden="true">{worldMapNodes.flatMap(currentWorldNode=>currentWorldNode.connections.filter(currentMapLink=>currentWorldNode.id<currentMapLink.target).map(currentMapLink=>{
            const sourceNodeCenter=worldNodeCenter(currentWorldNode),targetNodeCenter=worldNodeCenter(worldMapNodes.find(targetWorldNode=>targetWorldNode.id===currentMapLink.target)!);
            return <line x1={sourceNodeCenter.x} y1={sourceNodeCenter.y} x2={targetNodeCenter.x} y2={targetNodeCenter.y}/>;
          }))}
            {lines.map(line=>line.length>0 && <polyline key={line[0].id} class="world-map-route-line" points={routePoints(line)}/>)}
          </svg>
          {worldMapNodes.map(currentWorldNode=>{const currentNodeCenter=worldNodeCenter(currentWorldNode);return <button key={currentWorldNode.id} class={`world-map-node ${currentWorldNode.id===currentMapIdentifier?'is-current':''}`}
            aria-current={currentWorldNode.id===currentMapIdentifier ? 'location' : undefined}
            aria-pressed={currentWorldNode.id===selectedMapIdentifier} onClick={currentClickEvent=>{if(dragSelectionSuppressed.current){currentClickEvent.preventDefault();return;}selectWorldMapRegion(currentWorldNode.id);}} style={{left:currentNodeCenter.x-WORLD_MAP_NODE_WIDTH/2,top:currentNodeCenter.y-WORLD_MAP_NODE_HEIGHT/2,width:WORLD_MAP_NODE_WIDTH,height:WORLD_MAP_NODE_HEIGHT}}>
            <img class="world-map-thumbnail" src={registeredThumbnailUrls[currentWorldNode.thumbnailId!]} alt="" width="128" height="128" draggable={false}/><span><span aria-hidden={needsMapKind(worldMapNodes, currentWorldNode, currentWorldLocale)}><MapKindIcon targetMapSafeTown={currentWorldNode.safeTown}/></span>{' '}{regionLabel(currentWorldNode)}</span>
            {nextStops.has(currentWorldNode.id) && <small class="world-map-route-label">{translateWorldText('app.worldMapNext')}</small>}
            {(destination ? currentWorldNode.id===destination.mapId : nextStop && currentWorldNode.id===selectedMapIdentifier) && <small class="world-map-destination-label">{translateWorldText('app.worldMapDestination')}</small>}
            {currentWorldNode.id===currentMapIdentifier && <small class="world-map-current-label">{translateWorldText('app.worldMapCurrent')}</small>}
          </button>;})}
          </div>
        </div>
      </div>
      {worldMapNodes.length>0&&!selectedWorldNode&&<p role="status">{translateWorldText('journal.destinationUnavailable')}</p>}
      {destination && selectedWorldNode && selectedMapIdentifier!==currentMapIdentifier && onWalkRoute &&
        <WorldRouteComparison regionLabel={regionLabel} routes={routes.quote && !lines.length ? {...routes,failed:true} : routes} nodes={worldMapNodes} exits={fieldConnections}
          disabled={destinationDisabled} start={onWalkRoute}/>}
      {selectedWorldNode && <div class="world-map-detail" aria-live="polite">
        <div class="world-map-detail-heading">
          <img class="world-map-detail-thumbnail" src={registeredThumbnailUrls[selectedWorldNode.thumbnailId!]} alt="" width="48" height="48"/>
          <div><h3>{(destination ? destination.mapId===selectedMapIdentifier : nextStop) && translateWorldText('app.worldMapDestination')+' · '}{regionLabel(selectedWorldNode)}</h3><small>{translateWorldText('app.worldMapTravelHint')}</small></div>
          {!hasIntermediateStop && showExitButton}
        </div>
        {!destination && hasIntermediateStop && <div class="world-map-next-action">
          <strong>{translateWorldText('app.worldMapNext')} · {regionLabel(nextStop)}</strong>
          {showExitButton}
        </div>}
      {!destination && hasIntermediateStop && <p aria-live="polite"><strong>{translateWorldText('app.worldMapRoute', {count: route.length})}</strong>{' '}
        {route.map(node=>regionLabel(node)).join(' → ')}</p>}
      {routeCities.map(({node, document}) => document && <p key={node.id}>
        {regionLabel(node)} · {translateWorldText(document.label, {
          expires: new Date(document.expiresAt * 1000).toLocaleString(currentWorldLocale, {dateStyle:'medium',timeStyle:'short'}),
        })}
      </p>)}
      {!destination&&routeCityNames.length>0&&<p>{translateWorldText('app.worldMapCityEntryRequirement', {cities:routeCityNames.join(', ')})}</p>}
      {deliveryRequirement &&
        <p class={hasDeliveryRights ? undefined : "is-warning"}>{translateWorldText(hasDeliveryRights ? 'app.worldMapDeliveryCitizen' : deliveryRequirement, {city:regionLabel(selectedWorldNode)})}</p>}

        <p>{translateWorldText('app.worldMapConnections')} · {regionLabel(selectedWorldNode)}</p><div class="world-map-connections">{selectedWorldNode.connections.map(currentMapLink=>{const targetWorldNode=worldMapNodes.find(currentWorldNode=>currentWorldNode.id===currentMapLink.target)!;return <button class="secondary" key={currentMapLink.target} onClick={()=>selectWorldMapRegion(currentMapLink.target)}><MapKindIcon targetMapSafeTown={targetWorldNode.safeTown}/>{' '}{regionLabel(targetWorldNode)}</button>;})}</div></div>}
    </>}
  </section>;
}
