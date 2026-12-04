/* Horizontal intersections of the actual body. Used for clothing clearance and for fitting hair to the head. */
function figureSections(body,lo,hi,rows,cols,cz,accept) {
 const grid=new Float32Array(rows*cols),p=body.geometry.attributes.position.array,idx=body.geometry.index.array,step=(hi-lo)/(rows-1);let xx=[0,0,0],zz=[0,0,0],yy=[0,0,0],tx=[0,0,0],tz=[0,0,0];
 for(let t=0;t<idx.length;t+=3){for(let k=0;k<3;k++){let v=3*idx[t+k];xx[k]=p[v];yy[k]=p[v+1];zz[k]=p[v+2]-cz}
   let minY=Math.min(...yy),maxY=Math.max(...yy);if(maxY<lo||minY>hi||!accept(xx,yy,zz,t))continue;
   for(let j=Math.max(0,Math.ceil((minY-lo)/step));j<=Math.min(rows-1,Math.floor((maxY-lo)/step));j++){let y=lo+j*step+.00000003,num=0;
     for(let k=0;k<3;k++){let l=(k+1)%3;if((yy[k]>y)===(yy[l]>y))continue;let f=(y-yy[k])/(yy[l]-yy[k]);tx[num]=xx[k]+(xx[l]-xx[k])*f;tz[num++]=zz[k]+(zz[l]-zz[k])*f}
     if(num!==2)continue;let a=Math.atan2(tx[0],tz[0]),b=Math.atan2(tx[1],tz[1]);b=a+Math.atan2(Math.sin(b-a),Math.cos(b-a));let dx=tx[1]-tx[0],dz=tz[1]-tz[0];
     for(let i=Math.ceil(Math.min(a,b)/tau*cols);i<=Math.floor(Math.max(a,b)/tau*cols);i++){let ang=i*tau/cols,nx=Math.sin(ang),nz=Math.cos(ang),det=nx*dz-nz*dx;if(Math.abs(det)<.00000001)continue;let radius=(tx[0]*dz-tz[0]*dx)/det,k=j*cols+(i%cols+cols)%cols;if(radius>grid[k])grid[k]=radius}
   }
 }
 return (angle,y)=>{let i=((angle/tau)%1+1)%1*cols,j=Math.min(rows-1.0001,Math.max(0,(y-lo)/step)),a=Math.floor(i),b=(a+1)%cols,c=Math.floor(j)*cols,d=c+cols,f=i-a,g=j-Math.floor(j);return (grid[c+a]*(1-f)+grid[c+b]*f)*(1-g)+(grid[d+a]*(1-f)+grid[d+b]*f)*g};
}
/* Loosely side-parted fringe. The scalp is fitted from body sections, then individual curved
   locks are combed across that surface. The finer wisps share one draw call. */
function dressFigure(fig){
 const scalp=figureSections(fig.body,4.06,4.885,116,192,-.021,()=>true);
 const hip=figureSections(fig.body,2.12,3.02,70,104,-.014,(x,y,z,index)=>index>=fig.body.geometry.groups.find(group=>group.materialIndex===1).start);
 let seed=474637;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const pos=[],uv=[],ind=[];
 const pushSheet=(fn,cols,rows)=>{let start=pos.length/3;for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;pos.push(...fn(u,v));uv.push(u,v);if(j<rows&&i<cols){let k=start+j*(cols+1)+i;ind.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)}}};
 function drawn(mat){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();let m=mesh(g,mat);pos.length=uv.length=ind.length=0;return m}
 function hairRadius(a,y){let sample=4.51+(y-4.51)*(.373/.400);let radius=scalp(a,Math.min(4.883,Math.max(4.075,sample)));
   return Math.max(0,radius)+.0095+.012*Math.pow(Math.max(0,(y-4.35)/.55),1.2)}
 function rootline(a){let front=(1+Math.cos(a))*.5;return 4.178+.553*Math.pow(front,1.55)-.042*Math.exp(-Math.pow((front-.54)/.09,2))+.007*Math.sin(4*a)}
 const hair=new T.MeshPhysicalMaterial({color:0x3a2926,roughness:.63,sheen:.32,sheenColor:0x89655e,side:T.DoubleSide});
 hair.onBeforeCompile=s=>{s.vertexShader='varying vec2 hairUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nhairUV=uv;');s.fragmentShader='varying vec2 hairUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 float a=hairUV.x*6.283185,v=hairUV.y;
 float sweep=a+.48*v*sin(a+.46)+.10*sin(a*3.+v*1.3);
 float strands=(.5+.5*cos(sweep*840.+3.*sin(sweep*43.)))*exp(-fwidth(sweep)*380.);
 float locks=.58+.16*sin(sweep*27.)+.09*sin(sweep*43.)+.17*strands;
 diffuseColor.rgb*=.63+.62*locks;
 `)};
 surface((u,v)=>{let a=tau*u,y0=rootline(a),y=y0+(4.912-y0)*Math.sin(v*pi*.5),r=hairRadius(a,y);
  let part=Math.atan2(Math.sin(a+.46),Math.cos(a+.46));r+=(.005*Math.cos(a*19+.3*v)*Math.sin(v*pi)-.006*Math.exp(-part*part/.004)*Math.max(0,Math.cos(a)))*Math.sin(pi*v);r*=Math.min(1,(1-v)*21);return [r*Math.sin(a),y,r*Math.cos(a)-.021]},160,54,hair);
 // An original alpha-cutout card texture. Each drawn fibre tapers to its own point.
 const texCanvas=document.createElement('canvas');texCanvas.width=320;texCanvas.height=768;
 let ctx=texCanvas.getContext('2d');ctx.lineCap='round';
 for(let i=0;i<1750;i++){
   let bx=.5+(rnd()-.5)*1.27,variation=rnd(),start=-.04,end=.68+.38*rnd(),sx=(rnd()-.5)*.028;
   let lum=17+Math.pow(rnd(),3)*35,red=Math.round(lum*1.20+3),green=Math.round(lum*.86+2),blue=Math.round(lum*.82+2);
   ctx.strokeStyle='rgba('+red+','+green+','+blue+','+(.55+rnd()*.42)+')';
   let x0=0,y0=0;for(let s=0;s<=14;s++){let j=s/14,t=start+(end-start)*j,tip=Math.pow(Math.max(t,0),2.1);
     let x=320*(.50+(bx-.5)*(1-.35*tip)+sx*t+.018*Math.sin(5*t+variation*6)*Math.sin(t*pi)),y=t*768;
     if(s){ctx.lineWidth=(1.3+variation*1.2)*(1-.68*j);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x,y);ctx.stroke()}x0=x;y0=y}}
 const tex=new T.CanvasTexture(texCanvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const card=new T.MeshPhysicalMaterial({map:tex,color:0xffffff,alphaTest:.31,side:T.DoubleSide,roughness:.67,sheen:.28,sheenColor:0x8e7066});
 // Card UV y=1 is the hair root since Canvas textures are flipped at upload.
 function lock(a0,a1,ys,ye,width,vol,drift,lean){
    let wave=rnd()*pi,bow=.08+.13*rnd(),curl=(rnd()-.5)*.08;
    pushSheet((u,v)=>{let t=v,q=t*t*(3-2*t),y=ys*(1-t)+ye*t;
     let a=a0+(a1-a0)*(t*(1.45-.45*t))+drift*Math.sin(pi*t)+curl*Math.sin(2*pi*t+wave)*Math.sin(pi*t);
     let w=width*(.37+.63*Math.sin(Math.min(1,t*1.8)*pi*.5))*(1-.86*Math.pow(t,1.6));
     a+=(u-.5)*w;let r=hairRadius(a,y);if(ye<4.5)r=Math.max(r,.18+lean*t);
     r+=.002+vol*Math.sin(pi*t)+.008*(1-4*(u-.5)*(u-.5))*Math.sin(pi*t)+lean*t*t;
     let h=y+.004*Math.sin(pi*t)*(1-4*(u-.5)*(u-.5));return [Math.sin(a)*r,h,Math.cos(a)*r-.021]},6,27);
    // Reverse vertical UV for this card only.
    for(let k=uv.length-7*28*2+1;k<uv.length;k+=2)uv[k]=1-uv[k]
 }
 // Side part fans toward the temple; broken, overlapping ends let the forehead show.
 for(let i=0;i<14;i++){let f=i/13,end=-.25+f*1.54;
    lock(-.40+.035*Math.sin(5*f),end,4.86+.013*rnd(),4.625+.045*Math.cos(f*3.2+.5)+.018*rnd(),.16+.095*rnd(),.017+.014*rnd(),.10+.10*f,0)}
 for(let i=0;i<8;i++){let f=i/7;lock(-.49-.04*rnd(),-.40-f*1.03,4.85+.017*rnd(),4.661-.14*f+.019*rnd(),.19+.10*rnd(),.014+.009*rnd(),-.14,0)}
 for(let sign of [-1,1])for(let i=0;i<6;i++){let f=i/5;lock(sign*(.70+.15*rnd()),sign*(1.10+.31*f),4.79+.045*rnd(),4.48-.19*f+.035*rnd(),.11+.075*rnd(),.013+.013*rnd(),sign*.05,.005+.009*rnd())}
 for(let sign of [-1,1])for(let i=0;i<7;i++){let f=i/6;lock(sign*(1.4+f*1.5),sign*(2.5+.50*f),4.78+.045*rnd(),4.27+.032*rnd(),.26+.20*rnd(),.009+.015*rnd(),sign*.12,0)}
 let cards=drawn(card);cards.name='Side-parted wisps';
 // A bundled low chignon with a helical surface, tucked below the occiput.
 let bun=surface((u,v)=>{let theta=tau*u,lat=(v-.5)*pi,s=Math.cos(lat),r=1+.052*Math.sin(5*theta+5.7*lat)+.022*Math.cos(11*theta-2*lat);return [.168*r*s*Math.sin(theta)-.012,4.29+.139*Math.sin(lat)+.016*s*Math.cos(theta),-.245+.130*r*s*Math.cos(theta)]},88,37,hair);
 const browMat=new T.MeshStandardMaterial({color:0x483a34,side:T.DoubleSide,roughness:.91,transparent:true,opacity:.68,depthWrite:false});
 function browZ(x,y){let a=0;for(let n=0;n<7;n++)a=Math.asin(Math.min(.97,Math.max(-.97,x/(scalp(a,y)||.2))));return scalp(a,y)*Math.cos(a)-.021}
 for(let side of [-1,1])for(let i=0;i<150;i++){let t=rnd(),x=side*(.034+.118*t),base=4.611+.009*Math.sin(pi*t)-.010*t*t;
   let y=base+(.0045+.002*Math.sin(pi*t))*(rnd()-.5)*2;
   let dx=side*(.003+.0032*t),dy=.0044*(1-t)+.0013;
   pushSheet((u,v)=>{let xx=x+dx*v+(u-.5)*(.00045+.00035*(1-t))*(1-.78*v),yy=y+dy*v;return [xx,yy,browZ(xx,yy)+.0016]},1,2)}
 drawn(browMat);
 return hip;
}
/* Sew a separate outer shell from the fitted torso panel. Its collar and arm
   bindings follow the exact border edges, including the back of the shoulders. */
function sewJersey(fig){
 const src=fig.body.geometry,grp=src.groups.find(g=>g.materialIndex===1);if(!grp)return;
 const old=src.attributes.position.array,norm=src.attributes.normal.array,idx=src.index.array,map=new Map(),verts=[],ns=[],indices=[],edges=new Map(),neighbors=[];
 function vert(ix){if(map.has(ix))return map.get(ix);let k=map.size;map.set(ix,k);neighbors.push(new Set());verts.push(old[3*ix],old[3*ix+1],old[3*ix+2]);ns.push(norm[ix*3],norm[ix*3+1],norm[ix*3+2]);return k}
 for(let j=grp.start;j<grp.start+grp.count;j+=3){let t=[vert(idx[j]),vert(idx[j+1]),vert(idx[j+2])];indices.push(...t);for(let i=0;i<3;i++){
   let a=t[i],b=t[(i+1)%3],key=Math.min(a,b)*200000+Math.max(a,b);neighbors[a].add(b);neighbors[b].add(a);if(edges.has(key))edges.delete(key);else edges.set(key,[a,b])}}
 let base=Float32Array.from(verts),p=base.slice(),sam=p.slice(),bound=new Set([...edges.values()].flat());
 for(let pass=0;pass<7;pass++){for(let i=0;i<neighbors.length;i++){let k=i*3;if(bound.has(i))continue;let ns=neighbors[i];for(let c=0;c<3;c++){
   let avg=0;for(let n of ns)avg+=p[n*3+c];sam[k+c]=p[k+c]*.47+avg/ns.size*.53}}p.set(sam)}
 for(let i=0;i<p.length;i+=3){let y=base[i+1],z=base[i+2],x=base[i];let slack=.009+.014*Math.exp(-((y-3.5)**2)/.09)*Math.exp(-x*x/.06)*Math.max(0,Math.sign(z));
   let rib=.002*Math.cos(Math.atan2(x,z)*24+(y-3)*5)*Math.exp(-((y-3.06)**2)/.036);
   for(let c=0;c<3;c++)p[i+c]+=ns[i+c]*(bound.has(i/3)?.0018:slack+rib)}
  // Knit spans the hollow between the bust and the ribcage.
 const envelope=new Float32Array(42);
 for(let i=0;i<p.length;i+=3){
   const band=Math.round((p[i+1]-3.02)*45);
   if(band>=0&&band<envelope.length&&Math.abs(p[i])<.25)envelope[band]=Math.max(envelope[band],p[i+2]);
 }
 for(let i=0;i<p.length;i+=3){
   const band=Math.round((p[i+1]-3.02)*45);
   if(band<2||band>=40||p[i+2]<.08)continue;
   const across=Math.exp(-Math.pow(Math.abs(p[i])/.263,4));
   const vertical=Math.exp(-Math.pow((p[i+1]-3.47)/.26,4));
      const height=(p[i+1]-3.02)*45;
   const left=Math.floor(height),fraction=height-left;
   const filtered = slot => {
     let total=0,weights=0;
     for(let j=-3;j<=3;j++){let k=Math.max(0,Math.min(41,slot+j)),weight=4-Math.abs(j);if(envelope[k]>0){total+=envelope[k]*weight;weights+=weight}}
     return total/Math.max(weights,1);
   };
   const front=filtered(left)*(1-fraction)+filtered(left+1)*fraction;
   p[i+2]+=Math.max(0,front+.006-p[i+2])*across*vertical*.84;
 }
 let mat=new T.MeshStandardMaterial({color:0xc5aaa3,roughness:.91,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{s.vertexShader='varying vec3 cutP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncutP=position;');s.fragmentShader='varying vec3 cutP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   float a=atan(cutP.x,cutP.z)*72.;float f=cos(a*6.28+sin(cutP.y*130.))*.09*exp(-fwidth(a)*2.);
   diffuseColor.rgb*=.93+f+.033*sin(cutP.y*850.)*exp(-fwidth(cutP.y)*630.);
 `)};
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setIndex(indices);geo.computeVertexNormals();mesh(geo,mat);
 let trimMat=standard(0xb9a998,.80),strip=[],si=[];for(let [a,b] of edges.values()){let k=strip.length/3;
   for(let i of [a,b]){let q=3*i;strip.push(p[q]+ns[q]*.001,p[q+1]+ns[q+1]*.001,p[q+2]+ns[q+2]*.001);let ax=0,ay=0,az=0,count=0;for(let n of neighbors[i])if(!bound.has(n)){ax+=p[3*n]-p[q];ay+=p[3*n+1]-p[q+1];az+=p[3*n+2]-p[q+2];count++}
     let l=Math.hypot(ax,ay,az)||1;strip.push(p[q]+ax/l*.012+ns[q]*.0028,p[q+1]+ay/l*.012+ns[q+1]*.0028,p[q+2]+az/l*.012+ns[q+2]*.0028)}
   si.push(k,k+1,k+2,k+1,k+3,k+2)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(strip,3));g.setIndex(si);g.computeVertexNormals();mesh(g,trimMat);
}
function groundContact(){let c=document.createElement("canvas");c.width=c.height=128;let ctx=c.getContext("2d"),gr=ctx.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,"rgba(12,28,31,.36)");gr.addColorStop(.32,"rgba(12,28,31,.23)");gr.addColorStop(1,"rgba(12,28,31,0)");ctx.fillStyle=gr;ctx.fillRect(0,0,128,128);
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,side:T.FrontSide});
 for(let s of [-1,1]){let m=new T.Mesh(new T.PlaneGeometry(.65,1.00),mat);m.rotation.x=-pi/2;m.position.set(s*.25,.036,.12);m.renderOrder=-1;scene.add(m)}
}
function finishFace(fig){
 // Sample a front-facing depth field from the actual open eyelids. The upper lashes
 // and liner then share the exact edge of the iris aperture for this specific head.
 const X0=-.175,X1=.175,Y0=4.515,Y1=4.648,W=320,H=152,front=new Float32Array(W*H).fill(-1);
 const geo=fig.body.geometry,p=geo.attributes.position.array,id=geo.index.array;
 for(let k=0;k<id.length;k+=3){let a=id[k]*3,b=id[k+1]*3,c=id[k+2]*3;
  if(Math.max(p[a+1],p[b+1],p[c+1])<Y0||Math.min(p[a+1],p[b+1],p[c+1])>Y1||Math.max(p[a+2],p[b+2],p[c+2])<.12)continue;
  let x1=(p[a]-X0)/(X1-X0)*(W-1),x2=(p[b]-X0)/(X1-X0)*(W-1),x3=(p[c]-X0)/(X1-X0)*(W-1),y1=(p[a+1]-Y0)/(Y1-Y0)*(H-1),y2=(p[b+1]-Y0)/(Y1-Y0)*(H-1),y3=(p[c+1]-Y0)/(Y1-Y0)*(H-1);
  let den=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);if(Math.abs(den)<.0001)continue;
  for(let j=Math.max(0,Math.ceil(Math.min(y1,y2,y3)));j<=Math.min(H-1,Math.floor(Math.max(y1,y2,y3)));j++)for(let i=Math.max(0,Math.ceil(Math.min(x1,x2,x3)));i<=Math.min(W-1,Math.floor(Math.max(x1,x2,x3)));i++){
   let s=((y2-y3)*(i-x3)+(x3-x2)*(j-y3))/den,t=((y3-y1)*(i-x3)+(x1-x3)*(j-y3))/den,v=1-s-t;if(s<0||t<0||v<0)continue;front[j*W+i]=Math.max(front[j*W+i],s*p[a+2]+t*p[b+2]+v*p[c+2])}}
 const depth=(x,y)=>front[Math.min(H-1,Math.max(0,Math.round((y-Y0)/(Y1-Y0)*(H-1))))*W+Math.min(W-1,Math.max(0,Math.round((x-X0)/(X1-X0)*(W-1))))];
 let pos=[],idx=[];function strip(points){let a=pos.length/3;for(let i=0;i<points.length;i++){pos.push(...points[i][0],...points[i][1]);if(i+1<points.length){let k=a+i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}}
 for(const eye of fig.eyes){
 const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.28,clearcoat:.33,clearcoatRoughness:.13});
 m.onBeforeCompile=s=>{s.vertexShader='varying vec3 eyeP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\neyeP=position;');
 s.fragmentShader='varying vec3 eyeP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 vec2 d=eyeP.xy-vec2(-.00025,.0003);float rad=length(d),a=atan(d.y,d.x),u=rad/.0188;
 float cover=(1.-smoothstep(.965,1.025,u))*step(.010,eyeP.z);
 vec3 sclera=mix(vec3(.79,.716,.658),vec3(.66,.56,.53),.36*smoothstep(.014,.041,abs(d.x)));
 float fibers=.5+.24*sin(61.*a+sin(a*11.)+u*7.)+.17*sin(111.*a-u*13.)+.09*sin(a*179.+u*19.);
 vec3 iris=mix(vec3(.047,.031,.023),vec3(.186,.109,.059),fibers*(1.-.31*smoothstep(-.02,.01,d.y)));
 iris=mix(iris,vec3(.032,.022,.021),.75*smoothstep(.77,.995,u));
 iris=mix(vec3(.006,.004,.004),iris,smoothstep(.345,.405,u));
 diffuseColor.rgb=mix(sclera,iris,cover);
 float catchlight=1.-smoothstep(.0010,.0022,length(d-vec2(-.0054,.0070)));
 float tiny=1.-smoothstep(.0003,.0010,length(d-vec2(.0035,-.0053)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.78,.76),cover*(.76*catchlight+.35*tiny));
 `)};eye.material=m;
 let upper=[],cx=eye.position.x,cy=eye.position.y,cz=eye.position.z,side=Math.sign(cx),R=eye.geometry.parameters.radius;
 for(let i=0;i<=78;i++){let xx=cx+side*(-.0406+.0840*i/78),dx=xx-cx,last=null;
   for(let yy=cy-.017;yy<=cy+.032;yy+=.00040){let rem=R*R-dx*dx-(yy-cy)*(yy-cy);if(rem<=0)continue;let zz=cz+Math.sqrt(rem);if(depth(xx,yy)<zz+.00015)last=[xx,yy,zz]}
   if(last)upper.push(last)}
 if(upper.length>10){let smooth=upper.map((a,i)=>{let lo=upper[Math.max(i-2,0)],hi=upper[Math.min(i+2,upper.length-1)];return [a[0],.5*a[1]+.25*(lo[1]+hi[1]),.5*a[2]+.25*(lo[2]+hi[2])+.0008]});
  strip(smooth.map(([x,y,z],i)=>{let t=i/(smooth.length-1),w=.001+.0019*Math.sin(t*pi)+.0013*t;return [[x,y-.0005,z+.0009],[x,y+w,Math.max(z,depth(x,y+w))+.0008]]}));
  for(let i=4;i<smooth.length-2;i+=2){let [x,y,z]=smooth[i],t=i/(smooth.length-1),len=.0030+.0064*Math.sin(t*pi*.73),dx=side*len*(.12+.73*t),dz=len*.56,ww=.00034+.00026*t;
   strip([[[x-ww,y,z+.001],[x+ww,y,z+.001]],[[x+dx*.38-ww*.49,y+len*.34,z+dz],[x+dx*.38+ww*.49,y+len*.34,z+dz]],[[x+dx,y+len,z+dz*.65],[x+dx+.00005,y+len,z+dz*.65]]])}
 }}
 const liner=new T.MeshStandardMaterial({color:0x3e2d2b,roughness:.82,side:T.DoubleSide});let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,liner);
 for(const m of fig.group.children)if(m.isMesh&&m.scale.z===.004)m.visible=false;

}
const fingerColliders=[[0.5936,2.69491,0.15349,0.56174,2.91443,0.03182,0.06007],[0.56174,2.91443,0.03182,0.5228,3.18273,-0.1169,0.07106],[0.59065,2.68668,0.18801,0.58539,2.67206,0.24938,0.0313],[0.5936,2.69491,0.15349,0.59065,2.68668,0.18801,0.04145],[0.58539,2.67206,0.24938,0.53429,2.68185,0.29397,0.02453],[0.53429,2.68185,0.29397,0.49308,2.66525,0.3657,0.022],[0.49308,2.66525,0.3657,0.46063,2.63028,0.41805,0.01946],[0.59333,2.64266,0.23096,0.59286,2.54976,0.36868,0.03469],[0.5936,2.69491,0.15349,0.59333,2.64266,0.23096,0.04145],[0.59286,2.54976,0.36868,0.57932,2.50788,0.41349,0.02453],[0.57932,2.50788,0.41349,0.55717,2.46963,0.44828,0.022],[0.55717,2.46963,0.44828,0.52282,2.42646,0.48608,0.01946],[0.59951,2.6257,0.21709,0.61,2.50266,0.33016,0.03469],[0.5936,2.69491,0.15349,0.59951,2.6257,0.21709,0.04145],[0.61,2.50266,0.33016,0.58991,2.42927,0.37445,0.022],[0.58991,2.42927,0.37445,0.56603,2.37389,0.41092,0.01946],[0.56603,2.37389,0.41092,0.53492,2.32013,0.44083,0.01692],[0.60108,2.61587,0.20425,0.61437,2.47536,0.29449,0.03469],[0.5936,2.69491,0.15349,0.60108,2.61587,0.20425,0.04145],[0.61437,2.47536,0.29449,0.60123,2.4023,0.325,0.022],[0.60123,2.4023,0.325,0.58107,2.34685,0.35062,0.01946],[0.58107,2.34685,0.35062,0.55269,2.28584,0.37206,0.01692],[0.59882,2.60827,0.18929,0.6081,2.45425,0.25293,0.0313],[0.5936,2.69491,0.15349,0.59882,2.60827,0.18929,0.04145],[0.6081,2.45425,0.25293,0.59501,2.4005,0.26833,0.022],[0.59501,2.4005,0.26833,0.57936,2.36359,0.28037,0.01946],[0.57936,2.36359,0.28037,0.5594,2.31669,0.29395,0.01692],[-0.5936,2.69491,0.15349,-0.56174,2.91443,0.03182,0.06007],[-0.56174,2.91443,0.03182,-0.5228,3.18273,-0.1169,0.07106],[-0.59065,2.68668,0.18801,-0.58539,2.67206,0.24938,0.0313],[-0.5936,2.69491,0.15349,-0.59065,2.68668,0.18801,0.04145],[-0.58539,2.67206,0.24938,-0.53429,2.68185,0.29397,0.02453],[-0.53429,2.68185,0.29397,-0.49308,2.66525,0.3657,0.022],[-0.49308,2.66525,0.3657,-0.46063,2.63028,0.41805,0.01946],[-0.59333,2.64266,0.23096,-0.59286,2.54976,0.36868,0.03469],[-0.5936,2.69491,0.15349,-0.59333,2.64266,0.23096,0.04145],[-0.59286,2.54976,0.36868,-0.57932,2.50788,0.41349,0.02453],[-0.57932,2.50788,0.41349,-0.55717,2.46963,0.44828,0.022],[-0.55717,2.46963,0.44828,-0.52282,2.42646,0.48608,0.01946],[-0.59951,2.6257,0.21709,-0.61,2.50266,0.33016,0.03469],[-0.5936,2.69491,0.15349,-0.59951,2.6257,0.21709,0.04145],[-0.61,2.50266,0.33016,-0.58991,2.42927,0.37445,0.022],[-0.58991,2.42927,0.37445,-0.56603,2.37389,0.41092,0.01946],[-0.56603,2.37389,0.41092,-0.53492,2.32013,0.44083,0.01692],[-0.60108,2.61587,0.20425,-0.61437,2.47536,0.29449,0.03469],[-0.5936,2.69491,0.15349,-0.60108,2.61587,0.20425,0.04145],[-0.61437,2.47536,0.29449,-0.60123,2.4023,0.325,0.022],[-0.60123,2.4023,0.325,-0.58107,2.34685,0.35062,0.01946],[-0.58107,2.34685,0.35062,-0.55269,2.28584,0.37206,0.01692],[-0.59882,2.60827,0.18929,-0.6081,2.45425,0.25293,0.0313],[-0.5936,2.69491,0.15349,-0.59882,2.60827,0.18929,0.04145],[-0.6081,2.45425,0.25293,-0.59501,2.4005,0.26833,0.022],[-0.59501,2.4005,0.26833,-0.57936,2.36359,0.28037,0.01946],[-0.57936,2.36359,0.28037,-0.5594,2.31669,0.29395,0.01692]];
const handCells=new Map(), handKey=(x,y,z)=>Math.floor(x*10+20)+64*Math.floor(y*10)+4096*Math.floor(z*10+20);
for(let [x,y,z,b,c,d,r] of fingerColliders){let vx=b-x,vy=c-y,vz=d-z,iv=1/(vx*vx+vy*vy+vz*vz||1),cap=[x,y,z,vx,vy,vz,r,iv];for(let i=Math.floor((Math.min(x,b)-r-.012)*10+20);i<=Math.floor((Math.max(x,b)+r+.012)*10+20);i++)for(let j=Math.floor((Math.min(y,c)-r-.012)*10);j<=Math.floor((Math.max(y,c)+r+.012)*10);j++)for(let k=Math.floor((Math.min(z,d)-r-.012)*10+20);k<=Math.floor((Math.max(z,d)+r+.012)*10+20);k++){let key=i+j*64+k*4096;if(!handCells.has(key))handCells.set(key,[]);handCells.get(key).push(cap)}}
function separateHands(x,q,previous){let a=x[q],b=x[q+1],c=x[q+2];if(Math.abs(a)<.41||b<2.18||b>3.33||c<-.32||c>.68)return;let bucket=handCells.get(handKey(a,b,c));if(!bucket)return;
 for(let cap of bucket){let dx=a-cap[0],dy=b-cap[1],dz=c-cap[2],t=Math.min(1,Math.max(0,(dx*cap[3]+dy*cap[4]+dz*cap[5])*cap[7])),cx=cap[0]+t*cap[3],cy=cap[1]+t*cap[4],cz=cap[2]+t*cap[5];dx=a-cx;dy=b-cy;dz=c-cz;let ls=dx*dx+dy*dy+dz*dz,r=cap[6]+.005;
 if(ls<r*r){if(previous&&dx*(previous[q]-cx)+dy*(previous[q+1]-cy)+dz*(previous[q+2]-cz)<0){dx=previous[q]-cx;dy=previous[q+1]-cy;dz=previous[q+2]-cz;ls=dx*dx+dy*dy+dz*dz}let k=r/Math.sqrt(ls||1e-12);a=cx+dx*k;b=cy+dy*k;c=cz+dz*k}}
 x[q]=a;x[q+1]=b;x[q+2]=c}



