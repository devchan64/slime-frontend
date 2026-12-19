export type StoryPicture = {asset:string;actor:string;alt:string};
export type StoryFieldActor = import("./story-actors").StoryActorPose & {cell:[number,number];to?:[number,number];progress?:number};
export function resolveStoryCast(stage:{anchors:Record<string,[number,number]>;cast:Record<string,{anchor:string;direction:string}>},
  field:{check:(cell:number[])=>void}):StoryFieldActor[];
export function duration(step: {durationMs?:number;children?:{durationMs?:number}[]}): number;
export function playDirection<T>(sample:(time:number)=>T, options:{
  elapsed?:number;length:number;rate?:number;
  draw:(state:T,time:number)=>void;done:()=>void;
  audio?:(music:string|null,sounds:string[])=>void;
}):()=>void;
export function prepareDirection(
  document:{steps:unknown[];stage:unknown;cursor:string;view:unknown},
  history:{step:string;event:string;value?:string}[],
  field:{check:(cell:number[],from?:number[])=>void}
):(ms:number)=>{actors:StoryFieldActor[];caption:string;pictures:StoryPicture[];camera:unknown;fade:number;music:string|null;sounds:string[]};

export type ActorRoute = {kind?:'dialogue';actor:string;step:string;origin:[number,number];cells:[number,number][]};
export type FieldDirection = {
  started:number;slot:number;length:number;skippable:boolean;transientActors:StoryFieldActor[];
  pause(time:number):void;resume(time:number):void;skip():void;
  sounds(frame:{offset:number;sounds:string[]}):string[];
  sample(time:number,includeEndpoint?:boolean):null|{
    actors:StoryFieldActor[];caption:string;pictures:StoryPicture[];offset:number;fade:number;music:string|null;sounds:string[];
    camera:null|{mode:string;focus:string;cell:[number,number];to?:[number,number];progress?:number;zoom?:number;t:number};
  };
};
export function confirmedDirection(previous:unknown,next:unknown,now:number,active:FieldDirection|null,
  field:{check:(cell:number[],from?:number[])=>void}):FieldDirection|null;

export function observedStoryReturn(previous:unknown,next:unknown):import('../client/types').State['me']['storyPrologue']|null;
export const storyEffects:Readonly<Record<string,number>>;
export function playStoryEffect(context:AudioContext,name:string,volume?:number,output?:AudioNode):boolean;
type WorldPoint = {x:number;y:number};
export function followShotCenter(start:WorldPoint,target:WorldPoint,t:number,width:number,height:number,bodyHeight:number):WorldPoint;
export function storyActorDepth(camera:{mode:string;focus:string}|null|undefined,name:string,groundDepth:number,annotationDepth:number):number;
