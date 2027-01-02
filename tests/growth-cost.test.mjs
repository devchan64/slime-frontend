import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['src/ui/growthCost.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {balanceAfterGrowth, growthCost, readPlayerGrowthCost, growthShortfall}=await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
test('능력치와 지식 비용은 각 분류의 상승 횟수만 반영한다',()=>{
 const attributes={body:3,intellect:2};
 const skills={literacy:1,speaking:0};
 const baselines={literacy:0,speaking:0};
 assert.equal(growthCost('attributes',attributes,skills,baselines).cost,4);
 assert.equal(growthCost('skills',attributes,skills,baselines,'literacy').cost,2);
 assert.equal(growthCost('skills',{body:100},skills,baselines,'literacy').cost,2);
 assert.equal(growthCost('attributes',attributes,{literacy:100}).cost,4);
});
test('신규 레벨 0과 기존 레벨 1 지급 기준을 보존한다',()=>{
 assert.equal(growthCost('skills',{body:1},{literacy:0},{literacy:0},'literacy').cost,1);
 assert.equal(growthCost('skills',{body:1},{literacy:1},{literacy:0},'literacy').cost,2);
 assert.equal(growthCost('skills',{body:1},{literacy:1},{},'literacy').cost,1);
 assert.throws(()=>growthCost('skills',{body:1},{literacy:-1},{literacy:0},'literacy'));
 assert.throws(()=>growthCost('attributes',{body:0},{}));
 assert.equal(growthCost('attributes',{body:1025},{}).label,'262656');
});

test('지식마다 성장 비용을 독립 계산한다',()=>{
 const skills={literacy:8,speaking:1};
 assert.equal(growthCost('skills',{body:1},skills,{},'literacy').cost,16);
 assert.equal(growthCost('skills',{body:1},skills,{},'speaking').cost,1);
 assert.throws(()=>growthCost('skills',{body:1},skills));
});

test('20단계와 이후에도 완만하게 비용이 증가한다',()=>{
 const expected=[1,2,3,4,6,9,12,16,20,25,30,36,42,49,56,64,72,81,90,100,110,121,132,144];
 expected.forEach((cost,count)=>{assert.equal(growthCost('attributes',{body:count+1},{}).cost,cost);assert.equal(growthCost('skills',{body:1},{literacy:count},{literacy:0},'literacy').cost,cost);});
});

test('스토리 주인공의 시작 레벨은 성장 비용에서 제외한다',()=>{
 assert.equal(growthCost('attributes',{body:4},{}, {}, undefined, {body:4}).cost,1);
 assert.equal(growthCost('skills',{body:4},{literacy:3},{literacy:3},'literacy').cost,1);
});

test('서버가 제공한 성장 비용의 표시 정밀도를 유지하고 불완전한 응답을 거부한다', () => {
  const currentPlayerState = {
    attributes: { body: 10 }, skills: { literacy: 10 },
    growthQuotes: { attributes: { count: 9, cost: '10' }, skills: { literacy: { count: 8, cost: '9007199254740993' } } },
  };
  assert.deepEqual(readPlayerGrowthCost(currentPlayerState), { count: 9, cost: 10, label: '10' });
  assert.equal(readPlayerGrowthCost(currentPlayerState, 'literacy').label, '9007199254740993');
  assert.throws(() => readPlayerGrowthCost(currentPlayerState, 'missing'));
  currentPlayerState.growthQuotes.attributes.cost = '0';
  assert.throws(() => readPlayerGrowthCost(currentPlayerState));
});

test('성장에 더 필요한 포인트와 조회 불가를 구분하고 큰 비용의 정밀도를 유지한다', () => {
  assert.equal(growthShortfall('42', 24), 18n);
  assert.equal(growthShortfall('4', 0), 4n);
  assert.equal(growthShortfall('42', 42), 0n);
  assert.equal(growthShortfall('42', 50), 0n);
  assert.equal(growthShortfall('42', undefined), undefined);
  assert.equal(growthShortfall('9007199254740993', 1), 9007199254740992n);
});

test('성장 후 잔액은 투자 가능한 서버 견적에만 표시한다', () => {
  assert.equal(balanceAfterGrowth('1', 6), '5');
  assert.equal(balanceAfterGrowth('3', 3), '0');
  assert.equal(balanceAfterGrowth('2', 1), undefined);
  assert.equal(balanceAfterGrowth('1', undefined), undefined);
  assert.equal(balanceAfterGrowth('9007199254740993', 3), undefined);
});
