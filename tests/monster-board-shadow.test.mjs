import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';

test('전투판에서 지상 몬스터의 등록 그림자를 쓰고 이미지 배율은 유지한다',async t=>{
  const server=await createServer({
    configFile:false,server:{watch:null,middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true},
  });
  t.after(()=>server.close());
  const {attachMonsterShadow}=await server.ssrLoadModule('/src/game/terrain/monsterField.ts');
  const {registeredMonsterSheets,registeredFieldUrls}=await server.ssrLoadModule('/src/game/animation/monster-field-catalog.ts');
  const idle=registeredMonsterSheets.find(sheet=>sheet.id==='ash-fox' && sheet.action==='idle');
  const fileUrl=registeredFieldUrls[idle.urlIndex]();
  // SSR의 파일 경로를 클라이언트와 같은 Vite 에셋 URL로 변환한다.
  const url=new URL((await server.ssrLoadModule(fileUrl+"?url")).default,import.meta.url).href;
  const ellipses=[];
  const graphics={fillStyle(){},fillEllipse(...args){ellipses.push(args);}};
  const image={setScale(){assert.fail('전투 배율 변경');}};
  assert.equal(attachMonsterShadow(graphics,image,url,10,20,80,false),true);
  assert.deepEqual(ellipses[0].slice(0,4),[10,20,68,34]);
  assert.equal(attachMonsterShadow(graphics,image,'unknown',10,20,80,false),false);
});
