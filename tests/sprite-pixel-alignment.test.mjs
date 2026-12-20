import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles:currentBuildFiles}=await build({stdin:{contents:"export * from './src/game/animation/spritePixelAlignment';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {alignSpriteVertices}=await import(`data:text/javascript;base64,${Buffer.from(currentBuildFiles[0].text).toString('base64')}`);

test('반전된 프레임도 화면 픽셀에 맞추고 크기와 UV를 유지한다',()=>{
 for(const currentFacingSign of [-1,1]){
  const currentLeftEdge=641.419, currentRightEdge=currentLeftEdge+133.029;
  const [firstVertexX,lastVertexX]=currentFacingSign===1?[currentLeftEdge,currentRightEdge]:[currentRightEdge,currentLeftEdge];
  const currentSpriteQuad=[null,firstVertexX,394.573,firstVertexX,650.573,lastVertexX,650.573,lastVertexX,394.573,0.1,0.2,0.3,0.4];
  alignSpriteVertices(currentSpriteQuad);
  assert.equal(Math.min(currentSpriteQuad[1],currentSpriteQuad[5]),641);
  assert.equal(currentSpriteQuad[2],395);
  assert.ok(Math.abs(Math.abs(currentSpriteQuad[5]-currentSpriteQuad[1])-133.029)<1e-6);
  assert.deepEqual(currentSpriteQuad.slice(9),[0.1,0.2,0.3,0.4]);
 }
});
