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
