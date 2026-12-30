import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const currentModuleBuild = await build({entryPoints:['src/ui/TravelerPermitList.tsx'],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',jsxImportSource:'preact',plugins:[{
  name:'permit-translations',setup(currentBuildContext) {
    currentBuildContext.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'translations',namespace:'permit-test'}));
    currentBuildContext.onLoad({filter:/.*/,namespace:'permit-test'},()=>({loader:'js',contents:"export const useTranslation=()=>({t:(key,values)=>values?.count != null ? key+'/'+values.count : key,locale:'ko'});"}));
  }
}]});
const {TravelerPermitList} = await import(`data:text/javascript;base64,${Buffer.from(currentModuleBuild.outputFiles[0].text).toString('base64')}`);
function collectPermitTreeNodes(currentTreeNode) {
  if (!currentTreeNode || typeof currentTreeNode !== 'object') return [currentTreeNode];
  return [currentTreeNode,...[currentTreeNode.props?.children].flat(Infinity).flatMap(collectPermitTreeNodes)];
}
test('정보 미제공과 증서 없음은 서로 다른 안내를 표시한다',()=>{
  for (const [currentPermitSummary,currentExpectedMessage] of [[undefined,'citizenship.permitUnavailable'],[{records:[]},'citizenship.permitEmpty']]) {
    const currentTreeNodes = collectPermitTreeNodes(TravelerPermitList({currentPermitSummary,currentNickname:'검수자'}));
    assert.ok(currentTreeNodes.includes(currentExpectedMessage));
    assert.ok(!currentTreeNodes.some(node=>String(node).startsWith('citizenship.validCount/')));
  }
});
test('같은 도시의 개별 증서를 합치지 않고 유효·만료와 기간을 표시하며 사용 버튼을 만들지 않는다',()=>{
  const currentPermitSummary = {records:['VALID','EXPIRED'].map((currentPermitStatus,currentRecordIndex)=>({
    instanceId:`permit-${currentRecordIndex}`,itemId:'city-traveler-permit',playerId:'owner',cityId:'iseulon',cityName:'이슬온',
    issuerId:'guard',issuedAt:100,expiresAt:604900,status:currentPermitStatus,quantity:1,weightG:null,nameTranslations:{ko:'여행자증명서',en:'Traveler Certificate'}
  }))};
  const currentTreeNodes = collectPermitTreeNodes(TravelerPermitList({currentPermitSummary,currentNickname:'검수자'}));
  assert.equal(currentTreeNodes.filter(currentTreeNode=>currentTreeNode?.type==='li').length,2);
  const summaries = currentTreeNodes.filter(node=>node?.type==='summary').map(collectPermitTreeNodes);
  assert.equal(summaries.length,2);
  for (const summary of summaries) {
    assert.ok(summary.includes('이슬온') && summary.includes('citizenship.expires'));
    assert.ok(!summary.includes('검수자'));
  }
  assert.ok(summaries[0].includes('citizenship.valid'));
  assert.ok(summaries[1].includes('citizenship.expired'));
  for (const currentExpectedMessage of ['citizenship.valid','citizenship.expired','citizenship.permitIssued','citizenship.expires','검수자']) assert.ok(currentTreeNodes.includes(currentExpectedMessage));
  assert.equal(currentTreeNodes.filter(currentTreeNode=>currentTreeNode?.type==='button').length,0);
});

test('발급처는 실제 명칭을 한 번만 표시하고 이전 응답은 도시명을 사용한다',()=>{
  for (const issuerName of ['동문 경비센터',undefined]) {
    const record={instanceId:'pass',cityName:'시험 도시',issuerName,status:'VALID',
      nameTranslations:{ko:'여행자증명서'},issuedAt:100,expiresAt:604900};
    const nodes=collectPermitTreeNodes(TravelerPermitList({currentPermitSummary:{records:[record]},currentNickname:'방문자'}));
    assert.equal(nodes.filter(node=>node==='citizenship.permitIssuer').length,1);
    assert.ok(nodes.includes(issuerName ?? '시험 도시'));
  }
});

test('기존 증명서와 발급처 이름 추가 응답을 허용하고 비정상 필드는 거절한다',async()=>{
  const built=await build({entryPoints:['src/client/travelerPermits.ts'],bundle:true,write:false,format:'esm'});
  const {validateTravelerPermitSummary}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
  const record={instanceId:'pass',itemId:'city-traveler-permit',playerId:'owner',cityId:'town',cityName:'시험 도시',
    issuerId:'gate',issuedAt:100,expiresAt:604900,status:'VALID',quantity:1,weightG:null,nameTranslations:{ko:'증서',en:'Permit'}};
  const validate=extra=>validateTravelerPermitSummary({records:[{...record,...extra}]},200,'owner');
  assert.equal(validate({}).records.length,1);
  assert.equal(validate({issuerName:'동문 경비센터'}).records[0].issuerName,'동문 경비센터');
  for (const extra of [{issuerName:' '},{issuerName:4},{issuerName:null},{unknown:1}]) assert.throws(()=>validate(extra));
});

test('증서의 서버 판정과 원본 순서를 보존하고 유효한 증서를 먼저 보여준다',()=>{
  const records=['EXPIRED','VALID','PENDING','VALID'].map((status,index)=>({
    instanceId:String(index),cityName:'도시'+index,status,issuedAt:100,expiresAt:604900,
    nameTranslations:{ko:'증명서'},
  }));
  const nodes=collectPermitTreeNodes(TravelerPermitList({currentPermitSummary:{records},currentNickname:'검수자'}));
  assert.ok(nodes.includes('citizenship.validCount/2'));
  assert.deepEqual(nodes.filter(node=>node?.type==='li').map(node=>node.key),['1','3','2','0']);
  assert.deepEqual(records.map(record=>record.instanceId),['0','1','2','3']);
  assert.deepEqual(nodes.filter(node=>node?.type==='span').map(node=>node.props.class),[
    'citizenship-status is-valid','citizenship-status is-valid','citizenship-status is-pending','citizenship-status is-expired',
  ]);
});

test('효력 시작 전에는 발급 시각을 유효 시작으로 먼저 표시하고 만료 시각도 유지한다',()=>{
  const record={instanceId:'pass',cityName:'시험 도시',issuedAt:100,expiresAt:604900,nameTranslations:{ko:'증명서'}};
  for(const status of ['PENDING','VALID','EXPIRED']){
    const nodes=collectPermitTreeNodes(TravelerPermitList({currentPermitSummary:{records:[{...record,status}]},currentNickname:'검수자'}));
    const summary=collectPermitTreeNodes(nodes.find(node=>node?.type==='summary'));
    const dates=summary.filter(node=>node?.type==='time').map(node=>node.props.dateTime);
    assert.equal(summary.includes('citizenship.starts'),status==='PENDING');
    assert.ok(summary.includes('citizenship.expires'));
    assert.deepEqual(dates,(status==='PENDING'?[100,604900]:[604900]).map(seconds=>new Date(seconds*1000).toISOString()));
  }
});
