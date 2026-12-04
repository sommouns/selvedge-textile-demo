"use strict";
let tab=0,sound=true,haptic=true,music=false,ac,ambient=[],voice,voiceGain,noise,zoomMid,mode="",last,keys=false;
const cast=new T.Raycaster(),plane=new T.Plane(),spot=V(),mouse=new T.Vector2(),points=new Map();
function ray(x,y){mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);cast.setFromCamera(mouse,camera);return cast}
function feedback(k){if(!ac||!sound||!voiceGain)return;voice.frequency.setTargetAtTime(400+3400*k,ac.currentTime,.04);voiceGain.gain.setTargetAtTime(.07*k,ac.currentTime,.035)}
function audioStart(){try{if(!ac){ac=new AudioContext();let b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;noise=ac.createBufferSource();noise.buffer=b;noise.loop=true;voice=ac.createBiquadFilter();voice.type="bandpass";voice.Q.value=.8;voiceGain=ac.createGain();voiceGain.gain.value=0;noise.connect(voice).connect(voiceGain).connect(ac.destination);noise.start()}if(ac.state==="suspended")ac.resume().catch(()=>{})}catch{}}
function musicSet(){ambient.forEach(o=>o.stop());ambient=[];if(!music||!ac)return;for(let f of [146.83,220,293.66]){let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=.009;o.connect(g).connect(ac.destination);o.start();ambient.push(o)}}
function resetMask(){
 for(let o of items.filter(o=>o.userData.mask)){let c=o.userData.mask.getContext("2d");c.setTransform(2,0,0,2,0,0);c.fillStyle="white";c.fillRect(0,0,512,1024);
 for(let h of tears.filter(t=>t.o===o))for(let wrap of [-512,0,512]){
   c.save();c.translate(h.u*512+wrap,(1-h.v)*1024);c.rotate(h.rot);c.scale(h.scale,h.scale);
   let seed=h.seed, noise=i=>{let n=Math.sin(i*127.1+seed*17.37)*43758.545;return n-Math.floor(n)};
   let width=y=>Math.max(.1,Math.pow(Math.max(0,1-y*y/(40*40)),.74)*(12+1.5*Math.sin(y*.35)+1.1*Math.sin(y*.93+seed)));
   c.fillStyle="#000";c.beginPath();for(let dir of [1,-1])for(let i=0;i<=80;i++){let y=dir>0?i-40:40-i,x=dir*width(y)+1.8*Math.sin(y*.09+seed);if(i===0&&dir===1)c.moveTo(x,y);else c.lineTo(x,y)}c.closePath();c.fill();
   for(let i=0;i<19;i++){let y=-37+4.1*i,w=width(y),off=1.8*Math.sin(y*.09+seed),broken=noise(i)<.64;
      c.strokeStyle=i%4===0?"#bbc0bc":"#767b77";c.lineWidth=.50+noise(i+19)*.49;c.beginPath();c.moveTo(-w+off,y);c.quadraticCurveTo(-w*.37+off,y+2,broken?off-w*.11:off+w,y+noise(i+2)*2.7);c.stroke();
      if(broken){c.beginPath();c.moveTo(off+w,y);c.bezierCurveTo(off+w*.73,y+1,off+w*.30,y+2.5,off+w*.26,y+5*noise(i+30));c.stroke()}
   }
   for(let side of [-1,1])for(let i=-4;i<=4;i++){let x=i*2.1,l=19+noise(i+16+side)*40;c.lineWidth=.62+noise(i+30);c.strokeStyle="#454745";c.beginPath();c.moveTo(x,side*(32-Math.abs(i)));c.quadraticCurveTo(x+.6,side*40,x+1.6*Math.sin(i+seed),side*(39+l));c.stroke();for(let j=3;j<l;j+=3.2){c.strokeStyle="#818581";c.lineWidth=.45;c.beginPath();c.moveTo(x-.9,side*(39+j));c.lineTo(x+.9,side*(40+j));c.stroke()}}
   c.restore()
 }o.material.alphaMap.needsUpdate=true;o.userData.solver?.updateDamage(tears.filter(h=>h.o===o))}status()
}
function status(){let str=held?"牵拉已固定":tears.length?"已出现 "+tears.length+" 处破损":"织物完好";if($("condition").textContent!==str)$("condition").textContent=str;$("undo").disabled=!tears.length}
function stopGrab(force=false){if(held&&!force)return;if(grip?.o.userData.solver)grip.o.userData.solver.release();grip=null;held=false;tension=0;keys=false;feedback(0);status()}
function begin(hit){
  const o=hit.object;grip={o,u:hit.uv.x,v:hit.uv.y,start:hit.point.clone(),delta:V()};
  o.userData.solver.grab(grip);plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V()),hit.point);audioStart()
}
function pull(vec){if(!grip)return;grip.delta.copy(vec).clampLength(0,1.22);feedback(Math.min(1,.08+tension*.68))}
function breakThread(g){if(!g||g!==grip)return;let a=Math.atan2(g.delta.x,Math.abs(g.delta.y)+.05);
  tears.push({o:g.o,u:g.u,v:g.v,seed:tears.length*17+Math.round(g.u*43),rot:-.26*a,scale:.78+den/310+Math.min(g.delta.length(),.7)*.34});
  resetMask();stopGrab(true);if(haptic&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.([16,14,22]);$("hint").textContent="纱面已断开 · 可以继续捏住破口边缘";setTimeout(()=>{if(!grip)$("hint").textContent="捏住织物拖动 · 拖动背景旋转"},2300)
}
function pick(x,y){const r=ray(x,y),hits=r.intersectObjects(items);let blocker=(typeof bodyPickMeshes!=='undefined' && hits.length)?r.intersectObjects(bodyPickMeshes)[0]?.distance:Infinity;for(let hit of hits){if(blocker!=null && hit.distance>blocker+.005)continue;let d=hit.object.userData;if(d.kind==="skirt" && hit.uv.y>.965)continue;if(d.mask){let col=d.mask.getContext("2d").getImageData(Math.min(d.mask.width-1,Math.floor(hit.uv.x*d.mask.width)),Math.min(d.mask.height-1,Math.floor((1-hit.uv.y)*d.mask.height)),1,1).data[1];if(col<15)continue}return hit}}
let pointerTool="fabric";
for(let b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{pointerTool=b.dataset.mode;document.body.dataset.tool=pointerTool;for(const el of b.parentNode.querySelectorAll('[data-mode]'))el.setAttribute("aria-pressed",el===b);stopGrab(true);canvas.focus({preventScroll:true})};
$("zoomIn").onclick=()=>zset(zoom*1.22);$("zoomOut").onclick=()=>zset(zoom/1.22);$("resetView").onclick=()=>studioView("full");
function panBy(dx,dy){const s=2*camera.position.distanceTo(cameraPivot)*Math.tan(T.MathUtils.degToRad(camera.fov/2))/canvas.clientHeight;
 pan.copy(cameraPivot).sub(V(0,viewCenter(),0));pan.addScaledVector(V(1,0,0).applyQuaternion(camera.quaternion),-dx*s);pan.addScaledVector(V(0,1,0).applyQuaternion(camera.quaternion),dy*s);pan.x=T.MathUtils.clamp(pan.x,-1.35,1.35);pan.z=T.MathUtils.clamp(pan.z,-1.35,1.35);pan.y=T.MathUtils.clamp(pan.y,-viewCenter(),3.99-viewCenter())}
function zset(z){zoom=Math.min(globalThis.R18_MAX_ZOOM||3.4,Math.max(globalThis.R18?.18:.40,z));cameraUpdate()}
canvas.onpointerdown=e=>{if(points.size>=2)return;canvas.focus({preventScroll:true});audioStart();canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);if(points.size===2){stopGrab(true);mode="pinch";zoomMid=pair();return}last=[e.clientX,e.clientY];if(held){stopGrab(true);return}let h=pointerTool==="fabric"&&e.button===0&&!e.shiftKey&&!e.altKey&&pick(...last);if(h){begin(h);mode="pull"}else mode=e.button===1||e.altKey||(e.button===0&&!e.shiftKey&&pointerTool==="pan")?"pan":"orbit"};
function pair(){let [a,b]=[...points.values()];return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]}
canvas.onpointermove=e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,[e.clientX,e.clientY]);if(points.size===2){let p=pair();panBy(p[0]-zoomMid[0],p[1]-zoomMid[1]);zset(zoom*p[2]/Math.max(1,zoomMid[2]));zoomMid=p;return}let x=e.clientX,y=e.clientY,dx=x-last[0],dy=y-last[1];last=[x,y];if(mode==="pull"&&grip&&!held){ray(x,y).ray.intersectPlane(plane,spot);let move=spot.clone().sub(grip.start);move.addScaledVector(camera.getWorldDirection(V()),-Math.min(.25,move.length()*.38));pull(move)}if(mode==="orbit"){angle-=dx*.0052;pitch=Math.min(.97,Math.max(-1.11,pitch+dy*.0034))}if(mode==="pan")panBy(dx,dy);cameraUpdate()};
canvas.onpointerup=canvas.onpointercancel=e=>{if(!points.delete(e.pointerId))return;if(!points.size){if(grip&&!held&&e.type==="pointerup"&&grip.delta.length()>.25){let o=grip.o;for(let k=0;k<3&&grip;k++)o.userData.solver.step(1/90,grip)}stopGrab();mode=""}else{last=[...points.values()][0];mode=pointerTool==="pan"?"pan":"orbit"}};
canvas.oncontextmenu=e=>e.preventDefault();canvas.addEventListener("wheel",e=>{e.preventDefault();let hit=ray(e.clientX,e.clientY).ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(V()),cameraPivot.clone()),V());let z=zoom,pivot=cameraPivot.clone();let units=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;zset(z*Math.exp(-T.MathUtils.clamp(e.deltaY*units,-200,200)*.00145));if(hit&&zoom!==z){pan.copy(pivot).sub(V(0,viewCenter(),0));pan.addScaledVector(hit.sub(pivot),1-z/zoom);}cameraUpdate()},{passive:false});
function viewCenter(){return innerWidth/innerHeight<.85?1.52:1.89}
function home(side=0){delete document.body.dataset.camera;angle=side;pitch=.04;pan.set(0,0,0);zset(1)}
addEventListener("keydown",e=>{if($("modal").open)return;let k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k==="z"){e.preventDefault();$("undo").click();return}if(e.target!==canvas)return;if([" ","arrowleft","arrowright","arrowup","arrowdown"].includes(k))e.preventDefault();if(k===" "&&!e.repeat&&!grip){let p=V(-.25,1.16,.1).project(camera),h=pick((p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2);if(h){begin(h);keys=true}}let dx=(k==="arrowright")-(k==="arrowleft"),dy=(k==="arrowup")-(k==="arrowdown");if(dx||dy){if(grip&&!held)pull(grip.delta.clone().add(V(dx*.055,dy*.055,0).applyQuaternion(camera.quaternion)));else{angle+=dx*.09;pitch=Math.max(-1.11,Math.min(.97,pitch+dy*.05));cameraUpdate()}}if(k==="1"&&grip){if(held)stopGrab(true);else held=true;status()}if(k==="r"||k==="2")$("repair").click();if(k==="0")home();if(k==="+"||k==="=")zset(zoom*1.12);if(k==="-")zset(zoom/1.12)});
addEventListener("keyup",e=>{if(e.key===" "&&keys)stopGrab()});addEventListener("blur",()=>{points.clear();stopGrab(true);mode=""});
function library(){let names=tab?skirts:nylons,colors=tab?["#333946","repeating-linear-gradient(45deg,#536574 0 4px,#98a9ad 5px 7px)","repeating-linear-gradient(45deg,#56232e 0 4px,#9a4d54 5px 7px)","#e1dbce"]:["linear-gradient(120deg,#242630,#65565f,#242630)","linear-gradient(120deg,#bbb7ae,#fffbef,#c6c1ba)","repeating-linear-gradient(45deg,#242630 0 1px,#9e9690 2px 4px)","repeating-radial-gradient(#eeeae2 0 2px,#b5afa8 3px 4px)"];let sw=$("swatches");sw.replaceChildren();names.forEach((name,i)=>{let b=document.createElement("button"),selected=(tab?cloth:fiber)===i;b.classList.toggle("sel",selected);b.setAttribute("aria-pressed",selected);b.innerHTML='<i></i>'+name;b.firstChild.style.background=colors[i];b.onclick=()=>{if(tab)cloth=i;else fiber=i;library()};sw.append(b)});$("sock").className=tab?"":"active";$("skirt").className=tab?"active":"";for(let a of accessoryCloth)a.material.userData.un.variant.value=cloth;for(let o of items){let un=o.material.userData.un;un.variant.value=o.userData.kind==="skirt"?cloth:fiber;un.density.value=den/100}$("sample").textContent=nylons[fiber]+" · "+den+" D";$("denval").textContent=den+" D";$("elval").textContent=Math.round(elastic*100)+"%"}
$("sock").onclick=()=>{tab=0;library()};$("skirt").onclick=()=>{tab=1;library()};$("den").oninput=e=>{den=+e.target.value;library()};$("elastic").oninput=e=>{elastic=e.target.value/100;library()};$("repair").onclick=()=>{tears=[];stopGrab(true);resetMask()};$("undo").onclick=()=>{tears.pop();resetMask()};$("collapse").onclick=()=>{$("panel").classList.toggle("compact");$("collapse").textContent=$("panel").classList.contains("compact")?"+":"−"};$("collapse").click();
$("hide").onclick=()=>{document.body.classList.toggle("immersive");$("hide").textContent=document.body.classList.contains("immersive")?"退出沉浸":"沉浸"};$("close").onclick=()=>$("modal").close();
$("guide").onclick=()=>{$("dialogbody").innerHTML="<small>FIELD GUIDE</small><h2>操作指南</h2><p>按住腿上的纱面向旁边拉，松手看它回贴。张力达到上限会留下破口。拖动裙摆可以展开附近的褶皱。</p><p>选「旋转」或「平移」后，直接拖人物也能取景。「＋」「−」调整远近，「全景」一键找回模特。捏布模式下拖背景或按 Shift 拖动可环绕，滚轮以指针为中心缩放，Alt 拖动可平移。触屏双指可同时缩放和平移。</p><p>聚焦模型后，方向键转动，按住空格并用方向键牵拉。1 固定或松开，R 复原，Ctrl / ⌘ + Z 撤销，0 回到全景。</p>";$("modal").showModal()};
$("observe").onclick=()=>{let b=$("dialogbody");b.innerHTML='<small>STUDIO SETTINGS</small><h2>观察设置</h2>';for(let [name,checked,fn] of [["微风",wind,x=>wind=x],["侧光",light,x=>{light=x;rim.intensity=x?1.55:0}],["织物声音",sound,x=>{feedback(0);sound=x}],["触觉反馈",haptic,x=>haptic=x],["环境音乐",music,x=>{audioStart();music=x;musicSet()}]]){let l=document.createElement("label"),i=document.createElement("input");i.type="checkbox";i.checked=checked;i.onchange=()=>fn(i.checked);l.append(i," "+name);b.append(l)}for(let [title,a] of [["回到正面",0],["查看侧面",pi/2]]){let bt=document.createElement("button");bt.textContent=title;bt.onclick=()=>{home(a);$("modal").close()};b.append(bt)}$("modal").showModal()};
library();status();if(globalThis.Intimate){Intimate.bind();Intimate.applyWear()}
for(const o of items)o.userData.solver=new FabricDynamics(o);
function studioView(id){
  let mobile=innerWidth/innerHeight<.85;
  let views={arm:[.47,.02,mobile?3.4:3.25,.48,3.38],full:[.13,.01,mobile?.88:.64,0,1.98],material:[.11,.04,1,0,viewCenter()],knee:[.47,.01,mobile?2.8:2.55,-.23,1.35],hem:[.64,.04,mobile?2.35:1.85,.02,2.48],foot:[.85,.14,mobile?2.72:2.12,-.04,.26],low:[.4,-.74,mobile?2.15:1.62,0,2.13],back:[3.0,.02,mobile?.88:.64,0,1.98],vulva:[-.05,-.34,mobile?6.4:6.0,0,2.26],chest:[.03,.10,mobile?3.4:3.2,0,3.46]};
  document.body.dataset.camera=id;let [a,p,z,x,y]=views[id]||views.material;angle=a;pitch=p;pan.set(x,y-viewCenter(),0);zset(z);
}
$("shots").onclick=()=>{let b=$("dialogbody");b.innerHTML="<small>CAMERA</small><h2>观察部位</h2><div class='view-grid'></div>";for(let [id,label] of [["full","肩部至足部"],["back","背面穿搭"],["arm","手臂肌理"],["material","织物正面"],["hem","裙腰与下摆"],["knee","膝部针织"],["foot","脚跟与足弓"],["low","裙摆仰视"],["vulva","私处特写"],["chest","胸部特写"]]){let bt=document.createElement("button");bt.textContent=label;bt.onclick=()=>{studioView(id);$("modal").close()};b.lastChild.append(bt)}$("modal").showModal()};
let prev=performance.now(),debt=0,camProj=V(),lastShadow=-1000,slowFrames=0,fastFrames=0;

function frame(now){
  globalThis.__frames=(globalThis.__frames|0)+1;
  requestAnimationFrame(frame);if(document.hidden){prev=now;return}let elapsed=now-prev;if(elapsed>45&&elapsed<450){slowFrames++;fastFrames=0}else if(elapsed<25){fastFrames++;slowFrames=Math.max(0,slowFrames-1)}if(slowFrames>35&&renderer.getPixelRatio()>.76){renderer.setPixelRatio(Math.max(.75,renderer.getPixelRatio()*.88));slowFrames=0}else if(fastFrames>240&&renderer.getPixelRatio()<Math.min(devicePixelRatio,1.8)){renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,renderer.getPixelRatio()+.1));fastFrames=0}if(now-lastShadow>(grip?95:330)){renderer.shadowMap.needsUpdate=true;lastShadow=now}let dt=Math.max(0,Math.min(.056,(now-prev)/1000));prev=now;debt=Math.min(debt+dt,.056);
  const h=1/90;let count=0;while(debt>=h&&count<5){clock+=h;for(const o of items){let solver=o.userData.solver;if(solver.skirt&&!wind&&!grip&&!solver.active)continue;solver.step(h,grip&&grip.o===o?grip:null)}debt-=h;count++}
  if(count)for(const o of items){let s=o.userData.solver;if(s.active||s.skirt)s.flush()}
  if(grip){let s=grip.o.userData.solver,i=s.center*3;camProj.set(s.x[i],s.x[i+1],s.x[i+2]).project(camera);const tag=$("pin");tag.hidden=false;tag.style.left=((camProj.x+1)*50)+"%";tag.style.top=((1-camProj.y)*50)+"%";tag.textContent=(held?"已固定 ":"")+Math.round(tension*100)+"%"}
  else $("pin").hidden=true;
  $("tval").textContent=Math.round(tension*100)+"%";$("meter").firstChild.style.width=tension*100+"%";renderer.render(scene,camera)
}
function applyLinkedView() {
  const requested = location.hash.slice(1);
  const cam = requested.match(/^cam=([-0-9.,]+)/);
  if (cam) { const v = cam[1].split(",").map(Number); angle = v[0] || 0; pitch = v[1] || 0; zset(v[2] || 1); pan.set(v[3] || 0, (v[4] || viewCenter()) - viewCenter(), 0); cameraUpdate(); delete document.body.dataset.camera; return; }
  const view = requested === "face" ? "full" : requested;
  if (["full","back","arm","material","hem","knee","foot","low","vulva","chest"].includes(view)) studioView(view);
}
applyLinkedView();
addEventListener("hashchange", applyLinkedView);
requestAnimationFrame(frame);






