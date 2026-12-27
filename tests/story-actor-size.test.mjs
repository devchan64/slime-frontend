import {matchesSheetVersion} from '../scripts/actor-ledger.mjs';
import {lockedAnimation,actorDocument} from './ledger-fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';

// 선택한 원본과 실제 필드 출력의 차이를 검출한다. 캐릭터별 기대값은 따로 관리하지 않는다.
function expectedStoryHeight(storyActorId, referencePixelHeight) {
  const currentActorProfile=actorDocument((storyActorId==='serk'?'monster-':'companion-')+storyActorId).sprite_profiles;
  const actorHeightPercent=currentActorProfile.rows[0][currentActorProfile.columns.indexOf('height_percent')];
  assert.ok(actorHeightPercent > 0, storyActorId);
  return referencePixelHeight * actorHeightPercent / 100;
}

const raonIdlePng = readFileSync(new URL('../../slime-assets/assets/characters/raon/animations/idle/idle-v1.png',import.meta.url));
const raonWalkPng = readFileSync(new URL('../../slime-assets/assets/characters/raon/animations/walk/walk-cycle-v1.png',import.meta.url));
const mireWalkingPng = readFileSync(new URL('../../slime-assets/assets/characters/mire/animations/walk/walk-v1.png',import.meta.url));
const mireWalkingWidth = mireWalkingPng.readUInt32BE(16);
const mireWalkingHeight = mireWalkingPng.readUInt32BE(20);
const mireIdlePng = readFileSync(new URL('../../slime-assets/assets/characters/mire/animations/idle/idle-v1.png',import.meta.url));
const mireIdleWidth = mireIdlePng.readUInt32BE(16);
const mireIdleHeight = mireIdlePng.readUInt32BE(20);

function createStoryTextureManager(){
  const registeredStoryTextures=new Map();
  return {exists:currentSheetKey=>registeredStoryTextures.has(currentSheetKey),get:currentSheetKey=>registeredStoryTextures.get(currentSheetKey),
    addCanvas(currentSheetKey,currentSheetCanvas){
      const registeredFrameNames=new Set();
      const currentSheetTexture={getSourceImage:()=>currentSheetCanvas,has:currentFrameName=>registeredFrameNames.has(currentFrameName),
        add(currentFrameName){registeredFrameNames.add(currentFrameName);return {};}};
      registeredStoryTextures.set(currentSheetKey,currentSheetTexture);
      return currentSheetTexture;
    }};
}

test('재사용한 동료 시트의 첫 프레임에도 발 위치와 배율을 적용한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/story-actors.ts',import.meta.url).href)},
    banner:{js:`class Image {
      set src(value){this.naturalWidth=value.includes("/mire/animations/idle/")?${mireIdleWidth}:value.includes("/mire/animations/walk/")?${mireWalkingWidth}:value.includes("/raon/animations/idle/")?${raonIdlePng.readUInt32BE(16)}:${raonWalkPng.readUInt32BE(16)};this.naturalHeight=value.includes("/mire/animations/idle/")?${mireIdleHeight}:value.includes("/mire/animations/walk/")?${mireWalkingHeight}:value.includes("/raon/animations/idle/")?${raonIdlePng.readUInt32BE(20)}:${raonWalkPng.readUInt32BE(20)}} async decode(){}
    }
    const document={createElement:()=>({getContext:()=>({
      drawImage(){},getImageData:()=>({data:[]}),putImageData(){}
    })})};`}});
  const {loadStoryActors,resolveStoryActorId,storyActorNames}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  assert.equal(resolveStoryActorId('카일'),'doyun');
  assert.equal(resolveStoryActorId('도윤'),'doyun');
  assert.ok(storyActorNames.includes('리네'));
  assert.ok(!storyActorNames.includes('하린'));
  const drawStoryActor=await loadStoryActors(['라온','미레']);
  for(const [actorName,actorId] of [['라온','raon'],['미레','mire']]){
    const firstFrame=lockedAnimation('assets/characters/'+actorId+'/animations/idle/idle-v1.animation.json').frames[0];
    const image={frame:{name:firstFrame.frameId},texture:{key:''},flipX:false,scale:1, setTexture(key,name){this.texture.key=key;return this.setFrame(name);},
      setData(k,v){this[k]=v;return this;},getData(k){return this[k];},setFrame(name){this.frame={name};return this;},setFlipX(value){this.flipX=value;return this;},
      setOrigin(x,y){this.anchor=[x,y];return this;},setScale(value){this.scale=value;return this;},once(){}};
    const scene={textures:createStoryTextureManager(),add:{image:()=>Object.assign(image,{scene})},events:{on(){}}};
    drawStoryActor(scene,{name:actorName,direction:'right'},0,0,160);
    const expectedFieldHeight = expectedStoryHeight(actorId,160);
    const currentActorLedger=actorDocument('companion-'+actorId);
    assert.equal(image.scale,expectedFieldHeight/Number(currentActorLedger.sprite_action_bindings.rows.find(row=>row[2]==='idle')[7]));
    assert.deepEqual(image.anchor,[firstFrame.anchor.x/firstFrame.rect.width,firstFrame.anchor.y/firstFrame.rect.height]);
    if(actorId==='raon'){
      const idleTexture=image.texture.key;
      for(const [clip,animationFileName] of [['idle','idle-v1'],['walk','walk-cycle-v1']]){
        const registeredActorSheet=lockedAnimation(`assets/characters/raon/animations/${clip}/${animationFileName}.animation.json`);
        const registeredClipFrames=registeredActorSheet.clips[0].frames;
        const loopDurationMilliseconds=registeredClipFrames.reduce((elapsedClipTime,currentClipFrame)=>elapsedClipTime+currentClipFrame.durationMs,0);
        for(const [frameMs,index] of [[0,0],[510,3],[loopDurationMilliseconds-1,-1],[loopDurationMilliseconds,0]]){
          image.applyStoryPose({name:actorName,clip,frameMs});
          assert.equal(image.texture.key===idleTexture,clip==='idle');
          assert.equal(image.frame.name,`cell:${registeredActorSheet.animationId}@${registeredActorSheet.version}:${registeredClipFrames.at(index).frameId}`);
          assert.equal(image.scale,expectedFieldHeight/Number(currentActorLedger.sprite_action_bindings.rows.find(row=>row[2]===clip)[7]));
        }
      }
      image.applyStoryPose({name:actorName,clip:'idle',frameMs:510});
      assert.equal(image.texture.key,idleTexture);
      assert.match(image.frame.name,/:frame[.]3$/);
    }
  }
});

test('라온 걷기 시트는 등록된 이미지와 재생 정보를 모두 요구한다',async()=>{
  const {storyActorModule}=await import('../scripts/story-actor-catalog.mjs');
  const {parse}=await import('yaml');
  const {fileURLToPath}=await import('node:url');
  const root=fileURLToPath(new URL('../../slime-assets/',import.meta.url));
  const files=parse(readFileSync(new URL('../sprite-assets.lock.yaml',import.meta.url),'utf8')).files;
  const {loadActorLedger}=await import('../scripts/actor-ledger.mjs');
  const currentLedger=loadActorLedger(root,files,true);
  assert.equal(storyActorModule(currentLedger.files,root,currentLedger.settings.walk_only,currentLedger.stories,currentLedger.sources),readFileSync(new URL('../src/game/story-actor-catalog.ts',import.meta.url),'utf8'));
  const one=currentLedger.files.filter(f=>f.source_path.includes('/raon/animations/'));
  const raonStories=new Map([...currentLedger.stories].filter(([,row])=>row.actorId==='raon'));
  const catalog=storyActorModule(one,root,currentLedger.settings.walk_only,raonStories,currentLedger.sources);
  assert.doesNotMatch(catalog,/mire|walk-v1|idleFrame:0/);
  const raonActorLedger=actorDocument('companion-raon');
  for(const path of ['idle/idle-v1','walk/walk-cycle-v1']){
    const sheet=lockedAnimation('assets/characters/raon/animations/'+path+'.animation.json');
    assert.equal(sheet.fps,6);
    // 같은 v1 안에서도 편집 이력별 재생 순서가 다르므로 스토리에 연결된 버전을 대조한다.
    const storyActionBinding=raonActorLedger.sprite_action_bindings.rows.find(row=>row[1]==='story' && row[2]===sheet.clips[0].action);
    assert.equal(storyActionBinding[3],sheet.animationId);
    assert.equal(storyActionBinding[5],sheet.clips[0].clipId);
    const expectedClipFrames=raonActorLedger.sprite_clip_frames.rows
      .filter(([animationId,version,clipId])=>animationId===sheet.animationId && version===storyActionBinding[4] && clipId===sheet.clips[0].clipId)
      .sort((leftClipFrame,rightClipFrame)=>leftClipFrame[3]-rightClipFrame[3])
      .map(([, , , , frameId,durationMs])=>({frameId,durationMs}));
    assert.ok(expectedClipFrames.length>0);
    assert.equal(sheet.frames.length,expectedClipFrames.length);
    assert.equal(sheet.clips[0].loop,true);
    assert.deepEqual(sheet.clips[0].frames,expectedClipFrames);
  }
  assert.ok(!files.some(f=>/\/(raon|mire)\/animations\/field\//.test(f.source_path)));
  assert.throws(()=>storyActorModule(one.slice(1),root,currentLedger.settings.walk_only,raonStories,currentLedger.sources),/누락/);
});

for (const [id,name,idleCount] of [['yuna','유나',15],['doyun','카일',16],
  ['serk','세르크',16],['harin','리네',16],['mora','모라',16],['daon','다온',16],['seorin','서린',16],['mugyeom','브루노',16],['roen','로엔',16]]) {
test(`${name} 대기 ${idleCount}장과 걷기의 6fps 재생, 양방향 앵커와 대기 복귀`,async()=>{
  const usesMonsterSheet=id==='serk';
  const bindings=actorDocument((usesMonsterSheet?'monster-':'companion-')+id).sprite_action_bindings.rows;
  const expectedFieldHeight = expectedStoryHeight(id,80);
  const scaleFor=action=>usesMonsterSheet?expectedFieldHeight/252:expectedFieldHeight/Number(bindings.find(row=>row[1]==='story'&&row[2]===action)[7]);
  const anchors={};
  const frameIds={};
  const sizes={};
  for(const action of ['idle','walk']){
    const currentSheetPrefix=usesMonsterSheet?`assets/sprites/monsters/registered/serk/${action}-v1/sheet`:
      `assets/characters/${id}/animations/${action}/${action}-v1`;
    const png=readFileSync(new URL('../../slime-assets/'+currentSheetPrefix+'.png',import.meta.url));
    const sheet=lockedAnimation(currentSheetPrefix+'.animation.json');
    frameIds[action]=sheet.frames.map(frame=>frame.frameId);
    anchors[action]=sheet.frames.map(({anchor,rect})=>[anchor.x/rect.width,anchor.y/rect.height]);
    sizes[action]=[png.readUInt32BE(16),png.readUInt32BE(20)];
  }
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/story-actors.ts',import.meta.url).href)},
    banner:{js:`class Image { set src(v){[this.naturalWidth,this.naturalHeight]=(${JSON.stringify(sizes)})[/[/]idle[-/]/.test(v)?'idle':'walk']} async decode(){} }
    const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){throw Error('투명 시트의 색상을 변경하면 안 됩니다.')},putImageData(){}})})};`}});
  const {loadStoryActors,storyActorClips}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  assert.deepEqual(storyActorClips[name],['idle','walk']);
  const draw=await loadStoryActors([name]);
  const image={frame:{name:''},texture:{key:''},flipX:false,setTexture(key,name){this.texture.key=key;return this.setFrame(name);},setData(k,v){this[k]=v;return this;},getData(k){return this[k]},setFrame(name){this.frame={name};return this;},setFlipX(value){this.flipX=value;return this;},setOrigin(x,y){this.anchor=[x,y];return this;},setScale(value){this.scale=value;return this;},once(){}};
  const scene={textures:createStoryTextureManager(),add:{image:()=>Object.assign(image,{scene})},events:{on(){}}};
  draw(scene,{name:name,clip:'idle'},0,0,80);
  const idleKey=image.texture.key;
  assert.ok(idleKey.includes((usesMonsterSheet?'monster.':'character.')+id+'.idle'));
  for(let i=0;i<=idleCount;i++){
    image.applyStoryPose({name:name,clip:'idle',frameMs:Math.ceil(i*1000/6)});
    assert.ok(image.frame.name.endsWith(':frame.'+i%idleCount),image.frame.name);
    assert.equal(image.scale,scaleFor('idle'));
    const [idleAnchorX,idleAnchorY]=anchors.idle[i%idleCount];
    assert.deepEqual(image.anchor,[usesMonsterSheet?1-idleAnchorX:idleAnchorX,idleAnchorY]);
  }
  for(const direction of ['right','left']){
    for(let i=0;i<anchors.walk.length;i++){
      image.applyStoryPose({name,clip:'walk',direction,frameMs:Math.ceil(i*1000/6)});
      assert.ok(image.texture.key.includes((usesMonsterSheet?'monster.':'character.')+id+'.walk'));
      assert.ok(image.frame.name.endsWith(':'+frameIds.walk[i]),image.frame.name);
      const [x,y]=anchors.walk[i];
      assert.deepEqual(image.anchor,[(direction==='left')!==usesMonsterSheet?1-x:x,y]);
      assert.equal(image.scale,scaleFor('walk'));
      image.applyStoryPose({name,clip:'idle',direction,frameMs:500});
      assert.equal(image.texture.key,idleKey);
      assert.match(image.frame.name,/:frame[.]3$/);
      assert.equal(image.scale,scaleFor('idle'));
      const [idleX,idleY]=anchors.idle[3];
      assert.deepEqual(image.anchor,[(direction==='left')!==usesMonsterSheet?1-idleX:idleX,idleY]);
    }
  }
});
}

test('미레는 투명 대기와 걷기 v1 시트를 사용하고 복귀한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(new URL('../src/game/story-actors.ts',import.meta.url).href)},
    banner:{js:`class Image { set src(v){this.naturalWidth=v.includes('/mire/animations/idle/')?${mireIdleWidth}:v.includes('/mire/animations/walk/')?${mireWalkingWidth}:2048;this.naturalHeight=v.includes('/mire/animations/idle/')?${mireIdleHeight}:v.includes('/mire/animations/walk/')?${mireWalkingHeight}:3072} async decode(){} }
    const document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:[]}),putImageData(){}})})};`}});
  const {loadStoryActors}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const draw=await loadStoryActors(['미레']);
  const image={frame:{name:''},texture:{key:''},flipX:false,setData(k,v){this[k]=v;return this;},getData(k){return this[k]},setTexture(k,n){this.texture.key=k;return this.setFrame(n);},setFrame(n){this.frame.name=n;return this;},setFlipX(v){this.flipX=v;return this;},setOrigin(x,y){this.anchor=[x,y];return this;},setScale(v){this.scale=v;return this;},once(){}};
  const scene={textures:createStoryTextureManager(),add:{image:()=>Object.assign(image,{scene})},events:{on(){}}};
  draw(scene,{name:'미레',clip:'idle'},0,0,80);
  const idleHeight=Number(actorDocument('companion-mire').sprite_action_bindings.rows.find(row=>row[2]==='idle')[7]);
  assert.match(image.texture.key,/character\.mire\.idle/); assert.match(image.frame.name,/:frame[.]0$/); assert.equal(image.scale,expectedStoryHeight('mire',80)/idleHeight);
  image.applyStoryPose({name:'미레',clip:'walk',frameMs:500});
  const walk=lockedAnimation('assets/characters/mire/animations/walk/walk-v1.animation.json');
  const currentActorLedger=actorDocument('companion-mire');
  const profile=currentActorLedger.sprite_sheet_versions.rows.find(row=>row[0]===walk.animationId&&matchesSheetVersion(walk,row[5],row[1]))[5];
  const registeredWalkFrame=walk.frames.find(frame=>frame.frameId===walk.clips[0].frames[3].frameId);
  assert.equal(walk.clips[0].direction,'down_right');
  assert.match(image.texture.key,/character\.mire\.walk/);
  assert.equal(image.frame.name,`cell:${walk.animationId}@${walk.version}:${registeredWalkFrame.frameId}`);
  assert.equal(image.scale,expectedStoryHeight('mire',80)/profile.referenceBodyHeight);
  assert.deepEqual(image.anchor,[registeredWalkFrame.anchor.x/registeredWalkFrame.rect.width,registeredWalkFrame.anchor.y/registeredWalkFrame.rect.height]);
  image.applyStoryPose({name:'미레',clip:'idle'});
  assert.match(image.texture.key,/character\.mire\.idle/); assert.match(image.frame.name,/:frame[.]0$/); assert.equal(image.scale,expectedStoryHeight('mire',80)/idleHeight);
});

test('분리 시트의 실제 클립에 필요한 프로필이 없거나 잘못되면 시트와 동작을 알린다', async () => {
  for (const [change, expected] of [
    ['delete idle.profiles.idle', /프로필 누락 character\.mire\.idle\/idle/],
    ['delete walk.profiles.walk', /프로필 누락 character\.mire\.walk\/walk/],
    ['idle.profiles.idle.bodyHeight = 0', /프로필 오류 character\.mire\.idle\/idle/],
    ['walk.profiles.walk.fps = 0', /프로필 오류 character\.mire\.walk\/walk/],
  ]) {
    const {outputFiles} = await build({
      entryPoints:['src/game/story-actors.ts'], bundle:true, write:false, format:'esm',
      plugins:[{name:'invalid-story-profile', setup(builder) {
        builder.onLoad({filter:/story-actor-catalog\.ts$/}, ({path}) => ({
          loader:'ts',
          contents: readFileSync(path,'utf8') + `
            const mireSheets = actors.find(actor => actor.actorId === 'mire').sheets;
            const idle = mireSheets.find(sheet => sheet.profiles.idle);
            const walk = mireSheets.find(sheet => sheet.profiles.walk);
            ${change};
          `,
        }));
      }}],
    });
    await assert.rejects(import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64')), expected);
  }
});

test('이전 파일이 남아도 활성 대기 시트만 선택한다',async()=>{
  const {storyActorModule}=await import('../scripts/story-actor-catalog.mjs');
  const prefix='assets/characters/guest/animations/idle/idle-v';
  const files=[1,2].flatMap(version=>['.png','.animation.json'].map(ext=>({source_path:prefix+version+ext})));
  const binding={name:'손님',actorId:'guest',context:'story',action:'idle',sheetPrefix:prefix+2,fps:6,bodyHeight:55};
  const read=path=>{
    assert.equal(path,prefix+'2.animation.json');
    return {animationId:'character.guest.idle',clips:[{action:'idle',frames:[{}]}]};
  };
  for(const locked of [files,files.slice(2)])
    storyActorModule(locked,null,{},new Map([[binding.sheetPrefix+'/idle',binding]]),new Map(),read);
});

test('서린 대기·걷기는 v1 등록 쌍만 잠그고 v2는 폐기 이력으로 보존한다',()=>{
  const actor=actorDocument('companion-seorin');
  const root='assets/characters/seorin/animations/';
  const {files}=parse(readFileSync(new URL('../sprite-assets.lock.yaml',import.meta.url),'utf8'));
  const locks=files.filter(file=>file.path.startsWith(root)||file.source_path.startsWith(root));
  const catalog=readFileSync(new URL('../src/game/story-actor-catalog.ts',import.meta.url),'utf8');
  for(const [action,count] of [['idle',16],['walk',12]]){
    const prefix=root+action+'/'+action+'-v1';
    const paths=[prefix+'.animation.json',prefix+'.png'];
    const pair=locks.filter(file=>[file.path,file.source_path].some(path=>path.startsWith(root+action+'/')));
    assert.deepEqual(pair.map(file=>file.path).sort(),paths);
    for(const file of pair){
      assert.equal(file.source_path,file.path);
      assert.ok(catalog.includes(file.path));
    }
    assert.ok(!catalog.includes(root+action+'/'+action+'-v2'));
    const sheet=lockedAnimation(paths[0]);
    assert.equal(sheet.version,'v1');
    assert.equal(sheet.animationId,'character.seorin.'+action);
    assert.equal(sheet.frames.length,count);
    const bindings=actor.sprite_action_bindings.rows.filter(row=>row[1]==='story'&&row[2]===action);
    assert.equal(bindings.length,1);
    const key=[sheet.animationId,'v1.edit-'+sheet.historyId];
    assert.deepEqual(bindings[0].slice(3,5),key);
    const registrations=actor.registrations.filter(row=>row.managementId.includes('.seorin.'+action+'.'));
    const active=registrations.filter(row=>row.source.lifecycle_status!=='retired');
    assert.equal(active.length,2);
    assert.deepEqual(active.find(row=>row.sheet).sheet,key);
    assert.ok(active.some(row=>row.image));
    assert.ok(active.every(row=>row.version==='v1'&&row.source.sheetHistoryId===sheet.historyId));
    const retired=registrations.filter(row=>row.version==='v2');
    assert.equal(retired.length,2);
    assert.ok(retired.every(row=>row.source.lifecycle_status==='retired'));
    assert.ok(actor.sprite_sheet_versions.rows.some(row=>row[0]===sheet.animationId&&row[1]==='v2'));
  }
});

test('초보 길드원의 대여 ID와 역할은 같은 야외 대기·걷기 시트를 사용하고 정지하면 대기로 복귀한다',async()=>{
  const {outputFiles}=await build({entryPoints:['src/game/story-actors.ts'],bundle:true,write:false,format:'esm'});
  const {companionMotion,resolveStoryActorId,renderCompanionMotion}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
  const actions=companionMotion('guild-novice');
  const {idle,walk}=actions;
  for(const id of ['guild:novice','guildNovice','초보 길드원']){
    assert.equal(resolveStoryActorId(id),'guild-novice');
    assert.equal(companionMotion(id),actions);
  }
  const textures=createStoryTextureManager();
  for(const [action,binding] of Object.entries({idle,walk})){
    assert.equal(binding.sheet.meta.animationId,'character.guild-novice.'+action);
    assert.equal(binding.clip.direction,'down_right');
    assert.equal(binding.clip.loop,true);
    assert.equal(binding.clip.frames.length,12);
    assert.equal(binding.clip.frames.reduce((total,frame)=>total+frame.durationMs,0),2000);
    const png=readFileSync(new URL('../../slime-assets/assets/characters/guild-novice/animations/'+action+'/'+action+'-main.png',import.meta.url));
    textures.addCanvas(binding.sheet.key,{width:png.readUInt32BE(16),height:png.readUInt32BE(20)});
  }
  const image={scene:{textures},texture:{key:''},frame:{name:''},flipX:false,
    setTexture(key,name){this.texture.key=key;return this.setFrame(name);},
    setFrame(name){this.frame.name=name;return this;},setOrigin(){return this;},
    setFlipX(value){this.flipX=value;return this;},setScale(value){this.scale=value;return this;}};
  for(const elapsed of [undefined,0,500,2000,undefined]){
    const expected=elapsed===undefined?'idle':'walk';
    assert.equal(renderCompanionMotion(image,actions,80,0,elapsed,false),expected);
    assert.equal(image.texture.key,actions[expected].sheet.key);
    assert.equal(image.scale,80/actions[expected].bodyHeight);
    assert.ok(image.frame.name.endsWith(':'+expected+'.'+(elapsed===500?3:0)));
  }
});
