type Point={x:number;y:number};
export function composeCast(actors:(Point & {name:string})[],mover:string|undefined,path:Point[],height:number):
  {offsets:Map<string,number>;occupied:Point[]};
export function frameCast(center:Point,target:Point,points:Point[],width:number,height:number,body:number):Point;
export function obstructsCast(bounds:{left:number;right:number;top:number;bottom:number},points:Point[],h:number):boolean;
