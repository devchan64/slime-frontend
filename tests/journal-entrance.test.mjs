import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const bundle = await build({
  entryPoints:['src/ui/JournalEntranceButton.tsx'], bundle:true, write:false,
  platform:'node', format:'esm', jsx:'automatic', jsxImportSource:'preact',
  plugins:[{name:'translations',setup(builder) {
    builder.onResolve({filter:/^\.\.\/i18n$/}, () => ({path:'i18n',namespace:'stub'}));
    builder.onLoad({filter:/.*/,namespace:'stub'}, () => ({
      contents:'export const useTranslation=()=>({locale:"ko",t:(key,values)=>values?key+" "+values.name:key});',
    }));
  }}],
});
const {JournalEntranceButton} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const entrance = {column:17,row:12};
const shop = {name:'서점',facilityKind:'bookshop',facilityId:'shop',entrance,npcs:[{id:'reader'}]};
const map = {id:'town',safeTown:true,columns:32,rows:32,buildings:[shop]};
const receiver = {cityId:'town',facilityId:'shop',id:'reader'};

test('일반·기간 의뢰의 입구 버튼은 직접 선택할 때만 좌표를 넘긴다', () => {
  for (const npc of [receiver,{cityId:'town',facilityId:'shop',npcId:'reader'}]) {
    const selected = [];
    const props = {map,receiver:npc,preview:point=>selected.push(point)};
    assert.equal(JournalEntranceButton({...props,disabled:true}).props.disabled,true);
    const button = JournalEntranceButton(props);
    assert.equal(button.props.children,'city.showFacilityEntrance 서점');
    for (const position of [{column:16,row:12},{column:17,row:11}]) {
      assert.equal(JournalEntranceButton({...props,position}).props.children,'city.showFacilityEntrance 서점');
    }
    const here=JournalEntranceButton({...props,position:{...entrance}});
    assert.equal(here.props.children,'city.viewCurrentFacility 서점');
    assert.deepEqual(selected,[]);
    button.props.onClick();
    assert.deepEqual(selected,[entrance]);
    here.props.onClick();
    assert.deepEqual(selected,[entrance,entrance]);
  }
});

test('다른 도시·시설, 중복 배치, 지도 밖, 필드 선택 불가 상태에는 입구를 제시하지 않는다', () => {
  const props = {map,receiver,preview:()=>assert.fail()};
  for (const change of [
    {map:{...map,id:'other'}},{map:{...map,safeTown:false}},
    {receiver:{...receiver,facilityId:'other'}},{receiver:{...receiver,id:'other'}},
    {map:{...map,buildings:[shop,shop]}},{map:{...map,columns:17}},{preview:undefined},
  ]) assert.equal(JournalEntranceButton({...props,...change}),null);
});

test('납품처 입구를 확정하면 현지 안내만 표시하고 그 외에는 도시 보기를 유지한다',()=>{
  for (const npc of [receiver,{cityId:'town',facilityId:'shop',npcId:'reader'}]) {
    const selected=[];
    const props={map,receiver:npc,preview:point=>selected.push(point),onShowDestinationCity:id=>selected.push(id)};
    const local=JournalEntranceButton(props);
    assert.equal(local.props.children,'city.showFacilityEntrance 서점');
    local.props.onClick();
    assert.deepEqual(selected,[entrance]);
    for(const change of [{map:{...map,id:'other'}},{map:{...map,buildings:[shop,shop]}},{preview:undefined}]){
      const fallback=JournalEntranceButton({...props,...change});
      assert.equal(fallback.props.children,'journal.showDestination');
      assert.equal(JournalEntranceButton({...props,...change,disabled:true}).props.disabled,true);
      fallback.props.onClick({currentTarget:{}});
    }
    assert.deepEqual(selected,[entrance,'town','town','town']);
  }
});

test('같은 전달 도시라도 지도를 연 의뢰의 버튼을 전달한다',()=>{
  const triggers=[];
  for (const id of ['first','second']) {
    const button=JournalEntranceButton({receiver:{...receiver,id},disabled:false,
      onShowDestinationCity:(city,trigger)=>triggers.push([city,trigger])});
    button.props.onClick({currentTarget:{id},target:{}});
  }
  assert.deepEqual(triggers,[['town',{id:'first'}],['town',{id:'second'}]]);
});
