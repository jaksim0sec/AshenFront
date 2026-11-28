// View-only WebGL orthographic depth layer. Gameplay remains in the original engine.
import {terrainLevel} from './terrain-occlusion.mjs';
export function buildDepthMesh(board,tiles){
 const out=[];
 const tri=(a,b,c)=>{for(const p of [a,b,c])out.push(p[0],p[1],p[2],0,0);};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 for(const {x,y} of tiles){
  const h=terrainLevel(board,x,y);
  const a=[x-.5,y-.5,h],b=[x+.5,y-.5,h],c=[x+.5,y+.5,h],d=[x-.5,y+.5,h];
  quad(a,b,c,d);
  for(const [dx,dy,p,q] of [[1,0,b,c],[0,1,d,c]]){
   const low=terrainLevel(board,x+dx,y+dy);
   if(low>=h)continue;
   // Match the existing eroded bank's tapered toe; shared endpoints remain exact.
   const edge=t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,h];
   const toe=t=>{
    const v=edge(t),s=Math.sin(Math.PI*t),sx=(dx?12:-12)*s,sy=4*s;
    return [v[0]+(sx/72+sy/42)/2,v[1]+(sy/42-sx/72)/2,low];
   };
   for(let k=0;k<8;k++)quad(edge(k/8),edge((k+1)/8),toe((k+1)/8),toe(k/8));
  }
 }
 return new Float32Array(out);
}
export function depthInterval(camera,height){
 const mid=(height*.5-camera.y)/(camera.scale*42);
 return [mid,height/(camera.scale*84)+20];
}
export class TerrainDepthScene{
 constructor(){
  this.canvas=document.createElement('canvas');
  this.gl=this.canvas.getContext('webgl',{alpha:true,depth:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
  if(!this.gl)throw Error('WebGL unavailable');
  this.atlas=document.createElement('canvas');
  const size=Math.min(1024,this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE));this.atlas.width=this.atlas.height=size;
  this.atlasCtx=this.atlas.getContext('2d');
  this.failed=false;
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.failed=true;});
  this.canvas.addEventListener('webglcontextrestored',()=>{try{this.init();this.failed=false;}catch{this.failed=true;}});
  this.init();
 }
 init(){
  const gl=this.gl;
  const vert=`attribute vec3 aPos;attribute vec2 aUV;
uniform vec2 uSize;uniform vec3 uCamera;uniform vec2 uDepth;uniform float uSprite;
varying vec2 vUV;
void main(){
 vec2 p=uSprite>0.5?aPos.xy:vec2((aPos.x-aPos.y)*72.0,(aPos.x+aPos.y)*42.0-(aPos.z-1.0)*22.0);
 float depth=uSprite>0.5?aPos.z+0.002:aPos.x+aPos.y;
 vec2 screen=p*uCamera.z+uCamera.xy;
 gl_Position=vec4(screen.x/uSize.x*2.0-1.0,1.0-screen.y/uSize.y*2.0,(uDepth.x-depth)/uDepth.y,1.0);
 vUV=aUV;
}`;
  const frag=`precision mediump float;uniform sampler2D uAtlas;uniform float uSprite;varying vec2 vUV;
void main(){gl_FragColor=uSprite>0.5?texture2D(uAtlas,vUV):vec4(0.0);}`;
  const shader=(kind,source)=>{const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  this.program=program;this.buffer=gl.createBuffer();this.texture=gl.createTexture();
  this.pos=gl.getAttribLocation(program,'aPos');this.uv=gl.getAttribLocation(program,'aUV');
  this.uniform=Object.fromEntries(['uSize','uCamera','uDepth','uSprite','uAtlas'].map(n=>[n,gl.getUniformLocation(program,n)]));
  gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.uniform1i(this.uniform.uAtlas,0);
 }
 upload(data){
  const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
  gl.enableVertexAttribArray(this.pos);gl.vertexAttribPointer(this.pos,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(this.uv);gl.vertexAttribPointer(this.uv,2,gl.FLOAT,false,20,12);
  gl.drawArrays(gl.TRIANGLES,0,data.length/5);
 }
 resetAtlas(){
  this.atlasCtx.clearRect(0,0,this.atlas.width,this.atlas.height);
  this.ax=1;this.ay=1;this.row=0;this.frames=new Map();this.vertices=[];
 }
 begin(board,camera,width,height,dpr,tiles){
  if(this.failed||this.gl.isContextLost()||width<=0||height<=0)return false;
  try{
   const gl=this.gl,w=Math.max(1,Math.round(width*dpr)),h=Math.max(1,Math.round(height*dpr));
   if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
   gl.viewport(0,0,w,h);gl.useProgram(this.program);
   gl.uniform2f(this.uniform.uSize,width,height);gl.uniform3f(this.uniform.uCamera,camera.x,camera.y,camera.scale);
   gl.uniform2fv(this.uniform.uDepth,depthInterval(camera,height));
   gl.colorMask(true,true,true,true);gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
   gl.uniform1f(this.uniform.uSprite,0);gl.colorMask(false,false,false,false);
   this.upload(buildDepthMesh(board,tiles));
   gl.colorMask(true,true,true,true);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1f(this.uniform.uSprite,1);
   this.resetAtlas();this.batches=0;return !gl.isContextLost();
  }catch{this.failed=true;return false;}
 }
 queue(sprite,foot,depth){
  const {bitmap,x,y,width,height,flip}=sprite;
  let cell=this.frames.get(bitmap);
  if(!cell){
   const size=this.atlas.width,w=bitmap.width,h=bitmap.height;
   if(w+2>size||h+2>size)throw Error('sprite exceeds depth atlas');
   if(this.ax+w+1>size){this.ax=1;this.ay+=this.row+2;this.row=0;}
   if(this.ay+h+1>size)this.flush();
   cell=[this.ax/size,this.ay/size,(this.ax+w)/size,(this.ay+h)/size];
   this.atlasCtx.drawImage(bitmap,this.ax,this.ay);this.frames.set(bitmap,cell);
   this.ax+=w+2;this.row=Math.max(this.row,h);
  }
  let [u0,v0,u1,v1]=cell;if(flip)[u0,u1]=[u1,u0];
  const l=foot.x+(flip?-x-width:x),r=l+width,t=foot.y+y,b=t+height;
  const v=(px,py,u,v)=>this.vertices.push(px,py,depth,u,v);
  v(l,t,u0,v0);v(r,t,u1,v0);v(r,b,u1,v1);v(l,t,u0,v0);v(r,b,u1,v1);v(l,b,u0,v1);
 }
 flush(){
  if(this.vertices.length){
   const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.atlas);
   this.upload(new Float32Array(this.vertices));this.batches++;
  }
  this.resetAtlas();
 }
 finish(){
  try{this.flush();this.gl.flush();return !this.gl.isContextLost()&&this.gl.getError()===this.gl.NO_ERROR;}catch{this.failed=true;return false;}
 }
}
