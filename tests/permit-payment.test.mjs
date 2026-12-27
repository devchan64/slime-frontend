import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({stdin:{contents:"export * from './src/client/permitPayment';export * from './src/client/response'",resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'esm'});
const {suggestPermitPayment,permitBudget,canConfirmPermit,permitNotice,readApiResponse} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const stock = [{id:'moth-dust',unitValueP:2,quantity:2}];
const offer = (coins,cash,count) => permitBudget(5,coins,stock,true,cash,{'moth-dust':count});

test('현금 0P와 나방 인분 2개는 현금 5P 부족, 혼합 1P 부족이다',()=>{
  const cash = permitBudget(5,0,stock,false,'0',{});
  assert.equal(cash.heldValue,4);
  assert.equal(cash.shortage,5);
  assert.equal(cash.canPay,false);
  const mixed = offer(0,'0','2');
  assert.equal(mixed.selected,4);
  assert.equal(mixed.shortage,1);
  assert.equal(canConfirmPermit(mixed.canPay,1,1,59,false),false);
});

test('보유 가치는 선택한 수량과 구분하고 정확한 금액과 초과 납부를 허용한다',()=>{
  assert.equal(offer(1,'1','1').shortage,2);
  assert.equal(offer(1,'1','2').canPay,true);
  assert.equal(offer(2,'2','2').canPay,true);
  assert.deepEqual(offer(1,'1','2').payment,{cashP:1,materials:{'moth-dust':2}});
  assert.equal(permitBudget(5,6,stock,false,'0',{}).selected,5);
});

test('현금 초과와 보유량 초과 및 잘못된 수량은 차단한다',()=>{
  assert.equal(offer(0,'1','2').cashExceeded,true);
  assert.equal(offer(0,'1','2').canPay,false);
  for (const count of ['0','3','-1','1.5','','1e2']) assert.equal(offer(5,'5',count).canPay,false);
});

test('이전 응답은 단가를 추정하지 않고 서버 견적 검증을 유지한다',()=>{
  const legacy=permitBudget(5,0,[{id:'a',quantity:1}],true,'0',{a:'1'});
  assert.equal(legacy.selected,null);
  assert.equal(legacy.heldValue,null);
  assert.equal(canConfirmPermit(legacy.canPay,undefined,1,30,false),false);
});

test('만료 및 보유 상태 변경은 신규 결제만 차단한다',()=>{
  assert.equal(canConfirmPermit(true,1,1,30,false),true);
  assert.equal(canConfirmPermit(true,1,1,0,false),false);
  assert.equal(canConfirmPermit(true,1,2,30,false),false);
  assert.equal(canConfirmPermit(false,1,2,0,true),true);
});

test('서버 detail 형식 409 응답을 발급 사유별 안내 키로 변환한다',async()=>{
  for(const [code,key] of [['INSUFFICIENT_COINS','cashShort'],['INSUFFICIENT_ITEMS','stockChanged'],['INSUFFICIENT_PERMIT_VALUE','paymentShort'],['STATE_CHANGED','barterStateChanged']]){
    const response=new Response(JSON.stringify({code,detail:'거절'}),{status:409,headers:{'Content-Type':'application/json'}});
    await assert.rejects(readApiResponse(response),error=>permitNotice(error).key==='citizenship.'+key);
  }
});

test('부족분은 정확한 조합을 우선하고 불가피한 초과액은 최소화한다',()=>{
  const jelly = {id:'jelly',unitValueP:1,quantity:4};
  assert.deepEqual(suggestPermitPayment(5,2,[jelly]),{cash:2,materials:{jelly:'3'},excess:0});
  assert.deepEqual(suggestPermitPayment(5,2,stock),{cash:1,materials:{'moth-dust':'2'},excess:0});
  assert.deepEqual(suggestPermitPayment(5,0,[...stock,jelly])?.excess,0);
  assert.equal(suggestPermitPayment(5,0,[{...jelly,unitValueP:3}])?.excess,1);
  assert.equal(suggestPermitPayment(5,0,[jelly]),null);
  assert.equal(suggestPermitPayment(5,2,[{...jelly,unitValueP:undefined}]),null);
});
