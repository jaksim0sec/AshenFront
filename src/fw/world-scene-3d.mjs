// Real XYZ world; original game logic remains unchanged.
import {project,unproject} from './model.mjs';
import {terrainLevel} from './terrain-occlusion.mjs';
import {terrainMaterial} from './terrain-art.mjs';
const H=.52,S=72*Math.SQRT2,P=.82,C=16;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const palette={"grass":[0.44,0.48,0.35],"soil":[0.43,0.34,0.25],"road":[0.58,0.51,0.38],"marsh":[0.28,0.37,0.36],"rock":[0.4,0.41,0.39],"scorched":[0.3,0.28,0.24]};
export function viewFor(cam,w,h){
 const center=unproject((w/2-cam.x)/cam.scale,(h/2-cam.y)/cam.scale),yaw=cam.yaw??Math.PI/4,pitch=cam.pitch??P,c=Math.cos(yaw),s=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),k=S*cam.scale;
 const point=(x,y,z=0)=>{const a=x-center.x,b=y-center.y,d=s*a+c*b;return {x:w/2+k*(c*a-s*b),y:h/2+k*(sp*d-cp*z),d:cp*d+sp*z};};
 const plane=(x,y,z=0)=>{const r=(x-w/2)/k,d=((y-h/2)/k+cp*z)/sp;return {x:center.x+c*r+s*d,y:center.y-s*r+c*d};};
 const corners=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>plane(x,y)),bounds={x0:Math.floor(Math.min(...corners.map(p=>p.x)))-4,x1:Math.ceil(Math.max(...corners.map(p=>p.x)))+4,y0:Math.floor(Math.min(...corners.map(p=>p.y)))-4,y1:Math.ceil(Math.max(...corners.map(p=>p.y)))+4};
 return {center,c,s,sp,cp,k,point,plane,bounds,span:Math.max(20,Math.hypot(w,h)/k/sp+10)};
}
export function centerOn(cam,w,h,x,y){const p=project(x,y);cam.x=w/2-p.x*cam.scale;cam.y=h/2-p.y*cam.scale;}
export function panView(cam,w,h,dx,dy){const p=viewFor(cam,w,h).plane(w/2-dx,h/2-dy);centerOn(cam,w,h,p.x,p.y);}
export function zoomView(cam,w,h,ratio,x,y){const a=viewFor(cam,w,h).plane(x,y);cam.scale=clamp(cam.scale*ratio,.27,2.4);const v=viewFor(cam,w,h),b=v.plane(x,y);centerOn(cam,w,h,v.center.x+a.x-b.x,v.center.y+a.y-b.y);}
function valid(b,x,y){return x>=0&&y>=0&&x<b.width&&y<b.height&&b.terrain[y]?.[x]!=='void';}
function level(b,x,y){return (terrainLevel(b,x,y)-1)*H;}
export function cap(b,x,y){
 const h=level(b,x,y),p=[[x-.5,y-.5,h],[x+.5,y-.5,h],[x+.5,y+.5,h],[x-.5,y+.5,h]],mask=b.heightRamps?.[y*b.width+x]??0,sum=[0,0,0,0],count=[0,0,0,0];
 for(const [dx,dy,bit,rev,a,c] of [[1,0,1,4,1,2],[0,1,2,8,2,3],[-1,0,4,1,3,0],[0,-1,8,2,0,1]]){
  if(!(mask&bit)||!valid(b,x+dx,y+dy)||!((b.heightRamps?.[(y+dy)*b.width+x+dx]??0)&rev))continue;
  for(const i of [a,c]){sum[i]+=(h+level(b,x+dx,y+dy))/2;count[i]++;}
 }
 for(let i=0;i<4;i++)if(count[i])p[i][2]=sum[i]/count[i];return p;
}
export function surfaceAt(b,x,y){const ix=clamp(Math.floor(x+.5),0,b.width-1),iy=clamp(Math.floor(y+.5),0,b.height-1),mask=b.heightRamps?.[iy*b.width+ix]??0;if(!mask)return level(b,ix,iy);const p=cap(b,ix,iy),a=clamp(x-ix+.5,0,1),d=clamp(y-iy+.5,0,1);return a>=d?p[0][2]*(1-a)+p[1][2]*(a-d)+p[2][2]*d:p[0][2]*(1-d)+p[2][2]*a+p[3][2]*(d-a);}
function cellFaces(b,x,y,emit){
 if(!valid(b,x,y))return;const p=cap(b,x,y);emit(p[0],p[1],p[2],false);emit(p[0],p[2],p[3],false);
 for(const [dx,dy,i,j,k,l] of [[1,0,1,2,0,3],[0,1,3,2,0,1],[-1,0,0,3,1,2],[0,-1,0,1,3,2]]){
  const nx=x+dx,ny=y+dy,other=valid(b,nx,ny);if(other&&(dx<0||dy<0))continue;
  const a=p[i],c=p[j],q=other?cap(b,nx,ny):null,e=q?q[k]:[a[0],a[1],-H*1.5],f=q?q[l]:[c[0],c[1],-H*1.5];
  if(Math.abs(a[2]-e[2])+Math.abs(c[2]-f[2])<1e-6)continue;emit(a,c,f,true);emit(a,f,e,true);
 }
}
export function pickSurface(b,v,px,py){
 const base=v.plane(px,py);let best=null;
 for(let y=Math.max(0,Math.floor(base.y)-4);y<=Math.min(b.height-1,Math.ceil(base.y)+4);y++)for(let x=Math.max(0,Math.floor(base.x)-4);x<=Math.min(b.width-1,Math.ceil(base.x)+4);x++)cellFaces(b,x,y,(a,c,e,bank)=>{
  const p=v.point(...a),q=v.point(...c),t=v.point(...e),det=(q.y-t.y)*(p.x-t.x)+(t.x-q.x)*(p.y-t.y);if(Math.abs(det)<1e-7)return;
  const u=((q.y-t.y)*(px-t.x)+(t.x-q.x)*(py-t.y))/det,w=((t.y-p.y)*(px-t.x)+(p.x-t.x)*(py-t.y))/det,j=1-u-w;if(Math.min(u,w,j)<-1e-6)return;
  const d=u*p.d+w*q.d+j*t.d;if(!best||d>best.d)best={x,y,d,bank};
 });return best;
}
function hash(x,y){return (Math.imul(x+1831,73856093)^Math.imul(y+2917,19349663))>>>0;}
function tint(c,k){return c.map(v=>v*k);}
function tri(out,a,b,c,col,mat=0){
 const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
 if(l<1e-8)return;const rgb=tint(col,.62+.38*Math.abs((-.43*n[0]-.32*n[1]+.84*n[2])/l));
 for(const p of [a,b,c])out.push(...p,...rgb,mat);
}
function quad(o,a,b,c,d,col,mat=0){tri(o,a,b,c,col,mat);tri(o,a,c,d,col,mat);}
function prism(o,a,b,r1,r2,col,n=6,ratio=1,angle=0){
 const d=b.map((x,i)=>x-a[i]),l=Math.hypot(...d)||1,v=d.map(x=>x/l);let u=[Math.cos(angle),Math.sin(angle),0];
 if(Math.abs(u.reduce((s,x,i)=>s+x*v[i],0))>.95)u=[-Math.sin(angle),Math.cos(angle),0];
 const dot=u.reduce((s,x,i)=>s+x*v[i],0);u=u.map((x,i)=>x-dot*v[i]);const len=Math.hypot(...u)||1;u=u.map(x=>x/len);
 const w=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]];
 const p=(center,r,i)=>center.map((x,j)=>x+r*(u[j]*Math.cos(i*2*Math.PI/n)+ratio*w[j]*Math.sin(i*2*Math.PI/n)));
 for(let i=0;i<n;i++){const q=p(a,r1,i),s=p(a,r1,i+1),t=p(b,r2,i+1),z=p(b,r2,i);quad(o,q,s,t,z,col);tri(o,b,z,t,col);tri(o,a,s,q,col);}
}
function box(o,x,y,z,w,d,h,col,angle=0){
 const c=Math.cos(angle),s=Math.sin(angle),p=(a,b,k)=>[x+a*c-b*s,y+a*s+b*c,z+k],a=p(-w/2,-d/2,0),b=p(w/2,-d/2,0),e=p(w/2,d/2,0),f=p(-w/2,d/2,0),g=p(-w/2,-d/2,h),i=p(w/2,-d/2,h),j=p(w/2,d/2,h),k=p(-w/2,d/2,h);
 for(const q of [[g,i,j,k],[a,b,i,g],[b,e,j,i],[e,f,k,j],[f,a,g,k],[a,f,e,b]])quad(o,...q,col);
}
export function terrainMesh(b,x0,y0,x1,y1){
 const o=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
 if(!valid(b,x,y))continue;const m=terrainMaterial(b,x,y),col=tint(palette[m]||palette.grass,(.94+hash(x,y)%97/800)*(terrainLevel(b,x,y)===0?.82:1));
 cellFaces(b,x,y,(a,c,e,bank)=>tri(o,a,c,e,bank?[.38,.28,.20]:col,bank?2:1));
 if(m==='rock'&&hash(x,y)%7===0){const z=surfaceAt(b,x,y);prism(o,[x,y,z],[x+.08,y-.08,z+.25],.25,.12,[.38,.40,.38],5);}
 if(m==='grass'&&hash(x,y)%19===0&&terrainLevel(b,x,y)===1){const z=surfaceAt(b,x,y);for(let i=0;i<4;i++)tri(o,[x-.12+i*.07,y,z],[x+i*.05-.08,y+.04,z+.12],[x+.04+i*.06-.12,y+.08,z],[.34,.40,.25]);}
 }return new Float32Array(o);
}
export function actorHeight(b,u){return surfaceAt(b,u.visualX,u.visualY);}
export function poseFor(u,time){
 const state=u.health.current<=0?'exit':u.state==='attack'?'action':u.state==='hit'?'react':u.step||u.state==='walk'?'walk':u.hasMoved||u.hasEngaged?'ready':'idle';
 let frame=0;
 if(state==='walk')frame=Math.floor((((u.step?.elapsed??time)*1.7+(u.id%3)/3)%1)*12)%12;
 else if(state==='idle'||state==='ready')frame=Math.floor((time*.65+(u.id%7)/7)%1*6);
 else if(state==='action'||state==='react')frame=Math.min(7,Math.floor(Math.max(0,u.elapsed??0)*12));
 else if(state==='exit')frame=Math.min(7,Math.floor(Math.max(0,u.elapsed??0)*12));
 return {state,frame};
}
function poseShape(state,frame){
 const walk=state==='walk',wave=Math.sin(frame/12*Math.PI*2),breath=Math.sin(frame/6*Math.PI*2);
 const pulse=Math.sin(Math.PI*Math.min(1,frame/7));
 const ready=state==='ready',action=state==='action',react=state==='react',exit=state==='exit';
 return {stride:walk?wave*.18:0,bob:walk?Math.abs(wave)*.025:state==='idle'||ready?breath*.008:0,
  lean:walk?.025:ready?.025:action?-.035*pulse:react?-.055*pulse:0,
  arms:action?.055*pulse:ready?.035:0,lower:exit?Math.min(.70,frame*.10):0};
}
function poseKey(team,pose,far){return [team,pose.state,pose.frame,far?1:0].join(':');}
export function poseMesh(team,pose,far=false){
 const o=[],m=poseShape(pose.state,pose.frame),col=team==='A'?[.30,.40,.46]:[.49,.34,.28],pants=tint(col,.73),skin=[.65,.49,.36],boots=[.14,.16,.15],gear=[.20,.20,.19],n=far?4:6;
 const p=(a,b,h)=>[a+m.lean*Math.max(0,(h-.35)/.5),b,Math.max(.015,h+m.bob*Math.max(0,(h-.15)/.7)-m.lower)];
 prism(o,p(0,0,.36),p(0,0,.68),.13,.16,col,n,.8,Math.PI/2);
 box(o,...p(-.11,0,.43),.10,.20,.21,tint(col,.65));
 prism(o,p(0,0,.68),p(0,0,.82),.09,.09,skin,n);
 prism(o,p(0,0,.79),p(0,0,.88),.124,.09,tint(col,.75),n);
 // Stylized nonfunctional game prop, attached to the same animated hands.
 const carry=p(.11+m.arms,0,.46),front=p(.24+m.arms,-.075,.53);
 prism(o,p(-.12,.10,.40),p(.33+m.arms,-.12,.58),.028,.022,[.20,.19,.17],far?4:6);
 box(o,carry[0],carry[1],carry[2],.21,.045,.052,gear,-.45);
 for(const side of [-1,1]){
  const sw=m.stride*side,foot=p(sw,side*.072,.05+Math.max(0,sw)*.32),knee=p(sw*.50+.025,side*.072,.22);
  prism(o,p(0,side*.072,.39),knee,.064,.052,pants,n);prism(o,knee,foot,.052,.046,pants,n);
  box(o,foot[0]+.025,foot[1],foot[2]-.04,.14,.09,.065,boots);
  const sh=p(0,side*.15,.64),el=p(.03,side*.17,.51),ha=side>0?p(.02+m.arms,.045,.45):front;
  prism(o,sh,el,.056,.043,col,n);prism(o,el,ha,.043,.033,col,n);
 }
 return new Float32Array(o);
}
function instanceFor(b,u,pose){
 const dx=(u.step?.via?.x??u.step?.x??u.x)-u.x,dy=(u.step?.via?.y??u.step?.y??u.y)-u.y;
 let angle=u._sceneYaw??(u.team==='A'?0:Math.PI);
 if(dx||dy)angle=Math.atan2(dy,dx);
 u._sceneYaw=angle;
 return [u.visualX,u.visualY,actorHeight(b,u),angle];
}
export function actorMesh(o,b,u,selected,time){
 if(u.health.current<=0&&u.state!=='death')return;
 const a=instanceFor(b,u,poseFor(u,time)),mesh=poseMesh(u.team,poseFor(u,time)),c=Math.cos(a[3]),s=Math.sin(a[3]);
 for(let i=0;i<mesh.length;i+=7)o.push(a[0]+mesh[i]*c-mesh[i+1]*s,a[1]+mesh[i]*s+mesh[i+1]*c,a[2]+mesh[i+2],mesh[i+3],mesh[i+4],mesh[i+5],mesh[i+6]);
 if(selected)selectionMesh(o,b,u);
}
function selectionMesh(o,b,u){
 const x=u.visualX,y=u.visualY;
 for(let i=0;i<12;i++){const at=(r,j)=>{const t=j*Math.PI/6,xx=x+r*Math.cos(t),yy=y+r*Math.sin(t);return [xx,yy,surfaceAt(b,xx,yy)+.025];};quad(o,at(.29,i),at(.34,i),at(.34,i+1),at(.29,i+1),[.94,.81,.42]);}
}
export function groupInstances(b,units,view,w,h,time,far){
 const groups=new Map(),visible=[];
 for(const u of units){
  if(u.health.current<=0&&(u.state!=='death'||(u.elapsed??0)>.58))continue;
  const z=actorHeight(b,u),p=view.point(u.visualX,u.visualY,z),pad=90+view.k*.5;
  if(p.x< -pad||p.x>w+pad||p.y< -pad||p.y>h+pad)continue;
  const pose=poseFor(u,time),key=poseKey(u.team,pose,far);let group=groups.get(key);
  if(!group){group={team:u.team,pose,far,data:[]};groups.set(key,group);}
  group.data.push(...instanceFor(b,u,pose));visible.push(u);
 }
 return {groups,visible};
}
function objective(o,b,f){const x=f.x,y=f.y,z=surfaceAt(b,x,y),col=f.team==='A'?[.35,.59,.76]:[.76,.35,.28];box(o,x,y,z,.66,.66,.12,[.34,.34,.30]);prism(o,[x,y,z+.12],[x,y,z+1.4],.035,.035,[.63,.59,.48],6);if(f.health.current>0)quad(o,[x,y,z+1.38],[x+.61,y,z+1.35],[x+.61,y,z+.98],[x,y,z+1.04],col);}
export class WorldScene3D{
 constructor(){this.canvas=document.createElement('canvas');this.gl=this.canvas.getContext('webgl',{alpha:false,depth:true,antialias:false,preserveDrawingBuffer:false});if(!this.gl)throw Error('WebGL unavailable');this.chunks=new Map();this.poses=new Map();this.failed=false;this.canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.failed=true;this.chunks.clear();this.poses.clear();});this.canvas.addEventListener('webglcontextrestored',()=>{try{this.init();this.failed=false;}catch{this.failed=true;}});this.init();}
 init(){
  const g=this.gl,vs=`attribute vec3 aPosition,aColor;attribute float aMaterial;attribute vec4 aInstance;uniform float uActor;uniform vec2 uCenter,uViewport,uYaw,uPitch;uniform float uScale,uSpan;varying mediump vec3 vColor,vPos;varying mediump float vMat;
void main(){vec3 position=aPosition;if(uActor>.5){float c=cos(aInstance.w),s=sin(aInstance.w);position=vec3(c*position.x-s*position.y,s*position.x+c*position.y,position.z)+aInstance.xyz;}vec2 xy=position.xy-uCenter;float r=dot(xy,vec2(uYaw.x,-uYaw.y)),d=dot(xy,vec2(uYaw.y,uYaw.x));float y=uPitch.x*d-uPitch.y*position.z,depth=uPitch.y*d+uPitch.x*position.z;gl_Position=vec4(r*uScale*2.0/uViewport.x,-y*uScale*2.0/uViewport.y,-depth/uSpan,1.0);vColor=aColor;vPos=position;vMat=aMaterial;}`,
 fs=`precision mediump float;varying mediump vec3 vColor,vPos;varying mediump float vMat;float grain(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}void main(){vec3 c=vColor;if(vMat>0.5){vec3 p=mod(vPos,64.0);c*=.91+.14*grain(floor(p*11.0))+.075*grain(floor(p*47.0));if(vMat>1.5)c*=.95+.08*sin(p.z*31.0);}gl_FragColor=vec4(c,1.0);}`;
  const shader=(k,s)=>{const q=g.createShader(k);g.shaderSource(q,s);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(q));return q;};
  const p=g.createProgram(),v=shader(g.VERTEX_SHADER,vs),f=shader(g.FRAGMENT_SHADER,fs);g.attachShader(p,v);g.attachShader(p,f);g.linkProgram(p);g.deleteShader(v);g.deleteShader(f);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  this.p=p;this.dynamic=g.createBuffer();this.instances=g.createBuffer();this.instancing=g.getExtension('ANGLE_instanced_arrays');this.instanceAttr=g.getAttribLocation(p,'aInstance');this.chunks.clear();this.poses.clear();this.board=null;this.attrs=['aPosition','aColor','aMaterial'].map(n=>g.getAttribLocation(p,n));this.u=Object.fromEntries(['uCenter','uViewport','uYaw','uPitch','uScale','uSpan','uActor'].map(n=>[n,g.getUniformLocation(p,n)]));
 }
 bindMesh(buf){const g=this.gl;g.bindBuffer(g.ARRAY_BUFFER,buf);for(let i=0;i<3;i++){g.enableVertexAttribArray(this.attrs[i]);g.vertexAttribPointer(this.attrs[i],i===2?1:3,g.FLOAT,false,28,i===0?0:i===1?12:24);}}
 buffer(buf,n){const g=this.gl;g.uniform1f(this.u.uActor,0);g.disableVertexAttribArray(this.instanceAttr);g.vertexAttrib4f(this.instanceAttr,0,0,0,0);this.bindMesh(buf);g.drawArrays(g.TRIANGLES,0,n);this.triangles+=n/3;}
 drawGroup(key,group){
  const g=this.gl,ext=this.instancing;let cached=this.poses.get(key);
  if(!cached){const mesh=poseMesh(group.team,group.pose,group.far),buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,mesh,g.STATIC_DRAW);cached={buf,n:mesh.length/7};this.poses.set(key,cached);this.poseBuilds++;}
  const count=group.data.length/4;if(!count)return;
  g.uniform1f(this.u.uActor,1);this.bindMesh(cached.buf);
  if(ext){const data=new Float32Array(group.data);g.bindBuffer(g.ARRAY_BUFFER,this.instances);g.bufferData(g.ARRAY_BUFFER,data,g.STREAM_DRAW);g.enableVertexAttribArray(this.instanceAttr);g.vertexAttribPointer(this.instanceAttr,4,g.FLOAT,false,16,0);ext.vertexAttribDivisorANGLE(this.instanceAttr,1);ext.drawArraysInstancedANGLE(g.TRIANGLES,0,cached.n,count);ext.vertexAttribDivisorANGLE(this.instanceAttr,0);g.disableVertexAttribArray(this.instanceAttr);this.instanceBytes+=data.byteLength;this.actorDrawCalls++;}
  else{g.disableVertexAttribArray(this.instanceAttr);for(let i=0;i<group.data.length;i+=4){g.vertexAttrib4f(this.instanceAttr,group.data[i],group.data[i+1],group.data[i+2],group.data[i+3]);g.drawArrays(g.TRIANGLES,0,cached.n);this.actorDrawCalls++;}}
  this.triangles+=cached.n*count/3;
 }
 draw(b,match,cam,w,h,dpr,selected){
  if(this.failed||this.gl.isContextLost()||w<=0||h<=0)return false;
  try{
   const g=this.gl,v=viewFor(cam,w,h),pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
   if(this.canvas.width!==pw)this.canvas.width=pw;if(this.canvas.height!==ph)this.canvas.height=ph;
   const rev=[b,b.terrainRevision,b.obstacleRevision,b.floorLevelRevision,b.floorLevel,b.heightRamps];
   if(!this.rev||rev.some((q,i)=>q!==this.rev[i])){for(const q of this.chunks.values())g.deleteBuffer(q.buf);this.chunks.clear();this.rev=rev;}
   g.viewport(0,0,pw,ph);g.useProgram(this.p);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.CULL_FACE);g.disable(g.BLEND);g.clearColor(.14,.18,.19,1);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   const u=this.u;g.uniform2f(u.uCenter,v.center.x,v.center.y);g.uniform2f(u.uViewport,w,h);g.uniform2f(u.uYaw,v.c,v.s);g.uniform2f(u.uPitch,v.sp,v.cp);g.uniform1f(u.uScale,v.k);g.uniform1f(u.uSpan,v.span);this.triangles=0;this.visibleUnits=0;this.visibleChunks=0;this.poseBuilds=0;this.instanceBytes=0;this.actorDrawCalls=0;
   const q=v.bounds;
   for(let y=Math.max(0,Math.floor(q.y0/C));y<=Math.min(Math.floor((b.height-1)/C),Math.floor(q.y1/C));y++)for(let x=Math.max(0,Math.floor(q.x0/C));x<=Math.min(Math.floor((b.width-1)/C),Math.floor(q.x1/C));x++){
    const key=x+','+y;let a=this.chunks.get(key);
    if(a)this.chunks.delete(key);else{const m=terrainMesh(b,x*C,y*C,Math.min(b.width-1,(x+1)*C-1),Math.min(b.height-1,(y+1)*C-1)),buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,m,g.STATIC_DRAW);a={buf,n:m.length/7};}
    this.chunks.set(key,a);if(a.n){this.buffer(a.buf,a.n);this.visibleChunks++;}
   }
   while(this.chunks.size>64){const k=this.chunks.keys().next().value;g.deleteBuffer(this.chunks.get(k).buf);this.chunks.delete(k);}
   const mesh=[],visible=p=>p.x>=-180&&p.x<=w+180&&p.y>=-180&&p.y<=h+180;
   for(const f of Object.values(match.flags))if(visible(v.point(f.x,f.y,surfaceAt(b,f.x,f.y))))objective(mesh,b,f);
   const {groups,visible:actors}=groupInstances(b,b.units,v,w,h,b.time,cam.scale<.55);
   this.visibleUnits=actors.length;
   for(const unit of actors)if(unit.health.current>0&&selected.has(unit.squadId))selectionMesh(mesh,b,unit);
   if(mesh.length){g.bindBuffer(g.ARRAY_BUFFER,this.dynamic);g.bufferData(g.ARRAY_BUFFER,new Float32Array(mesh),g.STREAM_DRAW);this.buffer(this.dynamic,mesh.length/7);}
   for(const [key,group] of groups)this.drawGroup(key,group);
   return !g.isContextLost()&&g.getError()===g.NO_ERROR;
  }catch(e){console.warn('3D rendering failed',e);this.failed=true;return false;}
 }
}
