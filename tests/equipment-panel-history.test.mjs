import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle = await build({
  stdin:{contents:"export {EquipmentPanel} from './src/ui/EquipmentPanel';export {begin} from 'preact/hooks';", resolveDir:process.cwd()},
  bundle:true,write:false,format:'esm',platform:'node',
  jsx:'automatic',jsxImportSource:'preact',loader:{'.css':'empty'},
  plugins:[{name:'equipment-panel-hooks',setup(context){
    context.onResolve({filter:/^preact\/hooks$|^\.\.\/i18n$/},args=>({path:args.path,namespace:'mock'}));
    context.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
      export const useTranslation=()=>({t:key=>key,locale:'ko'});
      export const useEffect=()=>{};
      export const useRef=current=>({current});
      let index=0;
      const state=new Map();
      export function begin(page){index=0;state.set(1,page)}
      export function useState(value){
        const key=index++;
        if(!state.has(key))state.set(key,value);
        return [state.get(key),next=>state.set(key,next)];
      }
    `}));
  }}],
  outfile:'panel.js',
});
const {EquipmentPanel,begin}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('주무기를 다시 누르면 이력을 유지하고 방어구로 전환하면 이력을 닫는다',()=>{
  const item={instanceId:'sword',slot:'main_hand',currentDurability:0,statBonus:{attackFlat:0,defenseFlat:0}};
  const page={items:[item],slots:{}};
  function render(){
    begin(page);
    const nodes=[];
    function visit(node){
      if(!node?.props)return;
      nodes.push(node);
      for(const child of [node.props.children].flat(Infinity))visit(child);
    }
    visit(EquipmentPanel({gameSessionClient:{}}));
    return nodes;
  }
  const slots=()=>render().filter(node=>node.type==='button' && 'aria-pressed' in node.props);
  const history=()=>render().find(node=>node.props.equipmentInstanceIdentifier==='sword');
  render().find(node=>node.props.children==='equipment.history').props.onClick();
  slots()[0].props.onClick();
  assert.ok(history());
  slots()[1].props.onClick();
  assert.equal(history(),undefined);
  slots()[0].props.onClick();
  assert.equal(history(),undefined);
});

test('장착할 수 없는 장비에는 교체 차이와 장착 후 AP를 예고하지 않는다',()=>{
  const item={instanceId:'sword',slot:'main_hand',statBonus:{attackFlat:3,defenseFlat:0}};
  for(const [currentDurability,reserved,canEquip] of [[0,false,false],[5,true,false],[5,false,true]]){
    begin({items:[{...item,currentDurability,reserved}],slots:{},equipActionPoints:{sword:{effectiveMaxAp:18}}});
    const labels=[];
    function visit(node){
      if(typeof node==='string') labels.push(node);
      if(node?.props) for(const child of [node.props.children].flat(Infinity)) visit(child);
    }
    visit(EquipmentPanel({gameSessionClient:{}}));
    assert.equal(labels.includes('equipment.comparison'),canEquip);
    assert.equal(labels.includes('equipment.equipAp'),canEquip);
  }
});

test('현지 공방이 하나이고 수리할 장비가 있을 때만 지도 선택을 제공한다',()=>{
  const entrance={column:12,row:27};
  const facility={facilityId:'smith',facilityKind:'workshop',entrance};
  const map={safeTown:true,columns:32,rows:32,buildings:[facility]};
  const item={instanceId:'sword',slot:'main_hand',currentDurability:0,maxDurability:30,statBonus:{attackFlat:0,defenseFlat:0}};
  const selected=[];
  function shortcut(change={},area=map){
    begin({items:[{...item,...change}],slots:{}});
    const panel=EquipmentPanel({gameSessionClient:{state:{map:area,me:{id:'player'},location:{id:'town'}}},previewWorkshop:point=>selected.push(point)});
    const nodes=[];
    function visit(node){
      if(!node?.props)return;
      nodes.push(node);
      for(const child of [node.props.children].flat(Infinity))visit(child);
    }
    visit(panel);
    return nodes.find(node=>node.props.children==='city.showFacilityEntrance');
  }
  for(const change of [{reserved:true},{maxDurability:1},{currentDurability:30},{equippedSlot:'main_hand'}])
    assert.equal(shortcut(change),undefined);
  for(const change of [{safeTown:false},{rows:27},{buildings:[]},{buildings:[facility,facility]}])
    assert.equal(shortcut({},{...map,...change}),undefined);
  assert.deepEqual(selected,[]);
  shortcut().props.onClick();
  assert.deepEqual(selected,[entrance]);
});

test('성장 전 장비 페이지는 숨기고 새 버전의 최대 AP를 표시한다',()=>{
  function overview(version,maximum){
    begin({items:[],slots:{},playerVersion:version,actionPoints:{effectiveMaxAp:maximum}});
    const nodes=[];
    function visit(node){
      if(!node?.props)return;
      if(node.type==='strong') nodes.push(node.props.children);
      for(const child of [node.props.children].flat(Infinity))visit(child);
    }
    visit(EquipmentPanel({gameSessionClient:{},playerStateVersion:3}));
    return nodes;
  }
  assert.ok(!overview(2,8).includes(8));
  assert.ok(overview(3,9).includes(9));
});
