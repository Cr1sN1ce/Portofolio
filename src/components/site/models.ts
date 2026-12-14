import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type View = {kind:string; step:number; reduced:boolean};
type Paint = (ctx:CanvasRenderingContext2D)=>void;
type Frame = (dt:number,time:number,view:View)=>void;

function artwork(w:number,h:number,paint:Paint) {
  const canvas=document.createElement("canvas");
  canvas.width=w;
  canvas.height=h;
  const ctx=canvas.getContext("2d")!;
  paint(ctx);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function mesh<M extends T.Material>(parent:T.Object3D,geometry:T.BufferGeometry,material:M,x=0,y=0,z=0) {
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  parent.add(part);
  return part;
}
function box(parent:T.Object3D,w:number,h:number,d:number,r:number,color:number,x=0,y=0,z=0) {
  return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),new T.MeshStandardMaterial({color,roughness:.32}),x,y,z);
}
function print(parent:T.Object3D,w:number,h:number,map:T.Texture,x:number,y:number,z:number){
  return mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,alphaTest:.05}),x,y,z);
}
function label(text:string,white:boolean){
  return artwork(320,150,c=>{
    c.fillStyle=white?"white":"#141523";
    c.font="italic 900 108px Arial";
    c.textAlign="center";
    c.fillText(text,160,116,304);
  });
}
function stationery(i:number){
  return artwork(300,380,c=>{
    const gradient=c.createLinearGradient(0,0,300,380);
    gradient.addColorStop(0,"#fff");
    gradient.addColorStop(.68,"#e3dfe5");
    gradient.addColorStop(1,"#fffdff");
    c.fillStyle=gradient;c.fillRect(0,0,300,380);
    c.fillStyle="#aaa6af";
    if(i===0){
      for(let j=0;j<12;j++) c.fillRect(36,50+22*j,j<3?115:224,9);
    }else if(i===1){
      c.fillStyle="#aaa9af";c.fillRect(18,18,264,344);
      c.fillStyle="#fff";c.beginPath();c.arc(214,82,23,0,7);c.fill();
      for(let x=18;x<282;x++){
        const peak=86+Math.abs(138-x)*1.2+Math.sin(x*.12)*6+Math.sin(x)*3;
        c.fillStyle="#fff";c.fillRect(x,peak,1,362-peak);
        const rock=peak+Math.abs(Math.sin(x*.069)*28)+9;
        c.fillStyle="#44444a";c.fillRect(x,rock,1,362-rock);
        const ridge=230+Math.min(x,300-x)*.49+Math.sin(x*.07)*4;
        c.fillStyle="#202027";c.fillRect(x,ridge,1,362-ridge);
      }
    }else if(i===2){
      c.fillStyle="#191922";
      for(let x=30;x<270;x+=3){
        const h=Math.sin((x-30)*Math.PI/240)*(15+Math.abs(Math.cos(x*29)*Math.sin(x*.08))*106);
        c.fillRect(x,190-h,2,2*h);
      }
    }else{
      c.fillStyle="#1625ff";c.font="bold 123px monospace";c.fillText("</>",38,230);
    }
  });
}

function folder(root:T.Group):Frame{
  const body=new T.Group();
  body.position.set(-.38,-.62,0);
  body.rotation.set(.21,.37,.115,"ZXY");
  root.add(body);
  const back=box(body,7,3.85,.16,.08,0x0328ef,0,.15,-.61);
  back.rotation.x=-.15;
  box(body,6.96,.19,1.04,.09,0x0219c9,0,-1.65,0);
  for(let i=0;i<4;i++){
    const sheet=box(body,6.25-i*.2,3.12+i*.073,.045,.02,0xeeeaf4,-.04*i,.06,-.31+i*.082);
    sheet.rotation.z=.018*i;
  }
  const cover=new T.Group();
  cover.position.set(0,-1.67,.42);body.add(cover);
  const shape=new T.Shape();
  shape.moveTo(-3.32,0);shape.lineTo(3.32,0);
  shape.quadraticCurveTo(3.5,0,3.5,.2);shape.lineTo(3.5,2.78);
  shape.quadraticCurveTo(3.5,3,3.28,3);shape.lineTo(.45,3);
  shape.bezierCurveTo(.06,3,.18,3.35,-.2,3.35);
  shape.lineTo(-3.27,3.35);shape.quadraticCurveTo(-3.5,3.35,-3.5,3.1);
  shape.lineTo(-3.5,.2);shape.quadraticCurveTo(-3.5,0,-3.32,0);
  // A compact studio reflection lookup keeps the fluting glossy without an HDR environment.
  const matcap=artwork(512,512,c=>{
    const gradient=c.createLinearGradient(0,0,512,115);
    for(const [at,color] of [
      [0,"#02086b"],[.09,"#0921fa"],[.13,"#cdeaff"],[.15,"#167dff"],
      [.24,"#0325ff"],[.39,"#021187"],[.57,"#0329fc"],[.64,"#117aff"],
      [.68,"#9adfff"],[.7,"#0924ff"],[.87,"#010956"],[1,"#044fff"]
    ] as const) gradient.addColorStop(at,color);
    c.fillStyle=gradient;c.fillRect(0,0,512,512);
    const light=c.createLinearGradient(0,0,0,512);
    light.addColorStop(0,"#f1ffff");light.addColorStop(.21,"#87bfff55");
    light.addColorStop(.55,"#1524ff11");light.addColorStop(1,"#010044aa");
    c.fillStyle=light;c.fillRect(0,0,512,512);
  });
  const plastic=new T.MeshMatcapMaterial({matcap});
  mesh(cover,new T.ExtrudeGeometry(shape,{depth:.065,bevelSize:.048,bevelThickness:.05,bevelSegments:3}),plastic);
  const ribs=new T.InstancedMesh(new T.CylinderGeometry(.055,.055,1,12),plastic,64);
  const matrix=new T.Matrix4();
  for(let i=0;i<64;i++){
    const x=(i-31.5)*.107;
    const height=2.82+.35*(1-T.MathUtils.smoothstep(x,-.25,.48));
    ribs.setMatrixAt(i,matrix.makeScale(1,height,1).setPosition(x,height/2+.09,.082));
  }
  cover.add(ribs);
  print(cover,1.15,.5,label("N1ce.",true),-2.64,.45,.153);
  const pin=mesh(cover,new T.SphereGeometry(.106,16,10),new T.MeshStandardMaterial({color:0xbbbdcc,metalness:.89,roughness:.22}),3.2,2.68,.15);
  pin.scale.z=.5;
  const papers=[[-1.86,2.61,1.55,1.92],[-.14,3.06,1.63,2.18],[1.78,2.82,1.87,1.46],[3.52,3.16,1.38,1.02]].map(([x,y,w,h],i)=>{
    const geo=new T.PlaneGeometry(w,h,12,12);
    const pos=geo.attributes.position;
    for(let j=0;j<pos.count;j++) pos.setZ(j,.13*Math.sin(pos.getX(j)*2+pos.getY(j)*1.45));
    geo.computeVertexNormals();
    const material=new T.MeshBasicMaterial({map:stationery(i),side:T.DoubleSide});
    return {paper:mesh(body,geo,material),x,y,i};
  });
  let progress=0;
  return (dt,time,{step,reduced})=>{
    progress=reduced?step:T.MathUtils.clamp(step,progress-dt*1.02,progress+dt*1.02);
    cover.rotation.x=.205+Math.sin(progress*Math.PI)*.14;
    for(const {paper,x,y,i} of papers){
      const a=T.MathUtils.smoothstep(progress,i*.095,.7+i*.095);
      const float=reduced?0:Math.sin(time*1.85+i)*.085;
      paper.position.set(x*(1-a*.58),(y+float)*(1-a)+.15*a,.46-.29*a);
      paper.rotation.set(-.12*(1-a),(-.35+float)*(1-a),(-.58+float)*(1-a));
      paper.scale.setScalar(1-.36*a);
    }
  };
}

function keys(root:T.Group):Frame{
  const board=new T.Group();
  root.add(board);
  board.rotation.set(-.64,-.26,.18,"ZXY");
  const base=box(board,8.1,3.02,.48,.2,0x21212b,0,0,-.65);
  base.material.metalness=.55;
  const buttons=["1×","2×","5×"].map((name,i)=>{
    const button=new T.Group();button.userData.keyIndex=i;board.add(button);
    button.position.x=(i-1)*2.56;
    box(board,2.33,2.33,.26,.1,0x08080d,button.position.x,0,-.34);
    const cap=box(button,2.46,2.46,1.13,.19,0xfffaf2);
    const p=cap.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const scale=1-.17*(p.getZ(j)+.565);
      p.setXY(j,p.getX(j)*scale,p.getY(j)*scale);
    }
    cap.geometry.computeVertexNormals();
    const glyph=print(button,1.55,.76,label(name,true),0,0,.572);
    return {button,cap,glyph};
  });
  const ivory=new T.Color(0xfffaf2),blue=new T.Color(0x0722fa);
  return (dt,_,{step,reduced})=>{
    buttons.forEach(({button,cap,glyph},i)=>{
      const target=i===step?0:.53;
      button.position.z=reduced?target:T.MathUtils.damp(button.position.z,target,15,dt);
      cap.material.color.copy(blue).lerp(ivory,button.position.z/.53);
      glyph.material.color.set(i===step?0xffffff:0x101016);
    });
  };
}

function laptops(root:T.Group,wake:()=>void):Frame {
  const machines=["furros","chocolate"].map((file,i)=>{
    const laptop=new T.Group();
    root.add(laptop);
    laptop.userData.keyIndex=i+1;
    const finish=i?0xa3a8b4:0x414550;
    const base=box(laptop,5.54,.14,3.42,.065,finish,0,0,1.64);
    base.material.metalness=.42;
    box(laptop,4.89,.02,1.84,.01,0x24242a,0,.074,1.19);
    const caps=new T.InstancedMesh(new RoundedBoxGeometry(.31,.045,.245,1,.02),new T.MeshStandardMaterial({color:0x111118}),71);
    let n=0;
    for(let row=0;row<5;row++){
      for(let col=0;col<14;col++){
        if(row===4 && col>=4 && col<=9) continue;
        caps.setMatrixAt(n++,new T.Matrix4().makeTranslation((col-6.5)*.345,.113,.48+row*.305));
      }
    }
    caps.count=n;laptop.add(caps);
    box(laptop,2.03,.045,.245,.02,0x101018,0,.113,1.7);
    box(laptop,1.95,.015,.96,.006,i?0x797f89:0x282b34,0,.074,2.72);
    box(laptop,1.91,.016,.92,.006,finish,0,.078,2.72);
    const hinge=mesh(laptop,new T.CylinderGeometry(.103,.103,4.74,14),new T.MeshStandardMaterial({color:0x292934}),0,.09,.03);
    hinge.rotation.z=Math.PI/2;
    const lid=new T.Group();laptop.add(lid);lid.position.y=.09;
    box(lid,5.54,3.25,.13,.064,finish,0,1.625,0);
    box(lid,5.48,3.2,.038,.018,0x08080a,0,1.625,.064);
    mesh(lid,new T.SphereGeometry(.029,10,8),new T.MeshStandardMaterial({color:0x353541}),0,3.155,.085);
    const map=new T.TextureLoader().load("/showcase/"+file+".png",wake);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=2;
    print(lid,5.28,2.97,map,0,1.625,.088);
    laptop.position.set(i?1.91:-2.43,i?-1.85:1.49,i?0:-4.2);
    laptop.scale.setScalar(.88);
    lid.rotation.x=-.15;
    return {laptop,lid,i};
  });
  return (dt,_,{step,reduced})=>{
    const move=(from:number,to:number)=>reduced?to:T.MathUtils.damp(from,to,8,dt);
    for(const {laptop,lid,i} of machines){
      const focus=step===i+1;
      const side=i?1:-1;
      const p=laptop.position;
      p.x=move(p.x,step?(focus?0:side*8):(i?1.91:-2.43));
      p.y=move(p.y,step?(focus?-1:0):i?-1.85:1.49);
      p.z=move(p.z,step?(focus?0:-3):i?0:-4.2);
      laptop.scale.setScalar(move(laptop.scale.x,step?(focus?1.36:.44):(i ? 0.84 : 0.92)));
      laptop.rotation.order="YXZ";
      laptop.rotation.x=move(laptop.rotation.x,focus ? 0.245 : 0.37);
      laptop.rotation.y=move(laptop.rotation.y,focus?0:-side*.32);
      lid.rotation.x=move(lid.rotation.x,step&&!focus?1.44:-.205);
    }
  };
}

function release(group:T.Group) {
  const materials=new Set<T.Material>();
  group.traverse(obj=>{
    if(obj instanceof T.Mesh){
      obj.geometry.dispose();
      if(obj instanceof T.InstancedMesh) obj.dispose();
      materials.add(obj.material);
    }
  });
  materials.forEach(material=>{
    if("map" in material && material.map instanceof T.Texture) material.map.dispose();
    if(material instanceof T.MeshMatcapMaterial)material.matcap?.dispose();
    material.dispose();
  });
  group.clear();
}

export function mount(canvas:HTMLCanvasElement,initial:View,selectKey:(index:number)=>void){
  const stage=canvas.parentElement!;
  const mobile=matchMedia("(pointer: coarse)").matches || innerWidth<800;
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if(!gl) return;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const camera=new T.PerspectiveCamera(23,1.245,.1,55);
  camera.position.z=20;
  const scene=new T.Scene();
  const root=new T.Group();
  scene.add(root,new T.HemisphereLight(0xffffff,0x9a9ac8,1.68));
  for(const [x,y,z,power] of [[-5,7,4,2.08],[4,2,-4,3.3],[3,1,6,.82]]){
    const light=new T.DirectionalLight(0xffffff,power);
    light.position.set(x,y,z);scene.add(light);
  }
  let view=initial;
  let update:Frame=()=>{};
  let request=0,last=0,time=0,entered=0,active=true,lost=false,dirty=0;
  let yaw=0,pitch=0,drag=false,start=0,moved=false,origin=0;
  function sleep(){cancelAnimationFrame(request);request=0;last=0}
  function wake(){
    dirty=1.55;
    if(!request && active && !lost && !document.hidden) request=requestAnimationFrame(frame);
  }
  function frame(now:number){
    request=0;
    if(mobile && last && now-last<31){request=requestAnimationFrame(frame);return}
    const dt=last?Math.min((now-last)/1000,.065):.016;
    last=now;time+=dt;dirty-=dt;
    entered=view.reduced?1:Math.min(1,entered+dt*1.55);
    const ease=Math.pow(1-entered,3);
    root.scale.setScalar(1-ease*.16);
    root.rotation.y=view.reduced?0:T.MathUtils.damp(root.rotation.y,yaw,10,dt);
    root.rotation.x=view.reduced?0:T.MathUtils.damp(root.rotation.x,pitch,10,dt);
    root.rotation.z=-ease*.24;
    root.position.y=view.reduced?0:Math.sin(time*1.6)*.043;
    update(dt,time,view);
    renderer.render(scene,camera);
    canvas.dataset.ready="true";
    if(!view.reduced && (dirty>0 || (!mobile && view.kind==="folder" && view.step===0))) request=requestAnimationFrame(frame);
    else last=0;
  }
  function set(next:View){
    if(next.kind!==view.kind || !root.children.length){
      release(root);entered=0;yaw=pitch=0;
      update=next.kind==="folder"?folder(root):next.kind==="keys"?keys(root):laptops(root,wake);
    }
    view=next;
    wake();
  }
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.45:2,1450/w));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();wake();
  }
  const events=new AbortController();
  const opts={signal:events.signal};
  stage.addEventListener("pointerdown",e=>{
    if(!e.isPrimary || view.reduced)return;
    drag=true;start=e.clientX;origin=yaw;moved=false;
  },opts);
  stage.addEventListener("pointermove",e=>{
    if(!e.isPrimary || view.reduced)return;
    const rect=stage.getBoundingClientRect();
    if(drag){
      if(Math.abs(e.clientX-start)>6)moved=true;
      yaw=T.MathUtils.clamp(origin+(e.clientX-start)/rect.width*3,-1.22,1.22);
    }else if(e.pointerType!=="touch") yaw=((e.clientX-rect.left)/rect.width-.5)*.65;
    else return;
    pitch=((e.clientY-rect.top)/rect.height-.5)*.42;
    wake();
  },opts);
  function rest(){drag=false;yaw=pitch=0;wake()}
  stage.addEventListener("pointerup",rest,opts);
  stage.addEventListener("pointerleave",rest,opts);
  stage.addEventListener("pointercancel",rest,opts);
  stage.addEventListener("click",e=>{
    if(moved && e.detail){e.stopPropagation();moved=false;return}
    if((view.kind!=="keys" && view.kind!=="os") || !e.detail || lost)return;
    const bounds=canvas.getBoundingClientRect();
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(
      (e.clientX-bounds.left)/bounds.width*2-1,
      1-(e.clientY-bounds.top)/bounds.height*2
    ),camera);
    let hit:T.Object3D|null=ray.intersectObject(root,true)[0]?.object ?? null;
    while(hit && hit.userData.keyIndex===undefined)hit=hit.parent;
    const key=hit?.userData.keyIndex;
    if(typeof key==="number"){e.stopPropagation();selectKey(view.kind==="os" && key===view.step?0:key)}
  },{...opts,capture:true});
  canvas.addEventListener("webglcontextlost",e=>{
    e.preventDefault();lost=true;sleep();delete canvas.dataset.ready;
  },opts);
  canvas.addEventListener("webglcontextrestored",()=>{lost=false;wake()},opts);
  document.addEventListener("visibilitychange",()=>document.hidden?sleep():wake(),opts);
  const size=new ResizeObserver(resize);
  const visibility=new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    if(active)wake();else sleep();
  });
  size.observe(stage);visibility.observe(stage);
  resize();set(initial);
  return {set,dispose(){
    sleep();events.abort();size.disconnect();visibility.disconnect();
    release(root);renderer.dispose();delete canvas.dataset.ready;
  }};
}
