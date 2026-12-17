import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBillboardShadowPolygon,buildBuildingShadowLayers,drawBillboardContactShadow} from './field-renderer.mjs';

const center={x:120,y:80};
const base=buildBillboardShadowPolygon(4,4,center,{tileWidth:80,tileHeight:40,shadowShape:'rectangle',shadowScaleX:4.52,shadowScaleY:4.64});
const radius=(layer,key)=>Math.max(...layer.points.map(p=>p[key]-center[key]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6);
test('곡물창고의 기본 접지 영역과 누적 농도',()=>{
 const layers=buildBuildingShadowLayers(base,center,{});
 near(radius(layers.at(-1),'x'),183.2*.88);
 near(radius(layers.at(-1),'y'),91.6*.88);
 near(layers.reduce((a,l)=>a+(1-a)*l.alpha,0),.30);
 assert.ok(radius(layers[0],'x')>182);
});
test('한 축만 확장하고 타일 크기에 비례한다',()=>{
 const layer=buildBuildingShadowLayers(base,center,{shadowGradientStart:1,shadowLengthX:0,shadowLengthY:12},40,20)[0];
 near(radius(layer,'x'),183.2);
 assert.ok(radius(layer,'y')>97 && radius(layer,'y')<=97.6);
});
test('0 길이의 단색과 농도 0도 유지한다',()=>{
 const layers=buildBuildingShadowLayers(base,center,{shadowLengthX:0,shadowLengthY:0,shadowOpacity:0});
 assert.equal(layers.length,1);
 assert.equal(layers[0].alpha,0);
});
test('게임에서는 건물만 그라데이션을 사용한다',()=>{
 const alphas=[];
 const graphic={setDepth(){return this},fillStyle(_,a){alphas.push(a)},fillPoints(){}};
 const render=kind=>drawBillboardContactShadow({add:{graphics:()=>graphic}},{kind,shadowShape:'rectangle',tileAnchor:'center',position:{column:0,row:0}},center,10);
 render('billboard');
 assert.deepEqual(alphas,[.14,.20,.26]);
 alphas.length=0;
 render('ward-tower');
 assert.ok(alphas.length>3);
 near(alphas.reduce((a,v)=>a+(1-a)*v,0),.30);
});
