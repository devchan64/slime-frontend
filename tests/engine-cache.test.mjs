import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter,once} from 'node:events';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {engineCachePlugin,engineFingerprint} from '../scripts/engine-cache.mjs';

test('잠금과 설치가 일치한 엔진 변경에만 강제 최적화를 한 번 요청한다',async t=>{
  const root=mkdtempSync(join(tmpdir(),'engine-cache-'));
  const httpServer=new EventEmitter();
  t.after(()=>{httpServer.emit('close');rmSync(root,{recursive:true,force:true});});
  const folder='node_modules/@slime/engine';
  mkdirSync(join(root,folder),{recursive:true});
  const save=(path,data)=>writeFileSync(join(root,path),JSON.stringify(data));
  const install=version=>save(folder+'/package.json',{name:'@slime/engine',version});
  function lock(version,integrity){
    const resolved='file:vendor/slime-engine-'+version+'.tgz';
    const dependencies={'@slime/engine':resolved};
    save('package.json',{dependencies});
    save('package-lock.json',{packages:{'':{dependencies},[folder]:{resolved,integrity,version}}});
  }
  lock('1.1.7','first');install('1.1.7');
  const original=engineFingerprint(root);
  assert.ok(original);
  const calls=[];
  engineCachePlugin().configureServer({config:{root,logger:{info(){},error:assert.fail}},httpServer,
    restart(force){calls.push(force);httpServer.emit('restarted');}});
  lock('1.1.7','first');
  assert.equal(engineFingerprint(root),original);
  lock('1.1.7','different');
  assert.notEqual(engineFingerprint(root),original);
  lock('1.1.8','next');
  assert.equal(engineFingerprint(root),null);
  await new Promise(resolve=>setTimeout(resolve,1600));
  assert.deepEqual(calls,[]);
  const abort = new AbortController();
  const timeout = setTimeout(()=>abort.abort(),5000);
  t.after(()=>clearTimeout(timeout));
  const restarted=once(httpServer,'restarted',{signal:abort.signal});
  install('1.1.8');
  await restarted;
  assert.deepEqual(calls,[true]);
});
