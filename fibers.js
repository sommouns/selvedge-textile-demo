/*
 * Original textile tiles for the Selvedge sample viewer. RGB contains the
 * horizontal height gradient, vertical height gradient and yarn occupancy.
 * The GPU filters these together so that individual threads merge at distance.
 */
(function(global){
  'use strict';
  const TAU = Math.PI*2;
  let stock;
  const byte = n=>Math.min(255,Math.max(0,Math.round(n)));
  function makeTile(type){
    const size=512, c=document.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.fillStyle='#000';g.fillRect(0,0,size,size);g.lineCap='round';g.lineJoin='round';
    function strand(path,diameter,light=1){
      for(const [w,h] of [[1,.50],[.76,.76],[.42,.96]]){
        g.beginPath();path(g);let b=byte(h*light*255);
        g.strokeStyle='rgb('+b+','+b+','+b+')';g.lineWidth=w*diameter;g.stroke();
      }
    }
    if(type==='knit'){
      // A course turns over the shoulders of the loops immediately below.
      for(let j=-2;j<7;j++)for(let i=-2;i<7;i++){
        let x=i*128,y=j*128;
        strand(p=>{p.moveTo(x-64,y+5);
          p.bezierCurveTo(x-48,y-5,x-17,y+36,x-20,y+66);
          p.bezierCurveTo(x-23,y+87,x-47,y+109,x-41,y+134);
          p.bezierCurveTo(x-36,y+161,x+32,y+165,x+42,y+134);
          p.bezierCurveTo(x+50,y+111,x+22,y+81,x+20,y+64);
          p.bezierCurveTo(x+17,y+43,x+41,y+2,x+64,y+5);
        },20,.86+.07*((i+j+8)%2));
      }
    } else if(type==='net'){
      for(let i=-5;i<=6;i++)for(let sg of [-1,1]){
        let b=i*128;strand(p=>{p.moveTo(b-512,-512*sg);p.lineTo(b+1024,1024*sg)},7);
        strand(p=>{p.moveTo(b-509,-512*sg);p.lineTo(b+1027,1024*sg)},2,.73);
      }
      for(let j=-1;j<=9;j++)for(let i=-2;i<=5;i++){
        let x=i*128+(j%2)*64,y=j*64;
        strand(p=>{p.ellipse(x,y,4.8,3.6,.58,0,TAU)},3.3);
      }
    } else if(type==='lace'){
      // Leavers-style hexagonal ground, overlaid with embroidered leaves and rosettes.
      for(let j=-2;j<19;j++)for(let i=-2;i<19;i++){
        let x=i*32+(j%2)*16,y=j*32;
        strand(p=>{p.moveTo(x,y-11);p.lineTo(x,y+5);p.lineTo(x+16,y+21);p.moveTo(x,y+5);p.lineTo(x-16,y+21)},1.55,.8);
      }
      function leaf(x,y,scale,angle){
        g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
        strand(p=>{p.moveTo(0,0);p.bezierCurveTo(-21,-10,-24,-40,0,-62);p.bezierCurveTo(13,-43,20,-17,0,0)},4.7);
        for(let j=1;j<11;j++){
          let t=j/11,w=13*Math.sin(t*Math.PI);
          strand(p=>{p.moveTo(-w,-t*56-3);p.lineTo(.5,-t*56+4);p.lineTo(w,-t*56-9)},1.9,.83);
        }
        strand(p=>{p.moveTo(0,0);p.quadraticCurveTo(-4,-35,0,-60)},2.15);
        g.restore();
      }
      function flower(x,y,r,spin){
        g.save();g.translate(x,y);g.rotate(spin);
        for(let i=0;i<6;i++){g.rotate(TAU/6);
          strand(p=>{p.moveTo(0,-5);p.bezierCurveTo(-.43*r,-.48*r,-.45*r,-.91*r,-.17*r,-r);p.bezierCurveTo(.19*r,-1.08*r,.44*r,-.71*r,.23*r,-.45*r);p.quadraticCurveTo(.13*r,-.18*r,0,-5)},4);
          for(let j=-2;j<=2;j++)strand(p=>{p.moveTo(0,-.19*r);p.quadraticCurveTo(.055*r*j,-.52*r,.098*r*j,-r*(.8+.065*Math.cos(j)))},1.7,.77);
        }
        for(let i=0;i<9;i++){let a=i*TAU/9;strand(p=>p.arc(7*Math.cos(a),7*Math.sin(a),2.2,0,TAU),2.2)}
        g.restore();
      }
      for(let j=-1;j<=2;j++)for(let i=-1;i<=2;i++){
        let x=i*256+(j%2)*128,y=j*256;
        strand(p=>{p.moveTo(x,y);p.bezierCurveTo(x-55,y+63,x+133,y+137,x+128,y+256)},3.8);
        leaf(x+12,y+76,.75,-.96);leaf(x+53,y+115,.6,1.0);leaf(x+97,y+164,.65,-.95);
        flower(x,y,42,.15);flower(x+89,y+161,19,.5);
      }
    }
    let src=g.getImageData(0,0,size,size).data, h=new Float32Array(size*size), out=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let k=x+y*size;
      if(type==='twill'){
        let col=Math.floor(x/16),row=Math.floor(y/16);
        let warp=(1-Math.cos(TAU*(x+.5)/16))*.5, weft=(1-Math.cos(TAU*(y+.5)/16))*.5;
        let warpOnTop=((col-row+64)%4)<2;let malt=.035*Math.sin(TAU*(col*5+3)/32)+.025*Math.cos(TAU*(row*7+5)/32);
        h[k]=Math.min(1,.20+.64*(warpOnTop?warp:weft)+.14*(warpOnTop?weft:warp)+malt);
      }else h[k]=src[4*k]/255;
    }
    const at=(x,y)=>h[(x&511)+(y&511)*size];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let k=(x+y*size)*4,v=at(x,y),d=type==='twill'?2:2.8;
      out[k]=byte(128+127*d*(at(x+1,y)-at(x-1,y)));
      out[k+1]=byte(128-127*d*(at(x,y+1)-at(x,y-1)));
      out[k+2]=byte(255*v);out[k+3]=255;
    }
    const tex=new THREE.DataTexture(out,size,size,THREE.RGBAFormat);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;return tex;
  }
  // Fine irregular staple fibres and slowly varying dye uptake; both axes wrap exactly.
  function napTile(){
    const n=256,d=new Uint8Array(n*n*4), f=t=>t*t*(3-2*t);
    function hash(x,y){let a=Math.imul(x+247,0x9e3779b1)^Math.imul(y+611,0x85ebca6b);a=Math.imul(a^(a>>>16),0xc2b2ae35);return ((a^(a>>>13))>>>0)/4294967295}
    function noise(x,y,xx,yy){let a=x*xx/n,b=y*yy/n,i=Math.floor(a),j=Math.floor(b),u=f(a-i),v=f(b-j);let g=(dx,dy)=>hash((i+dx)%xx,(j+dy)%yy);return (g(0,0)*(1-u)+g(1,0)*u)*(1-v)+(g(0,1)*(1-u)+g(1,1)*u)*v}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let i=(x+y*n)*4,tone=noise(x,y,5,7)*.29+noise(x,y,16,13)*.30+noise(x,y,51,63)*.24+noise(x,y,114,123)*.17;
      d[i]=byte(255*tone);d[i+1]=byte(255*noise(x,y,86,59));d[i+2]=byte(255*noise(x,y,67,83));d[i+3]=255;
    }
    const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
  }
  function tiles(){if(!stock)stock={knit:makeTile('knit'),net:makeTile('net'),lace:makeTile('lace'),twill:makeTile('twill'),nap:napTile()};return stock}
  const common=`
    varying vec2 fUV;varying float fStress;
    uniform float variant,density;
    uniform sampler2D knitTile,netTile,laceTile,weaveTile,napTile;
    float sfLine(float x,float center,float width){float f=abs(fract(x-center+.5)-.5);return 1.-smoothstep(width,width+min(.25,fwidth(x)),f);}
    float sfBand(float x,float center,float width){float f=abs(x-center);return 1.-smoothstep(width,width+fwidth(x),f);}
  `;
  const hose=`
    float stretch=clamp(fStress,0.,1.);
    float isWhite=(variant>.5&&variant<1.5||variant>2.5)?1.:0.;
    float ndv=max(.055,abs(dot(normalize(vViewPosition),normalize(vNormal))));
    vec2 gauge=vec2(58.,155.);vec3 slub=texture2D(napTile,fUV*vec2(5.,15.)).rgb;
    vec3 yarn=texture2D(knitTile,fUV*gauge).rgb;
    float pathDepth=.58+(.67/(ndv+.23)); 
    // The apparent optical density varies continuously with path length through the fabric.
    float depth=(.24+density*.80)*(1.-.51*stretch);
    float yarnLoad=(.74+1.21*yarn.b)*(.90+.20*slub.r);
    float opacity=1.-exp(-pathDepth*depth*yarnLoad*(1.+.29*isWhite));
    vec3 dye=mix(vec3(.019,.021,.025),vec3(.80,.77,.72),isWhite);
    float toe=1.-smoothstep(.065,.102,fUV.y);
    opacity+=toe*.09*(1.-opacity);
    float lift=.22;
    if(variant>1.5&&variant<2.5){
      yarn=texture2D(netTile,fUV*vec2(6.,15.)).rgb;
      opacity=.013+(1.-exp(-yarn.b*(3.8+density*3.)*sqrt(pathDepth)*(1.-.36*stretch)));
      dye=vec3(.013,.012,.017);lift=.48;
    } else if(variant>2.5){
      yarn=texture2D(laceTile,fUV*vec2(4.,10.)).rgb;
      opacity=.045+(1.-exp(-yarn.b*(3.6+density*2.6)*sqrt(pathDepth)*(1.-.30*stretch)))*.92;
      dye=vec3(.82,.79,.74);lift=.55;
    }
    float seam=1.-smoothstep(.0015,.004,abs(fUV.y-(.083+.008*cos(fUV.x*6.283)))); opacity=mix(opacity,.86+.10*yarn.b,toe*(.56+.22*density)); opacity+=seam*.22*(1.-opacity); dye*=1.-toe*.24; diffuseColor.rgb=dye*(.86+.17*yarn.b);
    diffuseColor.a=clamp(opacity,0.,.97);
  `;
  const skirt=`
    vec3 yarn=texture2D(weaveTile,fUV*vec2(61.,14.)).rgb;
    float lift=.23;
    vec3 nap=texture2D(napTile,fUV*vec2(16.,3.7)).rgb;
    vec3 ink=vec3(.032,.035,.043);
    vec3 pale=vec3(.46,.44,.39);
    if(variant>.5 && variant<2.5){
      float red=step(1.5,variant);
      vec3 base=mix(vec3(.087,.146,.17),vec3(.155,.027,.041),red);
      vec3 shadow=mix(vec3(.014,.029,.041),vec3(.028,.012,.022),red);
      vec3 accent=mix(vec3(.39,.47,.45),vec3(.42,.31,.20),red);
      vec2 p=fUV*vec2(15.,3.4);
      float warp=sfLine(p.x,.38,.119)+.63*sfLine(p.x,.69,.042);
      float weft=sfLine(p.y,.38,.119)+.63*sfLine(p.y,.69,.042);
      vec3 xYarn=mix(base,shadow,clamp(warp,0.,1.)), yYarn=mix(base,shadow,clamp(weft,0.,1.));
      xYarn=mix(xYarn,accent,.66*sfLine(p.x,.88,.010));yYarn=mix(yYarn,accent,.66*sfLine(p.y,.88,.010));
      ink=mix(xYarn,yYarn,.36+.30*yarn.b);ink*=1.-.15*min(warp,weft);
    }else if(variant>2.5){ink=vec3(.70,.68,.60);}
    if(variant<.5){
      ink=mix(ink,pale,max(sfBand(fUV.y,.075,.0065),sfBand(fUV.y,.107,.009)));
    }
    // Lockstitch on the returned hem. Coverage is filtered as the camera recedes.
    float seam=sfBand(fUV.y,.024,.0019);
    ink*=1.-.23*seam*sfLine(fUV.x*340.,.5,.27);
    float slub=1.+(variant>2.5?.27:.64)*((nap.r-.5)*.96+(nap.g-.5)*.26);
    diffuseColor.rgb=ink*(.77+.40*yarn.b)*slub;
    yarn.rg=clamp(yarn.rg+(nap.gb-.5)*.20,0.,1.);
  `;
  const normals=`
    vec3 q1=dFdx(-vViewPosition),q2=dFdy(-vViewPosition);vec2 uv1=dFdx(fUV),uv2=dFdy(fUV);
    vec3 np1=cross(q2,normal),np2=cross(normal,q1);
    vec3 tangent=np1*uv1.x+np2*uv2.x, longitudinal=np1*uv1.y+np2*uv2.y;
    tangent*=inversesqrt(max(1.e-14,dot(tangent,tangent)));
    longitudinal*=inversesqrt(max(1.e-14,dot(longitudinal,longitudinal)));
    normal=normalize(normal-lift*((yarn.r*2.-1.)*tangent+(yarn.g*2.-1.)*longitudinal));
  `;
  const fiberLobe=`
    // Elliptical distribution in the two yarn directions, evaluated against each actual scene lamp.
    #if NUM_DIR_LIGHTS > 0
      vec3 eyeRay=normalize(vViewPosition);
      for(int fi=0;fi<NUM_DIR_LIGHTS;fi++){
        vec3 L=directionalLights[fi].direction;vec3 halfRay=normalize(L+eyeRay);
        float nh=max(.08,dot(normal,halfRay)),nl=max(0.,dot(normal,L));
        float ax=dot(tangent,halfRay)/nh,ay=dot(longitudinal,halfRay)/nh;
        float satin=exp(-ax*ax*10.-ay*ay*2.9);
        float fres=.28+.72*pow(1.-clamp(dot(eyeRay,halfRay),0.,1.),3.);
        outgoingLight+=directionalLights[fi].color*nl*satin*fres*(.22+.17*yarn.b);
      }
    #endif
  `;
  function studioTextile(role){
    const cuff=role==='waist',cloth=role===1||role==='skirt'||cuff,t=tiles();
    let m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:cloth?.79:.67,metalness:0,
      side:cloth?THREE.DoubleSide:THREE.FrontSide,transparent:!cloth,depthWrite:cloth});
    let un=m.userData.un={variant:{value:0},density:{value:.2},strain:{value:0},knitTile:{value:t.knit},
      netTile:{value:t.net},laceTile:{value:t.lace},weaveTile:{value:t.twill},napTile:{value:t.nap}};
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,un);
      sh.vertexShader='varying vec2 fUV; varying float fStress; attribute float stress;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n fUV=uv; fStress=stress;');
      sh.fragmentShader=common+sh.fragmentShader
        .replace('#include <color_fragment>',cloth?(cuff?skirt.replace('if(variant<.5){','if(false){').replace('61.,14.','61.,2.'):skirt):hose)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normals)
        .replace('#include <opaque_fragment>',(cloth?'':fiberLobe)+'\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey=()=>cuff?'waist-fiber-2':cloth?'twill-fiber-2':'nylon-fiber-2';return m;
  }
  global.studioTextile=studioTextile;
})(globalThis);



