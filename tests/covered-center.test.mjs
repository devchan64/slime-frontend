import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
import {build} from 'esbuild';

async function bundle(entry, plugins = []) {
  const {outputFiles} = await build({
    entryPoints:[entry], bundle:true, write:false, format:'esm', platform:'node',
    jsx:'automatic', jsxImportSource:'preact', plugins,
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

const panel = await bundle('src/ui/BattlePanel.tsx', [{
  name:'isolated-panel',
  setup(builder) {
    builder.onResolve({filter:/^\.\/(BattleActionPoints|battleActionPoints)$/}, ({path}) =>
      ({path:resolve('src/ui',path.endsWith('/BattleActionPoints')?'BattleActionPoints.tsx':'battleActionPoints.ts')}));
    builder.onResolve({filter:/turnPlaque$|^preact\/hooks$|^\.\.\/i18n$/}, ({path}) =>
      ({path,namespace:'mock'}));
    builder.onLoad({filter:/.*/,namespace:'mock'}, () => ({contents:`
      export const useState=v=>globalThis.coveredCenterState(v), useRef=v=>({current:v}), useEffect=()=>{};
      export const useTranslation=()=>({locale:'ko',t:key=>key});
      export const PLAQUE_HEIGHT=20,turnPlaque=()=>({url:'',width:20});
    `}));
  },
}]);
const overlay = await bundle('src/game/battle/overlaySelection.ts');
const picking = await bundle('@slime/engine/actor/actorPicking');
const fieldExitPicking = await bundle('src/game/terrain/cityEntrancePick.ts');
const canvasReleaseCheck = await bundle('src/game/terrain/exitLabelPick.ts');
const gesture = await bundle('@slime/engine/camera/mapPointerGesture');

// Phaser와 서버 없이 실제 포인터 처리기와 선택 초기화 메서드를 실행한다.
const file = ts.createSourceFile('MainScene.ts',
  readFileSync('src/game/scenes/MainScene.ts','utf8'),ts.ScriptTarget.Latest,true);
const methods = [];
const pointerEventMethods = new Map([
  ['pointerup', 'up'], ['pointermove', 'movePointer'], ['pointerdown', 'pressPointer'],
]);
function visit(node) {
  if (ts.isCallExpression(node) && pointerEventMethods.has(node.arguments[0]?.text) &&
      node.expression.getText(file)==='this.input.on') {
    methods.push(pointerEventMethods.get(node.arguments[0].text)+' = '+node.arguments[1].getText(file)+';');
  }
  if ((ts.isMethodDeclaration(node)||ts.isPropertyDeclaration(node)) &&
      ['selectCell','setBattleMode','REPEAT_RADIUS_PX','setState','observeStoryPress'].includes(node.name.getText(file))) {
    methods.push(node.getText(file));
  }
  ts.forEachChild(node,visit);
}
visit(file);

class Image {}
const context = {
  ...overlay,...picking,...gesture, Phaser:{GameObjects:{Image}},
  ACTOR_PICK_ALPHA_MINIMUM:1, ACTOR_SELECTION_KEY:'id', RENDER_DATA:{selection:'position'},
  BATTLE_ACTION_TYPE:{attack:'ATTACK',skill:'SKILL'}, MAP_CANVAS_SELECTOR:'canvas',
  ...fieldExitPicking, ...canvasReleaseCheck,
  fieldLabelCamera:{getWorldPoint:(x,y)=>({x,y})},
  pickSurface:()=>null, pickWaypointLabel:()=>undefined,
  withFieldPlayerActor:currentPlayerState=>currentPlayerState, playerActorId:()=>undefined,
  validateSceneCostumeReferences(){}, prepareTerrain:()=>({}),
};
const code = ts.transpile('let pressedWaypointLabel; return class MainScene { '+methods.join('\n')+' }',
  {target:ts.ScriptTarget.ES2022});
const Scene = Function(...Object.keys(context),code)(...Object.values(context));

function mount() {
  const front={column:1,row:2}, back={column:2,row:1};
  const units=[['hero',{column:1,row:1}],['front',front],['back',back]].map(([id,position],i)=>({
    id,name:id,position,side:i?'enemy':'ally',hp:5,maxHp:5,ap:6,maxAp:6,sizeClass:'medium',
  }));
  const battle={id:'battle',version:1,turnId:1,round:1,status:'ACTIVE',index:0,order:['hero'],
    units,log:[],blocked:[],field:{columns:4,rows:4,cells:[]},
    tactics:{canAct:true,moves:[],attacks:['front','back'].map(targetId=>({targetId,damage:2,apCost:3}))}};
  const image=Object.assign(new Image(),{
    visible:true,depth:2,texture:{},frame:{},displayOriginX:0,displayOriginY:0,
    getData:key=>key==='position'?front:'front',getBounds:()=>({left:0,right:100,top:0,bottom:100,contains:()=>true}),
    getWorldTransformMatrix:()=>({applyInverse:()=>({x:1,y:1})}),
  });
  const scene=Object.assign(new Scene(),{
    state:{battle,me:{id:'hero'}},sys:{isActive:()=>false},clearRouteMarks(){},onSelect(){},
    game:{canvas:{closest:()=>null}},cameras:{main:{zoom:1,getWorldPoint:(x,y)=>({x,y})}},
    bufferScale:1,rotation:0,terrainPlan:{},children:{list:[image]},textures:{getPixelAlpha:()=>255},
    targetCells:new Set(['1,2','2,1']),targetRings:[{position:back,x:50,y:50,width:52,height:22}],
    tacticalLayer:{anchor:{scene:true},targetRingObjects:{get:()=>({scene:true,active:true,visible:true,alpha:1})}},
  });
  scene.setBattleMode('ATTACK',null);
  function tap(dx=0) {
    scene.panStart={currentPointerIdentifier:1,currentStartPositionX:50+dx,currentStartPositionY:50,currentDragOccurred:false};
    scene.up({id:1,x:50+dx,y:50});
    return scene.selected;
  }
  return {scene,battle,front,back,tap};
}

test('두 중형 적의 중심 반복은 같은 턴과 화면 2px 이내에서만 뒤쪽을 선택한다',()=>{
  const {front,back,tap,battle,scene}=mount();
  assert.deepEqual(tap(),front);
  assert.deepEqual(tap(2),back);
  assert.deepEqual(tap(),front);
  assert.deepEqual(tap(4),front);
  battle.turnId++;
  assert.deepEqual(tap(4),front);
  scene.selectCell(front);
  assert.deepEqual(tap(4),front);
  scene.setBattleMode('ATTACK',null);
  assert.deepEqual(tap(4),front);
});

function nodes(node) {
  if (!node || typeof node!=='object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (typeof node.type==='function') return nodes(node.type(node.props));
  return [node,...nodes(node.props.children)];
}

for (const method of ['button','cancel']) test('공격 확인 취소 후 첫 선택은 앞 적부터 시작한다 · '+method,t=>{
  const {front,back,tap,battle,scene}=mount();
  let cursor;
  const state=[];
  globalThis.coveredCenterState=value=>{
    const i=cursor++;
    if (!(i in state)) state[i]=typeof value==='function'?value():value;
    return [state[i],next=>{state[i]=next;}];
  };
  t.after(()=>{delete globalThis.coveredCenterState;});
  function render() {
    cursor=0;
    return nodes(panel.BattlePanel({
      me:{skills:{},battleSkillLoadout:[]},battle,actor:'hero',disabled:false,selected:scene.selected,
      select:p=>scene.selectCell(p),onMode:(mode,id)=>scene.setBattleMode(mode,id),
      execute:()=>assert.fail('취소 중 명령이 전송됨'),
    }));
  }
  assert.deepEqual(tap(),front);
  render();
  assert.deepEqual(tap(),back);
  assert.deepEqual(tap(),front);
  render().find(n=>n.props.class==='battle-target-actions').props.children[1].props.onClick();
  const dialog=render();
  if (method==='button') dialog.find(n=>n.props.class==='battle-confirm-actions').props.children[0].props.onClick();
  else dialog.find(n=>n.type==='dialog').props.onCancel({preventDefault(){}});
  assert.ok(!render().some(n=>n.type==='dialog'));
  assert.deepEqual(scene.selected,front);
  assert.deepEqual(tap(),front);
  assert.deepEqual(tap(),back);
});

// 두 필드의 출구가 같은 화면 좌표에 놓인 상황을 에셋 없이 재현한다.
function mountFieldExitGesture() {
  const {scene:fieldSceneInstance} = mount();
  const fieldExitPosition = {column:1,row:1};
  const selectedMapIdentifiers = [];
  const cameraScrollRequests = [];
  const currentMapCanvas = fieldSceneInstance.game.canvas;
  currentMapCanvas.ownerDocument = {elementFromPoint:()=>currentMapCanvas};
  Object.assign(fieldSceneInstance.cameras.main, {
    scrollX:0, scrollY:0, setScroll:(...coordinates)=>cameraScrollRequests.push(coordinates),
  });
  Object.assign(fieldSceneInstance, {
    state:null, fieldDirection:null, reducedMotionPreference:{matches:true},
    pickStoryMarker:()=>undefined, syncFollowers(){}, syncFieldMotion(){}, syncWorldWalkDisplay(){},
    fieldRestAnimation:{resetRestAnimations(){},syncRestAnimations(){}},
    fieldIdleAction:{resetIdleAction(){}}, fieldBattleTimeline:{synchronizeBattleEvents(){}},
    battleSporePlayback:{synchronizeBattleUnits(){}},
    battleActionPresentation:{synchronizePresentationState(){},isPresentationActive:()=>false},
    onSelect(position) {
      assert.deepEqual(position,fieldExitPosition);
      selectedMapIdentifiers.push(this.state.map.id);
    },
  });
  function showFieldExit(mapIdentifierValue, availableFieldPoints) {
    fieldSceneInstance.setState({
      map:{id:mapIdentifierValue,connections:[{id:mapIdentifierValue,...fieldExitPosition}]},
      location:{id:mapIdentifierValue}, members:[], me:{position:fieldExitPosition,fp:availableFieldPoints},
    });
    fieldSceneInstance.children.list=[{x:50,y:50,visible:true,alpha:1,data:new Map([
      [fieldExitPicking.EXIT_CONNECTION_DATA_KEY,mapIdentifierValue],
      [fieldExitPicking.EXIT_RING_DATA_KEY,{visible:true,alpha:1}],
    ])}];
  }
  function createFieldPointer(pointerIdentifierValue, screenPositionX=50) {
    return {id:pointerIdentifierValue,x:screenPositionX,y:50,isDown:true,
      event:{target:currentMapCanvas,clientX:screenPositionX,clientY:50}};
  }
  return {fieldSceneInstance,showFieldExit,createFieldPointer,selectedMapIdentifiers,cameraScrollRequests};
}

test('전환 전 누름은 반대편 출구를 선택하지 않고 새 누름은 FP 갱신 후에도 유지된다',()=>{
  const {fieldSceneInstance,showFieldExit,createFieldPointer,selectedMapIdentifiers}=mountFieldExitGesture();
  showFieldExit('A',0);
  fieldSceneInstance.pressPointer(createFieldPointer(1));
  showFieldExit('B',0);
  fieldSceneInstance.up(createFieldPointer(1));
  assert.deepEqual(selectedMapIdentifiers,[]);
  fieldSceneInstance.pressPointer(createFieldPointer(2));
  showFieldExit('B',1);
  fieldSceneInstance.up(createFieldPointer(2));
  assert.deepEqual(selectedMapIdentifiers,['B']);
});

test('드래그는 같은 맵에서만 계속되고 맵 전환 뒤 새 카메라를 끌지 않는다',()=>{
  const {fieldSceneInstance,showFieldExit,createFieldPointer,cameraScrollRequests}=mountFieldExitGesture();
  showFieldExit('A',0);
  fieldSceneInstance.pressPointer(createFieldPointer(1));
  fieldSceneInstance.movePointer(createFieldPointer(1,60));
  showFieldExit('A',1);
  fieldSceneInstance.movePointer(createFieldPointer(1,70));
  showFieldExit('B',1);
  fieldSceneInstance.movePointer(createFieldPointer(1,80));
  fieldSceneInstance.up(createFieldPointer(1,80));
  fieldSceneInstance.pressPointer(createFieldPointer(2));
  fieldSceneInstance.movePointer(createFieldPointer(2,90));
  assert.deepEqual(cameraScrollRequests,[[-10,0],[-20,0],[-40,0]]);
});
