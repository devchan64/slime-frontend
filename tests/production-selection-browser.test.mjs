import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir,readdir,appendFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve} from 'node:path';
const CURRENT_BROWSER_PATH=process.env.CHROME_BIN || '/usr/bin/google-chrome';
const CURRENT_RUN_TIMESTAMP=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date()).replace(' ','_').replaceAll(':','-');
const CURRENT_OUTPUT_ROOT=resolve('.tmp/test/production-selection-browser',CURRENT_RUN_TIMESTAMP);

test('Chrome에서 혼합 등급 수량·견적·재시도 보존을 확인한다',async()=>{
 await mkdir(CURRENT_OUTPUT_ROOT,{recursive:true});
 const currentHeartbeatTimer=setInterval(()=>console.log(`${new Date().toISOString()}/test/production-selection-browser ${CURRENT_OUTPUT_ROOT}`),5000);
 try {
  const currentLocaleSources={};
  for(const currentLocaleName of ['ko','en'])for(const currentFileName of await readdir(`src/i18n/locales/${currentLocaleName}`))currentLocaleSources[`./locales/${currentLocaleName}/${currentFileName}`]=await readFile(`src/i18n/locales/${currentLocaleName}/${currentFileName}`,'utf8');
  await build({entryPoints:['tests/fixtures/production-selection-browser.tsx'],bundle:true,platform:'browser',format:'iife',define:{'import.meta.url':JSON.stringify(new URL('../src/ui/BagItemIcon.tsx',import.meta.url).href)},jsx:'automatic',jsxImportSource:'preact',outfile:`${CURRENT_OUTPUT_ROOT}/test.js`,plugins:[{
   name:'real-parcel-locales',setup(currentBuildContext){currentBuildContext.onLoad({filter:/\/i18n\/index\.ts$/},async({path:currentModulePath})=>({contents:(await readFile(currentModulePath,'utf8')).replace("import.meta.glob('./locales/*/*.yaml', { query: '?raw', import: 'default', eager: true })",JSON.stringify(currentLocaleSources)),loader:'ts'}));}
  }]});
  // 토큰만 먼저 펼치면 뒤의 공용 @import가 무시되므로 상대 경로의 스타일을 함께 묶는다.
  const styleEntry = 'src/styles.css';
  const {outputFiles} = await build({entryPoints:[styleEntry],bundle:true,write:false,external:['*.webp','*.png']});
  const currentStylesText = outputFiles[0].text;
  await writeFile(`${CURRENT_OUTPUT_ROOT}/style.css`,currentStylesText);
  await writeFile(`${CURRENT_OUTPUT_ROOT}/index.html`,'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="test.css"></head><body><div id="root"></div><script src="test.js"></script></body></html>');
  for(const currentLocaleName of ['ko','en']){
   const {stdout:currentBrowserDom,stderr:currentBrowserLog}=await promisify(execFile)(CURRENT_BROWSER_PATH,[
    '--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run',
    `--user-data-dir=${CURRENT_OUTPUT_ROOT}/profile-${currentLocaleName}`,'--window-size=390,844','--dump-dom','--virtual-time-budget=18000',
    `--screenshot=${CURRENT_OUTPUT_ROOT}/${currentLocaleName}.png`,`file://${CURRENT_OUTPUT_ROOT}/index.html#${currentLocaleName}`
   ],{encoding:'utf8',timeout:30000,maxBuffer:4*1024*1024});
   await writeFile(`${CURRENT_OUTPUT_ROOT}/${currentLocaleName}.html`,currentBrowserDom);
   await writeFile(`${CURRENT_OUTPUT_ROOT}/${currentLocaleName}.log`,currentBrowserLog);
   const currentResultText=currentBrowserDom.match(/data-result="([^"]*)"/)?.[1];
   assert.ok(currentResultText,'브라우저 검증 결과가 없습니다.');
   const currentResultRecord=JSON.parse(currentResultText.replaceAll('&quot;','"').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>'));
   await appendFile(`${CURRENT_OUTPUT_ROOT}/result.log`,JSON.stringify({locale:currentLocaleName,...currentResultRecord})+'\n');
   assert.equal(currentResultRecord.status,'PASS',JSON.stringify(currentResultRecord));
   console.log(`${currentLocaleName}: ${currentResultRecord.assertions.length}개 브라우저 검사 통과`);
  }
 }finally {clearInterval(currentHeartbeatTimer);console.log(`브라우저 기록: ${CURRENT_OUTPUT_ROOT}`);}
});
