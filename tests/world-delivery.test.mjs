import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

test('납품 요청은 확인한 날짜와 시즌, 품목과 품질을 고정한다', async ()=>{
  const result = await build({entryPoints:['src/ui/WorldDelivery.tsx'],bundle:true,write:false,
    platform:'node',format:'esm',jsx:'automatic',jsxImportSource:'preact',plugins:[{name:'ui',setup(builder){
      builder.onResolve({filter:/^\.\.\/i18n$|^\.\/ConfirmationButton$/},args=>({path:args.path,namespace:'stub'}));
      builder.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const useTranslation=()=>({locale:"ko",t:translationKey=>translationKey}), ConfirmationButton=()=>null;'}));
    }}]});
  const {deliveryOrder,WorldDelivery} = await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const board = {worldId:'a',worldSeasonId:'2026-1',day:'2026-12-30'};
  const order = deliveryOrder(board,'moss-shell','normal');
  board.day = '2026-12-31';
  assert.deepEqual(order,{worldId:'a',worldSeasonId:'2026-1',day:'2026-12-30',materialId:'moss-shell',preservation:'normal'});
  assert.equal(WorldDelivery({board:{active:false}}),null);

  const sentDeliveryOrders = [];
  const availableDeliveryBoard = {...board,active:true,opened:true,costs:{normal:2,intact:1},
    choices:[{materialId:'moss-shell',nameTranslations:{ko:'껍질'},available:{normal:3,intact:1}}]};
  function collectConfirmationButtons(currentViewNode) {
    if (Array.isArray(currentViewNode)) return currentViewNode.flatMap(collectConfirmationButtons);
    if (!currentViewNode?.props) return [];
    return currentViewNode.props.onConfirm ? [currentViewNode] : collectConfirmationButtons(currentViewNode.props.children);
  }
  function renderDeliveryButtons(currentBoardChanges={}) {
    return collectConfirmationButtons(WorldDelivery({board:{...availableDeliveryBoard,...currentBoardChanges},
      command:(deliveryRequestPath,deliveryRequestBody)=>sentDeliveryOrders.push([deliveryRequestPath,deliveryRequestBody])}));
  }
  const blockedDeliveryView = WorldDelivery({board:availableDeliveryBoard,disabled:true,blockReason:'guild.deliveryCitizen'});
  assert.match(JSON.stringify(blockedDeliveryView),/guild.deliveryCitizen/);
  assert.ok(collectConfirmationButtons(blockedDeliveryView).every(button=>button.props.disabled));
  const [intactDeliveryButton,normalDeliveryButton] = renderDeliveryButtons();
  assert.notEqual(intactDeliveryButton.key,normalDeliveryButton.key);
  assert.equal(renderDeliveryButtons()[1].key,normalDeliveryButton.key);
  for (const currentBoardChanges of [{day:'2027-01-01'},{worldId:'b'},{worldSeasonId:'2027-1'},
    {costs:{normal:3,intact:1}}]) {
    assert.notEqual(renderDeliveryButtons(currentBoardChanges)[1].key,normalDeliveryButton.key);
  }
  availableDeliveryBoard.choices[0].available.normal=1;
  const updatedDeliveryButtons=renderDeliveryButtons();
  assert.notEqual(updatedDeliveryButtons[1].key,normalDeliveryButton.key);
  assert.equal(updatedDeliveryButtons[1].props.disabled,true);
  assert.equal(updatedDeliveryButtons[0].key,intactDeliveryButton.key);
  assert.deepEqual(sentDeliveryOrders,[]);
  intactDeliveryButton.props.onConfirm();
  assert.deepEqual(sentDeliveryOrders,[['/v1/world/deliveries/submit',{...board,materialId:'moss-shell',preservation:'intact'}]]);
});
