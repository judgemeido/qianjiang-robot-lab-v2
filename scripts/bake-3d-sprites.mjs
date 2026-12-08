import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const threeRoot = join(root, 'node_modules', 'three');
const outputDir = join(root, 'public', 'assets', 'sprites');
const padding = 4;
const atlasWidth = 2048;
const sprites = [
  ['quad_body_side',256,144,.5,.55,'body'], ['quad_rival_side',256,144,.5,.55,'rivalBody'],
  ['quad_thigh_side',96,176,.5,.16,'thigh'], ['quad_shin_side',80,184,.5,.14,'shin'],
  ['quad_top_blue',160,160,.5,.5,'top'], ['quad_top_rival',160,160,.5,.5,'rivalTop'],
  ['quad_top_climb',160,192,.5,.5,'climbTop'], ['climb_claw_leg',72,160,.5,.15,'claw'],
  ['citizen_top',128,128,.5,.5,'citizen'], ['ebike_top',192,112,.5,.5,'ebike'],
  ['humanoid_head',112,112,.5,.65,'head'], ['humanoid_torso',160,208,.5,.5,'torso'],
  ['humanoid_limb_upper',76,168,.5,.15,'limb'], ['humanoid_limb_lower',72,176,.5,.14,'limb'],
  ['paddle_player',128,160,.5,.82,'paddle'], ['paddle_ai',128,160,.5,.82,'paddleAi'],
  ['push_ram',192,112,.85,.5,'ram'], ['arm_base',160,160,.5,.5,'armBase'],
  ['arm_link1',240,84,.15,.5,'armLink'], ['arm_link2',220,72,.15,.5,'armLink'],
  ['arm_gripper',128,112,.25,.5,'gripper'], ['cell_fresh',112,160,.5,.5,'cell'],
  ['cell_hot',112,160,.5,.5,'hotCell'], ['soccer_ball',96,96,.5,.5,'soccer'],
  ['pingpong_ball',64,64,.5,.5,'pingpong'], ['rock_dry',96,96,.5,.5,'rockDry'],
  ['rock_moss',96,96,.5,.5,'rockMoss'], ['rock_crumbly',96,96,.5,.5,'rockCrumbly'],
];

const browserCode = String.raw`
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const specs = ${JSON.stringify(sprites)};
const atlasW = ${atlasWidth}, pad = ${padding}, scale = 2;
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.setClearColor(0, 0);
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
const spriteRoot = new THREE.Group();
scene.add(spriteRoot);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.65;
scene.add(new THREE.HemisphereLight(0xdce9ff, 0x1e2430, 0.35));
for (const [color, intensity, pos] of [[0xfff4e0, 1.8, [-4, 7, 8]], [0x88b4ff, 0.7, [6, -1, 6]], [0xffffff, 1.5, [-3, 6, -7]]]) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...pos);
  scene.add(light);
}
function textureCanvas(size, draw, colorSpace) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = colorSpace; t.needsUpdate = true; return t;
}
const grain = textureCanvas(128, (c, n) => {
  c.fillStyle = '#888'; c.fillRect(0, 0, n, n);
  for (let i = 0; i < 1600; i++) { const y = Math.random() * n; c.fillStyle = i % 2 ? '#aaa' : '#666'; c.fillRect(Math.random() * n, y, 12 + Math.random() * 45, 1); }
}, THREE.NoColorSpace);
const weave = textureCanvas(64, (c, n) => {
  c.fillStyle = '#141a1e'; c.fillRect(0, 0, n, n);
  for (let y = -n; y < n * 2; y += 8) for (let x = -n; x < n * 2; x += 8) {
    c.strokeStyle = '#303a40'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + 8, y); c.stroke();
  }
}, THREE.SRGBColorSpace);
const rubberBump = textureCanvas(64, (c, n) => {
  c.fillStyle = '#777'; c.fillRect(0, 0, n, n);
  for (let y = 2; y < n; y += 6) for (let x = 2; x < n; x += 6) { c.fillStyle = '#aaa'; c.fillRect(x, y, 2, 2); }
}, THREE.NoColorSpace);
const ballMap = textureCanvas(256, (c) => {
  c.fillStyle = '#e8e6de'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1b2028'; c.strokeStyle = '#b7b8b5'; c.lineWidth = 1.5;
  for (let y = 20; y < 256; y += 64) for (let x = 20; x < 256; x += 64) { c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; const px = x + Math.cos(a) * 15, py = y + Math.sin(a) * 15; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fill(); c.stroke(); }
}, THREE.SRGBColorSpace);
const mat = (color, metalness = .3, roughness = .38, extra = {}) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: .25, ...extra });
const white = mat(0xc4cdd6, .22, .42, { clearcoat: .18, bumpMap: grain, bumpScale: .012 });
const dark = mat(0x202831, .68, .32, { bumpMap: grain, bumpScale: .006 });
const slate = mat(0x26303b, .55, .4);
const carbon = mat(0x10171c, .2, .46, { map: weave, bumpMap: weave, bumpScale: .035 });
const alu = mat(0x9ba8ae, .9, .28, { bumpMap: grain, bumpScale: .012 });
const gold = mat(0xb99551, .9, .27), yellow = mat(0xfffa00, .08, .34), red = mat(0xdc2626, .25, .3);
const glass = mat(0x0b1018, .1, .06, { clearcoat: 1, clearcoatRoughness: .04 });
const rubber = mat(0x111417, .02, .85, { bumpMap: rubberBump, bumpScale: .04 });
const teal = mat(0x17a9a0, .45, .24);
const glowAmber = mat(0xff8a24, .2, .28, { emissive: 0xff5200, emissiveIntensity: .65 });
function mesh(g, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; }
function box(parent, m, x, y, z, w, h, d) { return mesh(new THREE.BoxGeometry(w, h, d), m, parent, x, y, z); }
function shell(parent, m, points, depth = .22, bevel = .05) {
  const shape = new THREE.Shape(); shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: bevel, bevelThickness: bevel });
  geometry.translate(0, 0, -depth / 2); return mesh(geometry, m, parent);
}
function cyl(parent, m, x, y, z, r1, r2, h, axis = 'y', n = 32) {
  const o = mesh(new THREE.CylinderGeometry(r1, r2, h, n, 1), m, parent, x, y, z);
  if (axis === 'x') o.rotation.z = Math.PI / 2;
  if (axis === 'z') o.rotation.x = Math.PI / 2;
  return o;
}
function lathe(parent, m, x, y, z, profile, axis = 'y') {
  const o = mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 40), m, parent, x, y, z);
  if (axis === 'z') o.rotation.x = Math.PI / 2;
  return o;
}
function sphere(parent, m, x, y, z, a, b = a, c = a, detail = 2) { const o = mesh(new THREE.IcosahedronGeometry(1, detail), m, parent, x, y, z); o.scale.set(a, b, c); return o; }
function tube(parent, m, points, r = .05) { return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 24, r, 8, false), m, parent); }
function bolts(parent, x, y, z, count = 6, r = .025, rad = .25) { for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2; cyl(parent, gold, x + Math.cos(a) * rad, y + Math.sin(a) * rad, z, r, r, .025, 'z', 12); } }
function joint(parent, x, y, z, r) { lathe(parent, alu, x, y, z, [[r * .7, -.09], [r, -.06], [r, .06], [r * .72, .09]], 'z'); cyl(parent, dark, x, y, z + .09, r * .68, r * .68, .04, 'z'); bolts(parent, x, y, z + .12, 8, .018, r * .82); }
function noisyRock(type) {
  const geometry = new THREE.IcosahedronGeometry(.42, 2); const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + .11 * Math.sin(i * 12.9898 + (type === 'rockMoss' ? 3 : 1)) * Math.cos(i * 4.141); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geometry.computeVertexNormals();
  const material = mat(type === 'rockMoss' ? 0x31513d : type === 'rockCrumbly' ? 0xb59a69 : 0x777b7d, .02, type === 'rockMoss' ? .24 : .87, { flatShading: true, clearcoat: type === 'rockMoss' ? .7 : 0 });
  const rock = mesh(geometry, material, new THREE.Group());
  return rock;
}
function make(type) {
  const g = new THREE.Group(); const rival = type === 'rivalBody' || type === 'rivalTop';
  const armor = rival ? dark : white, accent = rival ? red : yellow;
  switch (type) {
    case 'body': case 'rivalBody':
      shell(g, armor, [[-.48,-.15],[-.42,.16],[.27,.18],[.48,.04],[.40,-.16],[-.25,-.19]], .3, .04);
      box(g, carbon, -.02, .17, 0, .48, .1, .25); sphere(g, glass, .37, .04, .17, .18, .09, .035); box(g, accent, .02, -.02, .162, .52, .035, .012);
      for(let i=0;i<4;i++) box(g,slate,-.28+i*.09,-.09,.157,.035,.025,.018);
      lathe(g, alu, -.12, .27, 0, [[.09,0],[.11,.025],[.11,.08],[.07,.12],[.02,.15]]); cyl(g, glass, -.12, .42, 0, .07, .07, .04);
      for (const x of [-.33,.33]) { joint(g, x, -.03, .08, .15); }
      break;
    case 'thigh':
      shell(g, white, [[-.13,-.02],[-.15,-.48],[-.09,-.62],[.12,-.58],[.18,-.13],[.11,.02]], .17, .035); joint(g, 0, 0, .02, .17); cyl(g, dark, 0, -.57, 0, .105, .105, .12, 'z'); break;
    case 'shin':
      shell(g, carbon, [[-.09,-.02],[-.11,-.56],[-.07,-.67],[.07,-.67],[.12,-.55],[.08,-.02]], .12, .018); joint(g, 0, 0, .02, .13); box(g, yellow, 0, -.3, .071, .025, .42, .012); sphere(g, rubber, 0, -.72, 0, .14, .085, .12, 2); break;
    case 'limb':
      shell(g, white, [[-.12,0],[-.13,-.55],[-.07,-.68],[.09,-.65],[.14,-.12],[.08,.02]], .15, .025); joint(g, 0, 0, .02, .14); cyl(g, alu, 0, -.61, .02, .09, .09, .055, 'z'); break;
    case 'limbLower':
      shell(g, carbon, [[-.09,.02],[-.11,-.48],[-.055,-.67],[.065,-.67],[.12,-.5],[.075,.02]], .13, .022); joint(g,0,0,.02,.125); cyl(g,alu,0,-.56,.02,.09,.105,.07,'z'); cyl(g,dark,0,-.68,.02,.07,.07,.08,'z'); break;
    case 'claw': shell(g, carbon, [[-.1,0],[-.11,-.57],[0,-.68],[.11,-.57],[.1,0]], .14, .02); joint(g,0,0,.02,.12); for (let i=-1;i<=1;i++) tube(g,alu,[[i*.07,-.55,.02],[i*.09,-.65,.06],[i*.04,-.73,.1]],.022); break;
    case 'top': case 'rivalTop': {
      shell(g, armor, [[-.47,-.24],[-.43,.19],[.22,.25],[.49,.13],[.49,-.13],[.22,-.25]], .2, .035);
      box(g, accent, .02, 0, .115, .62, .045, .025); sphere(g, glass, .39, 0, .13, .13, .19, .04);
      lathe(g, alu, .22, 0, .12, [[.1,0],[.12,.03],[.11,.1],[.07,.15],[.02,.18]]);
      for (const x of [-.34,.34]) for (const y of [-.2,.2]) joint(g,x,y,.06,.105);
      break;
    }
    case 'climbTop':
      shell(g, white, [[-.26,-.52],[.26,-.52],[.31,.4],[.18,.53],[-.18,.53],[-.31,.4]], .2, .035);
      box(g, yellow, 0, 0, .12, .09, .5, .025); lathe(g, alu, 0, .38, .12, [[.09,0],[.12,.03],[.1,.1],[.06,.15],[.02,.18]]);
      for (const x of [-.25,.25]) for (const y of [-.39,.39]) joint(g,x,y,.04,.11); break;
    case 'citizen':
      sphere(g, mat(0xc99b70,.05,.55), .08,.22,.06,.15,.16,.12); shell(g, mat(0x38526a,.05,.7), [[-.16,-.28],[-.2,.08],[-.28,.2],[.28,.2],[.2,.08],[.16,-.28]], .2, .025);
      box(g,dark,-.05,-.28,0,.18,.3,.16); box(g,white,.1,-.02,.02,.18,.27,.12); break;
    case 'ebike':
      for (const x of [-.55,.5]) cyl(g,rubber,x,0,0,.105,.105,.075,'y',32); tube(g,alu,[[-.55,0,.03],[-.1,0,.04],[.5,0,.03],[.1,.1,.04],[-.1,0,.04]],.022);
      box(g,yellow,-.35,0,.08,.28,.3,.17); tube(g,dark,[[.45,-.2,.07],[.48,.2,.07]],.025); sphere(g,white,-.02,0,.14,.16,.2,.12); sphere(g,glass,.47,0,.12,.05,.08,.04); break;
    case 'head': sphere(g,armor,0,.1,0,.34,.34,.28); sphere(g,glass,0,.02,.25,.29,.15,.06); box(g,teal,0,.02,.31,.23,.022,.012); cyl(g,dark,0,-.24,0,.14,.14,.16,'y'); break;
    case 'torso': shell(g,armor,[[-.3,-.35],[-.37,.18],[-.27,.4],[.27,.4],[.37,.18],[.3,-.35]],.34,.045); box(g,carbon,0,-.39,0,.42,.22,.28); box(g,yellow,0,.08,.18,.22,.18,.035); for(let i=0;i<4;i++) box(g,slate,-.25+i*.07,-.12,.177,.035,.12,.018); for (const x of [-.42,.42]) joint(g,x,.25,.02,.16); break;
    case 'paddle':
      cyl(g,carbon,0,-.35,0,.055,.055,.55,'y'); shell(g,red,[[-.35,-.05],[-.4,.35],[-.25,.55],[.25,.55],[.4,.35],[.35,-.05]],.1,.04); break;
    case 'paddleAi':
      cyl(g,carbon,0,-.35,0,.055,.055,.55,'y'); shell(g,dark,[[-.35,-.05],[-.4,.35],[-.25,.55],[.25,.55],[.4,.35],[.35,-.05]],.1,.04); box(g,teal,0,.22,.06,.52,.42,.025); cyl(g,alu,0,-.08,.03,.105,.105,.1,'z'); break;
    case 'ram':
      box(g,dark,.0,0,0,.42,.38,.28); cyl(g,alu,-.28,0,0,.075,.075,.62,'x'); box(g,rubber,-.68,0,0,.18,.48,.34);
      for(let i=0;i<6;i++){const stripe=box(g,i%2?dark:yellow,-.76+i*.033,0,.176,.025,.46,.012);stripe.rotation.z=-.35;} break;
    case 'armBase': lathe(g,dark,0,0,0,[[.34,-.2],[.42,-.14],[.42,-.07],[.3,0],[.29,.15],[.2,.22],[.12,.28]]); cyl(g,yellow,0,0,.04,.3,.3,.045,'z'); bolts(g,0,0,.25,8,.025,.34); break;
    case 'armLink': shell(g,armor,[[-.22,-.13],[-.22,-.18],[.58,-.14],[.82,0],[.58,.14],[-.22,.18]],.3,.035); joint(g,-.22,0,.02,.21); joint(g,.76,0,.02,.15); tube(g,slate,[[-.02,.14,.16],[.18,.2,.16],[.42,.16,.16],[.66,.1,.12]],.032); for(let i=0;i<5;i++) box(g,slate,.12+i*.1,-.09,.157,.045,.025,.018); break;
    case 'armLink2': shell(g,white,[[-.22,-.085],[-.2,-.115],[.61,-.09],[.82,0],[.61,.09],[-.2,.115]],.23,.025); joint(g,-.22,0,.02,.18); joint(g,.76,0,.02,.14); cyl(g,gold,.67,0,.03,.15,.15,.08,'x'); cyl(g,alu,.77,0,.03,.11,.11,.07,'x'); tube(g,slate,[[.02,.075,.125],[.28,.11,.125],[.52,.075,.125]],.024); break;
    case 'gripper': box(g,alu,.15,0,0,.4,.18,.2); box(g,dark,-.18,0,0,.14,.35,.28); for(const y of [-.16,.16]){box(g,alu,.45,y,0,.48,.065,.1);box(g,rubber,.68,y,0,.08,.08,.12);} break;
    case 'cell': case 'hotCell': {
      const hot=type==='hotCell'; box(g,hot?mat(0x59433b,.55,.38):mat(0x9ba8ae,.75,.36),0,0,0,.52,.85,.24);
      for(let i=0;i<5;i++) box(g,slate,-.2+i*.1,-.02,.13,.025,.68,.025);
      box(g,dark,0,-.08,.16,.35,.32,.025); box(g,hot?glowAmber:mat(0x32a852,.2,.4),0,.2,.18,.25,.09,.035);
      for(const x of [-.15,.15]) { box(g,gold,x,.47,.02,.09,.1,.22); box(g,alu,x,.49,.04,.07,.045,.18); }
      if(hot) for(let i=0;i<3;i++) box(g,glowAmber,-.1+i*.1,-.18,.18,.045,.045,.03);
      break;
    }
    case 'soccer': { const ball=mesh(new THREE.SphereGeometry(.42,48,32),mat(0xffffff,.05,.68,{map:ballMap}),g); ball.rotation.set(.3,.4,.1); break; }
    case 'pingpong': sphere(g,mat(0xf5edda,.02,.4),0,0,0,.28,.28,.28,3); break;
    case 'rockDry': case 'rockMoss': case 'rockCrumbly': { const geo=new THREE.IcosahedronGeometry(.42,2), pos=geo.attributes.position; for(let i=0;i<pos.count;i++){const n=1+.1*Math.sin(i*12.9);pos.setXYZ(i,pos.getX(i)*n,pos.getY(i)*n,pos.getZ(i)*n);} geo.computeVertexNormals(); mesh(geo,mat(type==='rockMoss'?0x31513d:type==='rockCrumbly'?0xb59a69:0x777b7d,.02,type==='rockMoss'?.24:.87,{flatShading:true,clearcoat:type==='rockMoss'?.7:0}),g); if(type==='rockMoss') sphere(g,mat(0x267447,.02,.3),.12,.1,.25,.16,.08,.025,1); break; }
  }
  return g;
}
const pivoted = new Set(['quad_thigh_side','quad_shin_side','climb_claw_leg','humanoid_limb_upper','humanoid_limb_lower','paddle_player','paddle_ai','push_ram','arm_link1','arm_link2','arm_gripper','humanoid_head']);
const types = {quad_body_side:'body',quad_rival_side:'rivalBody',quad_thigh_side:'thigh',quad_shin_side:'shin',quad_top_blue:'top',quad_top_rival:'rivalTop',quad_top_climb:'climbTop',climb_claw_leg:'claw',citizen_top:'citizen',ebike_top:'ebike',humanoid_head:'head',humanoid_torso:'torso',humanoid_limb_upper:'limb',humanoid_limb_lower:'limbLower',paddle_player:'paddle',paddle_ai:'paddleAi',push_ram:'ram',arm_base:'armBase',arm_link1:'armLink',arm_link2:'armLink2',arm_gripper:'gripper',cell_fresh:'cell',cell_hot:'hotCell',soccer_ball:'soccer',pingpong_ball:'pingpong',rock_dry:'rockDry',rock_moss:'rockMoss',rock_crumbly:'rockCrumbly'};
const tilted = new Set(['quad_body_side','quad_rival_side','humanoid_torso','arm_base','cell_fresh','cell_hot','ebike_top','quad_top_blue','quad_top_rival','quad_top_climb','citizen_top','rock_dry','rock_moss','rock_crumbly','soccer_ball']);
function ortho(w,h){return new THREE.OrthographicCamera(-w/2,w/2,h/2,-h/2,1,2000);}
async function bake(){
  let x=0,y=0,rowH=0; const placements=[];
  for(const [key,w,h,ax,ay] of specs){if(x+w+pad>atlasW){x=0;y+=rowH+pad;rowH=0;}placements.push({key,w,h,ax,ay,x,y});x+=w+pad;rowH=Math.max(rowH,h);}
  const atlasH=Math.ceil((y+rowH)/256)*256;canvas.width=atlasW;canvas.height=atlasH;ctx.clearRect(0,0,atlasW,atlasH);const manifest={atlasWidth:atlasW,atlasHeight:atlasH,padding:pad,sprites:{}};
  for(const p of placements){
    while(spriteRoot.children.length)spriteRoot.remove(spriteRoot.children[0]);
    const model=make(types[p.key]); if(tilted.has(p.key)){model.rotation.x=.14;model.rotation.y=-.14;} spriteRoot.add(model);
    const bounds=new THREE.Box3().setFromObject(model), size=bounds.getSize(new THREE.Vector3()), min=bounds.min, max=bounds.max, center=bounds.getCenter(new THREE.Vector3());
    const anchorX_px=(p.ax-.5)*p.w, anchorY_px=(.5-p.ay)*p.h;
    if(pivoted.has(p.key)){
      const unit=Math.min((p.ax-.04)*p.w/Math.max(-min.x,1e-4),(.96-p.ax)*p.w/Math.max(max.x,1e-4),(p.ay-.04)*p.h/Math.max(max.y,1e-4),(.96-p.ay)*p.h/Math.max(-min.y,1e-4));
      model.scale.setScalar(unit);model.position.set(anchorX_px,anchorY_px,0);
    }else{
      const unit=Math.min((p.w*.86)/Math.max(size.x,1e-4),(p.h*.86)/Math.max(size.y,1e-4));
      model.scale.setScalar(unit);model.position.set(anchorX_px-center.x*unit,anchorY_px-center.y*unit,-center.z*unit);
    }
    const pw=p.w*scale,ph=p.h*scale;renderer.setSize(pw,ph,false);const cam=ortho(p.w,p.h);cam.position.set(0,0,800);cam.lookAt(0,0,0);cam.updateProjectionMatrix();renderer.render(scene,cam);ctx.drawImage(glCanvas,p.x,p.y,p.w,p.h);
    manifest.sprites[p.key]={x:p.x,y:p.y,w:p.w,h:p.h,anchorX:p.ax,anchorY:p.ay,pivotX:p.ax,pivotY:p.ay};
  }
  return {pngBase64:canvas.toDataURL('image/png').split(',')[1],manifest};
}
try{const result=await bake();const r=await fetch('/save-atlas',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(result)});if(!r.ok)throw new Error(await r.text());}catch(e){try{await fetch('/error',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:e.message,stack:e.stack})});}catch{} }
`;

const mime = { '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };
let browser;
let profileDir;
let timeout;
let finished = false;
let spawnFailed = false;
let resolveDone;
const done = new Promise((resolvePromise) => { resolveDone = resolvePromise; });

function respond(res, status, body = '') {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
  res.end(body);
}

async function readBody(req, limit = 110 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Request body exceeds the 110 MiB limit');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script></head><body><script type="module" src="/baker.js"></script></body></html>');
      return;
    }
    if (req.method === 'GET' && pathname === '/baker.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' }); res.end(browserCode); return;
    }
    if (req.method === 'GET' && pathname.startsWith('/node_modules/three/')) {
      const relative = decodeURIComponent(pathname.slice('/node_modules/three/'.length));
      const file = resolve(threeRoot, normalize(relative));
      if (file !== threeRoot && !file.startsWith(threeRoot + sep)) { respond(res, 403, 'Forbidden'); return; }
      try { await access(file); } catch { respond(res, 404, 'Not found'); return; }
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': mime[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); res.end(data); return;
    }
    if (req.method === 'POST' && pathname === '/save-atlas') {
      const data = await readBody(req);
      if (typeof data.pngBase64 !== 'string' || !data.manifest?.sprites) throw new Error('Invalid atlas payload');
      await mkdir(outputDir, { recursive: true });
      await writeFile(join(outputDir, 'robots-3d-atlas.png'), Buffer.from(data.pngBase64, 'base64'));
      await writeFile(join(outputDir, 'robots-3d-manifest.json'), `${JSON.stringify(data.manifest, null, 2)}\n`);
      respond(res, 200, 'Atlas saved');
      finish(0);
      return;
    }
    if (req.method === 'POST' && pathname === '/error') {
      const data = await readBody(req, 1024 * 1024);
      console.error('Browser bake failed:', data.message ?? data, data.stack ?? '');
      respond(res, 500, 'Browser bake failed');
      finish(1);
      return;
    }
    respond(res, 404, 'Not found');
  } catch (error) {
    console.error('HTTP handler failed:', error);
    respond(res, 500, error.message);
    finish(1);
  }
});

function finish(code) {
  if (finished) return;
  finished = true;
  clearTimeout(timeout);
  if (browser && !browser.killed) {
    if (code !== 0) browser.kill();
    else {
      browser.once('exit', () => { server.close(); });
      setTimeout(() => { if (!browser.killed) browser.kill(); }, 5000).unref();
    }
  }
  server.close();
  resolveDone(code);
}

async function removeProfile() {
  if (!profileDir) return;
  for (let attempt = 0; attempt < 8; attempt++) {
    try { await rm(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 }); profileDir = undefined; return; }
    catch (error) { if (attempt === 7) throw error; await new Promise((resolvePromise) => setTimeout(resolvePromise, 500)); }
  }
}

async function findBrowser() {
  const candidates = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', process.env.CHROME_PATH].filter(Boolean);
  for (const candidate of candidates) { try { await access(candidate); return candidate; } catch {} }
  throw new Error(`No supported Chrome or Edge executable found. Set CHROME_PATH. Checked: ${candidates.join(', ')}`);
}

async function main() {
  if (!await access(join(threeRoot, 'build', 'three.module.js')).then(() => true, () => false)) throw new Error('Three.js module missing from node_modules/three');
  const executable = await findBrowser();
  profileDir = await mkdtemp(join(tmpdir(), 'robot-sprite-bake-'));
  await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolveListen); });
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/index.html`;
  browser = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${profileDir}`, url], { stdio: 'ignore', windowsHide: true });
  browser.once('error', (error) => { spawnFailed = true; console.error('Unable to launch browser:', error); finish(1); });
  browser.once('exit', (code, signal) => { if (!finished) { console.error(`Browser exited before atlas save (code=${code}, signal=${signal})`); finish(1); } });
  timeout = setTimeout(() => { console.error('Sprite bake timed out after 90 seconds'); finish(1); }, 90_000);
  const code = await done;
  if (profileDir && (code !== 0 || spawnFailed)) await removeProfile();
  if (code !== 0) process.exitCode = code;
  else console.log(`Baked ${sprites.length} sprites to ${join(outputDir, 'robots-3d-atlas.png')}`);
}

main().catch(async (error) => {
  console.error(error);
  clearTimeout(timeout);
  if (browser && !browser.killed) browser.kill();
  server.close();
  if (profileDir) await removeProfile().catch((cleanupError) => console.error('Temporary profile cleanup failed:', cleanupError.message));
  process.exitCode = 1;
});
