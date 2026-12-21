// 智途 · 上海师范大学奉贤校区 3D 配送沙盘
// 照校方公开平面示意图重绘。坐标以 1600 × 1164 参考系为准，不用于实地导航。
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
const px = n => (n.x+90)*1.25, pz=n=>(n.y+40)*1.25;
const TAU=Math.PI*2;
const outline='M264 382L912 50Q927 49 933 63L1061 295L1380 167Q1397 162 1403 179L1433 311L1350 335L1371 395L1412 440L1454 451L1467 516L1318 553L1291 467L1175 503L1120 415L1273 676Q1277 690 1254 698L1031 804L1010 801L374 1109Q351 1121 325 1084L128 844L387 713Z';
const pond='M728 564Q735 561 747 583Q755 623 807 613Q854 601 867 643Q891 709 886 735Q902 765 946 744C990 732 999 783 924 817Q855 849 820 788Q816 771 858 726Q875 710 842 642Q831 619 790 634Q735 648 724 578Z';
const pool='M549 472Q553 452 573 462Q590 472 604 439Q618 424 633 445Q656 482 580 494Q550 498 549 472Z';
const lake='M279 935Q297 915 326 921Q384 892 346 886C292 882 340 812 367 845Q381 882 353 861Q330 869 369 887Q392 907 328 928C344 992 256 983 279 935Z';
// 岸线、跑道、人行步道与交通路网按层绘制。道路严格从 C 算法使用的节点读取。
function ground(s,rand,day){
 const cv=document.createElement('canvas');cv.width=3200;cv.height=2328;
 const g=cv.getContext('2d');g.scale(2,2);
 function line(path,stroke,width,dash=[]){g.strokeStyle=stroke;g.lineWidth=width;g.setLineDash(dash);g.stroke(new Path2D(path));g.setLineDash([])}
 function fill(path,color){g.fillStyle=color;g.fill(new Path2D(path))}
 g.lineJoin=g.lineCap='round';
 for(let i=18;i>0;i-=3)line(outline,(day?'#739cb816':'#28c8ec15'),i*2);
 line(outline,(day?'#83aebb':'#4cabbc'),3.5);fill(outline,(day?'#c0dfbf':'#183544'));
 g.save();g.clip(new Path2D(outline));
 for(let i=0;i<500;i++){
   g.fillStyle=rand()<.55?(day?'#a3d39a46':'#1e475531'):(day?'#93cda931':'#31626724');g.beginPath();g.arc(rand()*1600,rand()*1164,rand()*96,0,TAU);g.fill();
 }
 for(let [x,z,w,h] of [[973,616,77,67],[764,660,55,31],[890,254,58,51],[434,546,58,30],[1067,619,24,36],[389,830,29,32]]){
  g.beginPath();g.ellipse(x,z,w,h,-.41,0,TAU);g.fillStyle=(day?'#96cc93':'#215256');g.fill();g.strokeStyle=(day?'#f6f2db':'#34505e');g.lineWidth=9;g.stroke();
 }
 let walks='M260 395L917 62L1260 684L360 1094L159 852L414 725M379 694L944 487M188 906L739 671M810 945L528 302M460 1040L303 678M302 517L923 105M421 787L336 359M588 288L816 889M1174 505L1114 314M1068 319L1385 184L1426 307M1120 415L1391 316M783 125L1043 776M340 567L837 358M291 448L663 269L960 133M503 552L629 902M368 619L454 471L384 367M1090 420L967 629M1029 791L783 267M1242 674L946 365M532 427L960 302';
 line(walks,(day?'#f4f2dd':'#526477'),3);line(walks,(day?'#f3efde':'#364c60'),2);
 for(let [x,z,h,w] of [[744,282,142,79],[662,702,127,78],[1403,497,45,98]]){
  g.save();g.translate(x,z);g.rotate(-.38);g.translate(-w/2,-h/2);g.beginPath();g.roundRect(0,0,w,h,w/2);g.fillStyle=(day?'#de7955':'#9d5256');g.fill();
  for(let a=1;a<9;a+=2){g.beginPath();g.roundRect(a,a,w-a*2,h-a*2,w/2);g.strokeStyle=(day?'#fda892':'#de8585');g.lineWidth=.7;g.stroke()}
  g.beginPath();g.roundRect(10,10,w-20,h-20,w/2);g.fillStyle=(day?'#6cc98a':'#236a62');g.fill();
  if(h>90){g.strokeStyle=(day?'#f8fff4':'#9dc6be');g.lineWidth=1.4;g.strokeRect(14,22,w-28,h-44);g.strokeRect(28,22,w-56,15);g.strokeRect(28,h-37,w-56,15);g.beginPath();g.moveTo(14,h/2);g.lineTo(w-14,h/2);g.moveTo(w/2+10,h/2);g.arc(w/2,h/2,10,0,TAU);g.stroke()}
  g.restore();
 }
 for(let [x,z,r,c] of [[642,292,2,2],[453,727,4,2],[685,363,2,1]]){
  g.save();g.translate(x,z);g.rotate(-.38);
  for(let i=0;i<r;i++)for(let j=0;j<c;j++){
   let u=(i-r/2)*25,v=(j-c/2)*35;
   g.fillStyle=(i+j)%2?(day?'#5ba4be':'#1d5376'):(day?'#5597b3':'#215e77');g.fillRect(u,v,22,32);g.strokeStyle=(day?'#f0faff':'#5c9fb1');g.lineWidth=1;g.strokeRect(u,v,22,32);g.strokeRect(u,v,22,16);
  }g.restore();
 }
 let river='M450 230L674 1016M658 465L1076 290';
 line(river,(day?'#cff0ed':'#287390'),22);line(river,(day?'#73c8e5':'#0e496f'),19);
 for(let p of [lake,pond,pool]){line(p,(day?'#e1f4ee':'#327b92'),4);fill(p,(day?'#64c6e4':'#10537c'));line(p,(day?'#89d4ed':'#1783a2'),1.5)}
 g.restore();
 const road=s.edges.map(({a,b})=>`M${px(s.nodes[a])} ${pz(s.nodes[a])}L${px(s.nodes[b])} ${pz(s.nodes[b])}`).join('');
 line(road,(day?'#fffef6':'#51667a'),13);line(road,(day?'#9aadb7':'#28374c'),10);line(road,(day?'#f7faff':'#8594aa'),.8,[5,6]);
 return {cv,g};
}
function addCampus(scene,s,day){
 let seed=1649;function rand(){return(seed=seed*16807%2147483647)/2147483647}
 const {cv,g}=ground(s,rand,day);
 let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 let slab=new T.Mesh(new T.PlaneGeometry(1600,1164),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
 slab.rotation.x=-Math.PI/2;slab.position.set(800,0,582);slab.renderOrder=-1;scene.add(slab);
 const grid=new T.GridHelper(5200,130,day?0xadc8e0:0x29455d,day?0xb2cce0:0x20364a);grid.position.y=-18;grid.material.opacity=day?.34:.45;grid.material.transparent=true;grid.renderOrder=-2;scene.add(grid);
 const parts={walls:[],lights:[],trees:[],towers:[]};
 const dummy=new T.Object3D();
 function add(type,x,y,z,w,h,d,color,a){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=-a;dummy.updateMatrix();parts[type].push([dummy.matrix.clone(),new T.Color(color)]);
 }
 // 在简化路网上留出缓冲带，避免楼基遮住道路。
 const barriers=s.edges.map(({a,b})=>{
   let A=s.nodes[a],B=s.nodes[b],u=px(A),v=pz(A),dx=px(B)-u,dz=pz(B)-v;
   return {u,v,dx,dz};
 });
 function block(x,z,w,d,h,a=-.37,highlight=0){
  const ca=Math.cos(a),sa=Math.sin(a),rad=.5*Math.hypot(w,d)+58;
  const near=barriers.filter(({u,v,dx,dz})=>u+Math.min(0,dx)<x+rad&&u+Math.max(0,dx)>x-rad&&v+Math.min(0,dz)<z+rad&&v+Math.max(0,dz)>z-rad);
  const safe=(x,z,w,d)=>near.every(({u,v,dx,dz})=>{
    const m=u-x,n=v-z,ax=ca*m+sa*n,az=ca*n-sa*m,bx=ca*dx+sa*dz,bz=ca*dz-sa*dx;
    const hw=.5*w+7,hd=.5*d+7;
    const fromX=(-hw-ax)/(bx||1e-6),toX=(hw-ax)/(bx||1e-6),fromZ=(-hd-az)/(bz||1e-6),toZ=(hd-az)/(bz||1e-6);
    return Math.max(Math.min(fromX,toX),Math.min(fromZ,toZ),0)>Math.min(Math.max(fromX,toX),Math.max(fromZ,toZ),1)
  });
  const place=()=>{
    for(let scale of [1,.88,.73,.62]){
      for(let delta of [0,-6,6,-12,12,-19,19,-25,25])for(let offset of [0,8,-8,14,-14]){
        const u=x-delta*sa+offset*ca,v=z+delta*ca+offset*sa;
        if(safe(u,v,w*scale,d*scale)){x=u;z=v;w*=scale;d*=scale;return true}
      }
    }return false;
  };
  if(!place())return;
  h*=1.18;
  const local=(layer,ox,y,oz,bw,bh,bd,color)=>add(layer,x+ox*Math.cos(a)-oz*Math.sin(a),y,z+ox*Math.sin(a)+oz*Math.cos(a),bw,bh,bd,color,a);
  const top=highlight?(day?'#f5f0d9':'#8cb3d2'):rand()<.55?(day?'#d17858':'#5b7690'):(day?'#e48e68':'#678199'),wall=highlight?(day?'#eaf7ff':'#365479'):(day?'#fff6e7':'#374c65');
  local('walls',0,h/2,0,w,h,d,wall);local('walls',0,h,0,w+1.2,1.8,d+1.2,top);
  local('walls',0,h+1.4,0,w-3,1.1,d-3,highlight?(day?'#7aacc3':'#476986'):(day?'#d58562':'#465e79'));
  if(w>27)local('walls',w*.23,h+2.5,0,w*.2,2.5,d*.45,top);
  for(let floor=4;floor<h-2;floor+=5.3){
   local('lights',0,floor,0,w+.25,1.5,d+.25,highlight?(day?'#6096b6':'#2989a8'):(day?'#6a98b2':'#23354f'));
   for(let k=0;k<Math.ceil(w/18);k++)if(rand()<.85){
    const i=rand()<.2?-1:1;
    local('lights',w*((k+.5)/Math.ceil(w/18)-.5),floor,i*(d*.5+.16),Math.min(w*.23,9.5),1.8,.23,rand()>.48?(day?'#a6cbdb':'#ffcf89'):(day?'#83b6d1':'#9ed9ec'));
   }
  }
  if(day){
    // 浅色方案中立面由窗带和竖框分隔，公共建筑增加玻璃门廊和雨棚。
    for(let i=1,cols=Math.max(2,Math.round(w/5.8));i<cols;i++)local('walls',w*(i/cols-.5),h*.46,0,.72,h*.92,d+.5,wall);
    if(highlight){
      local('walls',0,3,d*.5+1,Math.min(16,w*.6),6,3,'#487996');
      local('walls',0,6,d*.5+2,Math.min(18,w*.7),1.1,5,'#f9f4e7');
    }
  }
  if(highlight){
    local('lights',0,h-.9,0,w+.9,.8,d+.9,(day?'#1e88ae':'#4bffe9'));
    for(let ox=-w/2+2;ox<w/2;ox+=7)local('walls',ox,h*.48,0,1.3,h*.96,d+1.4,(day?'#fff8df':'#799ab2'));
  }
  g.save();g.translate(x,z);g.rotate(a);g.fillStyle=(day?'#58787764':'#0718298c');g.fillRect(-w/2+4,-d/2+3,w+2,d+3);g.restore();
 }
 // 教学楼、宿舍组团及标志性平台，布局按各片区分别设计。
 function cluster(x,z,n,w,step,h=19,a=-.37,depth=13){
  for(let k=0;k<n;k++)block(x-k*step*Math.sin(a),z+k*step*Math.cos(a),w,depth,h+rand()*3,a);
 }
 cluster(326,374,11,74,31,23);cluster(392,349,6,48,25,22);cluster(444,335,4,41,22,20);
 cluster(440,568,4,50,22);cluster(484,549,4,40,24,18);cluster(467,432,3,47,22,22);
 cluster(546,339,2,68,24);cluster(564,392,2,47,24);cluster(610,375,2,46,24,13);
 cluster(575,534,3,31,20,21);cluster(622,504,3,57,20);cluster(754,458,4,43,20,17);
 cluster(826,196,4,65,24);cluster(892,170,2,52,26);cluster(930,144,7,41,21,22);
 cluster(884,290,3,68,24,26);cluster(943,402,2,38,25);cluster(1031,347,3,67,23,18);
 cluster(1176,390,5,52,22,21);cluster(1234,276,3,74,23,22);cluster(1260,383,5,47,21,24);
 cluster(1340,231,3,65,24,23);cluster(1344,426,3,65,20,16);cluster(1332,493,2,37,20,20);
 cluster(477,815,5,64,21,22);cluster(230,827,4,100,19,16,-.46);cluster(381,948,4,50,29,21);
 cluster(420,990,3,66,24,14);cluster(521,924,4,61,23,21);cluster(590,902,4,54,23,18);
 cluster(1080,480,4,55,25,28);cluster(1105,599,3,57,26,24);cluster(1163,595,3,43,27,12);
 for(let item of [[1010,665,52,21,24],[929,685,35,17,19],[648,615,81,21,19],[687,855,43,62,27],[741,841,65,27,19],[815,567,91,23,33],[805,542,65,14,26],[925,506,96,23,40],[941,524,62,17,27],[938,487,38,15,30],[930,724,48,16,16],[1029,507,54,24,23],[817,471,53,32,24],[681,407,48,26,23],[764,368,64,20,18],[1151,318,54,24,20],[1295,306,35,31,27],[890,163,32,13,25],[464,470,45,22,22],[651,399,18,53,26]])block(...item,-.38,1);
 // 中央广场的弧形楼翼与玻璃塔。
 for(let k=0;k<8;k++){
   let a=k*.46-.28;
   add('towers',935+Math.cos(a)*25,9,520+Math.sin(a)*24,5,18,5,(day?'#eadbc8':'#799bae'),0);
 }
 add('towers',814,26,555,14,52,14,(day?'#7dafce':'#49809d'),0);
 for(let j=0;j<5;j++)add('towers',814,31+j*5,555,14.5,1.2,14.5,(day?'#e3f5ff':'#85bbce'),0);
 // 根据底图像素筛选绿地，用实例化渲染树冠与小型建筑。
 const pixels=g.getImageData(0,0,cv.width,cv.height).data;
 for(let i=0;i<7800;i++){
  const x=Math.floor(1600*rand()),z=Math.floor(1164*rand());let idx=(z*cv.width+x)*8;
  let [r,b,c,a]=[pixels[idx],pixels[idx+1],pixels[idx+2],pixels[idx+3]];
  if(a<254 || (day ? (b-r<21||b-c<18||r<140) : (r>39||b<48||c>87||b-c< -17)))continue;
  // 投影像素偶尔会将操场内的草地判为可植树区，按球场局部坐标补上边界约束。
  if([[744,282,142,79],[662,702,127,78],[1403,497,45,98]].some(([u,v,l,w])=>{
    const dx=x-u,dz=z-v;
    return Math.abs(dx*.929-dz*.371)<w*.55 && Math.abs(dx*.371+dz*.929)<l*.56;
  }))continue;
  let h=5+rand()*8;
  add('trees',x,h*.5,z,h*.39,h,h*.39,rand()<.4?(day?'#297e55':'#237769'):(day?'#63ad60':'#2c655b'),rand()*TAU);
 }
 for(let [key,batch] of Object.entries(parts)){
  let geo=key==='trees'?new T.ConeGeometry(1,1,6):key==='towers'?new T.CylinderGeometry(1,1,1,16):new T.BoxGeometry(1,1,1);
  let mat=key==='lights'?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
  let mesh=new T.InstancedMesh(geo,mat,batch.length);
  batch.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});scene.add(mesh);
 }
 scene.add(new T.HemisphereLight(day?0xfffefb:0xdceaff,day?0x8eb3d3:0x536fb1,day?1.95:1.92));
 const sun=new T.DirectionalLight(0xfff7e8,day?1.48:2.1);sun.position.set(-520,860,520);scene.add(sun);
}

// 将坐标投影到屏幕，配送路径和地名始终清晰可读，不会被楼体挡住。
window.startCampus3D=function(host,api){
 let disposed=false,raf,renderer;
 const S=api.state, day=document.documentElement.dataset.theme!=='dark';
 const riderColor=r=>day?(globalThis.riderTone?.(r)||['#00a18b','#7946d9','#ed8515','#1469ea','#e44966','#499b35','#4653c7','#bf4694','#a19d19','#0787bb'][(r.id-1)%10]||r.color):r.color;
 const root=document.createElement('div');root.className=day?'sr3d day':'sr3d';
 root.innerHTML=`<style>
 .sr3d{position:absolute;inset:0;overflow:hidden;background:#091626;color:#d9e8f6;isolation:isolate;user-select:none}
 .sr3d canvas,.sr3d .annotations{position:absolute;inset:0;display:block;pointer-events:none}
 .sr3d canvas:first-of-type{pointer-events:auto;cursor:grab;touch-action:none}
 .sr3d canvas:first-of-type:active{cursor:grabbing}
 .sr3d button,.sr3d .gesture{display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;white-space:nowrap;font-family:inherit;font-size:12px;font-weight:500;line-height:1.2;color:#dbe8fa;background:#0c192aec;border:1px solid #385066;border-radius:8px;padding:8px 11px;box-shadow:0 5px 20px #09142255;pointer-events:auto}
 .sr3d .gesture{position:absolute;left:14px;bottom:14px;font-size:11px;color:#a9c2d7;pointer-events:none;white-space:normal;max-width:65%}
 .sr3d .bar{position:absolute;display:flex;gap:6px;top:14px;right:14px}
 #mapcard:has(#mapbuttons > button:only-child) .sr3d [data-key="exit"]{display:none}
 .sr3d .zoom{top:auto;bottom:14px}
 .sr3d .zoom button{font:600 20px/1 sans-serif;width:34px;height:34px}
 .sr3d button:hover{color:white;border-color:#48cfc3;background:#194355;z-index:100}
 .sr3d .annotations button{position:absolute;top:0;left:0;transform-origin:left top;padding:4px 6px;font-size:12px;background:#081522db;border-radius:5px;border-color:#476482aa}
 .sr3d .annotations .courier{padding:5px 8px;font-weight:600;border-radius:15px;color:var(--hue);border-color:var(--hue);background:#071525e8;line-height:1.1}
 .sr3d .annotations button:hover{background:#0b2934;border-color:#44ebca}
 .sr3d.day{background:#e6f3ff;color:#244769}
 .sr3d.day button,.sr3d.day .gesture{color:#294665;background:#fffffff5;border:1px solid #d8e5eb;box-shadow:0 2px 7px #234e7130}
 .sr3d.day .annotations .poi{font-weight:600;border:1px solid #d6e0e7aa;background:#fffe;color:#274966}
 .sr3d.day .annotations .courier{background:var(--hue);color:white;border:1.5px solid white;text-shadow:0 1px 2px #16446144}
 .sr3d.day button:hover{background:#1669c2;color:white}
 @container (max-width:500px){.sr3d .gesture{display:none}}
 </style>
 <canvas></canvas><canvas></canvas><div class="annotations"></div>
 <div class="gesture">拖动旋转 · 右键平移 · 滚轮缩放</div>
 <div class="bar"><button data-key="reset" type="button">重置视角</button><button data-key="exit" type="button">返回 2D</button></div>
 <div class="bar zoom"><button type="button" data-key="closer" aria-label="放大">+</button><button type="button" data-key="away" aria-label="缩小">−</button></div>`;
 host.append(root);
 const [canvas,hud]=root.querySelectorAll('canvas');
 let btn=key=>root.querySelector('[data-key='+key+']');
 btn('exit').onclick=()=>api.exit();
 try{
   let gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
   if(!gl)throw new Error('WebGL2');
   renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
 }catch(e){
   root.querySelector('.gesture').style.display='block';root.querySelector('.gesture').textContent='当前浏览器无法启用 WebGL 2，请使用 2D 地图。';
   for(let key of ['reset','closer','away'])btn(key).remove();
   return ()=>root.remove();
 }
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,2,6000);
 scene.background=new T.Color((day?'#e6f3ff':'#0a1625'));scene.fog=new T.Fog((day?'#e6f3ff':'#0a1625'),2100,3300);
 addCampus(scene,S,day);
 const controls=new OrbitControls(camera,canvas);
 controls.maxPolarAngle=1.30;controls.minPolarAngle=.055;controls.minDistance=165;controls.maxDistance=2600;controls.zoomSpeed=.89;controls.rotateSpeed=.74;controls.screenSpacePanning=false;
 controls.target0.set(795,0,581);
 // 限制平移范围，避免水平拖动后丢失沙盘。
 controls.cursor.set(795,0,580);controls.maxTargetRadius=800;
 let width=0,height=0,dirty=true,ratio=1;
 controls.addEventListener('change',()=>{dirty=true});
 function home(){
  let h=Math.min(1760,Math.max(1175,1730/camera.aspect));
  controls.target.set(795,0,580);camera.position.set(795+.02*h,h*.7,580+.735*h);controls.update();dirty=true;
 }
 btn('reset').onclick=home;
 const zoom=m=>{let d=camera.position.sub(controls.target).multiplyScalar(m);camera.position.copy(d).add(controls.target);controls.update()};
 btn('closer').onclick=()=>zoom(.76);btn('away').onclick=()=>zoom(1.3);
 const draw=hud.getContext('2d');
 function resize(){
  width=Math.max(root.clientWidth,1);height=Math.max(root.clientHeight,1);
  root.querySelector('.gesture').style.display=width<530?'none':'';ratio=Math.min(devicePixelRatio||1,1.8);
  renderer.setPixelRatio(ratio);renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();
  hud.width=width*ratio;hud.height=height*ratio;hud.style.width=width+'px';hud.style.height=height+'px';draw.scale(ratio,ratio);dirty=true;
 }
 const observer=new ResizeObserver(resize);observer.observe(root);resize();home();
 const tags=root.querySelector('.annotations');
 const markers=new Map();
 function marker(type,item){
  let key=type+item.id;
  if(!markers.has(key)){
    let b=document.createElement('button');b.type='button';b.className=type;
    b.onclick=()=>type==='courier'?api.onRider(item.id):api.onNode(item.id);tags.append(b);markers.set(key,b);
  }
  let b=markers.get(key);if(b.textContent!==item.name)b.textContent=item.name;b.title=type==='courier'?'查看骑手 · '+item.name:'查看地点 · '+item.name;
  if(type==='courier')b.style.setProperty('--hue',riderColor(item));
  return b;
 }
 let vehicles=[],pois=[],roads=[],lastSync=-2000;
 function sync(){
  
  vehicles=S.riders.filter(r=>r.online).map(r=>({item:r,label:marker('courier',r)}));
  pois=S.nodes.filter(n=>n.name).map(n=>({item:n,label:marker('poi',n)}));
  pois.sort((a,b)=>+(/教学楼|宿舍区|中心|苑|快递/.test(b.item.name))-+(/教学楼|宿舍区|中心|苑|快递/.test(a.item.name)));
  roads=S.edges.filter(e=>e.closed);
  const active=new Set([...vehicles,...pois].map(o=>o.label));
  for(let [k,b] of markers)if(!active.has(b)){b.remove();markers.delete(k)}
 }
 let point=new T.Vector3();
 function project(n,h=3){point.set(px(n),h,pz(n)).project(camera);return {x:(point.x+1)*width/2,y:(1-point.y)*height/2,z:point.z}}
 let areas=[];
 function pin(b,p,heightOffset,color,priority=false){
  let x=p.x,y=p.y-heightOffset,w=22+Array.from(b.textContent).length*11.5;
  let visible=p.z<1&&p.z>-1&&x>w/2&&x<width-w/2&&y>18&&y<height-20;
  const collides=ty=>areas.some(a=>Math.abs(a.x-x)<(a.w+w)/2+6&&Math.abs(a.y-ty)<26);
  if(visible&&priority&&collides(y)&&!collides(y-27)&&y>43)y-=27;
  if(visible&&collides(y))visible=false;
  if(!priority&&areas.length>Math.max(10,width*height/29000))visible=false;
  b.style.display=visible?'inline-flex':'none';
  if(!visible)return;
  b.hidden=false;b.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
  areas.push({x,y,w});
  draw.strokeStyle=color;draw.lineWidth=1.1;draw.beginPath();draw.moveTo(x,p.y-3);draw.lineTo(x,y+4);draw.stroke();
 }
 function renderHUD(t){
  draw.clearRect(0,0,width,height);draw.lineJoin=draw.lineCap='round';
  let coords=S.nodes.map(n=>project(n));
  areas=[{x:width-80,y:30,w:170},{x:width-55,y:height-30,w:100},{x:112,y:height-30,w:210}];
  function trace(ids){draw.beginPath();for(let i of ids){let p=coords[i];if(!p||p.z>1||p.z< -1)return false;draw.lineTo(p.x,p.y)}return true}
  for(let {a,b} of roads){if(trace([a,b])){draw.strokeStyle='#ff6475';draw.lineWidth=4;draw.setLineDash([4,5]);draw.stroke();draw.setLineDash([])}}
  for(let {item:r} of vehicles){
    if(!r.track||!trace(r.track.ids))continue;
    draw.lineWidth=day?5.5:7;draw.strokeStyle=day?"#fff":r.color;draw.globalAlpha=day?.92:.23;draw.stroke();draw.strokeStyle=riderColor(r);
    draw.lineWidth=day?3.4:2.7;draw.globalAlpha=day?1:.89;draw.stroke();
    draw.lineWidth=1.2;draw.setLineDash([4,18]);draw.lineDashOffset=-t/80;draw.strokeStyle='white';draw.stroke();draw.setLineDash([]);draw.globalAlpha=1;
  }
  for(let {item:r,label} of vehicles){
    let p=project(api.position(r),4);pin(label,p,26,riderColor(r),true);
    if(p.z>1||p.z< -1)continue;
    draw.beginPath();draw.arc(p.x,p.y,9+Math.cos(t/340),0,TAU);draw.globalAlpha=.35;draw.fillStyle=riderColor(r);draw.fill();draw.globalAlpha=1;
    draw.beginPath();draw.arc(p.x,p.y,4.5,0,TAU);draw.fill();draw.lineWidth=1.7;draw.strokeStyle='white';draw.stroke();
  }
  for(let {item:n,label} of pois){let p=coords[n.id];pin(label,p,23,day?'#548397':'#7ba9c6');if(label.hidden||label.style.display==='none')continue;draw.fillStyle=day?'#548397':'#cae6f6';draw.beginPath();draw.arc(p.x,p.y,2.3,0,TAU);draw.fill()}
 }
 let last=-100;
 function frame(now){
  if(disposed)return;
  raf=requestAnimationFrame(frame);
  if(now-lastSync>500){lastSync=now;sync()}
  if(!dirty&&now-last<48)return;
  last=now;
  if(dirty){renderer.render(scene,camera);dirty=false}
  renderHUD(now);
 }
 function lost(e){e.preventDefault();if(!disposed){api.toast('当前显卡资源不足，已返回 2D 视图');api.exit()}}
 canvas.addEventListener('webglcontextlost',lost);frame(performance.now());
 return ()=>{
  if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();controls.dispose();canvas.removeEventListener('webglcontextlost',lost);
  scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
  renderer.dispose();renderer.forceContextLoss();root.remove();
 };
};
