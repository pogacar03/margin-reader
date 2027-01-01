// Optical edge approximation using a bounded rounded-rectangle displacement map.
// All map pixels are procedural. No page screenshots, network calls or external assets.
const NS='http://www.w3.org/2000/svg';
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function edgeVector(x,y,w,h,radius,bevel){
 const r=Math.min(radius,w/2,h/2),px=x-w/2,py=y-h/2;
 const qx=Math.abs(px)-(w/2-r),qy=Math.abs(py)-(h/2-r);
 const ox=Math.max(qx,0),oy=Math.max(qy,0);
 const d=Math.hypot(ox,oy)+Math.min(Math.max(qx,qy),0)-r;
 const depth=-d;
 if(depth<0||depth>bevel)return [0,0];
 let nx=0,ny=0;
 if(ox||oy){const len=Math.hypot(ox,oy);nx=Math.sign(px)*ox/len;ny=Math.sign(py)*oy/len;}
 else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
 const t=clamp(depth/bevel,0,1),strength=Math.sin(Math.PI*t)*Math.pow(1-t,.4);
 // Inward bend; zero at both bounds, so the inner optical surface joins the clear centre.
 return [-nx*strength,-ny*strength];
}
export function displacementPixels(w,h,radius,bevel,resolution=1){
 const mw=Math.max(1,Math.round(w*resolution)),mh=Math.max(1,Math.round(h*resolution)),pixels=new Uint8ClampedArray(mw*mh*4);
 for(let py=0;py<mh;py++)for(let px=0;px<mw;px++){
  const [dx,dy]=edgeVector((px+.5)*w/mw,(py+.5)*h/mh,w,h,radius,bevel);
  const i=(py*mw+px)*4;pixels[i]=128+dx*126;pixels[i+1]=128+dy*126;pixels[i+2]=128;pixels[i+3]=255;
 }
 return {width:mw,height:mh,pixels};
}
function svg(tag,attr={}){const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attr))node.setAttribute(k,String(v));return node}
export function mountOptics(){
 const targets=[...document.querySelectorAll('[data-optic]')];
 if(!targets.length||!window.ResizeObserver)return;
 const holder=svg('svg',{width:0,height:0,'aria-hidden':'true',class:'optic-defs'}),defs=svg('defs');holder.append(defs);document.body.append(holder);
 const reduce=matchMedia('(prefers-reduced-transparency: reduce)');
 // Highlight follows the pointer along the outer glass, not the content under it.
 for(const el of targets){
  const host=el.dataset.optic==='shell'?el.parentElement:el;
  let raf=0,position=null;
  host.addEventListener('pointermove',e=>{
   position={x:e.clientX,y:e.clientY};if(raf||reduce.matches)return;
   raf=requestAnimationFrame(()=>{raf=0;const b=host.getBoundingClientRect(),x=position.x-b.left,y=position.y-b.top;
    el.style.setProperty('--shine-x',x+'px');el.style.setProperty('--shine-y',y+'px');
    const dist=Math.min(x,y,b.width-x,b.height-y);
    el.style.setProperty('--shine-presence',String(clamp(1-dist/52,0,1)));
   });
  },{passive:true});
  host.addEventListener('pointerleave',()=>{if(raf){cancelAnimationFrame(raf);raf=0}el.style.setProperty('--shine-presence','0')});
 }

 const filterSupported=CSS.supports('backdrop-filter','url("#optic-shell")')&&/Chrome\/|Chromium\//.test(navigator.userAgent);
 // URL backdrop filters are progressively enabled only on the tested Chromium family.
 if(!filterSupported)return;
 const state=new Map();
 for(const [i,el] of targets.entries()){
  const id='margin-optics-'+i,filter=svg('filter',{id,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse',x:0,y:0,'color-interpolation-filters':'sRGB'});
  const image=svg('feImage',{x:0,y:0,preserveAspectRatio:'none',result:'map'});
  const displaced=svg('feDisplacementMap',{in:'SourceGraphic',in2:'map',xChannelSelector:'R',yChannelSelector:'G',scale:el.dataset.optic==='shell'?24:14,result:'bent'});
  filter.append(image,displaced);defs.append(filter);
  state.set(el,{filter,image,id,last:''});
 }
 const update=el=>{
  const s=state.get(el),w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);
  if(!w||!h||reduce.matches){el.classList.remove('optics-ready');return}
  const style=getComputedStyle(el),radius=parseFloat(style.borderTopLeftRadius)||12,bevel=el.dataset.optic==='shell'?(parseFloat(style.getPropertyValue('--glass-rim'))||9):5;
  const key=[w,h,radius,bevel].join(':');if(key===s.last){el.classList.add('optics-ready');return}s.last=key;
  const {width,height,pixels}=displacementPixels(w,h,radius,bevel,w*h>120000?.5:1);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');
  const im=ctx.createImageData(width,height);im.data.set(pixels);ctx.putImageData(im,0,0);
  s.filter.setAttribute('width',w);s.filter.setAttribute('height',h);s.image.setAttribute('width',w);s.image.setAttribute('height',h);s.image.setAttribute('href',canvas.toDataURL('image/png'));
  el.style.setProperty('--optic-filter','url(#'+s.id+')');el.classList.add('optics-ready');
 };
 const pending=new Set();let scheduled=false;
 const schedule=(el)=>{pending.add(el);if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;for(const e of pending)update(e);pending.clear()})}};
 const ro=new ResizeObserver(entries=>entries.forEach(e=>schedule(e.target)));
 targets.forEach(el=>{ro.observe(el);schedule(el)});
 reduce.addEventListener?.('change',()=>targets.forEach(schedule));
}
