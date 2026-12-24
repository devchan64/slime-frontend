import type {MainScene} from '../src/game/scenes/MainScene';

const source=Object.values(import.meta.glob<string>('../.tmp/2026-12-24_09-32-07/atlas-r2.png',
  {query:'?url',import:'default',eager:true}))[0];
export const antique={
  sheet:'review-tactical-r2',
  colors:{move:0x78a998,attack:0xca8257,physical:0xc37152,magic:0xad8caa,support:0x88acbc,area:0xad8caa},
  ally:0x91b1c1,enemy:0xc46046,trail:0xb5c6a0
};

const originalSource=Object.values(import.meta.glob<string>('../.tmp/2026-12-24_08-48-54/atlas-r1.png',
  {query:'?url',import:'default',eager:true}))[0];
export const originalSheet='review-tactical-r1';

export async function prepareCandidate(scene:MainScene,original=false){
  const sheet=original?originalSheet:antique.sheet;
  const url=original?originalSource:source;
  if(!url)return false;
  if(scene.textures.exists(sheet))return true;
  const image=new Image();
  image.src=url;
  await image.decode();
  if(!scene.sys.isActive())return false;
  // 원화의 실제 중심에 맞춰 프레임을 등록한다.
  const canvas=document.createElement('canvas');
  const size=112;
  canvas.width=size*4;
  canvas.height=size*3;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingQuality='high';
  for(let i=0;i<12;i++){
    const row=Math.floor(i/4),col=i%4;
    if(original){
      const rows=[0,360,704,1040];
      ctx.drawImage(image,col*362,rows[row],362,rows[row+1]-rows[row],col*size,row*size,size,size);
      continue;
    }
    const x=[204,552,892,1245][col],y=[204,552,901][row];
    const width=[324,340,332][row];
    ctx.drawImage(image,x-width/2,y-width/2,width,width,col*size,row*size,size,size);
  }
  const texture=scene.textures.addCanvas(sheet,canvas);
  if(!texture)return false;
  for(let i=0;i<12;i++)texture.add(i,0,i%4*size,Math.floor(i/4)*size,size,size);
  return true;
}
