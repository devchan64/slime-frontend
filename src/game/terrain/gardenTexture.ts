import type Phaser from 'phaser';
import type {SurfacePosition} from '@slime/engine/surface';

const GARDEN_TILE = 'waterknot-garden';
const WIDTH = 256;
const HEIGHT = WIDTH / 2;
const leafColors = ['#46662c','#789436','#a7bd53','#c3ce68'];
const leafShadow = '#392816';
const rootShade = '#30481f';

function drawSeedling(ctx:CanvasRenderingContext2D,x:number,y:number,variant:number) {
  ctx.save();
  ctx.translate(x,y);
  const scale=1.48+variant*.1;
  ctx.scale(scale,scale);
  ctx.fillStyle=leafShadow;
  ctx.globalAlpha=.68;
  ctx.beginPath();
  ctx.ellipse(1,3,17,14,0,0,Math.PI*2);
  ctx.fill();
  ctx.globalAlpha=1;
  ctx.rotate(variant*.62);
  for(let i=0;i<5;i++){
    ctx.rotate(2*Math.PI/5);
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.bezierCurveTo(-8,-6,-6,-13,0,-17);
    ctx.bezierCurveTo(7,-13,8,-5,0,0);
    ctx.fillStyle=leafColors[(i+variant)%3];
    ctx.strokeStyle=rootShade;
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle=leafColors[3];
    ctx.beginPath();
    ctx.ellipse(0,-7,1.2,5,0,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

/** 원본의 세 이랑마다 두 포기를 심는다. 바닥과 작물은 한 장으로 투영해 따로 정렬되지 않는다. */
export function paintGarden(ctx:CanvasRenderingContext2D,soil:CanvasImageSource,rotation:number,variant:number) {
  ctx.save();
  ctx.translate(WIDTH/2,HEIGHT/2);
  ctx.transform(.5,.25,-.5,.25,0,0);
  ctx.rotate(rotation*Math.PI/2);
  ctx.translate(-WIDTH/2,-WIDTH/2);
  ctx.drawImage(soil,0,0,WIDTH,WIDTH);
  for(let ridge=0;ridge<3;ridge++){
    const pitch=WIDTH/3;
    const start=ridge*pitch;
    const light=ctx.createLinearGradient(start,0,start+pitch,0);
    light.addColorStop(0,'#31180998');
    light.addColorStop(.26,'#a65b2100');
    light.addColorStop(.48,'#ffcc7448');
    light.addColorStop(.78,'#a65b2100');
    light.addColorStop(1,'#31180998');
    ctx.fillStyle=light;
    ctx.fillRect(start,0,pitch,WIDTH);
    for(let row=0;row<2;row++){
      const phase=(variant+ridge+row*2)%4;
      drawSeedling(ctx,(ridge+.5)*WIDTH/3,(row+.5)*WIDTH/2+6*(phase-1.5),phase);
    }
  }
  ctx.restore();
}

/** 화면 회전과 파종 간격별로 재사용한다. 합성 실패 시 빈 텍스처를 남기지 않는다. */
export function gardenTexture(scene:Phaser.Scene,source:string,cell:SurfacePosition,rotation:number) {
  const variant=(cell.column+2*cell.row)%4;
  const key=[GARDEN_TILE,source,rotation,variant].join(':');
  if(scene.textures.exists(key))return key;
  if(!scene.textures.exists(source))throw new Error('텃밭 이랑 원본 누락');
  const soil=scene.textures.get(source).getSourceImage() as HTMLImageElement;
  const tile=scene.textures.createCanvas(key,WIDTH,HEIGHT);
  if(!tile)throw new Error('텃밭 타일 생성 실패');
  try{
    paintGarden(tile.context,soil,rotation,variant);
    tile.refresh();
    return key;
  }catch(error){
    scene.textures.remove(key);
    throw error;
  }
}
