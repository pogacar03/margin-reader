// Geometry only: the app owns this inspector, not other OS windows.
export const DESKTOP_MIN=980;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function floatBounds({width,height},preferredWidth,point={}){
 const margin=12;
 const w=Math.max(1,Math.min(Math.max(300,preferredWidth),width-margin*2)),h=Math.max(1,Math.min(690,height-margin*2));
 const x=clamp(Number.isFinite(point.x)?point.x:width-w-margin,margin,Math.max(margin,width-w-margin));
 const y=clamp(Number.isFinite(point.y)?point.y:margin,margin,Math.max(margin,height-h-margin));
 return {x,y,w,h};
}
export function nearDock(x,w,width,threshold=42){return x+w>=width-threshold}
export function readLayout(value){try{const data=JSON.parse(value||'{}');return {floating:data.floating===true,x:Number.isFinite(data.x)?data.x:undefined,y:Number.isFinite(data.y)?data.y:undefined}}catch{return {floating:false}}}
