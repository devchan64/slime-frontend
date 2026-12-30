import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile('src/ui/App.tsx','utf8');
const app = ts.createSourceFile('App.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const nearbyButtons = [];
function collectNearbyButtons(node) {
  if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'button' &&
      node.openingElement.attributes.properties.some(attribute =>
        attribute.name?.getText() === 'onClick' && attribute.getText().includes('WORLD_DRAWER_ID.nearby'))) {
    nearbyButtons.push(node.getText());
  }
  ts.forEachChild(node,collectNearbyButtons);
}
collectNearbyButtons(app);
assert.equal(nearbyButtons.length,1);
const [button] = nearbyButtons;
const {code} = await transform('const view = '+button, {loader:'tsx',jsxFactory:'render'});

test('주변과 조우 버튼은 맵 준비가 끝나야 키보드로 열 수 있다',()=>{
  for (const reservation of [false,true]) {
    for (const loading of [true,false]) {
      const props = vm.runInNewContext(code+'\nview', {
        state:{reservation}, loading, battleReport:null, FieldDockIcon:()=>null,
        render:(_,props)=>props, t:key=>key,
      });
      assert.equal(Boolean(props.disabled),loading);
      assert.equal(props['aria-haspopup'],'dialog');
    }
  }
});
