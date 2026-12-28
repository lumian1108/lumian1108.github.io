(() => {
'use strict';
const groups=[
 ['얼굴',/^Face$/,0],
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
// Korean anatomical names and plain-language normal movement, based on OpenStax Anatomy & Physiology 2e, chapter 11.
// The mesh subdivides some single muscles for visualization; these are not separate muscles.
const info={
 F:['얼굴 전체','얼굴 피부와 윤곽을 관리하는 부위입니다. 피부 고민에 맞는 페이셜 케어를 선택할 수 있습니다.'],
 Adductors:['모음근군(내전근군)','허벅지 안쪽의 여러 근육으로, 다리를 몸의 중앙 쪽으로 모으고 골반을 안정시키는 데 관여합니다.'],
 Biceps_Femoris:['넙다리두갈래근(대퇴이두근)','허벅지 뒤쪽의 햄스트링을 이루며 무릎을 굽히는 데 쓰입니다. 긴갈래는 엉덩관절을 펴는 데도 관여합니다.'],
 Biceps_Long:['위팔두갈래근 긴갈래(상완이두근 장두)','위팔 앞쪽에 있으며 팔꿈치를 굽히고 손바닥을 위로 돌리는 데 관여합니다.'],
 Biceps_Short:['위팔두갈래근 짧은갈래(상완이두근 단두)','위팔 앞쪽의 안쪽 부분으로 팔꿈치를 굽히고 손바닥을 위로 돌리는 데 관여합니다.'],
 Brachioradialis:['위팔노근(상완요골근)','아래팔 바깥쪽에 있으며 팔꿈치를 굽히는 데 관여합니다.'],
 Deltoid_Anterior:['어깨세모근 앞부분(삼각근 전면)','어깨 앞쪽에서 팔을 앞으로 들어 올리는 동작에 관여합니다.'],
 Deltoid_Lateral:['어깨세모근 중간부분(삼각근 측면)','어깨 바깥쪽에서 팔을 옆으로 들어 올리는 동작에 관여합니다.'],
 Deltoid_Posterior:['어깨세모근 뒷부분(삼각근 후면)','어깨 뒤쪽에서 팔을 뒤로 움직이는 동작에 관여합니다.'],
 Erector_Spinae:['척주세움근군(척추기립근군)','척추 양옆에 길게 자리하며 몸통을 펴고 자세를 유지하는 데 관여합니다.'],
 External_Oblique:['배바깥빗근(외복사근)','옆구리에서 몸통을 굽히거나 돌리는 데 관여하며 복벽을 지지합니다.'],
 Forearm_Extensors:['아래팔 폄근군(전완 신전근군)','아래팔 뒤쪽에 있는 여러 근육으로, 손목이나 손가락을 펴는 동작에 관여합니다.'],
 Forearm_Flexors:['아래팔 굽힘근군(전완 굴곡근군)','아래팔 앞쪽에 있는 여러 근육으로, 손목이나 손가락을 굽히고 물건을 쥐는 동작에 관여합니다.'],
 Gastrocnemius:['장딴지근(비복근)','종아리 뒤쪽에 있으며 발끝으로 서거나 걸을 때 발목을 아래로 움직이는 데 관여합니다. 무릎 굽힘도 돕습니다.'],
 Gluteus_Maximus:['큰볼기근(대둔근)','엉덩이 뒤쪽의 큰 근육으로, 일어서거나 계단을 오를 때 엉덩관절을 펴는 데 관여합니다.'],
 Gluteus_Medius:['중간볼기근(중둔근)','골반 바깥쪽에서 다리를 옆으로 움직이고 걸을 때 골반이 균형을 유지하도록 돕습니다.'],
 Latissimus_Dorsi:['넓은등근(광배근)','등 옆쪽에 넓게 퍼져 있으며 팔을 아래로 내리거나 몸쪽으로 당기는 동작에 관여합니다.'],
 Pectoralis_Lower:['큰가슴근 아래 영역(대흉근)','가슴 아래쪽에 표시된 큰가슴근 영역으로, 팔을 몸쪽으로 모으거나 안쪽으로 돌리는 데 관여합니다.'],
 Pectoralis_Middle:['큰가슴근 중앙 영역(대흉근)','가슴 중앙의 큰가슴근 영역으로, 팔을 앞쪽에서 몸의 중앙 쪽으로 모으는 데 관여합니다.'],
 Pectoralis_Upper:['큰가슴근 위 영역(대흉근)','가슴 위쪽에 표시된 큰가슴근 영역으로, 팔을 앞으로 들어 올리거나 몸쪽으로 모으는 데 관여합니다.'],
 Rectus_Femoris:['넙다리곧은근(대퇴직근)','허벅지 앞쪽의 넙다리네갈래근에 속하며 무릎을 펴고 엉덩관절을 굽히는 데 관여합니다.'],
 Rectus_Lower:['배곧은근 아래 영역(복직근)','아랫배에 표시된 배곧은근 영역으로, 몸통을 앞쪽으로 굽히고 복벽을 지지하는 데 관여합니다.'],
 Rectus_Upper:['배곧은근 위 영역(복직근)','윗배에 표시된 배곧은근 영역으로, 몸통을 앞쪽으로 굽히고 복벽을 지지하는 데 관여합니다.'],
 Semitendinosus:['반힘줄근(반건양근)','허벅지 뒤쪽 안쪽에 있는 햄스트링 근육으로 무릎을 굽히고 엉덩관절을 펴는 데 관여합니다.'],
 Serratus_Anterior:['앞톱니근(전거근)','갈비뼈 옆쪽에 있으며 어깨뼈를 앞쪽으로 움직이고 가슴벽에 안정적으로 붙도록 돕습니다.'],
 Tibialis_Anterior:['앞정강근(전경골근)','정강이 앞쪽에 있으며 발등을 위로 올리는 동작에 관여합니다.'],
 Trapezius_Lower:['등세모근 아래부분(하부 승모근)','등 위쪽 근육의 아래 섬유로 어깨뼈를 아래로 당기고 위쪽으로 돌리는 데 관여합니다.'],
 Trapezius_Middle:['등세모근 중간부분(중부 승모근)','등 가운데에 위치하며 양쪽 어깨뼈를 척추 쪽으로 모으는 데 관여합니다.'],
 Trapezius_Upper:['등세모근 위부분(상부 승모근)','목에서 어깨로 이어지며 어깨를 들어 올리고 어깨뼈를 움직이는 데 관여합니다.'],
 Triceps_Lateral:['위팔세갈래근 가쪽갈래(상완삼두근 외측두)','위팔 뒤 바깥쪽에 있으며 팔꿈치를 펴는 동작에 관여합니다.'],
 Triceps_Long:['위팔세갈래근 긴갈래(상완삼두근 장두)','위팔 뒤쪽에 있으며 팔꿈치를 펴고 어깨에서 팔을 뒤로 움직이는 데 관여합니다.'],
 Vastus_Lateralis:['가쪽넓은근(외측광근)','허벅지 바깥쪽의 넙다리네갈래근에 속하며 무릎을 펴는 데 관여합니다.'],
 Vastus_Medialis:['안쪽넓은근(내측광근)','허벅지 앞 안쪽의 넙다리네갈래근에 속하며 무릎을 펴는 데 관여합니다.']
};

// Available without WebGL or a successfully downloaded model.
const fallbackNames=['Face',...Object.keys(labelMap).flatMap(n=>[n+'_L',n+'_R'])];
const byId=id=>document.getElementById(id);
const d=byId('lumianBodyDialog'),status=byId('lbStatus');let canvas=byId('lbCanvas'),observer=null;
if(!d||!canvas||!status)return;
let names=fallbackNames,selection=new Set(),renderer=null,loading=null,geometry=null,abort=null;
// Screen-relative quaternion orbit; no angle limits or gimbal lock.
const I=[0,0,0,1];
let orientation=I.slice(),focus=[0,0,0],zoom=1,panX=0,panY=0,active=null,gesture=null,points=new Map(),busy=false,frameId=0,meshCache=null;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
function axis(x,y,z,a){let s=Math.sin(a/2);return [x*s,y*s,z*s,Math.cos(a/2)]}
function rotate(dx,dy){const q=mul(axis(1,0,0,dy),mul(axis(0,1,0,dx),orientation)),n=Math.hypot(...q);orientation=q.map(x=>x/n)}
function matrix(){const [x,y,z,w]=orientation;return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]}
let focusFrame=0;
function cancelFocus(){if(focusFrame){cancelAnimationFrame(focusFrame);focusFrame=0}}
function fit(){cancelFocus();focus=[0,0,0];zoom=1;panX=panY=0}
function coords(x,y){const r=canvas.getBoundingClientRect(),h=Math.max(r.height,1);return [(x-r.left-r.width/2)*2/h,(r.top+r.height/2-y)*2/h]}
function adjustZoom(target,from=[0,0],to=from){cancelFocus();const next=clamp(target,1,5),ratio=next/zoom;panX=clamp(to[0]+(panX-from[0])*ratio,-next*2,next*2);panY=clamp(to[1]+(panY-from[1])*ratio,-next*2,next*2);zoom=next;if(zoom<=1.001)fit();schedule()}
function muscleName(n){if(n==='Face')return '얼굴 전체';const k=n.slice(0,-2);return (n.endsWith('_L')?'왼쪽 ':'오른쪽 ')+(info[k]?.[0]||labelMap[k]||k)}
function meshData(model){
 if(meshCache)return meshCache;const v=new DataView(model.data.buffer,model.data.byteOffset,model.data.byteLength),s=model.meta.scale/32767;
 meshCache=model.meta.parts.map((p,id)=>{const positions=new Float32Array(p.vertices*3),normals=new Float32Array(p.vertices*3),idx=new Uint16Array(p.count),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.vertices;i++){const offset=p.vertexOffset+i*10;for(let k=0;k<3;k++){const value=v.getInt16(offset+k*2,true)*s;positions[i*3+k]=value;normals[i*3+k]=v.getInt8(offset+6+k)/127;lo[k]=Math.min(lo[k],value);hi[k]=Math.max(hi[k],value)}}for(let i=0;i<p.count;i++)idx[i]=v.getUint16(p.indexOffset+i*2,true);if(p.name==='Face'){lo.fill(Infinity);hi.fill(-Infinity);for(const j of idx)for(let k=0;k<3;k++){const x=positions[j*3+k];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)}}return {name:p.name,id:id+1,positions,normals,idx,center:lo.map((n,k)=>(n+hi[k])/2),span:Math.max(...lo.map((n,k)=>hi[k]-n)),screen:new Float32Array(p.vertices*4)}});
 return meshCache;
}
function focusOn(n){if(!geometry||!renderer)return;const m=meshData(geometry).find(p=>p.name===n);if(!m)return;cancelFocus();const start=focus.slice(),z=zoom,px=panX,py=panY,target=clamp(.88/Math.max(m.span,.2),2.1,3.5);let t0=null;function step(t){if(!d.open){focusFrame=0;return}if(t0===null)t0=t;const p=Math.min(1,(t-t0)/480),e=1-Math.pow(1-p,3);focus=start.map((v,i)=>v+(m.center[i]-v)*e);zoom=z+(target-z)*e;panX=px*(1-e);panY=py*(1-e);schedule();focusFrame=p<1?requestAnimationFrame(step):0}if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){focus=m.center.slice();zoom=target;panX=panY=0;schedule()}else focusFrame=requestAnimationFrame(step)}
function showInfo(){const panel=byId('lbMuscleInfo'),all=byId('lbAllMuscles'),list=byId('lbInfoList');if(!selection.size){panel.hidden=true;all.hidden=true;return}
 if(!active||!selection.has(active))active=[...selection].at(-1);const k=active==='Face'?'F':active.slice(0,-2);byId('lbInfoName').textContent=muscleName(active);byId('lbInfoArea').textContent=label(active);byId('lbInfoDescription').textContent=info[k]?.[1]||'이 모형에서 표시하는 관리 부위입니다.';panel.hidden=false;all.hidden=selection.size<2;list.replaceChildren();for(const n of selection){const item=document.createElement('div'),title=document.createElement('button'),desc=document.createElement('p');title.type='button';title.textContent=muscleName(n);title.addEventListener('click',()=>{active=n;focusOn(n);showInfo()});desc.textContent=info[n==='Face'?'F':n.slice(0,-2)]?.[1]||'관리 부위 안내';item.append(title,desc);list.append(item)}
}

function label(n){if(n==='Face')return '얼굴';const k=n.slice(0,-2);return (n.endsWith('_L')?'왼쪽 ':'오른쪽 ')+(labelMap[k]||k)}
function groupNames(g){return names.filter(n=>g[1].test(n))}
function sync(){
 byId('lbCount').textContent=selection.size?'선택한 근육 '+selection.size+'곳':'선택한 부위 없음';
 const container=byId('lbSelected');container.replaceChildren();
 if(!selection.size){container.textContent='모델을 눌러 관리할 부위를 선택하세요.'}
 else for(const n of selection){const b=document.createElement('button');b.type='button';b.textContent=label(n)+' ×';b.setAttribute('aria-label',label(n)+' 선택 해제');b.addEventListener('click',()=>toggle(n));container.append(b)}
 const regions=byId('lbRegions');regions.replaceChildren();
 for(const g of groups){const ns=groupNames(g);if(!ns.length)continue;const b=document.createElement('button');b.type='button';b.textContent=g[0];b.setAttribute('aria-pressed',String(ns.every(n=>selection.has(n))));b.addEventListener('click',()=>{const remove=ns.every(n=>selection.has(n));for(const n of ns)remove?selection.delete(n):selection.add(n);if(!remove)active=ns[0];sync()});regions.append(b)}
 byId('lbRecommend').disabled=!selection.size;
 showInfo();schedule();
}
function toggle(n){if(!n||n==='Ceramic'||!names.includes(n))return;if(selection.has(n)){selection.delete(n);if(active===n)active=null}else{selection.add(n);active=n;focusOn(n)}if(!selection.size)fit();sync()}
function schedule(){if(!renderer||!d.open||frameId)return;frameId=requestAnimationFrame(()=>{frameId=0;if(d.open)renderer.draw(false)})}
function programIds(){const ids=new Set(groups.filter(g=>[...selection].some(n=>g[1].test(n))).map(g=>g[2]));if([...ids].filter(i=>i>=6).length>1)ids.add(11);if(selection.has('Face'))for(let i=0;i<6;i++)ids.add(i);return [...ids].sort((a,b)=>a-b)}
function recommend(){const ids=programIds();if(!ids.length)return;if(typeof window.openCareFinderFromBody!=='function'){status.hidden=false;status.textContent='추천 화면을 열 수 없습니다. 기존 케어 찾기를 이용해 주세요.';return}d.close();window.openCareFinderFromBody(ids)}
function parse(buffer){
 if(buffer.byteLength<8)throw Error('invalid model');const len=new DataView(buffer).getUint32(0,true),start=4+len;
 if(start>buffer.byteLength||start%4)throw Error('invalid model header');
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,len)));
 if(meta.version!==1||!Array.isArray(meta.parts)||!Number.isFinite(meta.scale))throw Error('invalid model version');
 for(const p of meta.parts){if(typeof p.name!=='string'||![p.vertexOffset,p.indexOffset,p.count,p.vertices].every(Number.isSafeInteger)||p.vertexOffset<0||p.indexOffset<0||p.count<0||p.vertices<0||p.vertexOffset%2||p.indexOffset%2||p.vertexOffset+10*p.vertices>buffer.byteLength-start||p.indexOffset+2*p.count>buffer.byteLength-start)throw Error('invalid mesh')}
 const data=new Uint8Array(buffer,start),v=new DataView(buffer,start);const base=meta.parts.find(p=>p.name==='Ceramic');if(base){let lo=Infinity,hi=-Infinity;for(let i=0;i<base.vertices;i++){const y=v.getInt16(base.vertexOffset+i*10+2,true);lo=Math.min(lo,y);hi=Math.max(hi,y)}const cut=hi-(hi-lo)*.13,head=[],rest=[];for(let i=0;i<base.count;i+=3){const tri=[0,1,2].map(k=>v.getUint16(base.indexOffset+2*(i+k),true));const y=tri.reduce((s,j)=>s+v.getInt16(base.vertexOffset+j*10+2,true),0)/3;(y>=cut?head:rest).push(...tri)}if(head.length&&rest.length){const offset=base.indexOffset;rest.concat(head).forEach((j,i)=>v.setUint16(offset+2*i,j,true));meta.parts.push({...base,name:'Face',indexOffset:offset+2*rest.length,count:head.length});base.count=rest.length}}return {meta,data}
}
function makeRenderer(model){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const vs=shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec3 n;uniform mat3 rotation;uniform vec3 center;uniform vec2 scale;uniform vec2 shift;uniform float modelScale;varying vec3 normal;void main(){vec3 r=rotation*(p*modelScale-center);normal=rotation*n;gl_Position=vec4(r.x*scale.x+shift.x,r.y*scale.y+shift.y,-r.z*0.35,1.0);}');
 const fs=shader(gl.FRAGMENT_SHADER,'precision mediump float;uniform vec3 tint;uniform bool picking;varying vec3 normal;void main(){if(picking){gl_FragColor=vec4(tint,1.0);return;}vec3 n=normalize(normal);float lit=0.48+0.42*max(0.0,dot(n,normalize(vec3(-0.4,0.65,1.0))))+0.10*max(0.0,dot(n,normalize(vec3(1.0,-0.1,-0.3))));gl_FragColor=vec4(tint*lit,1.0);}');
 const prog=gl.createProgram();gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const p=gl.getAttribLocation(prog,'p'),n=gl.getAttribLocation(prog,'n'),u={};for(const x of ['rotation','center','scale','shift','modelScale','tint','picking'])u[x]=gl.getUniformLocation(prog,x);
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,model.data,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.data,gl.STATIC_DRAW);
 const fbo=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();let w=0,h=0;
 function resize(){const r=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);const nw=Math.max(1,Math.round(r.width*ratio)),nh=Math.max(1,Math.round(r.height*ratio));if(w===nw&&h===nh)return;w=canvas.width=nw;h=canvas.height=nh;gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('picking framebuffer incomplete');gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 function draw(pick){resize();gl.bindFramebuffer(gl.FRAMEBUFFER,pick?fbo:null);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.DITHER);gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.enableVertexAttribArray(p);gl.enableVertexAttribArray(n);gl.uniformMatrix3fv(u.rotation,false,new Float32Array(matrix()));gl.uniform3fv(u.center,focus);gl.uniform2f(u.scale,.91*zoom*h/w,.91*zoom);gl.uniform2f(u.shift,panX*h/w,panY);gl.uniform1f(u.modelScale,model.meta.scale);gl.uniform1i(u.picking,pick?1:0);
 model.meta.parts.forEach((m,i)=>{gl.vertexAttribPointer(p,3,gl.SHORT,true,10,m.vertexOffset);gl.vertexAttribPointer(n,3,gl.BYTE,true,10,m.vertexOffset+6);const color=pick?[(i+1)/255,0,0]:selection.has(m.name)?[1,.19,.18]:m.name==='Ceramic'?[.69,.71,.71]:[.83,.85,.85];gl.uniform3fv(u.tint,color);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,m.indexOffset)});
 }
 function pickAt(clientX,clientY){const r=canvas.getBoundingClientRect();draw(true);const x=Math.floor((clientX-r.left)/r.width*w),y=Math.floor((r.bottom-clientY)/r.height*h),pixel=new Uint8Array(4);if(x>=0&&x<w&&y>=0&&y<h)gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);gl.bindFramebuffer(gl.FRAMEBUFFER,null);draw(false);return model.meta.parts[pixel[0]-1]?.name}
 return {draw,pickAt,dispose(){gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteTexture(tex);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fbo);gl.deleteProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs)}};
}
// True 3D CPU rasterizer for browsers without WebGL. Same mesh, transforms,
// and z-buffer picking as the GPU path, not a fixed-view image atlas.
function make2DRenderer(model){
 let ctx=canvas.getContext('2d');
 if(!ctx){const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);observer?.unobserve(old);bindCanvas();observer?.observe(canvas);ctx=canvas.getContext('2d')}
 if(!ctx)throw Error('Canvas unavailable');
 const meshes=meshData(model);let w=0,h=0,depth=null,ids=null,out=null,lastKey='';
 function draw(){
  const r=canvas.getBoundingClientRect(),nh=Math.max(180,Math.min(busy?300:480,Math.round(r.height*(busy?.8:1.15)))),nw=Math.max(100,Math.min(640,Math.round(nh*r.width/Math.max(1,r.height))));
  const key=[nw,nh,...orientation,...focus,zoom,panX,panY,[...selection].join(',')].join('|');
  if(key===lastKey)return;lastKey=key;
  if(w!==nw||h!==nh){w=canvas.width=nw;h=canvas.height=nh;depth=new Float32Array(w*h);ids=new Uint8Array(w*h);out=ctx.createImageData(w,h)}
  depth.fill(-Infinity);ids.fill(0);out.data.fill(0);
  const m=matrix(),s=.455*h*zoom,ox=w/2+panX*h/2,oy=h/2-panY*h/2;
  for(const part of meshes){
   const p=part.positions,n=part.normals,v=part.screen,idx=part.idx,red=selection.has(part.name),base=part.name==='Ceramic';
   const cr=red?255:base?176:212,cg=red?48:base?181:217,cb=red?46:base?181:217;
   for(let i=0,j=0;i<p.length;i+=3,j+=4){
    const x=p[i]-focus[0],y=p[i+1]-focus[1],z=p[i+2]-focus[2];
    v[j]=ox+s*(m[0]*x+m[3]*y+m[6]*z);v[j+1]=oy-s*(m[1]*x+m[4]*y+m[7]*z);v[j+2]=m[2]*x+m[5]*y+m[8]*z;
    const nx=m[0]*n[i]+m[3]*n[i+1]+m[6]*n[i+2],ny=m[1]*n[i]+m[4]*n[i+1]+m[7]*n[i+2],nz=m[2]*n[i]+m[5]*n[i+1]+m[8]*n[i+2],nn=Math.hypot(nx,ny,nz)||1;
    v[j+3]=.48+.42*Math.max(0,(-.4*nx+.65*ny+nz)/(1.258*nn))+.10*Math.max(0,(nx-.1*ny-.3*nz)/(1.049*nn));
   }
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*4,b=idx[i+1]*4,c=idx[i+2]*4,ax=v[a],ay=v[a+1],az=v[a+2],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
    if(x0>x1||y0>y1)continue;
    const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;if(Math.abs(det)<1e-7)continue;
    const inv=1/det,du=vy*inv,dv=-uy*inv,dz1=v[b+2]-az,dz2=v[c+2]-az,sl=v[a+3],sl1=v[b+3]-sl,sl2=v[c+3]-sl;
    for(let y=y0;y<=y1;y++){
     const px=x0+.5-ax,py=y+.5-ay;let u=(px*vy-py*vx)*inv,t=(ux*py-uy*px)*inv,at=y*w+x0;
     for(let x=x0;x<=x1;x++,u+=du,t+=dv,at++){
      if(u<0||t<0||u+t>1)continue;const z=az+u*dz1+t*dz2;if(z<depth[at])continue;
      depth[at]=z;ids[at]=part.id;const l=sl+u*sl1+t*sl2,j=at*4;out.data[j]=cr*l;out.data[j+1]=cg*l;out.data[j+2]=cb*l;out.data[j+3]=255;
     }
    }
   }
  }
  ctx.putImageData(out,0,0);
 }
 function pickAt(x,y){draw();const r=canvas.getBoundingClientRect(),px=Math.floor((x-r.left)/r.width*w),py=Math.floor((y-r.top)/r.height*h);if(px<0||px>=w||py<0||py>=h)return;return model.meta.parts[ids[py*w+px]-1]?.name}
 return {draw,pickAt,dispose(){out=depth=ids=null;lastKey=''}};
}
async function load(){if(renderer||loading)return loading;status.hidden=false;status.textContent='3D 모델 불러오는 중…';loading=(async()=>{try{if(!geometry){abort=new AbortController();const timer=setTimeout(()=>abort?.abort(),18000);try{const r=await fetch('./lumian-body-v1.bin',{signal:abort.signal});if(!r.ok)throw Error('model unavailable');geometry=parse(await r.arrayBuffer())}finally{clearTimeout(timer);abort=null}}if(!d.open)return;try{renderer=makeRenderer(geometry);canvas.hidden=false;renderer.draw(false)}catch(e){renderer?.dispose();renderer=null;console.info('Lumian 3D: alternate renderer:',e.message);status.textContent='3D 모델 준비 중…';renderer=make2DRenderer(geometry)}if(!d.open){renderer?.dispose();renderer=null;return}names=geometry.meta.parts.map(p=>p.name).filter(n=>n!=='Ceramic');selection=new Set([...selection].filter(n=>names.includes(n)));status.hidden=true;canvas.hidden=false;renderer.draw(false);sync()}catch(e){if(!d.open)return;renderer?.dispose();renderer=null;canvas.hidden=true;status.hidden=false;status.textContent='3D 표시를 사용할 수 없습니다. 아래 목록에서 부위를 선택해 주세요.';byId('lbRegionDetails').open=true;console.warn('Lumian 3D:',e.message)}finally{loading=null}})();return loading}
window.openLumianBody=()=>{if(!d.open){d.showModal();d.querySelector('.lb-scroll').scrollTop=0;}sync();if(renderer)schedule();else load()};
const view=(a)=>{orientation=axis(0,1,0,a);fit();sync()};
byId('lbFit').onclick=()=>{stop();fit();d.querySelector('.lb-scroll').scrollTop=0;sync()};
byId('lbReset').onclick=()=>{stop();selection.clear();active=null;d.querySelector('.lb-scroll').scrollTop=0;view(0)};
byId('lbRecommend').onclick=recommend;
function measure(){const [a,b]=[...points.values()];if(!a||!b)return null;return {dist:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),center:coords((a.x+b.x)/2,(a.y+b.y)/2)}}
function begin(id,x,y){
 if(!renderer||points.has(id)||points.size>=2)return false;
 cancelFocus();points.set(id,{x,y,sx:x,sy:y});busy=true;
 if(points.size===1)gesture={moved:false,multi:false,last:null};
 else if(points.size===2){gesture.multi=true;gesture.moved=true;gesture.last=measure()}return true;
}
function move(id,x,y){
 const p=points.get(id);if(!p||!gesture)return;const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
 if(points.size===2){const now=measure(),prev=gesture.last;if(prev&&now)adjustZoom(zoom*now.dist/prev.dist,prev.center,now.center);gesture.last=now;return}
 if(gesture.multi)return;
 if(!gesture.moved&&Math.hypot(x-p.sx,y-p.sy)>6){gesture.moved=true;rotate((x-p.sx)*.012,(y-p.sy)*.012)}
 else if(gesture.moved)rotate(dx*.012,dy*.012);schedule();
}
function end(id,x,y,cancel=false){
 if(!points.has(id)||!gesture)return;const tap=points.size===1&&!gesture.multi&&!gesture.moved&&!cancel;points.delete(id);if(points.size)return;
 gesture=null;busy=false;if(tap&&renderer)toggle(renderer.pickAt(x,y));else sync();schedule()
}
function stop(){cancelFocus();points.clear();gesture=null;busy=false;schedule()}
function bindCanvas(){
 canvas.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
 canvas.addEventListener('touchmove',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;if(begin(e.pointerId,e.clientX,e.clientY)){if(e.cancelable)e.preventDefault();try{canvas.setPointerCapture(e.pointerId)}catch(_){}}});
 canvas.addEventListener('pointermove',e=>move(e.pointerId,e.clientX,e.clientY));
 canvas.addEventListener('pointerup',e=>end(e.pointerId,e.clientX,e.clientY));
 canvas.addEventListener('pointercancel',e=>end(e.pointerId,e.clientX,e.clientY,true));canvas.addEventListener('lostpointercapture',e=>end(e.pointerId,e.clientX,e.clientY,true));
 // Older mobile Safari: use Touch Events only if PointerEvent is absent.
 if(!('PointerEvent' in window)){
  canvas.addEventListener('touchstart',e=>{e.preventDefault();for(const t of e.changedTouches)begin(t.identifier,t.clientX,t.clientY)},{passive:false});
  canvas.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)move(t.identifier,t.clientX,t.clientY)},{passive:false});
  canvas.addEventListener('touchend',e=>{e.preventDefault();for(const t of e.changedTouches)end(t.identifier,t.clientX,t.clientY)},{passive:false});
  canvas.addEventListener('touchcancel',e=>{e.preventDefault();stop()},{passive:false})
 }
 canvas.addEventListener('wheel',e=>{if(!renderer)return;e.preventDefault();adjustZoom(zoom*Math.exp(-e.deltaY*.002),coords(e.clientX,e.clientY))},{passive:false});
 canvas.addEventListener('keydown',e=>{const k=e.key;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(k)){e.preventDefault();if(k==='Home')fit();else if(k==='+'||k==='-')adjustZoom(zoom*(k==='+'?1.2:1/1.2));else rotate(k==='ArrowLeft'?-Math.PI/8:k==='ArrowRight'?Math.PI/8:0,k==='ArrowUp'?-Math.PI/8:k==='ArrowDown'?Math.PI/8:0);sync()}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;stop();status.hidden=false;status.textContent='3D 화면 다시 연결 중…';try{renderer=make2DRenderer(geometry);canvas.hidden=false;status.hidden=true;renderer.draw(false)}catch(_){canvas.hidden=true;status.textContent='3D 표시를 사용할 수 없습니다. 아래 목록에서 부위를 선택해 주세요.';byId('lbRegionDetails').open=true}});
 canvas.addEventListener('webglcontextrestored',()=>{if(d.open&&!renderer)load()});
}
bindCanvas();
d.addEventListener('close',()=>{stop();if(frameId){cancelAnimationFrame(frameId);frameId=0}});
if(typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);observer.observe(canvas)}
sync();
})();
