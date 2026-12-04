"use strict";
const $=id=>document.getElementById(id), T=THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), pi=Math.PI, tau=2*pi;
const canvas=$("view"), scene=new T.Scene(), camera=new T.PerspectiveCamera(31,1,.03,80);
let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch(e){$("hint").textContent="当前浏览器无法启动 WebGL，请启用硬件加速后刷新";throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.setClearColor(0x000000,0);
const standard=(c,r=.7)=>new T.MeshStandardMaterial({color:c,roughness:r,side:T.DoubleSide});
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
function box(x,y,z,w,h,d,mat){let o=mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);return o}
scene.add(new T.HemisphereLight(0xfff5ed,0xa29394,1.08));
function lamp(c,p,a){let l=new T.DirectionalLight(c,a);l.position.copy(p);scene.add(l);return l}
const key=lamp(0xffead8,V(-3.1,5.75,5.3),2.65),rim=lamp(0xbdd9ff,V(2.5,3.5,-3.8),1.55);lamp(0xe0eaff,V(2.3,3.8,5.6),.66);
key.target.position.set(0,2.25,0);scene.add(key.target);key.intensity=.83;lamp(0xffead8,V(-3.1,5.75,5.3),1.43);key.castShadow=true;key.shadow.radius=6;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-2.4,right:2.4,top:3.1,bottom:-3.1,near:.2,far:16});key.shadow.bias=-.00012;key.shadow.normalBias=.005;

let fiber=0,cloth=0,den=20,elastic=.65,wind=true,light=true,angle=.11,pitch=.04,zoom=1,pan=V(),grip=null,held=false,tension=0,tears=[],items=[],clock=0;
const nylons=["墨黑","珍珠白","黑细网","白蕾丝"],skirts=["墨黑双线","灰蓝格","红黑格","珍珠白"];
// Closed periodic grid with a duplicated seam for continuous material coordinates.
function surface(fn,n,m,mat,kind){let g=new T.BufferGeometry(),pos=[],uv=[],idx=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){let p=fn(i/n,j/m);pos.push(...p);uv.push(i/n,j/m);if(j<m&&i<n){let k=j*(n+1)+i;idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}}
g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();joinSeam(g,n,m);let o=mesh(g,mat);if(kind){let arr=g.attributes.position.array;o.userData={kind,n,m,rest:arr.slice(),disp:new Float32Array(arr.length),vel:new Float32Array(arr.length)};items.push(o);g.boundingSphere=new T.Sphere(V(0,1.9,0),4)}return o}
const bodyPickMeshes=[],accessoryCloth=[];
// The atlas stores the colour of brows, lips and bare skin in hm08 UV space.
const skin = new T.MeshPhysicalMaterial({
  color: 0xfff8f6,
  map: studioSkinAtlas(T),
  roughness: .53,
  metalness: 0,
  specularIntensity: .58,
  side: T.DoubleSide
});
skin.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 skinPoint;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nskinPoint=position;'
  );
  shader.fragmentShader = `varying vec3 skinPoint;
      float poreHash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float dermNoise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(poreHash(i),poreHash(i+vec3(1,0,0)),f.x),mix(poreHash(i+vec3(0,1,0)),poreHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(poreHash(i+vec3(0,0,1)),poreHash(i+vec3(1,0,1)),f.x),mix(poreHash(i+vec3(0,1,1)),poreHash(i+1.),f.x),f.y),f.z);
      }
      `+shader.fragmentShader
    .replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 point = skinPoint;
      float front = smoothstep(.07,.19,point.z);
      vec2 cheekDist = vec2((abs(point.x)-.132)/.078,(point.y-4.485)/.043);
      float cheek = exp(-dot(cheekDist,cheekDist))*front;
      float lipMask = smoothstep(1.35,2.1,diffuseColor.r/max(diffuseColor.g,.007))
          *exp(-pow(abs(point.x)/.096,4.)-pow(abs(point.y-4.386)/.067,4.))*front;
      diffuseColor.rgb *= mix(vec3(1.),vec3(1.044,.919,.951),cheek);
      diffuseColor.rgb *= mix(vec3(1.),vec3(1.075,.901,.957),lipMask*.72);
            float legs = 1.-smoothstep(2.18,2.57,point.y);
      float limb=max(legs,smoothstep(.34,.57,abs(point.x))*(1.-smoothstep(3.9,4.1,point.y)));
      float joint=exp(-pow((point.y-1.35)/.14,2.))*legs+exp(-pow((point.y-3.12)/.14,2.))*smoothstep(.37,.58,abs(point.x));
      float mottle=dermNoise(point*17.)-.5;
      float footprint=max(length(dFdx(point)),length(dFdy(point)));
      float pores=(dermNoise(point*vec3(310.,225.,310.))-.5)*(1.-smoothstep(.0008,.0038,footprint));
      float value = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 balanced = vec3(1.25,.947,.827)*value;
      diffuseColor.rgb = mix(diffuseColor.rgb,balanced,.24*legs);
      diffuseColor.rgb += legs*(1.-smoothstep(.15,.47,value))*vec3(.072,.061,.055);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.91,.765,.708),.036);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.66,.57),limb*(.036+.072*(1.-smoothstep(.16,.43,value))));
      diffuseColor.rgb*=1.+limb*(mottle*vec3(.038,.021,.016)+pores*.020);
      // R18：外阴 / 乳晕色素（坐标与 intimate.js 的塑形场一致，单位即场景单位）
      float vFront = smoothstep(-.02,.04,point.z);
      float vAx = abs(point.x);
      float vWin = exp(-pow(point.x/.062,6.)-pow((point.y-2.235)/.092,6.));
      float cleft = exp(-pow(point.x/.0095,2.))*exp(-pow(abs(point.y-2.222)/.080,4.))*vWin*vFront;
      float labia = exp(-pow((vAx-.030)/.018,2.))*exp(-pow((point.y-2.226)/.070,2.))*vWin*vFront;
      float mons  = exp(-pow(point.x/.055,2.)-pow((point.y-2.330)/.055,2.))*vWin*vFront;
      float areolaD = length(vec2(vAx-.263,point.y-3.578));
      float areola = (1.-smoothstep(.028,.058,areolaD))*smoothstep(.10,.20,point.z);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.470,.243,.238),clamp(cleft*.95,0.,.90));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.720,.418,.372),labia*.55);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.735,.575,.500),mons*.22);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.560,.318,.305),areola*.70);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float zona = exp(-pow(abs(skinPoint.x)/.049,2.)-pow(abs(skinPoint.y-4.51)/.105,2.))*front;
      roughnessFactor=clamp(.55-.105*zona-.145*lipMask,.31,.57)+limb*(-.055+.055*joint+.032*mottle+.035*pores);
      roughnessFactor -= .20*cleft + .07*areola;
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
      vec3 tx=cross(vy,normal),ty=cross(normal,vx);
      float det=dot(vx,tx);
      float h=limb*(pores*.00025+mottle*.00055);
      float nipR=length(vec2(abs(point.x)-.263,point.y-3.578));
      h+=.00052*exp(-pow(nipR/.021,2.))-.00020*exp(-pow((nipR-.042)/.013,2.));
      // 外阴：只做高度场扰动，不改拓扑，避免两层壳互相穿插
      float vW2=exp(-pow(point.x/.062,6.)-pow((point.y-2.235)/.092,6.))*smoothstep(-.02,.04,point.z);
      h+=(.0026*exp(-pow((abs(point.x)-.030)/.016,2.)-pow((point.y-2.228)/.068,2.))
         +.0011*exp(-pow(point.x/.018,2.)-pow((point.y-2.312)/.018,2.))
         -.0042*exp(-pow(point.x/.0085,2.))*exp(-pow(abs(point.y-2.222)/.080,4.)))*vW2;
      normal=normalize(normal-sign(det)*(tx*dFdx(h)+ty*dFdy(h))/max(abs(det),1e-10));
    `).replace('#include <opaque_fragment>', `
      // A small warm grazing response softens ears, cheeks and the edge of the jaw.
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*vec3(.078,.035,.026)*grazing;
      #include <opaque_fragment>
    `);
};
const underTop=new T.MeshPhysicalMaterial({color:0xc5aaa3,roughness:.86,sheen:.48,sheenColor:0x75878b,side:T.DoubleSide});
const lining=new T.MeshStandardMaterial({color:0x292a30,roughness:.93,side:T.DoubleSide});
const figure=studioFigure(T,scene,{skin,top:underTop,shorts:lining});
if(globalThis.Intimate)globalThis.Intimate.attach(figure);
if(figure)bodyPickMeshes.push(...figure.occluders); const hipRadius=figure?dressFigure(figure):null;if(figure){sewJersey(figure);finishFace(figure);groundContact()}
for(let side of [-1,1]){
  let o=surface(anatomyLeg(side,.008),96,144,studioTextile(0),"nylon");o.castShadow=false;o.receiveShadow=true;o.renderOrder=2;
  let mask=document.createElement("canvas");mask.width=1024;mask.height=2048;o.userData.mask=mask;let c=mask.getContext("2d",{willReadFrequently:true});c.fillStyle="white";c.fillRect(0,0,mask.width,mask.height);let tex=new T.CanvasTexture(mask);tex.wrapS=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());o.material.alphaMap=tex;o.material.alphaTest=.018;
}
// Below the waistband the pressed knife folds open out gradually; a returned hem gives the edge two surfaces.
function skirtfn(u,v){
  let a=tau*u, vv=v<.034?(.034-v)*.72:(v-.034)/.966, drop=1-vv,inner=v<.034?1-v/.034:0;
  let drift=.28*Math.sin(3*a+.4)+.20*Math.sin(5*a-.65)+.22*drop*Math.sin(2*a+vv*1.7);
  let phase=14*a+drift+.41*vv, wave=Math.sin(phase)+.31*Math.sin(2*phase-.77)+.105*Math.sin(3*phase-1.22);
  let relief=.057*(.82+.24*Math.sin(3*a+.45))*Math.pow(drop,.66)*wave;
  let xRad=(.681-.279*vv+.071*Math.sin(pi*vv))*(.93-.065*vv),zRad=(.487-.231*vv+.044*Math.sin(pi*vv))*(.96-.045*vv);
  let sweep=(.013*Math.sin(phase-.12)+.018*Math.sin(3*a+.4)+.006*Math.cos(7*a-.7))*drop;
  let x=.035*drop+(xRad+relief-.006*inner)*Math.sin(a),y=2.221+.665*vv+sweep+.002*inner,z=(zRad+relief-.006*inner)*Math.cos(a);if(hipRadius){let r=Math.hypot(x,z),min=hipRadius(Math.atan2(x,z),y)+.011;if(min>r){x*=min/r;z*=min/r}}return [x,y,z-.014];
}
function studioBodyCollision(x,inv){if(!hipRadius)return;for(let k=0;k<inv.length;k++){let q=k*3,y=x[q+1];if(!inv[k]||y<2.12||y>3.02)continue;let a=x[q],b=x[q+2]+.014,r=Math.hypot(a,b);if(r<.04)continue;let min=hipRadius(Math.atan2(a,b),y)+.007;if(min>r){x[q]=a*min/r;x[q+2]=b*min/r-.014}}}
const drape=surface(skirtfn,224,48,studioTextile(1),"skirt");
function beltPoint(u,v){let a=tau*u,f=Math.sin(v*pi);return [(.4035+.009*(1-v)+.004*f)*.865*Math.sin(a),2.865+.078*v-.009*Math.cos(a)*Math.cos(a),(.257+.009*(1-v)+.004*f)*.915*Math.cos(a)-.014]}
let belt=surface(beltPoint,160,12,studioTextile('waist'));accessoryCloth.push(belt);
for(let o of accessoryCloth)o.geometry.setAttribute("stress",new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1));
for(let o of items)o.geometry.setAttribute("stress",new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1));
// Keep the entire projected neck/head region above the top edge. This also
// covers a tilted camera and a pan off the model's centreline.
const cameraPivot=V();
function cameraUpdate(){
  const aspect = canvas.clientWidth / Math.max(1,canvas.clientHeight);
  const portrait = aspect < .85;
  camera.aspect = aspect;
  zoom = T.MathUtils.clamp(zoom,portrait ? .85 : .61,globalThis.R18_MAX_ZOOM||3.4);
  pitch = T.MathUtils.clamp(pitch,globalThis.R18?-1.45:-.83,globalThis.R18?1.25:.97);
  const distance = (portrait ? 6.45 : 4.62) / zoom;
  const horizontal = distance*Math.cos(pitch);
  const dx=Math.sin(angle), dz=Math.cos(angle);
  const centre = portrait ? 1.52 : 1.89;
  const target = V(pan.x,centre+pan.y,pan.z);
  const topSlope = Math.tan(T.MathUtils.degToRad(camera.fov*.5)-pitch);
  const depthToAxis = horizontal+pan.x*dx+pan.z*dz;
  const upperRay = distance*Math.sin(pitch)+topSlope*depthToAxis+.47*Math.abs(topSlope);
  if(!globalThis.R18)target.y = Math.min(target.y,3.985-upperRay);
  cameraPivot.copy(target);
  camera.position.copy(target).add(V(dx*horizontal,distance*Math.sin(pitch),dz*horizontal));
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);cameraUpdate()}addEventListener("resize",resize);resize();













