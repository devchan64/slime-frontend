import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

test('납품 요청은 확인한 날짜와 시즌, 품목과 품질을 고정한다', async ()=>{
  const result = await build({entryPoints:['src/ui/WorldDelivery.tsx'],bundle:true,write:false,
    platform:'node',format:'esm',plugins:[{name:'ui',setup(builder){
      builder.onResolve({filter:/^\.\.\/i18n$|^\.\/ConfirmationButton$/},args=>({path:args.path,namespace:'stub'}));
      builder.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const useTranslation=()=>({}), ConfirmationButton=()=>null;'}));
    }}]});
  const {deliveryOrder,WorldDelivery} = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const board = {worldId:'a',worldSeasonId:'2026-1',day:'2026-12-30'};
  const order = deliveryOrder(board,'moss-shell','normal');
  board.day = '2026-12-31';
  assert.deepEqual(order,{worldId:'a',worldSeasonId:'2026-1',day:'2026-12-30',materialId:'moss-shell',preservation:'normal'});
  assert.equal(WorldDelivery({board:{active:false}}),null);
});
