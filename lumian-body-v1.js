(() => {
'use strict';
const groups=[
 ['어깨·목 주변',/^(Deltoid_|Trapezius_Upper)/,8],
 ['등',/^(Latissimus_|Trapezius_(Middle|Lower)|Erector_)/,8],
 ['가슴·옆구리',/^(Pectoralis_|Serratus_|External_Oblique)/,7],
 ['복부',/^Rectus_(Upper|Lower)/,7],
 ['팔',/^(Biceps_(Long|Short)|Brachioradialis|Forearm_|Triceps_)/,11],
 ['골반·엉덩이',/^Gluteus_/,6],
 ['허벅지',/^(Adductors|Biceps_Femoris|Semitendinosus|Rectus_Femoris|Vastus_)/,9],
 ['종아리·정강이',/^(Gastrocnemius|Tibialis_Anterior)/,9]
];
const labelMap={Adductors:'허벅지 안쪽',Biceps_Femoris:'허벅지 뒤쪽',Biceps_Long:'위팔 앞쪽(바깥)',Biceps_Short:'위팔 앞쪽(안쪽)',Brachioradialis:'아래팔 바깥쪽',Deltoid_Anterior:'어깨 앞쪽',Deltoid_Lateral:'어깨 옆쪽',Deltoid_Posterior:'어깨 뒤쪽',Erector_Spinae:'척추 주변',External_Oblique:'옆구리',Forearm_Extensors:'아래팔 뒤쪽',Forearm_Flexors:'아래팔 앞쪽',Gastrocnemius:'종아리 뒤쪽',Gluteus_Maximus:'엉덩이 뒤쪽',Gluteus_Medius:'골반 옆쪽',Latissimus_Dorsi:'등 옆쪽',Pectoralis_Lower:'가슴 아래쪽',Pectoralis_Middle:'가슴 중앙',Pectoralis_Upper:'가슴 위쪽',Rectus_Femoris:'허벅지 앞쪽',Rectus_Lower:'아랫배',Rectus_Upper:'윗배',Semitendinosus:'허벅지 뒤 안쪽',Serratus_Anterior:'갈비뼈 옆쪽',Tibialis_Anterior:'정강이',Trapezius_Lower:'등 아래쪽',Trapezius_Middle:'등 가운데',Trapezius_Upper:'목·어깨 주변',Triceps_Lateral:'위팔 뒤 바깥쪽',Triceps_Long:'위팔 뒤쪽',Vastus_Lateralis:'허벅지 바깥쪽',Vastus_Medialis:'허벅지 앞 안쪽'};
// Available without WebGL or a successfully downloaded model.
const fallbackNames=Object.keys(labelMap).flatMap(n=>[n+'_L',n+'_R']);
const byId=id=>document.getElementById(id);
const d=byId('lumianBodyDialog'),status=byId('lbStatus');let canvas=byId('lbCanvas'),observer=null;
if(!d||!canvas||!status)return;
let names=fallbackNames,selection=new Set(),renderer=null,loading=null,geometry=null,abort=null,yaw=0,zoom=1,pan=0,frameId=0,pointer=null;
function label(n){const k=n.slice(0,-2);return (n.endsWith('_L')?'왼쪽 ':'오른쪽 ')+(labelMap[k]||k)}
function groupNames(g){return names.filter(n=>g[1].test(n))}
function sync(){
 byId('lbCount').textContent=selection.size?'선택한 근육 '+selection.size+'곳':'선택한 부위 없음';
 const container=byId('lbSelected');container.replaceChildren();
 if(!selection.size){container.textContent='모델을 눌러 관리할 부위를 선택하세요.'}
 else for(const n of selection){const b=document.createElement('button');b.type='button';b.textContent=label(n)+' ×';b.setAttribute('aria-label',label(n)+' 선택 해제');b.addEventListener('click',()=>toggle(n));container.append(b)}
 const regions=byId('lbRegions');regions.replaceChildren();
 for(const g of groups){const ns=groupNames(g);if(!ns.length)continue;const b=document.createElement('button');b.type='button';b.textContent=g[0];b.setAttribute('aria-pressed',String(ns.every(n=>selection.has(n))));b.addEventListener('click',()=>{const remove=ns.every(n=>selection.has(n));for(const n of ns)remove?selection.delete(n):selection.add(n);sync()});regions.append(b)}
 byId('lbRecommend').disabled=!selection.size;
 byId('lbFront').setAttribute('aria-pressed',String(Math.abs(Math.sin(yaw/2))<.02));
 byId('lbBack').setAttribute('aria-pressed',String(Math.abs(Math.cos(yaw/2))<.02));
 schedule();
}
function toggle(n){if(!n||n==='Ceramic'||!names.includes(n))return;selection.has(n)?selection.delete(n):selection.add(n);sync()}
function schedule(){if(!renderer||!d.open||frameId)return;frameId=requestAnimationFrame(()=>{frameId=0;if(d.open)renderer.draw(false)})}
function programIds(){const ids=new Set(groups.filter(g=>[...selection].some(n=>g[1].test(n))).map(g=>g[2]));if(ids.size>1)ids.add(11);return [...ids].sort((a,b)=>a-b)}
function recommend(){const ids=programIds();if(!ids.length)return;if(typeof window.openCareFinderFromBody!=='function'){status.hidden=false;status.textContent='추천 화면을 열 수 없습니다. 기존 케어 찾기를 이용해 주세요.';return}d.close();window.openCareFinderFromBody(ids)}
function parse(buffer){
 if(buffer.byteLength<8)throw Error('invalid model');const len=new DataView(buffer).getUint32(0,true),start=4+len;
 if(start>buffer.byteLength||start%4)throw Error('invalid model header');
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,len)));
 if(meta.version!==1||!Array.isArray(meta.parts)||!Number.isFinite(meta.scale))throw Error('invalid model version');
 for(const p of meta.parts){if(typeof p.name!=='string'||![p.vertexOffset,p.indexOffset,p.count,p.vertices].every(Number.isSafeInteger)||p.vertexOffset<0||p.indexOffset<0||p.count<0||p.vertices<0||p.vertexOffset%2||p.indexOffset%2||p.vertexOffset+10*p.vertices>buffer.byteLength-start||p.indexOffset+2*p.count>buffer.byteLength-start)throw Error('invalid mesh')}
 return {meta,data:new Uint8Array(buffer,start)}
}
function makeRenderer(model){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const vs=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 n;uniform float angle;uniform vec2 scale;uniform float shift;uniform float modelScale;varying vec3 normal;void main(){float c=cos(angle),s=sin(angle);vec3 q=p*modelScale;vec3 r=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);normal=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);gl_Position=vec4(r.x*scale.x,r.y*scale.y+shift,-r.z*0.35,1.0);}');
 const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform vec3 tint;uniform bool picking;varying vec3 normal;void main(){if(picking){gl_FragColor=vec4(tint,1.0);return;}vec3 n=normalize(normal);float lit=0.48+0.42*max(0.0,dot(n,normalize(vec3(-0.4,0.65,1.0))))+0.10*max(0.0,dot(n,normalize(vec3(1.0,-0.1,-0.3))));gl_FragColor=vec4(tint*lit,1.0);}');
 const prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const p=gl.getAttribLocation(prog,'p'),n=gl.getAttribLocation(prog,'n'),u={};for(const x of ['angle','scale','shift','modelScale','tint','picking'])u[x]=gl.getUniformLocation(prog,x);
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,model.data,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.data,gl.STATIC_DRAW);
 const fbo=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();let w=0,h=0;
 function resize(){const r=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);const nw=Math.max(1,Math.round(r.width*ratio)),nh=Math.max(1,Math.round(r.height*ratio));if(w===nw&&h===nh)return;w=canvas.width=nw;h=canvas.height=nh;gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('picking framebuffer incomplete');gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 function draw(pick){resize();gl.bindFramebuffer(gl.FRAMEBUFFER,pick?fbo:null);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.DITHER);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.enableVertexAttribArray(p);gl.enableVertexAttribArray(n);gl.uniform1f(u.angle,yaw);gl.uniform2f(u.scale,.91*zoom*h/w,.91*zoom);gl.uniform1f(u.shift,pan);gl.uniform1f(u.modelScale,model.meta.scale);gl.uniform1i(u.picking,pick?1:0);
 model.meta.parts.forEach((m,i)=>{gl.vertexAttribPointer(p,3,gl.SHORT,true,10,m.vertexOffset);gl.vertexAttribPointer(n,3,gl.BYTE,true,10,m.vertexOffset+6);const color=pick?[(i+1)/255,0,0]:selection.has(m.name)?[1,.19,.18]:m.name==='Ceramic'?[.69,.71,.71]:[.83,.85,.85];gl.uniform3fv(u.tint,color);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,m.indexOffset)});
 }
 function pickAt(clientX,clientY){const r=canvas.getBoundingClientRect();draw(true);const x=Math.floor((clientX-r.left)/r.width*w),y=Math.floor((r.bottom-clientY)/r.height*h),pixel=new Uint8Array(4);if(x>=0&&x<w&&y>=0&&y<h)gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);gl.bindFramebuffer(gl.FRAMEBUFFER,null);draw(false);return model.meta.parts[pixel[0]-1]?.name}
 return {draw,pickAt,dispose(){gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteTexture(tex);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fbo);gl.deleteProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs)}};
}
// When WebGL is disabled, use a 36-view atlas rendered from the same model.
// Each pixel stores light intensity, exact visible mesh ID and opacity.
async function make2DRenderer(model){
 let ctx=canvas.getContext('2d');
 if(!ctx){const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);observer?.unobserve(old);bindCanvas();observer?.observe(canvas);ctx=canvas.getContext('2d')}
 if(!ctx)throw Error('Canvas unavailable');
 const img=new Image();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('alternate model timeout')),18000);img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(Error('alternate model unavailable'))};img.src='./lumian-body-atlas-v1.png'});
 if(img.naturalWidth!==1680||img.naturalHeight!==2640)throw Error('invalid alternate model');
 const atlas=document.createElement('canvas');atlas.width=1680;atlas.height=2640;const ac=atlas.getContext('2d',{willReadFrequently:true});ac.drawImage(img,0,0);
 const tile=document.createElement('canvas');tile.width=280;tile.height=440;const tc=tile.getContext('2d');let view=-1,source=null,rect=null,lastSelected='';
 const currentView=()=>((Math.round(yaw/(Math.PI*2)*36)%36)+36)%36;
 function draw(){
  const r=canvas.getBoundingClientRect(),dp=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(r.width*dp)),h=Math.max(1,Math.round(r.height*dp));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  const v=currentView(),key=[...selection].sort().join('|');
  if(v!==view){view=v;source=ac.getImageData(v%6*280,Math.floor(v/6)*440,280,440);lastSelected='!'}
  if(lastSelected!==key){lastSelected=key;const out=tc.createImageData(280,440),ids=new Set(model.meta.parts.map((p,i)=>selection.has(p.name)?i+1:0).filter(Boolean));
   for(let i=0;i<source.data.length;i+=4){const a=source.data[i+3];if(!a)continue;const shade=source.data[i],id=source.data[i+1],base=source.data[i+2]===1,red=ids.has(id);out.data[i]=Math.round(shade*(red?1:base ? .69 : .83));out.data[i+1]=Math.round(shade*(red ? .19 : base ? .71 : .85));out.data[i+2]=Math.round(shade*(red ? .18 : base ? .71 : .85));out.data[i+3]=a}tc.putImageData(out,0,0)}
  const tw=280/440*h*zoom,th=h*zoom,tx=(w-tw)/2,ty=(h-th)/2-pan*h/2;rect={tx,ty,tw,th,w,h};ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=true;ctx.drawImage(tile,tx,ty,tw,th)
 }
 function pickAt(clientX,clientY){draw();const r=canvas.getBoundingClientRect(),{tx,ty,tw,th,w,h}=rect;const x=Math.floor(((clientX-r.left)/r.width*w-tx)/tw*280),y=Math.floor(((clientY-r.top)/r.height*h-ty)/th*440);if(x<0||x>=280||y<0||y>=440)return;const i=(y*280+x)*4;return source.data[i+3]?model.meta.parts[source.data[i+1]-1]?.name:undefined}
 return {draw,pickAt,dispose(){source=null;atlas.width=1;atlas.height=1;tile.width=1;tile.height=1}};
}
async function load(){if(renderer||loading)return loading;status.hidden=false;status.textContent='3D 모델 불러오는 중…';loading=(async()=>{try{if(!geometry){abort=new AbortController();const timer=setTimeout(()=>abort?.abort(),18000);try{const r=await fetch('./lumian-body-v1.bin',{signal:abort.signal});if(!r.ok)throw Error('model unavailable');geometry=parse(await r.arrayBuffer())}finally{clearTimeout(timer);abort=null}}if(!d.open)return;try{renderer=makeRenderer(geometry);canvas.hidden=false;renderer.draw(false)}catch(e){renderer?.dispose();renderer=null;console.info('Lumian 3D: alternate renderer:',e.message);status.textContent='회전형 모델 불러오는 중…';renderer=await make2DRenderer(geometry)}if(!d.open){renderer?.dispose();renderer=null;return}names=geometry.meta.parts.map(p=>p.name).filter(n=>n!=='Ceramic');selection=new Set([...selection].filter(n=>names.includes(n)));status.hidden=true;canvas.hidden=false;renderer.draw(false);sync()}catch(e){if(!d.open)return;renderer?.dispose();renderer=null;canvas.hidden=true;status.hidden=false;status.textContent='3D 표시를 사용할 수 없습니다. 아래 목록에서 부위를 선택해 주세요.';byId('lbRegionDetails').open=true;console.warn('Lumian 3D:',e.message)}finally{loading=null}})();return loading}
window.openLumianBody=()=>{if(!d.open)d.showModal();sync();if(renderer)schedule();else load()};
const view=(a)=>{yaw=a;zoom=1;pan=0;sync()};
byId('lbFront').onclick=()=>view(0);byId('lbBack').onclick=()=>view(Math.PI);
byId('lbTurnLeft').onclick=()=>{yaw-=Math.PI/4;sync()};byId('lbTurnRight').onclick=()=>{yaw+=Math.PI/4;sync()};
byId('lbReset').onclick=()=>{selection.clear();view(0)};
byId('lbRecommend').onclick=recommend;
function bindCanvas(){canvas.addEventListener('pointerdown',e=>{if(!renderer||pointer)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.hypot(e.clientX-pointer.startX,e.clientY-pointer.startY)>7)pointer.moved=true;if(pointer.moved){yaw+=dx*.012;if(zoom>1)pan=Math.max(-zoom+1,Math.min(zoom-1,pan-dy*.005));schedule()}pointer.x=e.clientX;pointer.y=e.clientY});
canvas.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const p=pointer;pointer=null;if(!p.moved&&renderer)toggle(renderer.pickAt(e.clientX,e.clientY));else sync()});
canvas.addEventListener('pointercancel',()=>{pointer=null});canvas.addEventListener('lostpointercapture',()=>{pointer=null});
canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();yaw+=(e.key==='ArrowLeft'?-1:1)*Math.PI/4;sync()}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;canvas.hidden=true;status.hidden=false;status.textContent='3D 연결이 끊겼습니다. 아래 목록을 이용해 주세요.';byId('lbRegionDetails').open=true});
canvas.addEventListener('webglcontextrestored',()=>{if(d.open&&!renderer)load()});}
bindCanvas();
byId('lbZoomIn').onclick=()=>{zoom=Math.min(1.8,zoom+.2);schedule()};byId('lbZoomOut').onclick=()=>{zoom=Math.max(1,zoom-.2);pan=Math.max(-zoom+1,Math.min(zoom-1,pan));schedule()};
d.addEventListener('close',()=>{pointer=null;if(frameId){cancelAnimationFrame(frameId);frameId=0}});
if(typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);observer.observe(canvas)}
sync();
})();
