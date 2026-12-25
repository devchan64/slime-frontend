import {readFileSync, watchFile, unwatchFile} from 'node:fs';
import {join} from 'node:path';

const ENGINE = '@slime/engine';
const ENGINE_MODULE = 'node_modules/@slime/engine';
const MANIFEST = 'package.json';
const LOCK = 'package-lock.json';
const SETTLE_MS = 750;
const POLL_MS = 500;

// npm 설치 도중에는 잠금과 실제 설치본이 잠깐 다르다. 일치하는 시점만 채택한다.
export function engineFingerprint(root) {
  const read = path => JSON.parse(readFileSync(join(root,path),'utf8'));
  try {
    const dependency = read(MANIFEST).dependencies[ENGINE];
    const packages = read(LOCK).packages;
    const locked = packages[ENGINE_MODULE];
    const installed = read(join(ENGINE_MODULE,MANIFEST));
    if (!dependency || !locked.integrity || installed.name !== ENGINE ||
        installed.version !== locked.version || dependency !== packages[''].dependencies[ENGINE] ||
        dependency !== locked.resolved) return null;
    return JSON.stringify([locked.version,locked.resolved,locked.integrity]);
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError || error instanceof TypeError) return null;
    throw error;
  }
}

// Vite 기본 감시에서 제외되는 node_modules도 설치 메타데이터만 별도로 감시한다.
export function engineCachePlugin() {
  return {
    name:'slime-engine-cache',
    apply:'serve',
    configureServer(server) {
      if (!server.httpServer) return;
      const root = server.config.root;
      const baseline = engineFingerprint(root);
      const paths = [MANIFEST,LOCK,join(ENGINE_MODULE,MANIFEST)].map(path=>join(root,path));
      let timer;
      let restarting = false;
      async function refresh() {
        if (restarting) return;
        try {
          const next = engineFingerprint(root);
          if (!next || next === baseline) return;
          restarting = true;
          server.config.logger.info('엔진 변경 감지 · Vite 의존성 캐시를 갱신합니다.');
          await server.restart(true);
        } catch (error) {
          restarting = false;
          server.config.logger.error('엔진 캐시 갱신 실패 · '+error.message);
        }
      }
      function schedule() {
        clearTimeout(timer);
        timer = setTimeout(refresh,SETTLE_MS);
      }
      for (const path of paths) watchFile(path,{interval:POLL_MS,persistent:false},schedule);
      server.httpServer?.once('close',()=>{
        clearTimeout(timer);
        for (const path of paths) unwatchFile(path,schedule);
      });
    },
  };
}
