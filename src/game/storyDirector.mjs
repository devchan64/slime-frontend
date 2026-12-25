// Presentation only. The host supplies confirmed history and a map adapter.
const commands = step => step.children ?? [step];
export const duration = step => Math.max(...commands(step).map(item => item.durationMs ?? (item.op==="say"?Math.max(2000,Array.from(item.text).length*90):500)));
const fraction = (item, ms) => Math.min(1, Math.max(0, ms / (item.durationMs ?? 500)));

export function resolveStoryCast(stage,field){
  return Object.entries(stage.cast??{}).map(([name,pose])=>{
    const cell=stage.anchors[pose.anchor];
    if(!Array.isArray(cell))throw Error(pose.anchor+' 지점을 배치하세요.');
    field.check(cell);
    return {name,direction:pose.direction,cell};
  });
}

export function sampleActorRoute(origin,route,elapsed,durationMs){
  const fractionDone=Math.min(1,Math.max(0,elapsed/durationMs));
  const cursor=fractionDone*route.length;
  const index=Math.floor(cursor);
  return {cell:index?route[index-1]:origin,to:route[index],progress:cursor-index,
    frameMs:fractionDone<1?elapsed:0,clip:fractionDone<1?'walk':null};
}

// A live transition consumes the same per-step samples as the editor. The game
// supplies only confirmed commands and the server's route, never future steps.
export function confirmedDirection(previous,next,now,active,field){
  const stage=next?.fieldStage;
  if(!stage||previous?.sceneId!==next.sceneId||previous.fieldStage&&previous.fieldStage.mapId!==stage.mapId)return null;
  const movement=stage.movement;
  const slot=stage.slot??next.beatIndex;
  if(previous.beatIndex===slot)return active?.slot===slot?active:null;
  // 같은 장면의 다른 분기나 검수 위치 변경에 직전 동작을 재사용하지 않는다.
  if(stage.sourceStepId && (previous.stepId!==stage.sourceStepId ||
      previous.status!=='WAIT_ANIMATION' || !previous.fieldStage?.pendingDirection))return null;
  if(previous.beatIndex!==slot-1||next.beatIndex!==slot)return null;
  const steps=(stage.directions??[]).map((step,index)=>({...step,id:String(index)}));
  const cast={...stage.cast};
  const anchors={...stage.anchors};
  const paths={};
  const items=steps.flatMap(commands);
  // 종료 시점에 없는 배우도 퇴장 명령 전까지 렌더링한다.
  const transientActors=new Map();
  for(const item of items){
    if(item.op!=='appear'&&item.op!=='disappear')continue;
    const name=item.actor;
    const old=previous.fieldStage?.cast[name];
    if(old&&item.op==='disappear'){
      cast[name]??=old;
      anchors[old.anchor]??=previous.fieldStage.anchors[old.anchor];
    }
    if(!stage.cast[name]){
      const pose=old??item;
      if(pose.anchor)transientActors.set(name,{name,cell:anchors[pose.anchor],direction:pose.direction});
    }
  }
  for(const [name,pose] of Object.entries(cast)){
    const old=previous.fieldStage?.cast[name];
    if(items.find(item=>item.actor===name&&['appear','disappear'].includes(item.op))?.op==='appear')delete cast[name];
    else if(old)cast[name]={...pose,direction:old.direction};
  }
  if(movement){
    const pose=cast[movement.actor];
    const old=previous.fieldStage?.cast[movement.actor];
    const visual=steps.at(-1);
    const focus=steps[0];
    const followsMover=steps.length===2&&focus.op==='camera'&&focus.mode==='follow'&&focus.focus===movement.actor;
    const confirmed=movement.kind==='dialogue'
      ? !previous.objectiveAction&&(steps.length===1||followsMover)&&visual.op==='moveVisual'&&
        visual.actor===movement.actor&&visual.path===movement.step
      : previous.objectiveAction==='MOVE_ACTOR:'+movement.step;
    if(!pose||!old||!confirmed||
       !movement.cells.length||previous.fieldStage.anchors[old.anchor]?.join()!==movement.origin.join()||
       anchors[pose.anchor]?.join()!==movement.cells.at(-1).join())return null;
    anchors[pose.anchor]=movement.origin;
    paths[movement.step]=movement.cells;
    if(!items.some(item=>item.op==='moveVisual')){
      steps.unshift({id:'auto',op:'moveVisual',actor:movement.actor,path:movement.step,durationMs:movement.cells.length*320});
    }
  }
  if(!steps.length)return null;
  const scene={anchors,paths,cast,appearance:stage.cast,initialMusic:previous.fieldStage?.music};
  const history=[];
  let length=0;
  const segments=steps.map(step=>{
    const sample=prepareDirection({steps,stage:scene,cursor:step.id,view:step},history,field);
    const offset=length;
    length+=duration(step);
    history.push({step:step.id,event:'shown'});
    return {offset,end:length,sample};
  });
  let lastTime,lastFrame,pausedAt=null,delay=0,skipped=false;
  const played=new Set();
  const skippable=steps.every(step=>step.skippable!==false&&commands(step).every(child=>child.skippable!==false));
  return {started:now,slot,length,skippable,transientActors:[...transientActors.values()],
    pause(time){if(pausedAt===null)pausedAt=time;},
    resume(time){if(pausedAt!==null){delay+=Math.max(0,time-pausedAt);pausedAt=null;}},
    skip(){skipped=true;},
    sounds(frame){
      if(!frame||skipped||pausedAt!==null||played.has(frame.offset))return [];
      played.add(frame.offset);
      return frame.sounds;
    },
    sample(time,includeEndpoint=false){
    if(skipped)return null;
    time=(pausedAt??time)-delay;
    if(time===lastTime)return lastFrame;
    const elapsed=Math.max(0,time-now);
    if(elapsed>=length){
      if(!includeEndpoint)return null;
      const last=segments.at(-1);
      return {...last.sample(length-last.offset),offset:last.offset,sounds:[]};
    }
    const segment=segments.find(item=>elapsed<item.end);
    const state=segment.sample(elapsed-segment.offset);
    lastTime=time;
    lastFrame={...state,offset:segment.offset};
    return lastFrame;
  }};
}

export function prepareDirection({steps,stage,cursor,view,field:runtime},history,field) {
  const byId=new Map(steps.map(step=>[step.id,step]));
  const actors=new Map();
  let camera=null, fade=0, music=stage.initialMusic??null;
  function anchor(key) {
    const cell=stage.anchors[key];
    if(!Array.isArray(cell))throw Error(key+' 지점을 배치하세요.');
    field.check(cell);
    return cell;
  }
  function perform(item,ms) {
    const t=fraction(item,ms);
    const actor=actors.get(item.actor);
    switch(item.op){
      case 'appear': actors.set(item.actor,{name:item.actor,cell:anchor(item.anchor),direction:item.direction??stage.appearance?.[item.actor]?.direction??runtime?.bindings?.cast?.[item.actor]?.direction??stage.cast?.[item.actor]?.direction});break;
      case 'disappear': actors.delete(item.actor);break;
      case 'motion':case 'face':case 'emote':case 'moveVisual':{
        if(!actor)throw Error(item.actor+' 등장 위치를 먼저 지정하세요.');
        if(item.op==='motion'){actor.clip=Number.isFinite(ms)&&t<1?item.clip:null;actor.frameMs=actor.clip?ms:0;}
        if(item.op==='face')actor.direction=item.direction;
        if(item.op==='emote')actor.expression=item.expression;
        if(item.op!=='moveVisual')break;
        const route=stage.paths[item.path];
        if(!Array.isArray(route)||!route.length)throw Error(item.path+' 경로를 배치하세요.');
        const cells=[actor.cell,...route];
        route.forEach((cell,i)=>field.check(cell,cells[i]));
        Object.assign(actor,sampleActorRoute(actor.cell,route,ms,item.durationMs));
        break;
      }
      case 'camera': camera={focus:item.focus,mode:item.mode,cell:item.mode==='follow'?null:anchor(item.focus),zoom:item.zoom??camera?.zoom??1,t:t<.5?2*t*t:1-2*(1-t)**2};break;
      case 'fade':fade=item.direction==='out'?t:1-t;break;
      case 'music':music=item.action==='play'?item.asset:null;break;
      case 'moveActor':anchor(item.region);break;
      case 'arrive':if(!stage.references || Object.hasOwn(stage.anchors,item.region))anchor(item.region);break;
      case 'inspect':if(!stage.references)item.targets.forEach(anchor);break;
    }
  }
  const inView=id=>!runtime?.bindings?.stages||!stage.localSteps||stage.localSteps.includes(id);
  for(const actor of resolveStoryCast(stage,field)){
    const firstVisibility=steps.filter(step=>inView(step.id)).flatMap(commands)
      .find(item=>item.actor===actor.name&&(item.op==="appear"||item.op==="disappear"));
    if(firstVisibility?.op!=="appear")actors.set(actor.name,actor);
  }
  for(const input of history){
    if(!inView(input.step))continue;
    const step=byId.get(input.step);
    for(const item of commands(step)){
      if(input.event!=='child'||input.value===item.id)perform(item,Infinity);
    }
  }
  const base=structuredClone({actors,camera,fade,music});
  const pending=view.status==='COMPLETED'||!inView(cursor)?[]:view.children??commands(byId.get(cursor));
  return ms=>{
    const saved=structuredClone(base);
    actors.clear();
    saved.actors.forEach((value,key)=>actors.set(key,value));
    ({camera,fade,music}=saved);
    pending.forEach(item=>perform(item,ms));
    const target=camera?.mode==='follow'?actors.get(camera.focus):camera;
    if(camera&&!target)throw Error(camera.focus+' 추적 대상이 없습니다.');
    const speech=pending.find(item=>item.op==='say');
    const expressions=pending.filter(item=>item.op==='emote').map(item=>item.actor+' · '+item.expression);
    const caption=[...expressions,...(speech?[speech.actor+'  '+speech.text]:[])].join('  /  ');
    const pictures=[];
    const illustration=pending.find(item=>item.op==='show');
    if(illustration)pictures.push({asset:illustration.asset,actor:'',alt:illustration.asset});
    const portraits=new Map();
    if(speech?.portrait)portraits.set(speech.actor,{asset:speech.portrait,actor:speech.actor,alt:speech.actor});
    for(const item of pending){
      if(item.op==='emote'&&item.portrait)portraits.set(item.actor,{asset:item.portrait,actor:item.actor,alt:item.actor+' · '+item.expression});
    }
    pictures.push(...portraits.values());
    return {actors:[...actors.values()],caption,pictures,camera:camera&&{...camera,cell:target.cell,to:target.to,progress:target.progress},
      fade,music,sounds:pending.filter(item=>item.op==='sound').map(item=>item.asset)};
  };
}

// Short local cue shared by the game and the editor. Other names require an asset.
export const storyEffects=Object.freeze({cue:660});
export function playStoryEffect(context,name,volume=1,output=context.destination){
  if(!Object.hasOwn(storyEffects,name)||volume<=0)return false;
  const wave=context.createOscillator(),gain=context.createGain();
  wave.frequency.value=storyEffects[name];
  gain.gain.value=.04*Math.min(volume,1);
  gain.gain.exponentialRampToValueAtTime(.0001,context.currentTime+.18);
  wave.connect(gain).connect(output);
  wave.onended=()=>{wave.disconnect();gain.disconnect();};
  wave.start();wave.stop(context.currentTime+.2);
  return true;
}

export function observedStoryReturn(previous,next){
  const result=next?.me?.lastResult;
  if(!previous?.battle||next?.battle||next?.me?.mode!=='FIELD'||previous.generation!==next.generation||
     previous.me.id!==next.me.id||result?.result!=='WIN'||result.battleId!==previous.battle.id||
     !result.storySceneId||(previous.battle.storySceneId&&previous.battle.storySceneId!==result.storySceneId)||
     result.storySceneId!==previous.me.storyPrologue?.sceneId||
     result.storySceneId!==next.me.storyPrologue?.sceneId)return null;
  return previous.me.storyPrologue;
}

export function playDirection(sample,{elapsed=0,length,draw,audio,done,rate=1}) {
  const start=performance.now()-elapsed/rate;
  let frame;
  function tick(){
    const time=Math.min(length,(performance.now()-start)*rate);
    const state=sample(time);
    draw(state,time);
    if(time>=length)done();
    else frame=requestAnimationFrame(tick);
  }
  const state=sample(elapsed);
  audio?.(state.music,elapsed?[]:state.sounds);
  frame=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(frame);
}

// Keep a follow shot inside the viewport from its first frame. The anchor is at the feet.
export function followShotCenter(start, target, t, width, height, bodyHeight) {
  const margin = bodyHeight * .12;
  const halfX = Math.max(0, width / 2 - bodyHeight / 2 - margin);
  const halfY = Math.max(0, (height - bodyHeight) / 2 - margin);
  const limit = (value, radius) => Math.max(-radius, Math.min(radius, value));
  const offsetX = limit(start.x - target.x, halfX);
  const offsetY = limit(start.y - target.y + bodyHeight / 2, halfY) - bodyHeight / 2;
  return {
    x: target.x + offsetX * (1 - t),
    y: target.y + offsetY * (1 - t) + Math.min(0, halfY - bodyHeight / 2) * t,
  };
}

export function storyActorDepth(camera, name, groundDepth, annotationDepth) {
  return camera?.mode === 'follow' && camera.focus === name ? annotationDepth - 1 : groundDepth;
}
