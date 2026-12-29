import {playMazeStage, sampleMazeStage, type MazeActor} from '@slime/engine/maze';
import {mazeActorAction} from '../game/story-actors';
import {useEffect, useLayoutEffect, useRef, useState} from 'preact/hooks';
import {projectSurfaceVertex} from '../../packages/field-surface/field-surface.mjs';
import {CellAnimation} from '../game/animation/cellAnimation';
import {selectedSheetMetadata, selectedSheetUrl} from '../game/animation/player-idle-catalog';
import * as walk from '../game/animation/player-walk-catalog';
import {actors} from '../game/story-actor-catalog';
import {registeredMonsterSheets, registeredFieldUrls} from '../game/animation/monster-field-catalog';
import scenery from '../game/terrain/scenery.asset-list.yaml';
import type {State} from '../client/types';
import {useTranslation} from '../i18n';
import {ACTOR_CLIP_ACTION} from '../game/animation/clipContract';
import {STORY_ACTOR_DIRECTION} from '../client/story-playback.mjs';
const DEPOT_MAZE_INSTANCE = 'DEPOT';
const PRISONER_ACTOR_ID = 'prisoner';
const GUARD_ACTOR_ID = 'guard';
const DEPOT_HAMMER_TILE = 'H';
const DEPOT_INTERVIEW_TILE = 'I';
const DEPOT_LOADING_TILE = 'A';


type Maze = NonNullable<NonNullable<State['me']['storyPrologue']>['eventMaze']>;
const directions = [
  ['N', '↑', 2, 1, 'journal.mazeNorth'], ['W', '←', 1, 2, 'journal.mazeWest'],
  ['E', '→', 3, 2, 'journal.mazeEast'], ['S', '↓', 2, 3, 'journal.mazeSouth'],
] as const;

export function StoryEventMaze({maze, disabled, move}: {
  maze: Maze; disabled: boolean; move: (action:string) => Promise<void>;
}) {
  const {t} = useTranslation();
  if (maze.instance === DEPOT_MAZE_INSTANCE) return <DepotField maze={maze} disabled={disabled} move={move}/>;
  const unit = 24;
  return <section class="story-scene">
    <strong aria-live="polite">{maze.hint}</strong>
    <svg role="img" aria-label={t('journal.mazeKey')} style={{width:'100%', maxHeight:'35vh'}}
      viewBox={`0 -6 ${maze.rows[0].length * unit} ${maze.rows.length * unit + 6}`}>
      {maze.rows.map((row, y) => [...row].map((tile, x) => {
        const elevation = maze.elevations?.[y]?.[x] ?? (tile === '#' ? 2 : 0);
        const lift = elevation * 3;
        return <g key={x+'-'+y} transform={`translate(${x*unit} ${y*unit})`}>
          <rect width="24" height="24" fill="#48636a"/>
          {lift > 0 && <g transform={`translate(0 ${-lift})`}>
            <rect width="24" height={24+lift} rx="2" fill="#10252d"/>
            <rect x="0.5" y="0.5" width="23" height="23" rx="2" fill="#263f49" stroke="#59717a"/>
            <path d="M2 2 H22" stroke="#849aa1"/>
          </g>}
          {tile === maze.target && <path d="M12 2 L22 12 L12 22 L2 12 Z" fill="#ffd16b" stroke="#694925"/>}
          {x === maze.x && y === maze.y && <circle cx="12" cy="12" r="8" fill="#57f3d1" stroke="#092229" strokeWidth="2"/>}
        </g>;
      }))}
      {maze.partitions?.map(([x, y]) =>
        <image key={x+'-'+y} href={scenery.town_low_fence_v1}
          x={x*unit} y={y*unit-3} width={unit} height={unit} />)}
    </svg>
    <small>{t('journal.mazeKey')}</small>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3, 48px)',gap:4,justifyContent:'center'}}>
      {directions.map(([dir, arrow, column, row, label]) =>
        <button key={dir} style={{gridColumn:column,gridRow:row,height:48,padding:0,fontSize:24}}
          disabled={disabled || !maze.moves[dir]} aria-label={t(label)}
          onClick={() => void move?.(maze.moves[dir])}>{arrow}</button>)}
    </div>
  </section>;
}

const projection = {tileWidth:96, tileHeight:48, elevationHeight:12, baseThickness:4};
const exitTile = 'E';
const wallTile = '#';
const hiddenTile = '?';
const guardTile = 'G';
const pursuitTile = 'B';
const cellTile = 'C';
const direction = {east:'E', north:'N', west:'W', south:'S'} as const;
const offsets:Record<string,[number,number]> = {N:[0,-1], E:[1,0], S:[0,1], W:[-1,0]};
const arrows:Record<string,string> = {N:'↗', E:'↘', S:'↙', W:'↖'};
const keys:Record<string,string> = {ArrowUp:'N',ArrowRight:'E',ArrowDown:'S',ArrowLeft:'W',w:'N',d:'E',s:'S',a:'W'};
const prisoner = actors.find(actor => actor.actorId === PRISONER_ACTOR_ID)!.sheets[0];
const guard = registeredMonsterSheets.find(sheet => sheet.id === GUARD_ACTOR_ID && sheet.action === ACTOR_CLIP_ACTION.idle)!;
const sprites = {
  walking: {animation:new CellAnimation(walk.selectedSheetMetadata), url:()=>walk.selectedSheetUrl},
  hero: {animation:new CellAnimation(selectedSheetMetadata), url:()=>selectedSheetUrl},
  prisoner: {animation:new CellAnimation(prisoner.meta), url:prisoner.url},
  guard: {animation:new CellAnimation(guard.meta), url:registeredFieldUrls[guard.urlIndex]},
};

const HERO_IDLE = 'hero';
const HERO_WALK = 'walking';
const HERO_POSES = [HERO_IDLE, HERO_WALK] as const;
const DEPOT_STEP_MS = 260;

// 대기와 걷기의 시트 크기가 다르므로 각 그림과 잘라내기 영역을 한 쌍으로 유지한다.
function FieldActor({kind, flip=false}: {kind:keyof typeof sprites; flip?:boolean}) {
  const poses = kind === HERO_IDLE || kind === HERO_WALK ? HERO_POSES : [kind];
  const [time,setTime] = useState(0);
  useEffect(()=>{
    const timer = window.setInterval(()=>setTime(t=>t+100),100);
    return ()=>window.clearInterval(timer);
  },[]);
  return <g pointer-events="none">{poses.map(pose=>{
    const {animation,url} = sprites[pose];
    const {rect,anchor} = animation.sample(animation.data.clips[0].clipId,time).frame;
    const scale = 64 / rect.height;
    return <g key={pose} visibility={pose===kind?'visible':'hidden'} transform={`scale(${flip?-scale:scale} ${scale})`}>
      <svg x={-anchor.x} y={-anchor.y} width={rect.width} height={rect.height}
        viewBox={`${rect.x} ${rect.y} ${rect.width} ${rect.height}`} overflow="hidden">
        <image href={url()} width={animation.data.sheet.width} height={animation.data.sheet.height}/>
      </svg>
    </g>;
  })}</g>;
}

// 고정 차단 칸 중 적치 공간은 벽 대신 바닥과 소품을 그린다. 이동 판정은 서버가 담당한다.
const storage:Record<string,string> = {
  '4,1':scenery.town_repair_rack_v1, '6,0':scenery.town_ground_lantern_v1,
  '8,0':scenery.town_ore_basket_v1,
  '0,2':scenery.town_ground_lantern_v1, '2,2':scenery.town_grain_sacks_v1,
  '2,4':scenery.town_rope_crates_v1, '4,4':scenery.town_salt_barrels_v1,
  '4,2':scenery.town_delivery_crates_v1, '3,6':scenery.town_grain_sacks_v1,
  '6,3':scenery.town_rope_crates_v1, '6,5':scenery.town_delivery_crates_v1,
  '8,2':scenery.town_salt_barrels_v1, '10,4':scenery.town_grain_sacks_v1,
  '11,4':scenery.town_ground_lantern_v1, '7,6':scenery.town_salt_barrels_v1,
};

const doorLabels = {
  [DEPOT_INTERVIEW_TILE]: 'journal.depotInterview', [DEPOT_LOADING_TILE]: 'journal.depotLoading',
  [cellTile]: 'journal.depotCell', [exitTile]: 'journal.depotExit',
} as const;

function isDepotDoorTile(currentTileCode: unknown): currentTileCode is keyof typeof doorLabels {
  return typeof currentTileCode === 'string' && Object.hasOwn(doorLabels, currentTileCode);
}

function DepotDoor({tile,open,occupied}:{tile:keyof typeof doorLabels;open:boolean;occupied:boolean}) {
  const {t}=useTranslation();
  const loading=tile===DEPOT_LOADING_TILE;
  const cell=tile===cellTile;
  const radius=loading?26:20;
  const label=cell && open?t('journal.depotCellOpen'):t(doorLabels[tile]);
  // 문턱을 칸 뒤쪽 모서리에 붙여 중앙에 캐릭터와 이동 표식 공간을 남긴다.
  return <g pointer-events="none" opacity={occupied ? .64 : 1}>
    <title>{label}</title>
    <path d="M-42 -3L0 -24L44 -2L2 19Z" fill="#160e18" opacity=".32"/>
    <g transform={tile===exitTile?'translate(22 11) skewY(-26.565)':'translate(22 -13) skewY(26.565)'}>
      <rect x={-radius} y="-54" width={2*radius} height="54" fill={open?'#17242a':'#251a1c'}/>
      {open && <g>
        <path d="M-17 -4L17 -4L11 -15H-11Z" fill="#496260"/>
        <path d="M-15 -9H15M-12 -14H12" stroke="#9bb9aa" stroke-width="1.5"/>
        {tile===exitTile && <g>
          <rect x="-15" y="-49" width="30" height="43" fill="#a7dbf2"/>
          <path d="M-15 -20L2 -30L15 -22V-6H-15Z" fill="#567788"/>
          <path d="M-16 -5H16L-4 13H-34Z" fill="#c5f3fd" opacity=".45"/>
        </g>}
      </g>}
      {cell ? <g transform={open?'translate(-18 0) scale(.21 1) translate(18 0)':undefined}>
        {[-15,-8,0,8,15].map(x=><g key={x}>
          <path d={`M${x} -50V-2`} stroke="#55545a" stroke-width="4"/>
          <path d={`M${x-1} -50V-2`} stroke="#b9b3a2" stroke-width="1.2"/>
        </g>)}
        <path d="M-18 -40H18M-18 -19H18" stroke="#77737a" stroke-width="4"/>
        {!open && <g transform="translate(8 -20)">
          <path d="M-4 0V-5a4 4 0 0 1 8 0V0" stroke="#f8d180" stroke-width="2.5" fill="none"/>
          <rect x="-6" y="-2" width="12" height="10" rx="2" fill="#e7a34b" stroke="#432817"/>
          <path d="M0 1v4" stroke="#392222" stroke-width="2"/>
        </g>}
      </g> : !open && <g>
        <rect x={-radius} y="-51" width={radius*2} height="50" fill="url(#depot-timber)"/>
        {[-.75,-.5,-.25,0,.25,.5,.75].map(k=>
          <path key={k} d={`M${k*radius} -50V0`} stroke="#502e20" stroke-width="1.4"/>)}
        {loading ? <g>
          <path d="M-23 -9L-3 -44M23 -9L3 -44" stroke="#56321e" stroke-width="5"/>
          <path d="M0 -52V0" stroke="#ffdb87" stroke-width="2"/>
        </g> : <g>
          <rect x="-12" y="-39" width="24" height="12" fill="#ffd681" stroke="#38201b" stroke-width="3"/>
          <path d="M-5 -39V-27M1 -39V-27M7 -39V-27" stroke="#4f362d" stroke-width="2"/>
        </g>}
        {[-45,-8].map(y=><g key={y}>
          <path d={`M${-radius} ${y}h${2*radius}`} stroke="#36272a" stroke-width="5"/>
          {[-1,1].map(side=><circle key={side} cx={side*(radius-6)} cy={y} r="1.4" fill="#d8ae72"/>)}
        </g>)}
        {(loading?[-6,6]:[10]).map(x=><circle key={x} cx={x} cy="-20" r="3" stroke="#efbe73" stroke-width="2" fill="#483026"/>)}
      </g>}
      {[-1,1].map(side=><g key={side} transform={`translate(${side*radius} 0)`}>
        <rect x="-3" y="-56" width="6" height="56" fill="#98603c" stroke="#3c2724"/>
        <path d="M-2 -53V-6" stroke="#db9d5f"/>
        <rect x="-4" y="-7" width="8" height="8" fill="#585058" stroke="#35272b"/>
      </g>)}
      <path d={`M${-radius-5} -53h${2*radius+10}`} stroke="#5a3728" stroke-width="7"/>
      <path d={`M${-radius-5} -56h${2*radius+10}`} stroke="#dcaa6b" stroke-width="2"/>
      <path d={`M${-radius} 0h${2*radius}`} stroke={open?'#9ce9cf':'#b18a62'} stroke-width="3"/>
    </g>
    {tile===DEPOT_INTERVIEW_TILE && <image href={scenery.town_ground_lantern_v1} x="-29" y="-36" width="26" height="32" preserveAspectRatio="xMidYMax meet"/>}
    {loading && <image href={scenery.town_handcart_v1} x="-44" y="-36" width="46" height="39" preserveAspectRatio="xMidYMax meet"/>}
  </g>;
}

function StageActor({actor}:{actor:MazeActor}) {
  const [time,setTime]=useState(0);
  useEffect(()=>{
    const timer=window.setInterval(()=>setTime(t=>t+80),80);
    return ()=>window.clearInterval(timer);
  },[]);
  const action=mazeActorAction(actor.name,actor.clip);
  if (!action) return null;
  const {sheet,clip,bodyHeight}=action;
  const {rect,anchor}=sheet.animation.sample(clip.clipId,time).frame;
  const flip=(actor.direction===STORY_ACTOR_DIRECTION.left)!==clip.direction.endsWith('_left');
  const scale=56/bodyHeight;
  const [column,row]=actor.position;
  const point=projectSurfaceVertex({column,row},projection);
  return <g transform={`translate(${point.x} ${point.y})`} opacity={actor.opacity} aria-label={actor.name}>
    <ellipse rx="18" ry="7" fill="#0007"/>
    <g transform={`scale(${flip?-scale:scale} ${scale})`}>
      <svg x={-anchor.x} y={-anchor.y} width={rect.width} height={rect.height}
        viewBox={`${rect.x} ${rect.y} ${rect.width} ${rect.height}`} overflow="hidden">
        <image href={sheet.url()} width={sheet.animation.data.sheet.width} height={sheet.animation.data.sheet.height}/>
      </svg>
    </g>
  </g>;
}

export function DepotField({maze,disabled,move,onComplete}:{
  maze:Maze;disabled:boolean;move?:(action:string)=>Promise<void>;onComplete?:()=>void
}) {
  // 요청 ID가 바뀌면 상위 패널이 재생기를 교체한다. 동일 요청의 상태 갱신은 재생을 되감지 않는다.
  const stage=useRef(maze.stage).current;
  const [frame,setFrame]=useState(stage && sampleMazeStage(stage,0));
  const complete=useRef(onComplete);
  complete.current=onComplete;
  useEffect(()=>{
    if (!stage?.current || disabled) return;
    return playMazeStage(stage,setFrame,()=>complete.current?.());
  },[stage,disabled]);
  const {t} = useTranslation();
  const previousCell = useRef({x:maze.x,y:maze.y});
  const [walking,setWalking] = useState(false);
  // 카메라가 움직이는 첫 화면부터 걷는다. 물건 획득 등 제자리 갱신은 제외한다.
  useLayoutEffect(()=>{
    const previous = previousCell.current;
    previousCell.current = {x:maze.x,y:maze.y};
    const distance = Math.abs(previous.x-maze.x) + Math.abs(previous.y-maze.y);
    if (distance !== 1 || stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setWalking(false);
      return;
    }
    setWalking(true);
    const timer = window.setTimeout(()=>setWalking(false),DEPOT_STEP_MS);
    return ()=>window.clearTimeout(timer);
  },[maze.x,maze.y,stage]);
  const navigating = !stage && !maze.pickupAction;
  const mapDescription = stage ? t('journal.fieldDirection')
    : maze.pickupAction ? t('journal.depotHammer') : t('journal.depotKey');
  const step = (dir:string) => {
    if (navigating && !disabled && maze.moves[dir]) void move?.(maze.moves[dir]);
  };
  useEffect(()=>{
    if (!navigating) return;
    function handleKey(event:KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const dir = keys[event.key];
      if (!dir || !document.querySelector('dialog[open] .depot-field')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]')) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) step(dir);
    }
    window.addEventListener('keydown',handleKey,true);
    return ()=>window.removeEventListener('keydown',handleKey,true);
  },[maze,disabled,move,navigating]);

  // 칸은 창고 좌표에 고정한다. 새로 밝혀지는 칸도 이동 중인 카메라의 위치에서 나타난다.
  const player = projectSurfaceVertex({column:maze.x,row:maze.y},projection);
  const center = frame ? projectSurfaceVertex({column:frame.camera[0],row:frame.camera[1]},projection) : player;
  const cells = maze.rows.flatMap((row,y)=>[...row].map((tile,x)=>{
    const point = projectSurfaceVertex({column:x-maze.x,row:y-maze.y},projection);
    const dir = Object.keys(offsets).find(d=>x===maze.x+offsets[d][0] && y===maze.y+offsets[d][1]);
    const wall = !!maze.elevations?.[y][x];
    const cargo = wall && tile===wallTile && storage[x+','+y];
    const world = projectSurfaceVertex({column:x,row:y},projection);
    const transform = `translate(${world.x}px, ${world.y}px)`;
    return {tile,x,y,point,dir,wall,cargo,transform};
  })).filter(c=>c.tile!==hiddenTile).sort((a,b)=>a.point.y-b.point.y);
  const goal = stage ? undefined : cells.find(c=>c.tile===maze.target);
  // 출구 문기둥과 동행자를 피하되 원래 바닥 칸도 계속 클릭할 수 있다.
  const atExit = maze.target===exitTile && goal?.dir===direction.east;
  function arrowPosition(dir:string, point:{x:number,y:number}) {
    if (atExit && dir===direction.east) return 'translate(86 59)';
    if (atExit && dir===direction.north) return 'translate(30 -24)';
    if (maze.target===exitTile && dir===direction.west) return 'translate(-62 -24)';
    return `translate(${point.x} ${point.y})`;
  }
  const bearing = maze.bearing ?? (goal && (Math.abs(goal.point.x)>245 || Math.abs(goal.point.y)>115)
    ? (Math.abs(goal.x-maze.x)>Math.abs(goal.y-maze.y) ? goal.x>maze.x?'E':'W' : goal.y>maze.y?'S':'N') : null);
  const door=maze.target;
  const doorHint=door===cellTile && maze.cellOpen ? t('journal.depotCellOpen')
    : isDepotDoorTile(door) ? t(doorLabels[door]) : null;
  return <section class={stage?"depot-field depot-stage":"story-scene depot-field"}>
    {!stage && <header aria-live="polite">
      <strong>{maze.hint}</strong>
      {doorHint && goal && !bearing && <span>◆ {doorHint}</span>}
      {bearing && <span>◆ {t('journal.depotBearing')} {arrows[bearing]}
        {!maze.moves[bearing] && <> · {t('journal.depotDetour')}</>}</span>}
    </header>}
    <svg viewBox={stage?"-210 -125 420 220":"-288 -176 576 320"} role="img" aria-label={mapDescription}>
      <defs>
        <radialGradient id="depot-light" cy="43%" r="62%">
          <stop stop-color="#473632"/>
          <stop offset="1" stop-color="#100f18"/>
        </radialGradient>
        <linearGradient id="depot-timber" x2="0" y2="1">
          <stop stop-color="#ad7951"/>
          <stop offset="1" stop-color="#664230"/>
        </linearGradient>
      </defs>
      <rect x="-288" y="-176" width="576" height="320" fill="url(#depot-light)"/>
      <g class={stage?undefined:"depot-camera"} style={{transform:`translate(${-center.x}px, ${-center.y}px)`}}>
        {cells.map(({tile,x,y,point,dir,wall,cargo,transform})=>{
          const foreground = point.y>0 && point.y<=72 && Math.abs(point.x)<=96;
          const hero = x===maze.x && y===maze.y;
          const target = !stage && tile===maze.target;
          const canMove = navigating && dir && maze.moves[dir] && !disabled;
          return <g key={x+'-'+y} class="depot-reveal" style={{transform, cursor:canMove?'pointer':'default'}} onClick={()=>dir && step(dir)}>
            <path d="M-48 0L0 -24L48 0L0 24Z" stroke="#302421"
              fill={target?'#c58a39':hero?'#317770':canMove?'#467c71':(x+y)%2?'url(#depot-timber)':'#85583b'}/>
            {cargo ? <g pointer-events="none">
              <path d="M-48 0L0 -24L48 0L0 24Z" fill="#584033" stroke="#37271f"/>
              <path d="M-32 -8L16 16M-16 -16L32 8M-8 4L8 -4" stroke="#37261f" opacity=".55"/>
              <path d="M-40 0L0 -20L40 0L0 20Z" fill="none" stroke="#d7a766" stroke-dasharray="5 4"/>
              <ellipse cy="2" rx="21" ry="8" fill="#180f0a" opacity=".5"/>
            </g> : wall ? <g pointer-events="none" opacity={foreground ? .48 : 1}>
              <path fill="#382932" d="M-48 0v-22L0 2l48 -24V0L0 24Z"/>
              <path fill="#524346" stroke="#8f7361" d="M-48 -22L0 -46L48 -22L0 2Z"/>
              <path d="M-48 -22L0 2L48 -22M0 2V24M-43 -18V2M43 -18V2" stroke="#ca9968" stroke-width="2" fill="none"/>
              <path d="M-39 -22L0 -41L39 -22L0 -3Z M-19 -31L19 -12" stroke="#342327" fill="none"/>
            </g> : tile==='#' ? <image href={scenery.town_low_fence_v1} x="-38" y="-45" width="76" height="56"/>
            : <path stroke="#37261f" opacity=".45" d="M-32 -8L16 16M-16 -16L32 8M-8 4L8 -4"/>}
            {isDepotDoorTile(tile) &&
              <DepotDoor tile={tile} occupied={hero} open={tile===exitTile||(tile===cellTile && maze.cellOpen===true)}/>}
            {target && tile===DEPOT_HAMMER_TILE && !hero && <g pointer-events="none" transform="translate(0 -11) rotate(27)">
              <title>{t('journal.depotHammer')}</title>
              <rect x="-3" y="-35" width="6" height="41" rx="2" fill="#ca874b" stroke="#372222" stroke-width="2"/>
              <rect x="-16" y="-45" width="32" height="14" rx="3" fill="#7f899b" stroke="#241f26" stroke-width="2"/>
              <path d="M-13 -42H13" stroke="#e4e6db" stroke-width="3"/>
              <path d="M-9 -45V-31M9 -45V-31" stroke="#353444" stroke-width="3"/>
            </g>}
          </g>;
        })}
        {/* 반투명 벽의 윤곽이 소품에 비치지 않도록 지형 위, 인물 아래에 그린다. */}
        {cells.map(({cargo,x,y,transform})=>cargo &&
          <g key={`cargo-${x}-${y}`} pointer-events="none" class="depot-reveal" style={{transform}}>
            <image href={cargo} x="-27" y="-38" width="54" height="48" preserveAspectRatio="xMidYMax meet"/>
          </g>)}
        {goal && <g key={`goal-${goal.x}-${goal.y}`} class="depot-reveal" style={{transform:goal.transform}} pointer-events="none">
          {(goal.tile===guardTile || goal.tile===pursuitTile) && <FieldActor kind="guard"/>}
          {goal.tile===cellTile && maze.cellOpen && <FieldActor kind="prisoner"/>}
          <path transform={`translate(${maze.target===exitTile ? 22 : 0} 0)`}
            d="M0 -82L9 -71L0 -60L-9 -71Z" fill="#ffcf59" stroke="#482b17" stroke-width="2"/>
        </g>}
        {frame?.actors.map(actor=><StageActor key={actor.name} actor={actor}/>)}
      </g>
      <g transform={`translate(${player.x-center.x} ${player.y-center.y})`}>
      <path d="M-38 0L0 -19L38 0L0 19Z" stroke="#afffe9" fill="none" stroke-width="2" pointer-events="none"/>
      <ellipse rx="19" ry="8" fill="#0007" pointer-events="none"/>
      <FieldActor kind={walking?HERO_WALK:HERO_IDLE} flip={maze.facing===direction.west||maze.facing===direction.south}/>
      {maze.target===exitTile && <g transform="translate(-26 6)"><FieldActor kind="prisoner"/></g>}
      </g>
      {navigating && cells.map(({dir,point})=>dir && maze.moves[dir] &&
        <g key={dir} transform={arrowPosition(dir,point)}
          style={{cursor:disabled?'default':'pointer'}} onClick={()=>step(dir)}>
          <circle r="23" fill="transparent"/>
          <circle r="15" fill="#103735" stroke="#a8f4df" stroke-width="2"/>
          <text text-anchor="middle" y="7" fill="white" font-size="22">{arrows[dir]}</text>
        </g>)}
    </svg>
    {stage ? null : maze.pickupAction ? <button disabled={disabled} onClick={()=>void move?.(maze.pickupAction!)}>
      {t('journal.depotTakeHammer')}
    </button> : <>
    <small>{t('journal.depotKey')}</small>
    <div class="depot-directions">
      {directions.map(([dir,,,,label])=><button key={dir} aria-label={t(label)}
        disabled={disabled || !maze.moves[dir]} onClick={()=>step(dir)}>{arrows[dir]}</button>)}
    </div>
    </>}
  </section>;
}
