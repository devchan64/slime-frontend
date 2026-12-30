import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['@slime/engine/battle/battleActorRenderer'],bundle:true,write:false,platform:'node',format:'esm'});
const {selectBattleActorSheet,renderBattleActorFrame,renderBattleActor,renderBattleSceneFrame,renderBattleHitEffect,calculateBattleActorBounds,calculateBattleComposition,placeBattleActors}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const {outputFiles:scaleBundle}=await build({entryPoints:['src/game/battle/battleSpriteScale.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {battleNameScale,calculateBattleActorSheetScale}=await import(`data:text/javascript;base64,${Buffer.from(scaleBundle[0].text).toString('base64')}`);
const {outputFiles:timelineBundle}=await build({entryPoints:['src/game/battle/actionTimeline.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {calculateBattleApproach}=await import(`data:text/javascript;base64,${Buffer.from(timelineBundle[0].text).toString('base64')}`);

test('명중 효과는 대상 체급과 무관하게 중형 기준 크기를 사용하고 회복 효과는 기존 크기를 유지한다',()=>{
 const image={setVisible(){return this;},setPosition(){return this;},setDisplaySize(width,height){this.size=[width,height];return this;},setAlpha(){return this;}};
 for(const bodyHeight of [40,80,120,160]){
  renderBattleHitEffect(image,{visible:true,x:0,y:0,bodyHeight,referenceHeight:80,elapsed:0,duration:200,healing:false});
  assert.ok(Math.abs(image.size[0]-80*1.6)<1e-9);
  renderBattleHitEffect(image,{visible:true,x:0,y:0,bodyHeight,referenceHeight:80,elapsed:100,duration:200,healing:false});
  assert.ok(Math.abs(image.size[0]-80*1.8)<1e-9);
 }
 renderBattleHitEffect(image,{visible:true,x:0,y:0,bodyHeight:80,referenceHeight:80,elapsed:0,duration:200,healing:true});
 assert.ok(Math.abs(image.size[0]-80*1.2*.85)<1e-9);
});

test('타격 시점에 접근 거리는 목표 경계를 넘지 않고 복귀한다',()=>{
 assert.equal(calculateBattleApproach(100,100,200,120,80,0.1,0.2),120);
 assert.equal(calculateBattleApproach(300,100,200,120,80,0.1,0.2),0);
});

test('게임과 편집기의 체급별 공격·피격 시트 배율은 같은 기준을 따른다',()=>{
 for(const bodyHeight of [40,80,120,160]){
  const base={action:'attack',version:'v1',bodyHeight,baseScale:bodyHeight/100,playerAttackBodyHeight:200};
  assert.equal(calculateBattleActorSheetScale({...base,actorKind:'human'}),calculateBattleActorSheetScale({...base,actorKind:'player'}));
  assert.ok(Math.abs(calculateBattleActorSheetScale({...base,actorKind:'giant',action:'hurt'})-base.baseScale*349/415*456/385)<1e-12);
  assert.equal(calculateBattleActorSheetScale({...base,actorKind:'giant',action:'idle'}),base.baseScale);
 }
 assert.throws(()=>calculateBattleActorSheetScale({actorKind:'player',action:'attack',version:'v1',bodyHeight:80,baseScale:1,playerAttackBodyHeight:0}));
});

test('체급별 화면 구성은 같은 전면 간격와 접근 거리 기준을 공유한다',()=>{
 const geometry=[{anchorX:40,minimumX:10,maximumX:70}];
 for(const size of [0.5,1,1.5,2]){
  const result=calculateBattleComposition({width:720,baseHeight:108,contactBodyGapRatio:0.12,initialGapViewportRatio:0.18,actors:[{geometries:geometry,mirror:false,scale:1,side:'ally'},{geometries:geometry,mirror:true,scale:size,side:'enemy'}]});
  assert.ok(Math.abs(result.positions[0]+30-720*.41)<1e-8);
  assert.ok(Math.abs(result.positions[1]-30*size-720*.59)<1e-8);
  assert.equal(result.scale,1,'상대 체급에 따라 기본 캐릭터까지 축소하면 안 됩니다');
  assert.ok(result.approachDistance>=0);
  const leftEdge=result.positions[0]+30;
  const rightEdge=result.positions[1]-30*size;
  assert.ok(Math.abs(result.approachDistance-Math.max(0,rightEdge-leftEdge-108*0.12))<1e-9);
 }
});

test('공격자가 오른쪽에 있어도 마주 보는 경계와 목표 간격을 사용한다',()=>{
 const geometry=[{anchorX:30,minimumX:10,maximumX:60}];
 const result=calculateBattleComposition({width:720,baseHeight:80,contactBodyGapRatio:0.1,initialGapViewportRatio:0.18,actors:[{geometries:geometry,mirror:false,scale:2,side:'enemy'},{geometries:geometry,mirror:false,scale:1,side:'ally'}]});
 assert.ok(Math.abs(result.approachDistance-(720*.18-8))<1e-8);
});

test('전투자 배치는 카메라 원점과 배율을 반영해 네 체급에서 좌우 대칭을 유지한다',()=>{
 const geometry=[{anchorX:40,minimumX:10,maximumX:70}];
 const image=(scale,flipX)=>({scaleX:scale,flipX,data:{},setPosition(x,y){this.x=x;this.y=y;return this;},setScale(value){this.scaleX=value;return this;},setData(key,value){this.data[key]=value;return this;}});
 const label=()=>({setX(x){this.x=x;return this;},setScale(scale){this.scale=scale;return this;}});
 for(const zoom of [0.5,1,2])for(const size of [0.5,1,1.5,2]){
  const width=720/zoom,originX=137,ground=490/zoom,images=[image(1/zoom,false),image(size/zoom,true)],labels=[label(),label()];
  const result=placeBattleActors({width,originX,ground,baseHeight:80/zoom,contactBodyGapRatio:0.12,initialGapViewportRatio:0.18,actors:images.map((item,index)=>({image:item,label:labels[index],geometries:geometry,side:index?'enemy':'ally',height:80*(index?size:1)/zoom}))});
  assert.ok(Math.abs((images[0].x-originX)*zoom+30-720*.41)<1e-8);
  assert.ok(Math.abs((originX+width-images[1].x)*zoom+30*size-720*.41)<1e-8);
  assert.equal(images[0].y,ground);
  assert.equal(images[1].data.actorDisplayHeight,80*size/zoom);
  assert.equal(images[1].data.battleBaseScale,size/zoom);
  assert.equal(labels[1].x,images[1].x);
  assert.equal(result.actors[1].x,images[1].x);
 }
});

test('전투자 불투명 경계는 앵커와 반전에 따라 같은 좌우 배치를 만든다',()=>{
 const frames=[{anchorX:40,minimumX:10,maximumX:70},{anchorX:50,minimumX:5,maximumX:65}];
 assert.deepEqual(calculateBattleActorBounds(frames,false,2,'enemy'),{side:'enemy',minimumOffsetX:-90,maximumOffsetX:60});
 assert.deepEqual(calculateBattleActorBounds(frames,true,2,'ally'),{side:'ally',minimumOffsetX:-60,maximumOffsetX:90});
 assert.throws(()=>calculateBattleActorBounds([],false,1,'ally'));
});

test('등록본과 후보 시트는 동일한 공격·피격·대기 선택을 사용한다',()=>{
 const idle={key:'idle'},attack={key:'attack'},hurt={key:'candidate'};
 const base={attackActive:false,hurtActive:false,idleTime:70,attackTime:30,hurtTime:10};
 assert.deepEqual(selectBattleActorSheet({idle,attack,hurt},base),{action:'idle',sheet:idle,time:70});
 assert.deepEqual(selectBattleActorSheet({idle,attack,hurt},{...base,attackActive:true}),{action:'attack',sheet:attack,time:30});
 assert.deepEqual(selectBattleActorSheet({idle,attack,hurt},{...base,hurtActive:true}),{action:'hurt',sheet:hurt,time:10});
 assert.deepEqual(selectBattleActorSheet({idle},{...base,hurtActive:true}),{action:'idle',sheet:idle,time:70});
});

test('공통 렌더러는 시트 프레임의 앵커와 반전·위치·크기를 함께 적용한다',()=>{
 const calls=[];
 const texture={key:'sheet',getSourceImage:()=>({width:20,height:40}),has:()=>false,add:()=>true};
 const scene={textures:{exists:()=>true,get:()=>texture}};
 const image={scene,texture,frame:{name:''},setTexture(key,name){calls.push(['texture',key,name]);this.frame.name=name;return this;},setOrigin(x,y){calls.push(['origin',x,y]);return this;},setPosition(x,y){calls.push(['position',x,y]);return this;},setFlipX(value){calls.push(['flip',value]);return this;},setScale(value){calls.push(['scale',value]);return this;}};
 const frame={frameId:'f1',rect:{x:0,y:0,width:20,height:40},anchor:{x:5,y:30}};
 const animation={data:{animationId:'unit',version:'v1',sheet:{width:20,height:40},clips:[{clipId:'idle'}],frames:[frame]},sample:(clip,time)=>{assert.equal(clip,'idle');assert.equal(time,125);return {frame};}};
 renderBattleActorFrame(image,{key:'sheet',animation},125,{x:12,y:34,scale:2,mirror:true});
 assert.deepEqual(calls,[['texture','sheet','cell:unit@v1:f1'],['origin',0.75,0.75],['position',12,34],['flip',true],['scale',2]]);
});

for (const currentActorOpacity of [1,0.5,0]) test('피격 프레임과 이름표·그림자의 위치와 불투명도 동기화 '+currentActorOpacity,()=>{
 const texture={key:'candidate',getSourceImage:()=>({width:20,height:40}),has:()=>false,add:()=>true};
 const image={scene:{textures:{exists:()=>true,get:()=>texture}},texture,frame:{name:''},setTexture(){return this;},setOrigin(){return this;},setPosition(x,y){this.x=x;this.y=y;return this;},setFlipX(){return this;},setScale(){return this;}};
 const frame={frameId:'f1',rect:{x:0,y:0,width:20,height:40},anchor:{x:10,y:35}};
 const animation={data:{animationId:'candidate',version:'v1',sheet:{width:20,height:40},clips:[{clipId:'hurt',frames:[{durationMs:100},{durationMs:100}]}],markers:[{clipId:'hurt',frameIndex:1,type:'hurtStart'}],frames:[frame]},sample:(clip,time)=>{assert.equal(time,150);return {frame};}};
 image.alpha=currentActorOpacity;
 const label={setX(x){this.x=x;},setAlpha(value){this.alpha=value;}},draw=[];
 const shadows={fillStyle(color,alpha){draw.push([color,alpha]);return this;},fillEllipse(...args){draw.push(args);return this;}};
 const sheet={key:'candidate',animation};
 const result=renderBattleActor({image,label,shadows,sheets:{idle:sheet,hurt:sheet},playback:{attackActive:false,hurtActive:true,idleTime:0,attackTime:0,hurtTime:50},x:120,y:200,bodyHeight:80,mirror:false,style:()=>({scale:1,shadow:{width:0.5,height:0.1,opacity:0.4}})});
 assert.equal(result.action,'hurt');assert.equal(label.x,120);assert.deepEqual([image.x,image.y],[120,200]);assert.equal(label.alpha,currentActorOpacity);
 if(!currentActorOpacity) assert.deepEqual(draw,[]);
 else {
   assert.deepEqual(draw[1].slice(0,4),[120,200,40,8]);
   const opacity=draw.filter((_,i)=>i%2===0).reduce((sum,[,alpha])=>sum+(1-sum)*alpha,0);
   assert.ok(Math.abs(opacity-.4*currentActorOpacity)<1e-6);
 }
});

test('공통 장면은 선택한 피격 프레임을 그린 뒤 그 위치에 효과를 표시한다',()=>{
 const events=[];
 const texture={getSourceImage:()=>({width:20,height:40}),has:()=>false,add:()=>true};
 const frame={frameId:'f1',rect:{x:0,y:0,width:20,height:40},anchor:{x:10,y:35}};
 const animation={data:{animationId:'candidate',version:'v1',sheet:{width:20,height:40},clips:[{clipId:'hurt'}],frames:[frame]},sample:()=>({frame})};
 const image={scene:{textures:{exists:()=>true,get:()=>texture}},texture,frame:{name:'',width:20,height:40},rotation:0,scaleX:1,flipX:false,originX:0,originY:0,setTexture(key,name){this.frame.name=name;return this;},setOrigin(x,y){this.originX=x;this.originY=y;return this;},setPosition(x,y){this.x=x;this.y=y;events.push('actor');return this;},setFlipX(value){this.flipX=value;return this;},setScale(value){this.scaleX=value;return this;}};
 const shadows={clear(){events.push('clear');return this;},fillStyle(){return this;},fillEllipse(){return this;}};
 const effect={setVisible(){return this;},setPosition(x,y){events.push('effect');this.x=x;this.y=y;return this;},setDisplaySize(){return this;},setAlpha(){return this;}};
 const sheet={key:'candidate',animation};
 image.alpha=1;
 const actor={image,label:null,shadows,sheets:{idle:sheet,hurt:sheet},playback:{attackActive:false,hurtActive:true,idleTime:0,attackTime:0,hurtTime:50},x:120,y:200,bodyHeight:80,mirror:false,style:()=>({scale:1,shadow:{width:.5,height:.1,opacity:.4}})};
 const targetGeometry=new Map([['cell:candidate@v1:f1',{anchorX:10,anchorY:35,hitX:6,hitY:12,minimumY:3,width:20,height:40}]]);
 const result=renderBattleSceneFrame({actors:[actor],targetGeometry,effect,effectState:{visible:true,elapsed:50,duration:200,healing:false,referenceHeight:80}});
 assert.equal(result.actors[0].action,'hurt');assert.deepEqual(events,['clear','actor','effect']);assert.deepEqual([effect.x,effect.y],[116,177]);
});

test('준비 시트의 수동 전면선과 반전된 자동 경계를 기준으로 초기 간격을 맞춘다',()=>{
 const geometries=[{anchorX:40,minimumX:10,maximumX:70}];
 const actors=[{geometries,mirror:false,scale:2,side:'ally',frontDistance:20},{geometries,mirror:true,scale:1,side:'enemy'}];
 const options={width:720,baseHeight:100,contactBodyGapRatio:.1,initialGapViewportRatio:.2,actors};
 const layout=calculateBattleComposition(options);
 assert.deepEqual(layout.positions,[248,462]);
 assert.equal(layout.approachDistance,134);
 actors[0].frontDistance=0;
 assert.deepEqual(calculateBattleComposition({...options,actors:[...actors].reverse()}).positions,[462,288]);
});

test('전투 연출에서 확대율과 구도 축소가 겹쳐도 이름은 14px 이상이며 큰 이름은 유지한다',()=>{
  const canvas = {width:1056, clientWidth:533};
  for (const zoom of [0.5, 1, 2]) {
    const fontSize = 10 / zoom;
    const scale = battleNameScale(0.8, fontSize, zoom, canvas);
    assert.ok(Math.abs(scale * fontSize * zoom * canvas.clientWidth / canvas.width - 14) < 1e-6);
    assert.equal(battleNameScale(0.8, fontSize, zoom, {...canvas, clientWidth:0}) * fontSize * zoom, 14);
    assert.equal(battleNameScale(1, 36 / zoom, zoom, canvas), 1);
  }
});
