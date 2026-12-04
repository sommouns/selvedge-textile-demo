/* Fixed-step position-based cloth on a periodic control cage. The render mesh
   keeps its own fine pleats and anatomy. Only displacements are interpolated. */
class FabricDynamics {
  constructor(o) {
    const d=o.userData; this.o=o;this.skirt=d.kind==="skirt";this.n=this.skirt?64:36;this.m=this.skirt?20:46;
    const n=this.n,m=this.m,count=n*(m+1);
    this.rest=new Float32Array(count*3);this.x=new Float32Array(count*3);this.old=new Float32Array(count*3);
    this.normal=new Float32Array(count*3);this.mass=new Float32Array(count);this.strain=new Float32Array(count);
    this.local=new Float32Array(count);this.nearby=[];this.active=0;this.grabbed=false;this.peak=0;
    const idx=(i,j)=>j*n+(i+n)%n, a=[],b=[],lens=[],types=[];
    const sample=(arr,u,v,c)=>{let ix=u*d.n,jy=v*d.m,i=Math.floor(ix),j=Math.min(d.m-1,Math.floor(jy)),fx=ix-i,fy=jy-j,k=(j*(d.n+1)+i)*3+c;
      return (arr[k]*(1-fx)+arr[k+3]*fx)*(1-fy)+(arr[k+(d.n+1)*3]*(1-fx)+arr[k+(d.n+2)*3]*fx)*fy};
    const normals=o.geometry.attributes.normal.array;
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
      let k=idx(i,j);for(let c=0;c<3;c++){this.rest[3*k+c]=sample(d.rest,i/n,j/m,c);this.normal[3*k+c]=sample(normals,i/n,j/m,c)}
      const ln=Math.hypot(...this.normal.subarray(3*k,3*k+3))||1;for(let c=0;c<3;c++)this.normal[3*k+c]/=ln;
      this.mass[k]=this.skirt?(j>=m-1?0:Math.min(1,(m-j)*.32)):(j===0||j===m?0:1);
    }
    this.x.set(this.rest);this.old.set(this.rest);
    const link=(u,v,t)=>{const r=this.rest,k=u*3,l=v*3,len=Math.hypot(r[k]-r[l],r[k+1]-r[l+1],r[k+2]-r[l+2]);if(len>.00001){a.push(u);b.push(v);lens.push(len);types.push(t)}};
    for(let j=0;j<=m;j++)for(let i=0;i<n;i++){let k=idx(i,j);link(k,idx(i+1,j),0);link(k,idx(i+2,j),3);
      if(j<m){link(k,idx(i,j+1),1);link(k,idx(i+1,j+1),2);link(k,idx(i-1,j+1),2)}if(j<m-1)link(k,idx(i,j+2),3)}
    this.intact=new Uint8Array(a.length).fill(1);this.torn=new Uint8Array(count);this.a=Uint16Array.from(a);this.b=Uint16Array.from(b);this.len=Float32Array.from(lens);this.kind=Uint8Array.from(types);this.lambda=new Float32Array(a.length);
    // Precompute render-to-cage interpolation, including the duplicated UV seam.
    let size=(d.n+1)*(d.m+1);this.map=new Uint16Array(size*4);this.weight=new Float32Array(size*4);
    for(let j=0,k=0;j<=d.m;j++)for(let i=0;i<=d.n;i++,k++){let u=i/d.n*n,v=j/d.m*m,l=Math.floor(u)%n,h=Math.min(m-1,Math.floor(v)),fx=u-Math.floor(u),fy=v-h;
      this.map.set([idx(l,h),idx(l+1,h),idx(l,h+1),idx(l+1,h+1)],4*k);this.weight.set([(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy],4*k)}
  }
  updateDamage(marks){
    if(this.skirt)return;this.intact.fill(1);this.torn.fill(0);
    const inside=(u,v,h)=>{let du=u-h.u;du-=Math.round(du);let dx=du*512,dy=-(v-h.v)*1024,c=Math.cos(h.rot),s=Math.sin(h.rot),rx=(c*dx+s*dy)/(11*h.scale),ry=(-s*dx+c*dy)/(36*h.scale);return rx*rx+ry*ry<.94};
    for(let h of marks){for(let i=0;i<this.torn.length;i++)if(inside((i%this.n)/this.n,(i/this.n|0)/this.m,h))this.torn[i]=1;
      for(let j=0;j<this.a.length;j++){let a=this.a[j],b=this.b[j],u=(a%this.n)/this.n,d=(b%this.n)/this.n-u;d-=Math.round(d);let v=((a/this.n|0)+(b/this.n|0))/(2*this.m);
        if(inside(u+d*.5,v,h))this.intact[j]=0}}
  }
  grab(g){const n=this.n,m=this.m,sk=this.skirt;this.active=1;this.grabbed=true;this.nearby=[];this.damage=0;this.age=0;
    let ci=Math.round(g.u*n)%n,cj=Math.max(1,Math.min(m-(sk?2:1),Math.round(g.v*m)));this.center=cj*n+ci;this.offset=new Float32Array(this.x.length);for(let q=0;q<this.x.length;q++)this.offset[q]=this.x[q]-this.rest[q];
    for(let j=0,k=0;j<=m;j++)for(let i=0;i<n;i++,k++){let u=Math.abs(i/n-g.u);u=Math.min(u,1-u);let du=u*(sk?3.6:1.04),dv=(j/m-g.v)*(sk?.70:2.455);const rad=sk?.085:.047;
      this.local[k]=Math.exp(-(du*du+dv*dv)/(.19*.19));let w=Math.exp(-(du*du+dv*dv)/(rad*rad*.55));if(w>.14 && this.mass[k]&&!this.torn[k])this.nearby.push([k,w])}
    if(this.nearby.length===0)this.nearby.push([this.center,1]);
  }
  release(){this.grabbed=false;this.active=1;this.age=0;this.damage=0}
  step(h,g){
    const sk=this.skirt,r=this.rest,x=this.x,old=this.old,w=this.mass,nrm=this.normal; if(!sk&&!this.active&&!g)return;
    const weave=sk?cloth:fiber;const damp=Math.exp(-h*(sk?[3.7,4.6,4.8,3.1][weave]:[6.9,6.2,4.9,7.6][weave])), grab=!!g;
    this.strain.fill(0);this.lambda.fill(0);this.age=(this.age||0)+h;
    for(let k=0,q=0;k<w.length;k++,q+=3){
      if(!w[k]){x[q]=r[q];x[q+1]=r[q+1];x[q+2]=r[q+2];continue}
      let v=(k/this.n|0)/this.m,mem=sk?(10+28*v*v):(grab?75:160),wx=0,wz=0;
      if(sk && wind){let a=k%this.n/this.n*tau;wx=.48*(1-v)*Math.sin(clock*1.7+a*2);wz=.35*(1-v)*Math.sin(clock*2.4-a*3)}
      for(let c=0;c<3;c++){let p=x[q+c];let extr=c===1?(sk?-.53:-.06):c===0?wx:wz;
        x[q+c]+=(p-old[q+c])*damp+((r[q+c]-p)*mem+extr)*h*h;old[q+c]=p}
    }
    const density=den/100, e=elastic;
    const al=sk?[.018,.012,.14,1.75]:[(.17+.44*e)/(1+.65*density),(.09+.28*e)/(1+density),.59+e,.91+1.9*e];
    let peak=0,sumStrain=0,numStrain=0;let scale=sk?[1,.77,.72,1.24][weave]:[1,1.08,1.52,.78][weave];for(let i=0;i<4;i++)al[i]*=scale;
    for(let it=0;it<4;it++){
      // Keep the fingertip an external constraint; adjacent vertices move only through cloth links.
      if(grab)for(const pair of this.nearby){let k=pair[0],q=3*k,fac=.64*pair[1];x[q]+=(r[q]+this.offset[q]+g.delta.x-x[q])*fac;x[q+1]+=(r[q+1]+this.offset[q+1]+g.delta.y-x[q+1])*fac;x[q+2]+=(r[q+2]+this.offset[q+2]+g.delta.z-x[q+2])*fac}
      let dir=it%2?-1:1;for(let count=0,j=dir<0?this.a.length-1:0;count<this.a.length;count++,j+=dir){
        if(!this.intact[j])continue;let a=this.a[j],b=this.b[j],p=a*3,q=b*3,dx=x[q]-x[p],dy=x[q+1]-x[p+1],dz=x[q+2]-x[p+2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-7,L=this.len[j],C=l-L,t=this.kind[j];
        if(it===0&&t<2&&C>0){let s=C/L;if(s>this.strain[a])this.strain[a]=s;if(s>this.strain[b])this.strain[b]=s;if(grab&&this.local[a]>.47){peak=Math.max(peak,s);sumStrain+=s;numStrain++}}
        let alpha=al[t]*(C<0?(t<2?2.4:1.45):1),sum=w[a]+w[b];if(!sum)continue;
        let dl=(-C-alpha*this.lambda[j])/(sum+alpha);this.lambda[j]+=dl;let s=dl/l,sa=w[a]*s,sb=w[b]*s;
        x[p]-=dx*sa;x[p+1]-=dy*sa;x[p+2]-=dz*sa;x[q]+=dx*sb;x[q+1]+=dy*sb;x[q+2]+=dz*sb;
      }
      if(!sk){for(let k=0,q=0;k<w.length;k++,q+=3){let dx=x[q]-r[q],dy=x[q+1]-r[q+1],dz=x[q+2]-r[q+2],dot=dx*nrm[q]+dy*nrm[q+1]+dz*nrm[q+2];
        if(dot<-.0014){let correct=-.0014-dot;x[q]+=nrm[q]*correct;x[q+1]+=nrm[q+1]*correct;x[q+2]+=nrm[q+2]*correct}
      }}else if(typeof studioBodyCollision==='function'){studioBodyCollision(x,w);for(let k=0;k<w.length;k++)if(w[k])separateHands(x,3*k,old)}
    }
    this.peak=peak;
    if(grab){
      // Combine extension of actual warp/weft links with how far the sheet lags behind the fingers.
      let q=3*this.center,lag=Math.hypot(r[q]+this.offset[q]+g.delta.x-x[q],r[q+1]+this.offset[q+1]+g.delta.y-x[q+1],r[q+2]+this.offset[q+2]+g.delta.z-x[q+2]);
      let effective=peak*.78+.22*sumStrain/Math.max(1,numStrain);const demand=sk?Math.min(1,Math.min(peak,2)*.19+sumStrain/Math.max(1,numStrain)*.95+lag*1.1):effective/((1.00+.57*e+.88*density)*[1,1.03,1.26,.85][weave])+lag/(.39+.17*e+.18*density);
      const amplitude=Math.min(1,demand);tension+=(amplitude-tension)*Math.min(1,h*35);
      if(!sk && demand>=1 && g.delta.length()>.21){this.damage+=h*Math.min(16,2.5+6*(demand-1));if(this.damage>.12)breakThread(g)}
      else this.damage=Math.max(0,this.damage-h*.36);
    }else if(!sk){let max=0;for(let q=0;q<x.length;q+=6)max=Math.max(max,Math.abs(x[q]-r[q]),Math.abs(x[q+1]-r[q+1]),Math.abs(x[q+2]-r[q+2]));if(max<.0015&&this.age>.35){x.set(r);old.set(r);this.strain.fill(0);this.active=0;this.flush()}}
  }
  flush(){const d=this.o.userData,p=this.o.geometry.attributes.position,st=this.o.geometry.attributes.stress,x=this.x,r=this.rest,disp=d.disp;for(let k=0;k<st.count;k++){
    let dx=0,dy=0,dz=0,str=0;for(let c=0;c<4;c++){let v=this.map[k*4+c],q=3*v,f=this.weight[k*4+c];dx+=(x[q]-r[q])*f;dy+=(x[q+1]-r[q+1])*f;dz+=(x[q+2]-r[q+2])*f;str+=this.strain[v]*f}
    let j=3*k;disp[j]=dx;disp[j+1]=dy;disp[j+2]=dz;p.array[j]=d.rest[j]+dx;p.array[j+1]=d.rest[j+1]+dy;p.array[j+2]=d.rest[j+2]+dz;if(this.skirt)separateHands(p.array,j,null);st.array[k]=Math.min(1,str*1.48)}
    p.needsUpdate=true;st.needsUpdate=true;this.o.geometry.computeVertexNormals();joinSeam(this.o.geometry,d.n,d.m)
  }
}
function joinSeam(geo,n,m){let p=geo.attributes.normal.array;for(let j=0;j<=m;j++){let a=j*(n+1)*3,b=a+n*3,nx=p[a]+p[b],ny=p[a+1]+p[b+1],nz=p[a+2]+p[b+2],l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;p[a]=p[b]=nx/l;p[a+1]=p[b+1]=ny/l;p[a+2]=p[b+2]=nz/l}geo.attributes.normal.needsUpdate=true}


