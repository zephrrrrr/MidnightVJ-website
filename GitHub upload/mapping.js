'use strict';
/* =========================================================================
   PROJECTION MAPPING for Midnight VJ
   Loaded before the main script in index.html. The main script calls:
     MAPPER.init()        build the editor, load mapping.json
     MAPPER.initGL()      (re)create GPU objects, also after a graphics reset
     MAPPER.target()      every frame: where the final picture goes (null = straight to the screen)
     MAPPER.composite(G)  every frame: draws every surface onto the output
     MAPPER.key(e)        keyboard, true = handled
     MAPPER.look(i,save)  recall / save a mapping look (CLIP STOP 1-8 on the APC40)
   The control window owns the mapping and sends it to the output window, which warps the picture itself.

   Coordinates are 0..1 across the output, y pointing down.
   SHAPE (points, mesh) is calibration. A LOOK only stores what is shown on each surface, never the shape,
   so changing looks during a show can't knock the alignment out.
   ========================================================================= */
const MAPPER=(()=>{
const STORE='midnightvj.mapping', MAXP=24, MAX_VIS=6;
const rid=()=>Math.random().toString(36).slice(2,9);
const clone=o=>JSON.parse(JSON.stringify(o));
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const SURF_COL=['#ffc94a','#4aa3ff','#34f58f','#ff4d6d','#b04aff','#1affc8','#ff8a3c','#c6ff1a'];

const DEF={on:true,src:{k:'mix'},fx:true,fit:'cover',zoom:1,px:0,py:0,rot:0,flipX:false,flipY:false,
  op:1,bright:1,hue:0,sat:1,feather:0,blend:'normal',beat:'off',rate:1,depth:1,lw:.3};
const LOOK_KEYS=Object.keys(DEF);
const NUM={zoom:[1,8],px:[-1,1],py:[-1,1],op:[0,1],bright:[0,2],hue:[0,1],sat:[0,2],feather:[0,1],rate:[.25,4],depth:[0,1],lw:[.02,1]};
const ENUM={fit:['cover','stretch','window'],blend:['normal','add','screen'],beat:['off','pulse','kick','chase','alternate','random']};
const SRC=['mix','a','b','live','vis','media','cam','color','pal','line','grid','mask'];
let map={v:1,on:false,aspect:'auto',surfaces:[],looks:Array(8).fill(null),media:[]};
let rev=1, curLook=-1, audioOn=false;
const FXSRC=['a','b','live','vis'];                          // sources that are one visual, so effects can be switched on or off
const active=()=>map.on&&map.surfaces.length>0;

/* ---------- checking loaded data ---------- */
function cleanLook(o){
  const r=clone(DEF); if(!o||typeof o!=='object') return r;
  if(o.src&&o.src.k==='live') r.fx=false;                      // saved before 5.1, when this was always without effects
  for(const k of ['on','fx','flipX','flipY']) if(typeof o[k]==='boolean') r[k]=o[k];
  for(const k in NUM) if(typeof o[k]==='number'&&isFinite(o[k])) r[k]=Math.max(NUM[k][0],Math.min(NUM[k][1],o[k]));
  for(const k in ENUM) if(ENUM[k].includes(o[k])) r[k]=o[k];
  if([0,1,2,3].includes(o.rot)) r.rot=o.rot;
  if(o.src&&SRC.includes(o.src.k)){ const s=o.src; r.src={k:s.k};
    if(s.k==='vis') r.src.i=Number.isInteger(s.i)&&s.i>=0&&s.i<SCENES.length?s.i:0;
    if(s.k==='media') r.src.id=String(s.id||'');
    if(s.k==='cam') r.src.dev=String(s.dev||'');
    if(s.k==='color') r.src.c=/^#[0-9a-f]{6}$/i.test(s.c)?s.c:'#ffffff'; }
  return r;
}
const okPt=p=>Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<10);
function cleanSurface(o,n){
  if(!o||!['quad','ellipse','poly'].includes(o.type)||!Array.isArray(o.pts)||!o.pts.every(okPt)) return null;
  const s=Object.assign(cleanLook(o),{id:String(o.id||rid()),name:String(o.name||'Surface '+(n+1)).slice(0,40),type:o.type,lock:!!o.lock,pts:o.pts.map(p=>[p[0],p[1]]),mesh:null});
  if(s.type==='poly'){ if(s.pts.length<3||s.pts.length>MAXP) return null; }
  else { if(s.pts.length!==4) return null; if(!quadOK(s.pts)) s.pts=box(.5,.5,.4,.4);
    const m=o.mesh; if(m&&m.c>=1&&m.c<=8&&m.r>=1&&m.r<=8&&Number.isInteger(m.c)&&Number.isInteger(m.r)&&Array.isArray(m.p)&&m.p.length===(m.c+1)*(m.r+1)&&m.p.every(okPt))
      s.mesh={c:m.c,r:m.r,smooth:m.smooth!==false,p:m.p.map(p=>[p[0],p[1]])}; }
  return s;
}
function cleanMap(o){
  const r={v:1,on:false,aspect:'auto',surfaces:[],looks:Array(8).fill(null),media:[]};
  if(!o||typeof o!=='object') return r;
  r.on=!!o.on; if(ASPECTS.some(a=>a[0]===o.aspect)) r.aspect=o.aspect;
  if(Array.isArray(o.surfaces)) r.surfaces=o.surfaces.slice(0,64).map(cleanSurface).filter(Boolean);
  if(Array.isArray(o.media)) r.media=o.media.filter(m=>m&&m.id&&['image','video'].includes(m.kind)).map(m=>({id:String(m.id),name:String(m.name||m.kind),kind:m.kind}));
  if(Array.isArray(o.looks)) for(let i=0;i<8;i++){ const L=o.looks[i]; if(L&&typeof L==='object'){ r.looks[i]={}; for(const id in L) r.looks[i][id]=cleanLook(L[id]); } }
  return r;
}
const ASPECTS=[['auto','Match output window'],['16:9','16:9 (1080p, 4K)'],['16:10','16:10 (WXGA)'],['4:3','4:3 (XGA)'],['21:9','21:9'],['9:16','9:16 portrait']];
function aspect(){ if(!active()||map.aspect==='auto') return 0; const [a,b]=map.aspect.split(':'); return a/b; }

/* ---------- geometry ---------- */
const box=(cx,cy,w,h)=>[[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]];   // TL TR BR BL
/* how sharply each corner turns; the sign says which way */
const bends=p=>p.map((b,i)=>{ const a=p[(i+3)%4],c=p[(i+1)%4]; return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]); });
/* a corner may lie on the line between its neighbours or fold inwards; only crossed-over (bow-tie) and flat shapes are refused */
function quadOK(p){ const z=bends(p), pos=z.filter(v=>v>1e-9).length, neg=z.filter(v=>v<-1e-9).length, area=Math.abs((p[2][0]-p[0][0])*(p[3][1]-p[1][1])-(p[2][1]-p[0][1])*(p[3][0]-p[1][0]))/2;
  return area>2e-5&&Math.min(pos,neg)<=1&&Math.max(pos,neg)>=2; }
/* WARP: how a 4-corner surface maps its own 0..1 space to the output.
   Normal corners: true perspective. A corner that is lined up with its neighbours or folded inwards has no perspective solution,
   so the surface is split in two triangles from that corner to the opposite one, which fills the dented shape exactly. */
const UNIT=[[0,0],[1,0],[1,1],[0,1]];
function warp(p){
  const z=bends(p), sg=Math.sign(z.reduce((a,b)=>a+b,0))||1;
  if(z.every(v=>v*sg>2e-6)){ const H=homog(p), ws=[1,1+H[6],1+H[6]+H[7],1+H[7]];
    if(Math.min(...ws)>.04*Math.max(...ws)){ const I=inv3(H); return {split:-1,f:(u,v)=>mul(H,u,v),inv:(x,y)=>{ const q=mul(I,x,y); return [q[0]/q[2],q[1]/q[2]]; }}; } }
  let k=0; for(let i=1;i<4;i++) if(z[i]*sg<z[k]*sg) k=i;
  const o=(k+2)%4, side=(q,a,b)=>(b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);
  const go=(q,A,B)=>{ const n=(k+1)%4, m=side(q,A[k],A[o])*side(A[n],A[k],A[o])>=0?n:(k+3)%4, a=A[k],b=A[m],c=A[o], d=side(c,a,b)||1e-12, s=side(q,a,b)/d, t=side(c,a,q)/d;
    return [0,1].map(i=>B[k][i]+(B[m][i]-B[k][i])*t+(B[o][i]-B[k][i])*s); };
  return {split:k&1,f:(u,v)=>[...go([u,v],UNIT,p),1],inv:(x,y)=>go([x,y],p,UNIT)};
}
/* perspective transform from the unit square to 4 corners (row-major 3x3) */
function homog(p){
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=p, dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3, dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3, den=dx1*dy2-dx2*dy1;
  const g=(sx*dy2-dx2*sy)/den, h=(dx1*sy-sx*dy1)/den;
  return [x1-x0+g*x1,x3-x0+h*x3,x0, y1-y0+g*y1,y3-y0+h*y3,y0, g,h,1];
}
const mul=(H,u,v)=>[H[0]*u+H[1]*v+H[2],H[3]*u+H[4]*v+H[5],H[6]*u+H[7]*v+H[8]];
function inv3(m){ const [a,b,c,d,e,f,g,h,i]=m, A=e*i-f*h,B_=f*g-d*i,C=d*h-e*g, k=1/(a*A+b*B_+c*C);
  return [A*k,(c*h-b*i)*k,(b*f-c*e)*k,B_*k,(a*i-c*g)*k,(c*d-a*f)*k,C*k,(b*g-a*h)*k,(a*e-b*d)*k]; }
/* mesh nodes live in the surface's own 0..1 space, so moving a corner carries the whole mesh with it */
function newMesh(c,r,from){ const p=[]; for(let j=0;j<=r;j++) for(let i=0;i<=c;i++) p.push(from?meshAt(from,i/c,j/r):[i/c,j/r]); return {c,r,smooth:from?from.smooth:true,p}; }
function meshAt(m,u,v){
  const fx=Math.min(m.c-1e-9,Math.max(0,u*m.c)), fy=Math.min(m.r-1e-9,Math.max(0,v*m.r)), i=Math.floor(fx), j=Math.floor(fy), a=fx-i, b=fy-j;
  const N=(x,y)=>m.p[y*(m.c+1)+x];
  const lin=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  if(!m.smooth) return lin(lin(N(i,j),N(i+1,j),a),lin(N(i,j+1),N(i+1,j+1),a),b);
  const ext=(p,q)=>[2*p[0]-q[0],2*p[1]-q[1]];
  const cr=(p0,p1,p2,p3,t)=>[0,1].map(k=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t*t*t));
  const row=y=>{ const p1=N(i,y),p2=N(i+1,y); return cr(i>0?N(i-1,y):ext(p1,p2),p1,p2,i+2<=m.c?N(i+2,y):ext(p2,p1),a); };
  const r1=row(j), r2=row(j+1);
  return cr(j>0?row(j-1):ext(r1,r2),r1,r2,j+2<=m.r?row(j+2):ext(r2,r1),b);
}
function posAt(s,H,u,v){ if(s.mesh)[u,v]=meshAt(s.mesh,u,v); const q=H.f(u,v); return [q[0]/q[2],q[1]/q[2]]; }
function outline(s){
  if(s.type==='poly') return s.pts;
  const H=warp(s.pts), o=[];
  if(s.type==='ellipse'){ for(let i=0;i<48;i++){ const a=i/48*Math.PI*2; o.push(posAt(s,H,.5+.5*Math.cos(a),.5+.5*Math.sin(a))); } return o; }
  if(!s.mesh) return s.pts;
  const n=24; for(let i=0;i<n;i++) o.push(posAt(s,H,i/n,0)); for(let i=0;i<n;i++) o.push(posAt(s,H,1,i/n));
  for(let i=0;i<n;i++) o.push(posAt(s,H,1-i/n,1)); for(let i=0;i<n;i++) o.push(posAt(s,H,0,1-i/n)); return o;
}
function bbox(p){ let a=1e9,b=1e9,c=-1e9,d=-1e9; for(const [x,y] of p){ a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y); } return [a,b,c,d]; }
function inside(p,x,y){ let r=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const [xi,yi]=p[i],[xj,yj]=p[j]; if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) r=!r; } return r; }

/* =========================================================================
   GPU
   ========================================================================= */
const VERT=`#version 300 es
in vec3 aP; in vec2 aUV; out vec2 vUV;
void main(){vUV=aUV;gl_Position=vec4(aP.x*2.-aP.z,aP.z-aP.y*2.,0.,aP.z);}`;
const FRAG=()=>POST_HEAD+`
in vec2 vUV;
uniform sampler2D uTex;
uniform int uSrc,uShape,uN;             // uSrc: 0 finished picture, 1 raw HDR visual, 2 solid colour, 3 test pattern, 4 mask, 5 neon outline
uniform vec2 uPts[${MAXP}]; uniform vec2 uBox;
uniform vec3 uM0,uM1,uCol;
uniform float uWin,uVF,uOp,uBright,uHue,uSat,uFeather,uLW,uT;
uniform float uGDuo,uGColA; uniform vec3 uGDuoA,uGDuoB,uGCol;
uniform float uGHue,uGSat,uGExp,uGInv,uMaster,uFlash,uBlack;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 satur(vec3 c,float s){return max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,s),0.);}
float sdPoly(vec2 p){
 float d=dot(p-uPts[0],p-uPts[0]),s=1.;
 for(int i=0,j=uN-1;i<uN;j=i,i++){
  vec2 e=uPts[j]-uPts[i],w=p-uPts[i],b=w-e*clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.); d=min(d,dot(b,b));
  bvec3 c=bvec3(p.y>=uPts[i].y,p.y<uPts[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; }
 return -s*sqrt(d);                      // positive inside
}
float px(float v){return v/max(length(vec2(dFdx(v),dFdy(v))),1e-6);}
void main(){
 vec2 sp=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
 float d,f=1.;                           // d = distance to the edge in pixels, f = soft edge
 if(uShape==2){ d=sdPoly(sp); if(uFeather>0.) f=smoothstep(0.,uFeather*.5*min(uBox.x,uBox.y),d); }
 else if(uShape==1){ float r=1.-length(vUV*2.-1.); d=px(r); if(uFeather>0.) f=smoothstep(0.,uFeather,r); }
 else { vec2 e=min(vUV,1.-vUV); float gx=px(vUV.x),gy=px(vUV.y); float ix=length(vec2(dFdx(vUV.x),dFdy(vUV.x))),iy=length(vec2(dFdx(vUV.y),dFdy(vUV.y)));
  d=min(e.x/max(ix,1e-6),e.y/max(iy,1e-6)); if(uFeather>0.) f=smoothstep(0.,uFeather*.5,e.x)*smoothstep(0.,uFeather*.5,e.y); }
 vec2 uv=mix(vUV,sp/uRes,uWin); uv=vec2(dot(uM0,vec3(uv,1.)),dot(uM1,vec3(uv,1.))); if(uVF>.5) uv.y=1.-uv.y;
 vec4 smp=texture(uTex,uv);              // always sampled, so its derivatives are defined
 float a=clamp(d+.5,0.,1.)*f*uOp; vec3 c=vec3(0.);
 if(uSrc==0){ c=smp.rgb; a*=smp.a; }
 else if(uSrc==1){ c=smp.rgb; if(uGHue>0.) c=max(hueR(c,uGHue),0.); c=aces(satur(c,uGSat)*uGExp);
  if(uGDuo>.5) c=mix(uGDuoA,uGDuoB,smoothstep(.03,.8,dot(c,vec3(.2126,.7152,.0722)))); if(uGInv>.5) c=1.-c; c=mix(c,uGCol,uGColA); }
 else if(uSrc==2) c=uCol;
 else if(uSrc==3){                        // test pattern: grid, border, diagonals and a circle
  vec2 g=vUV*8.,w=fwidth(g)*1.2; vec2 l=1.-smoothstep(vec2(0.),w,abs(fract(g-.5)-.5)); c=uCol*(.12+.12*mod(floor(g.x)+floor(g.y),2.));
  c=mix(c,vec3(.85),max(l.x,l.y)*.8);
  float k=abs(length(vUV*2.-1.)-.75),q=abs(vUV.x-vUV.y),r=abs(vUV.x+vUV.y-1.);
  c=mix(c,uCol,1.-smoothstep(0.,fwidth(k)*2.,k)); c=mix(c,uCol,1.-smoothstep(0.,fwidth(q)*1.5,min(q,r)));
  c=mix(vec3(1.),c,smoothstep(3.,4.5,d)); }
 else if(uSrc==5){                        // neon outline: a bright line along the edge with a glow and a runner
  float w=max(2.,uLW*uRes.y*.045); float ang=atan(vUV.y-.5,vUV.x-.5)/6.2831853;
  float run=.55+.75*pow(.5+.5*cos((ang-uT*.125)*6.2831853*2.),6.);
  float line=exp(-pow((d-w*.6)/(w*.45),2.)), glow=exp(-d/(w*2.2))*.5;
  c=(uCol*(line*1.5+glow)+vec3(line*line*.45))*run; a*=clamp(max(line,glow)*run*1.4,0.,1.); }
 if(uSrc!=4){
  if(uHue>0.) c=max(hueR(c,uHue),0.); c=satur(c,uSat)*uBright*uMaster; c=mix(c,vec3(1.),uFlash); c*=1.-uBlack; }
 c=clamp(c,0.,1.); o=vec4(c*a,a);
}`;
let prog=null, mainVAO=null, pool=[], mapT=null, whiteTex=null;
const visT=new Map(), fxS=new Map(), rt=new Map(); let lastT=0;
let begun=null;
function begin(){                                             // starts building the shader without waiting for it
  const p=gl.createProgram(); for(const [t,src] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,FRAG()]]){ const s=gl.createShader(t); gl.shaderSource(s,src); gl.compileShader(s); gl.attachShader(p,s); }
  gl.bindAttribLocation(p,0,'aP'); gl.bindAttribLocation(p,1,'aUV'); gl.linkProgram(p); return begun=p;
}
function initGL(){
  mainVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const p=begun||begin(); begun=null;
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error('MAPPING: '+gl.getProgramInfoLog(p));
  prog={p,u:{}}; pool=[]; mapT=null; visT.clear(); fxS.clear(); ghT.clear();
  whiteTex=plainTex(); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  for(const m of media.values()){ m.tex=null; m.up=-1; }
  syncMedia();
}
function geometry(i,s){
  let g=pool[i]; if(!g){ g=pool[i]={vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer(),n:0,rev:-1,id:''};
    gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER,g.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12); }
  gl.bindVertexArray(g.vao); if(g.rev===rev&&g.id===s.id) return g;
  const v=[], ix=[]; let nx=1, ny=1, fn, split=1;
  if(s.type==='poly'){ const [a,b,c,d]=bbox(s.pts); fn=(x,y)=>[a+(c-a)*x,b+(d-b)*y,1]; }
  else { const H=warp(s.pts), m=s.mesh; if(H.split>=0) split=H.split; if(m){ const k=m.smooth||H.split>=0?8:4; nx=m.c*k; ny=m.r*k; } fn=(x,y)=>{ if(m)[x,y]=meshAt(m,x,y); return H.f(x,y); }; }
  for(let y=0;y<=ny;y++) for(let x=0;x<=nx;x++) v.push(...fn(x/nx,y/ny),x/nx,y/ny);
  for(let y=0;y<ny;y++) for(let x=0;x<nx;x++){ const q=y*(nx+1)+x; split?ix.push(q,q+1,q+nx+1,q+1,q+nx+2,q+nx+1):ix.push(q,q+1,q+nx+2,q,q+nx+2,q+nx+1); }
  gl.bindBuffer(gl.ARRAY_BUFFER,g.vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.DYNAMIC_DRAW);
  g.n=ix.length; g.rev=rev; g.id=s.id; return g;
}
function target(){
  flush(); if(!active()||!prog) return null;
  if(!mapT||mapT.w!==W||mapT.h!==H){ freeTarget(mapT); mapT=makeTarget(W,H,gl.CLAMP_TO_EDGE,false);
    gl.bindTexture(gl.TEXTURE_2D,mapT.t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); }
  return mapT;
}
/* a visual of its own on a surface: rendered at half height, each visual only once however many surfaces use it */
function visual(i,used,held){
  if(i===S.deckA&&S.xfade<.999) return tA; if(i===S.deckB&&S.xfade>.001) return tB;
  if(used.has(i)) return visT.get(i);
  if(used.size>=MAX_VIS) return null;
  const h=Math.max(270,Math.round(H/2)), w=Math.round(h*16/9); let T=visT.get(i);
  const fresh=!T||T.h!==h; if(fresh){ freeTarget(T); T=makeTarget(w,h,gl.CLAMP_TO_EDGE,true); visT.set(i,T); }
  if(fresh||!held) renderScene(i,T);
  used.add(i); return T;
}
/* Visual A and Visual B surfaces follow the crossfader and swap: A surfaces fade A -> B while B surfaces fade B -> A.
   The show only draws the side it can see, so with the fader at either end a B surface needs the hidden side drawn too. */
function needs(){ return active()&&map.surfaces.some(s=>s.src.k==='b'&&(s.on||(rt.get(s.id)||{v:0}).v>0)); }
/* EFFECTS on a surface's visual: the show's own effects pass, with its own trails. Runs once per visual, however many surfaces share it. */
function withFx(k,T,G,ran,T2=T,x=0,dry=false){
  let f=fxS.get(k); const fresh=!f||f.p[0].w!==T.w||f.p[0].h!==T.h;
  if(fresh){ if(f) f.p.forEach(freeTarget); f={i:0,p:[0,1].map(()=>makeTarget(T.w,T.h,gl.CLAMP_TO_EDGE,true))}; fxS.set(k,f); }
  if(!ran.has(k)){ ran.add(k); if(fresh||!G.held){ G.runFx(f.p[1-f.i],T,T2,f.p[f.i],x,dry); f.i=1-f.i; } }
  return f.p[f.i];
}
/* a visual only Visual B surfaces need while a transition brings in something new (see glideNew) */
const ghT=new Map();
function ghost(i,G,ran){
  let T=ghT.get(i); const fresh=!T||T.w!==tA.w||T.h!==tA.h;
  if(fresh){ freeTarget(T); T=makeTarget(tA.w,tA.h,gl.CLAMP_TO_EDGE,true); ghT.set(i,T); }
  if(!ran.has('g'+i)){ ran.add('g'+i); if(fresh||!G.held) renderScene(i,T); }
  return T;
}
/* one side of the crossfader on a surface, in the show's transition style. dry = the transition without the effects. */
function side(k,fx,G,ran){
  let a=k==='a'?tA:tB, b=k==='a'?tB:tA; const x=S.xfade;
  if(k==='b'){ const sub=OUTPUT?S.sub:bSub(); if(sub){ if(sub[1]!=null) a=ghost(sub[1],G,ran); if(sub[0]!=null) b=ghost(sub[0],G,ran); } }
  if(fx) return withFx(k,a,G,ran,b,x);
  return x<=.001?a:x>=.999?b:withFx(k+'dry',a,G,ran,b,x,true);
}
const hash=x=>{ const v=Math.sin(x*127.1+311.7)*43758.5453; return v-Math.floor(v); };
function beatLevel(s,idx,count){
  if(s.beat==='off'||s.src.k==='mask') return 1;
  const pos=B.pos*s.rate, n=Math.floor(pos), f=pos-n; let l=1;
  if(s.beat==='pulse') l=Math.exp(-f*3.2);
  else if(s.beat==='kick') l=Math.min(1,(OUTPUT?audioOn:AU.on)?AU.kick*1.2:B.env);
  else if(s.beat==='chase'){ const c=Math.max(2,count), d=((n-idx)%c+c)%c; l=d===0?1:d===1?.45*Math.max(0,1-f*2):0; }
  else if(s.beat==='alternate') l=((n+idx)%2+2)%2?Math.max(0,1-f*6):Math.min(1,f*12+.2);
  else if(s.beat==='random') l=hash(n+idx*17.3)>.5?1:Math.max(0,.8-f*5);
  return 1-s.depth*(1-l);
}
const rgbOf=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function xform(s,ta){                                       // how the picture sits in the surface (cover / stretch / window, zoom, turn, flip)
  const oa=W/H; let sa=oa;
  if(s.fit!=='window'){ if(s.type==='poly'){ const b=bbox(s.pts); sa=(b[2]-b[0])*oa/Math.max(1e-4,b[3]-b[1]); }
    else { const L=(a,b)=>Math.hypot((a[0]-b[0])*oa,a[1]-b[1]), p=s.pts; sa=(L(p[0],p[1])+L(p[3],p[2]))/Math.max(1e-4,L(p[0],p[3])+L(p[1],p[2])); } }
  if(s.rot&1) sa=1/sa;
  let kx=1/s.zoom, ky=1/s.zoom; if(s.fit!=='stretch'){ if(sa>ta) ky*=ta/sa; else kx*=sa/ta; }
  const c=[1,0,-1,0][s.rot], n=[0,1,0,-1][s.rot], X=s.flipX?-1:1, Y=s.flipY?-1:1;
  const a=kx*c*X, b=kx*n*Y, d=-ky*n*X, e=ky*c*Y, ox=.5+s.px*(1-kx)*.5, oy=.5+s.py*(1-ky)*.5;   // panning stops at the picture's edge
  return [[a,b,ox-.5*(a+b)],[d,e,oy-.5*(d+e)]];
}
function composite(G){
  if(!active()||!mapT) return;
  const dt=Math.min(.1,Math.max(0,G.t-lastT)); lastT=G.t;
  const list=[...map.surfaces.filter(s=>s.src.k!=='mask'),...map.surfaces.filter(s=>s.src.k==='mask')];   // masks always on top
  const counts={}, used=new Set(), ran=new Set(), draws=[]; let mip=false;
  for(const s of list) if(s.on) counts[s.beat]=(counts[s.beat]||0)+1;
  const seen={};
  list.forEach((s,i)=>{
    let r=rt.get(s.id); if(!r){ r={v:s.on?1:0}; rt.set(s.id,r); }
    r.v+=Math.max(-dt*5,Math.min(dt*5,(s.on?1:0)-r.v));                         // surfaces fade on and off in 0.2 s
    const idx=s.on?(seen[s.beat]=(seen[s.beat]??-1)+1):0;
    const lv=r.v*s.op*beatLevel(s,idx,counts[s.beat]||1); if(lv<.003) return;
    const d={s,i,lv,src:0,t:whiteTex,ta:16/9,vf:0,col:[1,1,1],own:1}; const k=s.src.k, n=map.surfaces.indexOf(s);
    if(FXSRC.includes(k)){ let T; if(k==='a'||k==='b') T=side(k,s.fx,G,ran); else { const A=S.xfade<.5; T=k==='live'?(A?tA:tB):visual(s.src.i,used,G.held); if(T&&s.fx) T=withFx(k==='vis'?'v'+s.src.i:A?'liveA':'liveB',T,G,ran); } if(T){ d.src=1; d.t=T.t; d.ta=T.w/T.h; d.vf=1; } else { d.t=null; } }
    else if(k==='media'||k==='cam'){ const m=media.get(mkey(s.src)); if(!m||!uploadMedia(m)) return; d.t=m.tex; d.ta=m.w/m.h; }
    else if(k==='color'){ d.src=2; d.col=rgbOf(s.src.c); }
    else if(k==='pal'){ d.src=2; d.col=palRGB((n*.17+Math.floor(B.pos/4)*.13)%1); }
    else if(k==='line'){ d.src=5; d.col=palRGB((n*.17+.1)%1).map((v,_,a)=>v/Math.max(.35,...a)); }
    else if(k==='grid'){ d.src=3; d.col=rgbOf(SURF_COL[n%SURF_COL.length]); d.own=2; }
    else if(k==='mask'){ d.src=4; d.own=2; }
    if(k==='mix'||d.t===null){ d.src=0; d.t=mapT.t; d.ta=W/H; d.vf=1; d.own=0; mip=true; }
    draws.push(d);
  });
  if(mip){ gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,mapT.t); gl.generateMipmap(gl.TEXTURE_2D); }   // smooth when the show is shrunk onto a small surface
  const P=prog; pass(P,null); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
  u1(P,'uGHue',G.hue); u1(P,'uGSat',G.sat); u1(P,'uGExp',G.exp); u1(P,'uGInv',G.inv); u3(P,'uGDuoA',G.duoA); u3(P,'uGDuoB',G.duoB); u3(P,'uGCol',G.col); u1(P,'uT',B.pos%4096);
  for(const {s,i,lv,src,t,ta,vf,col,own} of draws){
    const g=geometry(i,s), m=xform(s,ta);
    gl.blendFunc(gl.ONE,s.src.k==='mask'||s.blend==='normal'?gl.ONE_MINUS_SRC_ALPHA:s.blend==='add'?gl.ONE:gl.ONE_MINUS_SRC_COLOR);
    tex(P,'uTex',0,t); gl.uniform1i(U(P,'uSrc'),src); gl.uniform1i(U(P,'uShape'),s.type==='poly'?2:s.type==='ellipse'?1:0);
    u3(P,'uM0',m[0]); u3(P,'uM1',m[1]); u3(P,'uCol',col); u1(P,'uWin',s.fit==='window'?1:0); u1(P,'uVF',vf);
    u1(P,'uOp',lv); u1(P,'uBright',s.bright); u1(P,'uHue',s.hue%1); u1(P,'uSat',s.sat); u1(P,'uFeather',s.feather); u1(P,'uLW',s.lw); u1(P,'uGDuo',s.fx?G.duo:0); u1(P,'uGColA',s.fx?G.colA:0);
    // the full show already has master, flash and blackout in it; everything else gets them here. Test patterns ignore master and flash.
    u1(P,'uMaster',own===1?G.master:1); u1(P,'uFlash',own===1?Math.min(1,G.flash):0); u1(P,'uBlack',G.black);
    if(s.type==='poly'){ const a=new Float32Array(MAXP*2), b=bbox(s.pts); s.pts.forEach((p,j)=>{ a[j*2]=p[0]*W; a[j*2+1]=p[1]*H; });
      gl.uniform2fv(U(P,'uPts'),a); gl.uniform1i(U(P,'uN'),s.pts.length); u2(P,'uBox',(b[2]-b[0])*W,(b[3]-b[1])*H); }
    gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0);
  }
  gl.disable(gl.BLEND); gl.bindVertexArray(mainVAO);
  for(const [i,T] of ghT) if(!ran.has('g'+i)){ freeTarget(T); ghT.delete(i); }
  for(const [k,f] of fxS) if(!ran.has(k)){ f.p.forEach(freeTarget); fxS.delete(k); }
  for(const [i,T] of visT) if(!map.surfaces.some(s=>s.src.k==='vis'&&s.src.i===i)){ freeTarget(T); visT.delete(i); }
}

/* =========================================================================
   MEDIA: pictures and videos are kept in the browser's own storage (IndexedDB), which both windows can read
   ========================================================================= */
const media=new Map();                                        // key -> {el,kind,tex,w,h,ready}
const mkey=s=>s.k==='cam'?'cam:'+(s.dev||''):s.id;
let dbP=null;
function db(){ return dbP||(dbP=new Promise((ok,no)=>{ const r=indexedDB.open('midnightvj-media',1); r.onupgradeneeded=()=>r.result.createObjectStore('files'); r.onsuccess=()=>ok(r.result); r.onerror=()=>{ dbP=null; no(r.error); }; })); }
async function dbDo(mode,fn){ const d=await db(); return new Promise((ok,no)=>{ const t=d.transaction('files',mode), q=fn(t.objectStore('files')); t.oncomplete=()=>ok(q.result); t.onerror=t.onabort=()=>no(t.error); }); }
function dropMedia(k){ const m=media.get(k); if(!m) return; media.delete(k); m.dead=true; if(m.tex) gl.deleteTexture(m.tex);
  if(m.stream) m.stream.getTracks().forEach(t=>t.stop()); if(m.el&&m.el.pause) m.el.pause(); if(m.url) URL.revokeObjectURL(m.url); }
/* load what the surfaces and saved looks use, let go of the rest */
function syncMedia(){
  const want=new Map(), play=new Set();
  const add=(s,on)=>{ if(s.src.k!=='media'&&s.src.k!=='cam') return; if(s.src.k==='cam'&&!on) return; want.set(mkey(s.src),s.src); if(on) play.add(mkey(s.src)); };
  if(map.on){ map.surfaces.forEach(s=>add(s,s.on)); map.looks.forEach(L=>{ if(L) for(const id in L) add(L[id],false); }); }
  for(const k of [...media.keys()]) if(!want.has(k)) dropMedia(k);
  for(const [k,src] of want) if(!media.has(k)) loadMedia(k,src);
  for(const [k,m] of media) if(m.kind==='video'&&m.el){ if(play.has(k)){ if(m.el.paused) m.el.play().catch(()=>{}); } else m.el.pause(); }
}
async function loadMedia(k,src){
  const m={kind:'image',el:null,tex:null,w:1,h:1,ready:false,up:-1}; media.set(k,m);
  const video=()=>{ const v=document.createElement('video'); v.muted=true; v.loop=true; v.playsInline=true; return v; };
  try{
    if(src.k==='cam'){ m.kind='cam';
      const st=await navigator.mediaDevices.getUserMedia({video:{deviceId:src.dev?{exact:src.dev}:undefined,width:{ideal:1280},height:{ideal:720}}});
      if(m.dead){ st.getTracks().forEach(t=>t.stop()); return; }
      m.stream=st; m.el=video(); m.el.srcObject=st; await m.el.play(); m.ready=true; listCams(); return; }
    const info=map.media.find(x=>x.id===src.id), blob=await dbDo('readonly',st=>st.get(src.id)); if(m.dead) return;
    if(!blob) throw new Error('"'+(info?info.name:'media')+'" is not on this computer. Add the file again.');
    if(info&&info.kind==='video'){ m.kind='video'; m.url=URL.createObjectURL(blob); m.el=video(); m.el.src=m.url;
      await new Promise((ok,no)=>{ m.el.onloadeddata=ok; m.el.onerror=()=>no(new Error('This browser can’t play "'+info.name+'". Use MP4 (H.264) or WebM.')); }); m.ready=true; syncMedia(); }
    else { let bm=await createImageBitmap(blob); const lim=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)), k2=lim/Math.max(bm.width,bm.height);
      if(k2<1) bm=await createImageBitmap(bm,{resizeWidth:Math.round(bm.width*k2),resizeHeight:Math.round(bm.height*k2),resizeQuality:'high'}); m.el=bm; m.ready=true; }
  }catch(e){ m.err=e.message; toast(src.k==='cam'?'Camera not started: '+e.message:e.message); }
}
function uploadMedia(m){
  if(!m.ready) return false; const v=m.kind!=='image';
  if(v&&(m.el.readyState<2||!m.el.videoWidth)) return !!m.tex;
  const stamp=v?m.el.currentTime:0; if(m.tex&&m.up===stamp) return true;
  if(!m.tex) m.tex=plainTex();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,m.tex); m.w=v?m.el.videoWidth:m.el.width; m.h=v?m.el.videoHeight:m.el.height;
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.el);
  if(!v){ gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); }
  m.up=stamp; return true;
}
/* for a smooth refresh of the output window */
const ready=()=>synced&&[...media.values()].every(m=>m.ready||m.err);
function videoTimes(set){ const o={}; for(const [k,m] of media) if(m.kind==='video'&&m.ready){ if(set&&set[k]!=null) m.el.currentTime=set[k]; o[k]=m.el.currentTime; } return o; }
const audio=v=>v==null?audioOn:(audioOn=v);
async function addFiles(files,into){
  for(const f of files){
    const kind=f.type.startsWith('video/')?'video':f.type.startsWith('image/')?'image':''; if(!kind){ toast('"'+f.name+'" is not a picture or video.'); continue; }
    const id=rid();
    try{ await dbDo('readwrite',st=>st.put(f,id)); }catch(e){ toast('Could not store "'+f.name+'": '+(e&&e.message||'storage is full')); continue; }
    map.media.push({id,name:f.name,kind});
    let s=into; into=null; if(!s) s=addSurface('quad',true);
    s.src={k:'media',id}; if(s.fit==='window') s.fit='cover'; select(s.id);
  }
  if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  done(); render();
}
let cams=[]; async function listCams(){ try{ cams=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId); if(E.open) renderInspector(); }catch(e){} }

/* =========================================================================
   SAVING + SENDING TO THE OUTPUT WINDOW
   ========================================================================= */
let saveT=0, dirty=false, guideKey='', loaded=false, synced=false;
function changed(){ rev++; dirty=true; syncMedia(); clearTimeout(saveT); saveT=setTimeout(save,500); }
async function save(){
  saveT=0;
  const json=JSON.stringify(Object.assign({app:'Midnight VJ mapping'},map));
  try{ localStorage.setItem(STORE,json); }catch(e){}
  if(HOSTED) return;                                           // a website can't write files
  try{ const r=await fetch('mapping.json',{method:'PUT',headers:{'Content-Type':'application/json','X-MidnightVJ':'1'},body:json,keepalive:json.length<60000}); if(!r.ok) throw 0; save.warned=false; }
  catch(e){ if(!save.warned){ save.warned=true; toast('Mapping saved in the browser only. Restart with "Start Midnight VJ.bat" to save it to mapping.json.'); } }
}
async function load(){
  const asked=rev; let d=null; try{ const r=await fetch('mapping.json?'+Date.now(),{cache:'no-store'}); if(r.ok) d=await r.json(); }catch(e){}
  if(!d) try{ d=JSON.parse(localStorage.getItem(STORE)||'null'); }catch(e){}
  loaded=true; if(asked!==rev) return;
  map=cleanMap(d); rev++; dirty=true; hist.cur=snap(); if(gl&&prog) syncMedia(); if(map.on) resizeSoon(); render(); flush();
}
function flush(){
  if(OUTPUT||!CH) return;
  if(dirty){ dirty=false; CH.postMessage({type:'map',map}); }
  const g=guides(), k=JSON.stringify(g); if(k!==guideKey){ guideKey=k; CH.postMessage({type:'mapguide',g}); }
}
function onMessage(ev){
  const m=ev.data; if(!m) return;
  if(!OUTPUT){ if(m.type==='hello'&&loaded){ dirty=true; guideKey=''; flush(); } return; }
  if(m.type==='map'){ synced=true; const a=aspect(); map=m.map; rev++; syncMedia(); if(a!==aspect()) resizeSoon(); }
  else if(m.type==='mapguide'){ outGuide=m.g; drawOutGuide(); }
  else if(m.type==='state'&&m.live) audioOn=!!m.audOn;
}
/* ---------- guides drawn on the projector while you line things up ---------- */
let outGuide=null, outCv=null;
function guides(){ return E.open&&E.guides!=='off'&&active()?{all:E.guides==='all',sel:E.sel,act:E.act,mesh:E.mesh,cross:E.drag&&E.drag.k==='pt'}:null; }
function drawOutGuide(){
  if(!outCv){ outCv=document.createElement('canvas'); outCv.id='mapGuide'; document.body.appendChild(outCv); }
  outCv.width=innerWidth; outCv.height=innerHeight; const x=outCv.getContext('2d'), g=outGuide; if(!g) return;
  const k=Math.min(innerWidth/W,innerHeight/H), r={x:(innerWidth-W*k)/2,y:(innerHeight-H*k)/2,w:W*k,h:H*k};
  paint(x,r,g,Math.max(1,innerHeight/720));
}
function paint(x,r,g,sc){
  const X=p=>[r.x+p[0]*r.w,r.y+p[1]*r.h];
  map.surfaces.forEach((s,n)=>{
    const sel=s.id===g.sel; if(!sel&&!g.all) return;
    const col=SURF_COL[n%SURF_COL.length], o=outline(s).map(X);
    const path=()=>{ x.beginPath(); o.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p)); x.closePath(); };
    x.globalAlpha=s.on?1:.4; x.lineJoin='round'; x.setLineDash(s.src.k==='mask'?[7*sc,5*sc]:[]);
    path(); x.strokeStyle='rgba(0,0,0,.65)'; x.lineWidth=(sel?4.5:3)*sc; x.stroke(); path(); x.strokeStyle=sel?'#fff':col; x.lineWidth=(sel?2:1.2)*sc; x.stroke(); x.setLineDash([]);
    if(sel&&s.mesh&&g.mesh){ const H=warp(s.pts), m=s.mesh; x.strokeStyle='rgba(255,201,74,.75)'; x.lineWidth=sc;
      for(let i=0;i<=m.c;i++){ x.beginPath(); for(let k=0;k<=m.r*8;k++){ const p=X(posAt(s,H,i/m.c,k/(m.r*8))); k?x.lineTo(...p):x.moveTo(...p); } x.stroke(); }
      for(let j=0;j<=m.r;j++){ x.beginPath(); for(let k=0;k<=m.c*8;k++){ const p=X(posAt(s,H,k/(m.c*8),j/m.r)); k?x.lineTo(...p):x.moveTo(...p); } x.stroke(); } }
    const b=bbox(o), cx=(b[0]+b[2])/2, cy=(b[1]+b[3])/2, tx=(n+1)+(g.names?'  '+s.name:''); x.font=`700 ${(g.names?12:22)*sc}px "Segoe UI",sans-serif`; x.textAlign='center'; x.textBaseline='middle';
    x.lineWidth=4*sc; x.strokeStyle='rgba(0,0,0,.8)'; x.strokeText(tx,cx,cy); x.fillStyle=sel?'#fff':col; x.fillText(tx,cx,cy);
    if(sel&&!s.lock) handles(s,g.mesh).forEach((p,i)=>{ const q=X(p), on=i===g.act;
      if(on&&g.cross){ x.strokeStyle='rgba(255,201,74,.9)'; x.lineWidth=sc; x.beginPath(); x.moveTo(r.x,q[1]); x.lineTo(r.x+r.w,q[1]); x.moveTo(q[0],r.y); x.lineTo(q[0],r.y+r.h); x.stroke(); }
      x.beginPath(); x.arc(q[0],q[1],(on?8:6)*sc,0,7); x.fillStyle=on?'#ffc94a':'rgba(10,10,16,.55)'; x.fill(); x.strokeStyle=on?'#000':'#ffc94a'; x.lineWidth=2*sc; x.stroke();
      x.beginPath(); x.arc(q[0],q[1],1.2*sc,0,7); x.fillStyle=on?'#000':'#fff'; x.fill(); });
    x.globalAlpha=1;
  });
}
const meshOn=(s,m)=>m&&s.mesh&&s.type!=='poly';
function handles(s,m){ if(!meshOn(s,m)) return s.pts; const H=warp(s.pts); return s.mesh.p.map(([u,v])=>{ const q=H.f(u,v); return [q[0]/q[2],q[1]/q[2]]; }); }
function setHandle(s,m,i,x,y){
  x=Math.max(-1,Math.min(2,x)); y=Math.max(-1,Math.min(2,y));
  if(meshOn(s,m)){ const H=warp(s.pts), [u,v]=H.inv(x,y); if(!(Math.abs(u)<4&&Math.abs(v)<4)||H.f(u,v)[2]<.02) return; s.mesh.p[i]=[u,v]; return; }
  const p=s.pts.map(a=>a.slice()); p[i]=[x,y];
  if(s.type!=='poly'&&!quadOK(p)) return;                     // corners can go inwards, but sides can't cross each other
  s.pts=p;
}

/* =========================================================================
   EDITOR
   ========================================================================= */
const E={open:false,sel:'',act:-1,mesh:false,guides:'sel',snap:true,drag:null,draw:null,hover:null,view:{z:1,x:0,y:0},r:{x:0,y:0,w:1,h:1},saving:false,snapAt:null};
const cur=()=>map.surfaces.find(s=>s.id===E.sel)||null;
const hist={cur:'',undo:[],redo:[]};
const snap=()=>JSON.stringify([map.surfaces,map.aspect,map.media]);
function done(){                                               // call after every finished edit: saves it and makes it undoable
  const j=snap(); if(j!==hist.cur){ if(hist.cur) hist.undo.push(hist.cur); if(hist.undo.length>100) hist.undo.shift(); hist.cur=j; hist.redo=[]; }
  changed(); buttons();
}
function step(from,to){ if(!from.length){ toast(from===hist.undo?'Nothing to undo':'Nothing to redo'); return; }
  to.push(hist.cur); hist.cur=from.pop(); const a=map.aspect; [map.surfaces,map.aspect,map.media]=JSON.parse(hist.cur); if(!cur()){ E.sel=''; } E.act=-1; if(a!==map.aspect) resizeSoon(); changed(); render(); }
function select(id){ if(E.sel!==id){ E.sel=id; E.act=-1; const s=cur(); E.mesh=!!(s&&s.mesh); } }
function addSurface(type,quiet){
  const n=map.surfaces.length, o=(n%5)*.03, oa=W/H; let pts;
  if(type==='ellipse') pts=box(.5+o,.5+o,.5/oa,.5); else if(type==='poly') pts=[[.5+o,.25+o],[.5+o+.3/oa,.75+o],[.5+o-.3/oa,.75+o]]; else pts=box(.5+o,.5+o,.45,.45);
  return pushSurface(type,pts,{},quiet);
}
function pushSurface(type,pts,look,quiet){
  const n=map.surfaces.length; if(n>=64){ toast('64 surfaces is the maximum.'); return cur(); }
  const label=look.src&&look.src.k==='mask'?'Mask':type==='ellipse'?'Circle':type==='poly'?(pts.length===3?'Triangle':'Shape'):'Surface'; let c=1; while(map.surfaces.some(s=>s.name===label+' '+c)) c++;
  const s=Object.assign(clone(DEF),look,{id:rid(),name:label+' '+c,type,lock:false,pts,mesh:null}); map.surfaces.push(s);
  if(!map.on&&n===0){ map.on=true; toast('Projection mapping is on. The projector now shows only your surfaces.'); }
  select(s.id); if(!quiet){ done(); render(); } resizeSoon(); return s;
}
function startDraw(mask){ E.draw={mask,pts:[]}; toast('Click around the shape, point by point. Click the first point or press Enter to finish, Esc to cancel.'); buttons(); }
function endDraw(ok){ const d=E.draw; E.draw=null; buttons(); if(!ok||!d) return; if(d.pts.length<3){ toast('A shape needs at least 3 points.'); return; }
  pushSurface('poly',d.pts,d.mask?{src:{k:'mask'}}:{}); }
function removeSel(){ const s=cur(); if(!s) return; map.surfaces=map.surfaces.filter(x=>x!==s); select(''); done(); render(); toast(s.name+' deleted · Ctrl+Z brings it back'); }
function dupSel(){ const s=cur(); if(!s) return; const c=clone(s); c.id=rid(); c.name=(s.name+' copy').slice(0,40); c.pts=c.pts.map(p=>[p[0]+.03,p[1]+.03]); map.surfaces.splice(map.surfaces.indexOf(s)+1,0,c); select(c.id); done(); render(); }
function order(dir){ const s=cur(); if(!s) return; const a=map.surfaces, i=a.indexOf(s), j=i+dir; if(j<0||j>=a.length) return; a[i]=a[j]; a[j]=s; done(); render(); }
function turn(deg,k){ const s=cur(); if(!s||s.lock) return; const b=bbox(s.pts), cx=(b[0]+b[2])/2, cy=(b[1]+b[3])/2, oa=W/H, a=deg*Math.PI/180, c=Math.cos(a)*k, n=Math.sin(a)*k;
  s.pts=s.pts.map(([x,y])=>{ const X=(x-cx)*oa,Y=y-cy; return [cx+(X*c-Y*n)/oa,cy+X*n+Y*c]; }); done(); }
/* ---------- looks ---------- */
function look(i,store){
  if(!map.surfaces.length){ osd('MAPPING LOOK '+(i+1),'NO SURFACES YET',0); return; }
  if(store){ const L={}; for(const s of map.surfaces){ L[s.id]={}; for(const k of LOOK_KEYS) L[s.id][k]=clone(s[k]); } map.looks[i]=L; curLook=i; changed(); osd('MAPPING LOOK '+(i+1),'SAVED',1); }
  else { const L=map.looks[i]; if(!L){ osd('MAPPING LOOK '+(i+1),'EMPTY · SHIFT + CLIP STOP TO SAVE',0); return; }
    for(const s of map.surfaces) if(L[s.id]) for(const k of LOOK_KEYS) s[k]=clone(L[s.id][k]);
    curLook=i; done(); osd('MAPPING LOOK '+(i+1),map.on?'ON':'ON · MAPPING IS OFF',1); }
  if(E.open) render();
}
function toggleOn(){ map.on=!map.on; changed(); resizeSoon(); osd('PROJECTION MAPPING',map.on?(map.surfaces.length?'ON':'ON · NO SURFACES YET'):'OFF · FULL PICTURE',map.on?1:0); if(E.open) render(); }
function leds(blink){ for(let i=0;i<8;i++) led(0x90|i,52,map.looks[i]?(curLook===i?blink:1):0); }

/* ---------- opening, layout ---------- */
let root,mid,ov,ox;
function toggle(force){
  if(OUTPUT||!root||$('#boot')) return;
  E.open=typeof force==='boolean'?force:!E.open; document.body.classList.toggle('mapping',E.open); $('#projBtn').classList.toggle('on',E.open);
  if(E.open){ if(typeof toggleMap==='function') toggleMap(false); toggleEdit(false); $('#settings').classList.remove('open'); $('#setBtn').classList.remove('on'); if(!cur()&&map.surfaces[0]) select(map.surfaces[0].id); listCams(); render(); requestAnimationFrame(loop); }
  else { E.draw=E.drag=null; canvas.style.cssText=''; }
}
function layout(){
  const m=mid.getBoundingClientRect(), a=W/H, pad=28, k=Math.min((m.width-pad*2)/a,m.height-pad*2)*E.view.z, w=k*a, h=k;
  E.r={x:(m.width-w)/2+E.view.x,y:(m.height-h)/2+E.view.y,w,h};
  const css=`inset:auto;left:${(m.left+E.r.x).toFixed(1)}px;top:${(m.top+E.r.y).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;object-fit:fill`; if(layout.css!==css||!canvas.style.width){ layout.css=css; canvas.style.cssText=css; }
  const d=devicePixelRatio||1, cw=Math.round(m.width*d), ch=Math.round(m.height*d); if(ov.width!==cw||ov.height!==ch){ ov.width=cw; ov.height=ch; } ox.setTransform(d,0,0,d,0,0); ox.clearRect(0,0,m.width,m.height);
}
function loop(){
  if(!E.open) return; requestAnimationFrame(loop); layout();
  for(const [id,i] of [['#mpDA',liveIdx()],['#mpDB',queueIdx()]]){ const el=$(id); if(el) setTxt(el,SCENES[i].name); }
  const r=E.r; ox.strokeStyle='rgba(255,255,255,.25)'; ox.lineWidth=1; ox.strokeRect(r.x-.5,r.y-.5,r.w+1,r.h+1);
  paint(ox,r,{all:true,names:true,sel:E.sel,act:E.act,mesh:E.mesh,cross:E.drag&&E.drag.k==='pt'},1);
  if(E.snapAt&&E.drag){ ox.strokeStyle='#34f58f'; ox.lineWidth=1; ox.beginPath(); if(E.snapAt[0]!=null){ const x=r.x+E.snapAt[0]*r.w; ox.moveTo(x,r.y); ox.lineTo(x,r.y+r.h); } if(E.snapAt[1]!=null){ const y=r.y+E.snapAt[1]*r.h; ox.moveTo(r.x,y); ox.lineTo(r.x+r.w,y); } ox.stroke(); }
  if(E.draw){ const p=E.draw.pts.map(q=>[r.x+q[0]*r.w,r.y+q[1]*r.h]); ox.strokeStyle='#ffc94a'; ox.lineWidth=2; ox.beginPath(); p.forEach((q,i)=>i?ox.lineTo(...q):ox.moveTo(...q)); if(p.length&&E.hover) ox.lineTo(r.x+E.hover[0]*r.w,r.y+E.hover[1]*r.h); ox.stroke();
    p.forEach((q,i)=>{ ox.beginPath(); ox.arc(q[0],q[1],i?4:7,0,7); ox.fillStyle='#ffc94a'; ox.fill(); }); }
}
/* ---------- mouse ---------- */
const norm=e=>{ const b=ov.getBoundingClientRect(); return [(e.clientX-b.left-E.r.x)/E.r.w,(e.clientY-b.top-E.r.y)/E.r.h]; };
const distPx=(a,b)=>Math.hypot((a[0]-b[0])*E.r.w,(a[1]-b[1])*E.r.h);
function hitSurface(p){ const l=[...map.surfaces.filter(s=>s.src.k!=='mask'),...map.surfaces.filter(s=>s.src.k==='mask')].reverse(); const s=cur(); if(s&&!s.lock&&inside(outline(s),...p)) return s; return l.find(s=>inside(outline(s),...p)); }
function snapPt(p,s,free){
  E.snapAt=null; if(!E.snap||free) return p; const T=8, xs=[0,.5,1], ys=[0,.5,1];
  for(const o of map.surfaces) if(o!==s) for(const q of (o.type==='ellipse'?[]:o.pts)){ if(distPx(p,q)<T*1.3){ E.snapAt=[q[0],q[1]]; return q.slice(); } xs.push(q[0]); ys.push(q[1]); }
  const near=(v,l,k)=>{ let b=null,bd=T/k; for(const c of l){ const d=Math.abs(c-v); if(d<bd){ bd=d; b=c; } } return b; };
  const x=near(p[0],xs,E.r.w), y=near(p[1],ys,E.r.h); if(x!=null||y!=null) E.snapAt=[x,y]; return [x??p[0],y??p[1]];
}
function down(e){
  if(document.activeElement&&document.activeElement!==document.body) document.activeElement.blur();
  e.preventDefault(); const p=norm(e); ov.setPointerCapture(e.pointerId);
  if(e.button===1){ E.drag={k:'pan',x:e.clientX,y:e.clientY}; return; }
  if(E.draw){ if(e.button===2){ E.draw.pts.pop(); return; } if(E.draw.pts.length>2&&distPx(p,E.draw.pts[0])<12){ endDraw(true); return; }
    if(E.draw.pts.length<MAXP) E.draw.pts.push(snapPt(p,null,e.ctrlKey)); else toast('A shape can have up to '+MAXP+' points.'); return; }
  const s=cur();
  if(s&&!s.lock){ const h=handles(s,E.mesh); let b=-1,bd=16; h.forEach((q,i)=>{ const d=distPx(p,q); if(d<bd){ bd=d; b=i; } });
    if(b>=0){ if(e.button===2){ if(s.type==='poly'){ if(s.pts.length>3){ s.pts.splice(b,1); E.act=-1; done(); render(); } else toast('A shape needs at least 3 points.'); } return; }
      E.act=b; E.drag={k:'pt',i:b,last:p,at:h[b].slice(),s}; return; } }
  if(e.button===2) return;
  const t=hitSurface(p);
  if(e.shiftKey&&s){ const n=nearEdge(s,p);
    if(n.d<14){ if(addDot(s,n,n.at)) E.drag={k:'pt',i:n.i+1,last:p,at:n.at.slice(),s,fresh:true}; return; }      // on a side: the new dot can be pulled straight away
    if(!t||t===s){ E.drag={k:t&&!s.lock?'body':'pan',last:p,s,moved:false,x:e.clientX,y:e.clientY,click:true,add:n}; return; } }   // elsewhere: a click (not a drag) puts the dot right there
  if(t){ if(t.id!==E.sel){ select(t.id); render(); } E.act=-1; if(!t.lock) E.drag={k:'body',last:p,s:t,moved:false,x:e.clientX,y:e.clientY}; }
  else { E.drag={k:'pan',x:e.clientX,y:e.clientY,click:true}; }
}
function moveP(e){
  const p=norm(e), d=E.drag; E.hover=p; if(!d) return; const fine=e.shiftKey&&!d.fresh, k=fine?.1:1;     // Shift = 10x finer
  if(d.k==='pan'){ if(Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y)>3||!d.click){ d.click=false; E.view.x+=e.clientX-d.x; E.view.y+=e.clientY-d.y; d.x=e.clientX; d.y=e.clientY; } return; }
  const dx=(p[0]-d.last[0])*k, dy=(p[1]-d.last[1])*k; d.last=p;
  if(d.k==='pt'){ d.at[0]+=dx; d.at[1]+=dy; const q=meshOn(d.s,E.mesh)||fine?(E.snapAt=null,d.at):snapPt(d.at,d.s,e.ctrlKey); setHandle(d.s,E.mesh,d.i,q[0],q[1]); }
  else { if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4) return; d.moved=true; d.s.pts=d.s.pts.map(q=>[q[0]+dx,q[1]+dy]); }
  changed();
}
function upP(){ const d=E.drag; E.drag=null; E.snapAt=null; if(!d) return; if(d.add&&!d.moved&&(d.k!=='pan'||d.click)){ addDot(d.s,d.add,d.last); return; } if(d.k==='pan'){ if(d.click){ select(''); render(); } } else if(d.k==='pt'||d.moved) done(); }
function dbl(e){ const s=cur(); if(!s||s.lock||s.type!=='poly'||E.draw||e.shiftKey) return; const p=norm(e), n=nearEdge(s,p); if(n.d<14&&n.t>.03&&n.t<.97) addDot(s,n,p); }
/* the side of a shape closest to a point: i = side number, d = distance in pixels, t = how far along, at = the spot on the side */
function nearEdge(s,p){ let r={d:1e9}; const q=s.pts;
  q.forEach((a,i)=>{ const c=q[(i+1)%q.length], vx=(c[0]-a[0])*E.r.w, vy=(c[1]-a[1])*E.r.h, wx=(p[0]-a[0])*E.r.w, wy=(p[1]-a[1])*E.r.h, t=Math.max(0,Math.min(1,(wx*vx+wy*vy)/(vx*vx+vy*vy||1))), d=Math.hypot(wx-vx*t,wy-vy*t);
    if(d<r.d) r={i,d,t,at:[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]}; }); return r; }
/* SHIFT + CLICK: one more dot. A 4-corner surface becomes a free shape; a meshed surface gets one more column or row. */
function addDot(s,n,at){
  if(s.lock){ toast('This surface is locked. Unlock it to add dots.'); return false; }
  if(s.type==='ellipse'&&!s.mesh){ toast('A circle has no dots on its edge. Use Mesh warp to bend it, or Draw shape.'); return false; }
  if(s.mesh){ const m=s.mesh, [u,v]=warp(s.pts).inv(...at), col=Math.min(Math.abs(v),Math.abs(1-v))<Math.min(Math.abs(u),Math.abs(1-u));
    if((col?m.c:m.r)>=8){ toast('A mesh can have up to 8 '+(col?'columns.':'rows.')); return false; }
    s.mesh=newMesh(m.c+(col?1:0),m.r+(col?0:1),m); E.mesh=true; E.act=-1; done(); render(); toast(col?'Mesh column added':'Mesh row added'); return false; }
  if(s.pts.length>=MAXP){ toast('A shape can have up to '+MAXP+' dots.'); return false; }
  if(s.type==='quad'){ s.type='poly'; s.mesh=null; E.mesh=false; toast('This surface is now a free shape: the picture lies flat in it. Ctrl+Z undoes it.'); }
  s.pts.splice(n.i+1,0,at.slice()); E.act=n.i+1; done(); render(); return true;
}
function wheel(e){ e.preventDefault(); const m=ov.getBoundingClientRect(), z=Math.max(.3,Math.min(12,E.view.z*Math.exp(-e.deltaY*.0015))), f=z/E.view.z, x=e.clientX-m.left-m.width/2, y=e.clientY-m.top-m.height/2;
  E.view.x=x-(x-E.view.x)*f; E.view.y=y-(y-E.view.y)*f; E.view.z=z; buttons(); }
/* ---------- keyboard ---------- */
function key(e){
  if(OUTPUT) return false; const inField=e.target&&e.target.tagName&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  if(e.code==='KeyM'&&e.shiftKey&&!inField){ if(!e.repeat) toggle(); return true; }
  if(!E.open) return false;
  if(e.code==='Escape'){ if(inField) e.target.blur(); else if(E.draw) endDraw(false); else if(E.act>=0) E.act=-1; else toggle(false); return true; }
  if(inField) return false; const s=cur();
  if(e.ctrlKey||e.metaKey){ if(e.code==='KeyZ'){ e.preventDefault(); e.shiftKey?step(hist.redo,hist.undo):step(hist.undo,hist.redo); } else if(e.code==='KeyY'){ e.preventDefault(); step(hist.redo,hist.undo); } else if(e.code==='KeyD'){ e.preventDefault(); dupSel(); } return true; }
  if(e.code==='KeyM'){ toggle(false); return false; }
  if(e.code==='Enter'){ if(E.draw){ e.preventDefault(); endDraw(true); } return true; }
  if(e.code==='Delete'||e.code==='Backspace'){ if(E.draw) E.draw.pts.pop(); else removeSel(); return true; }
  if(e.code==='Tab'){ e.preventDefault(); if(s){ const n=handles(s,E.mesh).length; E.act=E.act<0?0:(E.act+(e.shiftKey?n-1:1))%n; } return true; }
  const a={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];
  if(a){ e.preventDefault(); if(s&&!s.lock){ const h=S.resH||1080, k=e.shiftKey?10:1, dx=a[0]*k/(h*W/H), dy=a[1]*k/h;
      if(E.act>=0){ const q=handles(s,E.mesh)[E.act]; setHandle(s,E.mesh,E.act,q[0]+dx,q[1]+dy); } else s.pts=s.pts.map(q=>[q[0]+dx,q[1]+dy]);
      changed(); clearTimeout(key.t); key.t=setTimeout(done,400); } return true; }
  return false;                                                // everything else still plays the show
}
/* ---------- panels ---------- */
function build(){
  root=document.createElement('div'); root.id='mapper';
  root.innerHTML=`<header class="glass"><b class="mt">PROJECTION <em>MAPPING</em></b>
    <button class="btn" data-a="on" id="mpOn"></button><span class="sep"></span>
    <button class="btn sm" data-a="undo" id="mpUndo" title="Undo (Ctrl+Z)">Undo</button><button class="btn sm" data-a="redo" id="mpRedo" title="Redo (Ctrl+Y)">Redo</button>
    <button class="btn sm" data-a="snap" id="mpSnap" title="Points snap to other surfaces and to the edges and centre. Hold Ctrl while dragging to turn it off for a moment">Snap</button>
    <label title="Lines and handles drawn on the projector, so you can line up while looking at the wall">Guides on projector <select id="mpGuides"><option value="off">Off</option><option value="sel">Selected surface</option><option value="all">All surfaces</option></select></label>
    <label>Output shape <select id="mpAspect">${ASPECTS.map(a=>`<option value="${a[0]}">${a[1]}</option>`).join('')}</select></label>
    <span class="grow"></span><button class="btn sm" data-a="fit" id="mpFit" title="Fit the whole output in view. Wheel = zoom, drag empty space = move"></button>
    <button class="btn sm" data-a="out">Output window</button><button class="btn on" data-a="close">Done</button></header>
  <aside class="glass" id="mpLeft"><div class="sect">ADD</div>
    <div class="mpAdd"><button class="btn" data-a="quad">Surface</button><button class="btn" data-a="ellipse">Circle</button><button class="btn" data-a="tri">Triangle</button><button class="btn" data-a="draw" id="mpDraw">Draw shape</button><button class="btn" data-a="mask" id="mpMask" title="A black shape that blocks light, for example over a window or a door">Draw mask</button><button class="btn" data-a="file">Image / video</button></div>
    <div class="sect">SURFACES <i id="mpCount"></i></div><div id="mpList"></div>
    <div class="sect">LOOKS <i>what's on each surface</i></div><div id="mpLooks"></div>
    <div class="row"><button class="btn sm" data-a="savelook" id="mpSave">Save a look</button><button class="btn sm ghost" data-a="export">Export</button><button class="btn sm ghost" data-a="import">Import</button></div></aside>
  <main id="mpMid"><canvas id="mpOv"></canvas><div id="mpEmpty"><b>No surfaces yet</b><p>A surface is one flat thing you're projecting onto: a wall, a box side, a screen. Add one, then drag its corners until they sit on the real corners.</p><button class="btn on" data-a="quad">Add a surface</button> <button class="btn" data-a="starter">Three-panel starter</button></div><p id="mpHelp"></p></main>
  <aside class="glass" id="mpRight"></aside><input type="file" id="mpFile" accept="image/*,video/*" multiple hidden><input type="file" id="mpImp" accept=".json,application/json" hidden>`;
  document.body.appendChild(root); mid=$('#mpMid'); ov=$('#mpOv'); ox=ov.getContext('2d');
  ov.addEventListener('pointerdown',down); ov.addEventListener('pointermove',moveP); ov.addEventListener('pointerup',upP); ov.addEventListener('pointercancel',upP);
  ov.addEventListener('dblclick',dbl); ov.addEventListener('wheel',wheel,{passive:false}); ov.addEventListener('contextmenu',e=>e.preventDefault());
  const act={on:toggleOn,undo:()=>step(hist.undo,hist.redo),redo:()=>step(hist.redo,hist.undo),snap:()=>{E.snap=!E.snap;buttons();},fit:()=>{E.view={z:1,x:0,y:0};buttons();},out:openOutput,close:()=>toggle(false),
    quad:()=>addSurface('quad'),ellipse:()=>addSurface('ellipse'),tri:()=>addSurface('poly'),draw:()=>E.draw?endDraw(false):startDraw(false),mask:()=>E.draw?endDraw(false):startDraw(true),file:()=>{fileInto=null;$('#mpFile').click();},
    savelook:()=>{E.saving=!E.saving;buttons();},export:exportMap,import:()=>$('#mpImp').click(),starter,
    del:removeSel,dup:dupSel,up:()=>order(1),down:()=>order(-1),rotl:()=>turn(-1,1),rotr:()=>turn(1,1),smaller:()=>turn(0,1/1.05),bigger:()=>turn(0,1.05),
    full:()=>{const s=cur();if(!s||s.lock)return;if(s.type==='poly'){toast('Fill output works on surfaces and circles.');return;}s.pts=[[0,0],[1,0],[1,1],[0,1]];s.mesh=null;E.mesh=false;done();render();},
    square:()=>{const s=cur();if(!s||s.lock||s.type==='poly')return;const b=bbox(s.pts);s.pts=[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]];done();},
    corners:()=>{E.mesh=false;E.act=-1;renderInspector();},mesh:()=>{const s=cur();if(!s)return;if(!s.mesh){s.mesh=newMesh(3,3);done();}E.mesh=true;E.act=-1;renderInspector();},
    unmesh:()=>{const s=cur();if(!s)return;s.mesh=null;E.mesh=false;E.act=-1;done();renderInspector();},
    srcA:()=>flipSrc('a'),srcB:()=>flipSrc('b'),custom:()=>flipSrc(''),fx:()=>{const s=cur();s.fx=!s.fx;done();render();},
    turnc:()=>{const s=cur();s.rot=(s.rot+1)%4;done();renderInspector();},flipX:()=>flip('flipX'),flipY:()=>flip('flipY'),
    forget:async()=>{const s=cur();const id=s&&s.src.id;if(!id)return;map.media=map.media.filter(m=>m.id!==id);const fix=o=>{if(o.src.k==='media'&&o.src.id===id)o.src={k:'mix'};};map.surfaces.forEach(fix);map.looks.forEach(L=>{if(L)Object.values(L).forEach(fix);});hist.cur=snap();hist.undo=[];hist.redo=[];changed();render();try{await dbDo('readwrite',st=>st.delete(id));}catch(e){}}};
  const flip=k=>{const s=cur();s[k]=!s[k];done();renderInspector();};
  root.addEventListener('click',e=>{ const b=e.target.closest('[data-a]'); if(b){ b.blur(); act[b.dataset.a](); return; }
    const li=e.target.closest('[data-look]'); if(li){ li.blur(); const i=+li.dataset.look; look(i,E.saving||e.shiftKey); E.saving=false; render(); return; }
    const t=e.target.closest('[data-tog]'); if(t){ t.blur(); const s=map.surfaces.find(x=>x.id===t.closest('[data-id]').dataset.id); s[t.dataset.tog]=!s[t.dataset.tog]; done(); render(); return; }
    const r=e.target.closest('[data-id]'); if(r){ select(r.dataset.id); render(); } });
  $('#mpGuides').value=E.guides; $('#mpGuides').onchange=e=>{ E.guides=e.target.value; e.target.blur(); };
  $('#mpAspect').onchange=e=>{ map.aspect=e.target.value; e.target.blur(); done(); resizeSoon(); };
  $('#mpFile').onchange=e=>{ const f=[...e.target.files]; e.target.value=''; addFiles(f,fileInto); fileInto=null; };
  $('#mpImp').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ const j=JSON.parse(await f.text()); if(!Array.isArray(j.surfaces)) throw 0; map=cleanMap(j); select(''); done(); resizeSoon(); render(); toast('Mapping imported. Undo brings the old surfaces back.'); }catch(err){ toast('That file is not a Midnight VJ mapping.'); } };
  mid.addEventListener('dragover',e=>e.preventDefault()); mid.addEventListener('drop',e=>{ e.preventDefault(); addFiles([...e.dataTransfer.files],hitSurface(norm(e))||null); });
  // inspector fields
  const R=$('#mpRight');
  R.addEventListener('input',e=>{ const s=cur(), k=e.target.dataset.k; if(!s||!k) return;
    if(k==='name'){ s.name=e.target.value.slice(0,40); renderList(); } else if(k==='color') s.src.c=e.target.value;
    else if(e.target.type==='range'){ s[k]=+e.target.value; const o=e.target.previousElementSibling.querySelector('i'); if(o) o.textContent=fmt(k,s[k]); } else return; changed(); });
  R.addEventListener('change',e=>{ const s=cur(), k=e.target.dataset.k; if(!s||!k) return; const v=e.target.value;
    if(k==='src'){ const [a,...b]=v.split(':'), x=b.join(':'); if(a==='add'){ fileInto=s; renderInspector(); $('#mpFile').click(); return; }
      s.src=a==='vis'?{k:a,i:+x}:a==='media'?{k:a,id:x}:a==='cam'?{k:a,dev:x}:a==='color'?{k:a,c:'#ff4d6d'}:{k:a};
      const n=new Set(map.surfaces.filter(q=>q.on&&q.src.k==='vis').map(q=>q.src.i)).size; if(n>MAX_VIS) toast('Up to '+MAX_VIS+' different visuals can run at once. The extra ones show the full show instead.'); }
    else if(k==='mc'||k==='mr'){ const m=s.mesh; s.mesh=newMesh(k==='mc'?+v:m.c,k==='mr'?+v:m.r,m); E.act=-1; }
    else if(k==='smooth') s.mesh.smooth=e.target.checked;
    else if(k==='rate') s.rate=+v; else if(ENUM[k]) s[k]=v;
    done(); if(e.target.type!=='text'){ e.target.blur(); if(e.target.type!=='range'&&e.target.type!=='color') render(); } });
  R.addEventListener('dblclick',e=>{ const k=e.target.dataset.k, s=cur(); if(s&&e.target.type==='range'){ s[k]=DEF[k]; done(); renderInspector(); } });
}
let fileInto=null;
/* SHOWS: Visual A / Visual B / Custom. Custom brings back what the surface showed before. */
const lastCustom=new Map();
function flipSrc(d){ const s=cur(); if(!s) return; const ab=s.src.k==='a'||s.src.k==='b'; if(!ab) lastCustom.set(s.id,clone(s.src));
  if(d) s.src={k:d}; else if(ab) s.src=clone(lastCustom.get(s.id)||{k:'mix'}); done(); render(); }
function starter(){ const P=[[[.08,.28],[.36,.18],[.36,.86],[.08,.76]],[[.38,.18],[.62,.18],[.62,.86],[.38,.86]],[[.64,.18],[.92,.28],[.92,.76],[.64,.86]]]; P.forEach((p,i)=>pushSurface('quad',p,{fit:i===1?'cover':'window'},true)); done(); render(); }
function exportMap(){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.assign({app:'Midnight VJ mapping'},map),null,1)],{type:'application/json'})); a.download='midnight-vj-mapping.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); }
const fmt=(k,v)=>k==='zoom'?v.toFixed(2)+'x':k==='hue'?Math.round(v*360)+'°':Math.round(v*100)+'%';
function srcName(s){ const x=s.src; return x.k==='vis'?SCENES[x.i].name:x.k==='media'?((map.media.find(m=>m.id===x.id)||{}).name||'Missing file'):{mix:'Full show',a:'Visual A',b:'Visual B',live:'Live visual',cam:'Camera',color:'Colour',pal:'Palette colour',line:'Neon outline',grid:'Test pattern',mask:'Mask'}[x.k]; }
function buttons(){
  if(!root) return; const on=(id,v)=>$(id).classList.toggle('on',!!v);
  $('#mpOn').textContent=map.on?'Mapping ON':'Mapping OFF'; on('#mpOn',map.on); on('#mpSnap',E.snap); on('#mpDraw',E.draw&&!E.draw.mask); on('#mpMask',E.draw&&E.draw.mask); on('#mpSave',E.saving);
  $('#mpSave').textContent=E.saving?'Choose a slot 1–8':'Save a look'; $('#mpUndo').disabled=!hist.undo.length; $('#mpRedo').disabled=!hist.redo.length; $('#mpFit').textContent='Fit · '+Math.round(E.view.z*100)+'%'; $('#mpAspect').value=map.aspect;
  $('#mpEmpty').style.display=map.surfaces.length||E.draw?'none':''; $('#mpLooks').classList.toggle('saving',E.saving);
  const h=E.draw?'Click to add points · right-click removes the last one · Enter = finish · Esc = cancel':!map.surfaces.length?'':!map.on?'Mapping is off: the projector shows the full picture. Switch it on at the top left.':'Drag points or the whole surface · Shift+click = add a dot · Shift+drag = fine · arrows = 1 pixel (Shift 10) · Tab = next point · wheel = zoom'; $('#mpHelp').textContent=h;
}
function renderList(){
  $('#mpCount').textContent=map.surfaces.length||'';
  $('#mpList').innerHTML=map.surfaces.map((s,n)=>`<div class="mpS${s.id===E.sel?' sel':''}${s.on?'':' off'}" data-id="${esc(s.id)}"><b style="background:${SURF_COL[n%SURF_COL.length]}">${n+1}</b><span>${esc(s.name)}<small>${esc(srcName(s))}${s.beat!=='off'?' · '+s.beat:''}${FXSRC.includes(s.src.k)&&s.fx?' · FX':''}</small></span><button data-tog="lock" title="Lock the shape so it can't be moved by accident" class="${s.lock?'yes':''}">${s.lock?'LOCKED':'LOCK'}</button><button data-tog="on" title="Show / hide" class="${s.on?'yes':''}">${s.on?'ON':'OFF'}</button></div>`).reverse().join('');
}
function renderInspector(){
  const R=$('#mpRight'), s=cur(); if(!R) return;
  if(!s){ R.innerHTML='<p class="hint">Select a surface to change what it shows, how it looks and how it moves with the beat.</p>'; return; }
  const sl=(k,l,mn=0,mx=1,st=.01)=>`<label><span>${l}<i>${fmt(k,s[k])}</i></span><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${s[k]}"></label>`;
  const slider=sl; const opt=(v,l,on)=>`<option value="${esc(v)}"${on?' selected':''}>${esc(l)}</option>`;
  const seg=(items)=>`<div class="seg">${items.map(([a,l,on])=>`<button data-a="${a}" class="${on?'on':''}">${l}</button>`).join('')}</div>`;
  const x=s.src, mask=x.k==='mask', ab=x.k==='a'||x.k==='b', pic=['mix',...FXSRC,'media','cam'].includes(x.k), camKnown=cams.some(c=>c.deviceId===x.dev);
  const src=`<select data-k="src"><optgroup label="Midnight VJ">${opt('mix','Full show (visuals + effects + text)',x.k==='mix')}${opt('live','Live visual (no text or transitions)',x.k==='live')}${opt('line','Neon outline (palette colour)',x.k==='line')}${opt('pal','Palette colour',x.k==='pal')}</optgroup>
    <optgroup label="Its own visual">${SCENES.map((c,i)=>opt('vis:'+i,c.name,x.k==='vis'&&x.i===i)).join('')}</optgroup>
    <optgroup label="Your media">${map.media.map(m=>opt('media:'+m.id,m.name,x.k==='media'&&x.id===m.id)).join('')}${x.k==='media'&&!map.media.some(m=>m.id===x.id)?opt('media:'+x.id,'Missing file',true):''}${opt('add','Add image or video…',false)}</optgroup>
    <optgroup label="Camera">${opt('cam:','Default camera',x.k==='cam'&&!camKnown)}${cams.map(c=>opt('cam:'+c.deviceId,c.label||'Camera',x.k==='cam'&&x.dev===c.deviceId)).join('')}</optgroup>
    <optgroup label="Utility">${opt('color','Solid colour',x.k==='color')}${opt('grid','Test pattern (for lining up)',x.k==='grid')}${opt('mask','Mask (black, blocks light)',mask)}</optgroup></select>`;
  R.innerHTML=`<input type="text" data-k="name" maxlength="40" value="${esc(s.name)}" title="Name">
    <h4>SHOWS</h4><div class="seg abc"><button data-a="srcA" class="${x.k==='a'?'on':''}" title="Follows the crossfader: fades from A to B while Visual B surfaces fade from B to A">Visual A<small id="mpDA">${esc(SCENES[liveIdx()].name)}</small></button><button data-a="srcB" class="${x.k==='b'?'on':''}" title="Follows the crossfader: fades from B to A while Visual A surfaces fade from A to B">Visual B<small id="mpDB">${esc(SCENES[queueIdx()].name)}</small></button><button data-a="custom" class="${ab?'':'on'}" title="Choose what this surface shows">Custom<small>choose below</small></button></div>${ab?'':src}
    ${FXSRC.includes(x.k)?`<button class="btn fxbtn${s.fx?' on':''}" data-a="fx" title="Put the FX faders, drop hits, shake, tile and duotone on this surface's visual">Effects ${s.fx?'ON':'OFF'}</button>`:x.k==='mix'?'<p class="hint">The full show always includes the effects.</p>':''}${x.k==='color'?`<input type="color" data-k="color" value="${x.c}">`:''}${x.k==='line'?slider('lw','Line width',.02,1):''}${x.k==='media'?'<button class="btn sm ghost" data-a="forget">Remove this file from the library</button>':''}
    ${pic?`<label><span>Picture placement</span><select data-k="fit">${opt('cover','Fill, keep proportions',s.fit==='cover')}${opt('stretch','Stretch to the surface',s.fit==='stretch')}${opt('window','Window onto one big picture',s.fit==='window')}</select></label>${slider('zoom','Zoom',1,8,.05)}${slider('px','Pan left / right',-1,1)}${slider('py','Pan up / down',-1,1)}
    <div class="seg"><button data-a="turnc">Turn 90°</button><button data-a="flipX" class="${s.flipX?'on':''}">Mirror ↔</button><button data-a="flipY" class="${s.flipY?'on':''}">Mirror ↕</button></div>`:''}
    <h4>SHAPE</h4>${s.type!=='poly'?seg([['corners','Corners',!meshOn(s,E.mesh)],['mesh','Mesh warp',meshOn(s,E.mesh)]]):'<p class="hint">Shift+click adds a dot. Right-click a dot to remove it.</p>'}
    ${meshOn(s,E.mesh)?`<div class="two"><label><span>Columns</span><select data-k="mc">${[1,2,3,4,5,6,7,8].map(n=>opt(n,n,n===s.mesh.c)).join('')}</select></label><label><span>Rows</span><select data-k="mr">${[1,2,3,4,5,6,7,8].map(n=>opt(n,n,n===s.mesh.r)).join('')}</select></label></div><label class="ck"><input type="checkbox" data-k="smooth"${s.mesh.smooth?' checked':''}> Smooth curves (off = straight folds)</label><button class="btn sm ghost" data-a="unmesh">Remove mesh</button>`:''}
    <div class="seg"><button data-a="rotl" title="Rotate 1° left">⟲ 1°</button><button data-a="rotr" title="Rotate 1° right">1° ⟳</button><button data-a="smaller" title="5% smaller">− Size</button><button data-a="bigger" title="5% bigger">+ Size</button></div>
    ${s.type!=='poly'?'<div class="seg"><button data-a="square">Straighten</button><button data-a="full">Fill output</button></div>':''}
    <h4>LOOK</h4>${slider('op','Opacity')}${slider('feather','Soft edge')}${mask?'':slider('bright','Brightness',0,2)+slider('hue','Hue shift')+slider('sat','Saturation',0,2)+`<label><span>Blend</span><select data-k="blend">${opt('normal','Normal',s.blend==='normal')}${opt('add','Add light',s.blend==='add')}${opt('screen','Screen',s.blend==='screen')}</select></label>`}
    ${mask?'':`<h4>BEAT</h4><label><span>Movement</span><select data-k="beat">${[['off','Steady'],['pulse','Pulse on the beat'],['kick','Flash on the kick drum'],['chase','Chase, one surface after another'],['alternate','Alternate, every other surface'],['random','Random']].map(o=>opt(o[0],o[1],s.beat===o[0])).join('')}</select></label>
    ${s.beat==='off'?'':(s.beat==='kick'?'':`<label><span>Speed</span><select data-k="rate">${[[.25,'Every bar'],[.5,'Every 2 beats'],[1,'Every beat'],[2,'Twice a beat'],[4,'4 times a beat']].map(o=>opt(o[0],o[1],s.rate===o[0])).join('')}</select></label>`)+slider('depth','Amount')}`}
    <h4>ARRANGE</h4><div class="seg"><button data-a="up">Forward</button><button data-a="down">Back</button><button data-a="dup" title="Ctrl+D">Duplicate</button><button data-a="del" class="del">Delete</button></div>`;
}
function render(){ if(!root||!E.open) return; renderList(); renderInspector(); buttons();
  $('#mpLooks').innerHTML=map.looks.map((L,i)=>`<button data-look="${i}" class="${L?'has':''}${curLook===i&&L?' cur':''}" title="${L?'Click = switch to this look':'Empty'} · Shift+click = save here · CLIP STOP ${i+1} on the APC40">${i+1}</button>`).join(''); }

function init(){
  if(CH) CH.addEventListener('message',onMessage);
  if(OUTPUT){ addEventListener('resize',()=>setTimeout(drawOutGuide,300)); return; }
  build(); $('#projBtn').onclick=()=>toggle(); load();
  addEventListener('pagehide',()=>{ if(saveT){ clearTimeout(saveT); save(); } });
  addEventListener('beforeunload',()=>{ if(CH) CH.postMessage({type:'mapguide',g:null}); });
}
return {init,initGL,begin,ready,videoTimes,audio,target,composite,needs,aspect,key,look,leds,toggle,toggleOn,get map(){return map;},get edit(){return E;}};
})();
