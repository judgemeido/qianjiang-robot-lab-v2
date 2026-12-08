import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = join(root, 'public', 'assets', 'scenes', 'hero-lab.png');
const width = 1600;
const height = 900;
const timeoutMs = 120_000;
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const browserCode = String.raw`
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

try {
const W = 1600;
const H = 900;
const yellow = 0xfffa00;
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9c5cb);
scene.fog = new THREE.FogExp2(0xb9c5cb, 0.008);
const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 100);
camera.position.set(0.05, 1.24, 4.75);
camera.lookAt(0.45, 0.92, -0.05);

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.85;
room.dispose();
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xdbe6f0, 0x2a2f36, 1.15));
const key = new THREE.DirectionalLight(0xfff2d9, 3.5);
key.position.set(-4, 8, 5);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
key.shadow.camera.left = -3.8;
key.shadow.camera.right = 4.2;
key.shadow.camera.top = 3.5;
key.shadow.camera.bottom = -2.0;
key.shadow.camera.near = 1;
key.shadow.camera.far = 22;
key.shadow.bias = -0.00015;
key.shadow.normalBias = 0.015;
key.shadow.camera.updateProjectionMatrix();
scene.add(key);
const fill = new THREE.DirectionalLight(0xb6d6ff, 1.9);
fill.position.set(6, 4, 5);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffd8a0, 2.5);
rim.position.set(2, 6, -5);
scene.add(rim);

const mat = (color, metalness = 0.25, roughness = 0.4, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.22, ...extra });
const white = mat(0xd8dfe1, 0.34, 0.31);
const dark = mat(0x20272d, 0.66, 0.34);
const alu = mat(0x9daab0, 0.88, 0.25);
const gold = mat(0xb28b49, 0.83, 0.27);
const yellowMat = mat(yellow, 0.12, 0.3, { emissive: yellow, emissiveIntensity: 0.12 });
const glass = mat(0x071017, 0.32, 0.12, { clearcoat: 1, clearcoatRoughness: 0.035 });
const rubber = mat(0x101315, 0.02, 0.86);

function add(geometry, material, parent, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, material, x, y, z, width, height, depth) {
  return add(new THREE.BoxGeometry(width, height, depth), material, parent, x, y, z);
}

function sphere(parent, material, x, y, z, rx, ry = rx, rz = rx, detail = 2) {
  const mesh = add(new THREE.IcosahedronGeometry(1, detail), material, parent, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

function contactShadow(parent, x, z, sx = 0.28, sz = 0.22) {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(8,12,14,0.50)'); gradient.addColorStop(0.45, 'rgba(8,12,14,0.22)'); gradient.addColorStop(1, 'rgba(8,12,14,0)');
  context.fillStyle = gradient; context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = add(new THREE.PlaneGeometry(sx * 2, sz * 2), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), parent, x, 0.003, z);
  mesh.rotation.x = -Math.PI / 2; mesh.castShadow = false;
  return mesh;
}

function beveledShell(parent, material, points, depth, bevelSize = 0.055) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
    curveSegments: 4,
  });
  geometry.translate(0, 0, -depth / 2);
  return add(geometry, material, parent);
}

function link(parent, start, end, radiusStart, radiusEnd, material) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = new THREE.Vector3().subVectors(b, a);
  const midpoint = a.clone().add(b).multiplyScalar(0.5);
  const mesh = add(
    new THREE.CylinderGeometry(radiusEnd, radiusStart, direction.length(), 8, 1),
    material,
    parent,
    midpoint.x,
    midpoint.y,
    midpoint.z,
  );
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function bolts(parent, x, y, z, count = 8, radius = 0.23, boltRadius = 0.024) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    sphere(
      parent,
      gold,
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius,
      z,
      boltRadius,
      boltRadius,
      boltRadius,
      1,
    );
  }
}

function actuator(parent, x, y, z, radius = 0.2) {
  const barrel = add(new THREE.CylinderGeometry(radius, radius, 0.22, 40), dark, parent, x, y, z);
  barrel.rotation.z = Math.PI / 2;
  const cap = add(new THREE.CylinderGeometry(radius * 0.83, radius * 0.83, 0.17, 40), alu, parent, x, y, z + 0.08);
  cap.rotation.z = Math.PI / 2;
  add(new THREE.TorusGeometry(radius * 0.7, 0.018, 8, 48), gold, parent, x, y, z + 0.18);
  bolts(parent, x, y, z + 0.19, 8, radius * 0.72, 0.018);
}

function proceduralConcrete() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#777d80';
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18000; i += 1) {
    const value = 90 + Math.random() * 95;
    context.fillStyle = 'rgba(' + value + ',' + value + ',' + value + ',0.12)';
    context.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function proceduralCarbon() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#101519';
  context.fillRect(0, 0, 256, 256);
  const tile = 16;
  for (let row = 0; row < 16; row += 1) {
    for (let column = 0; column < 16; column += 1) {
      const offset = (row % 2) * (tile / 2);
      const x = column * tile + offset;
      const y = row * tile;
      const light = (row + column) % 4 < 2;
      context.save();
      context.translate(x + tile / 2, y + tile / 2);
      context.rotate(-Math.PI / 4);
      context.fillStyle = light ? '#343b3f' : '#171d21';
      context.fillRect(-tile * 0.58, -tile * 0.24, tile * 1.16, tile * 0.48);
      context.fillStyle = light ? '#191f23' : '#353c40';
      context.fillRect(-tile * 0.24, -tile * 0.58, tile * 0.48, tile * 1.16);
      context.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

const textureLoader = new THREE.TextureLoader();
const [concrete, skyline] = await Promise.all([
  textureLoader.loadAsync('/public/assets/textures/concrete.jpg'),
  textureLoader.loadAsync('/public/assets/scenes/scene-01-qiantang.jpg'),
]);
const floorTexture = concrete || proceduralConcrete();
floorTexture.colorSpace = THREE.SRGBColorSpace;
floorTexture.wrapS = THREE.RepeatWrapping;
floorTexture.wrapT = THREE.RepeatWrapping;
floorTexture.repeat.set(7, 7);
floorTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
const carbonTexture = proceduralCarbon();
const carbonBump = carbonTexture.clone();
carbonBump.colorSpace = THREE.NoColorSpace;
carbonBump.needsUpdate = true;
const carbon = mat(0xffffff, 0.34, 0.38, {
  map: carbonTexture,
  bumpMap: carbonBump,
  bumpScale: 0.035,
});

const floorMaterial = mat(0xb4b5b1, 0.16, 0.46, {
  map: floorTexture,
  clearcoat: 0.16,
  clearcoatRoughness: 0.38,
});
const floor = add(new THREE.PlaneGeometry(80, 80), floorMaterial, scene, 0, 0, 0);
floor.rotation.x = -Math.PI / 2;
const gridMaterial = mat(0x343b3e, 0.2, 0.58, { transparent: true, opacity: 0.24 });
for (let i = -18; i <= 18; i += 1) {
  const horizontal = add(new THREE.BoxGeometry(36, 0.004, 0.009), gridMaterial, scene, 0, 0.002, i * 0.5);
  const vertical = add(new THREE.BoxGeometry(0.009, 0.004, 36), gridMaterial, scene, i * 0.5, 0.002, 0);
  horizontal.castShadow = false;
  vertical.castShadow = false;
}
const stripe = add(new THREE.BoxGeometry(6, 0.012, 0.055), yellowMat, scene, 1.3, 0.012, 1.9);
stripe.castShadow = false;
for (let i = 0; i < 9; i += 1) {
  const tick = add(new THREE.BoxGeometry(0.022, 0.009, 0.24), dark, scene, -1.5 + i * 0.68, 0.014, 1.82);
  tick.castShadow = false;
}

const backdrop = new THREE.Group();
scene.add(backdrop);
if (skyline) {
  skyline.colorSpace = THREE.SRGBColorSpace;
  skyline.wrapS = THREE.ClampToEdgeWrapping;
  skyline.wrapT = THREE.ClampToEdgeWrapping;
  skyline.anisotropy = renderer.capabilities.getMaxAnisotropy();
}
const skylineMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  map: skyline || null,
  fog: true,
  transparent: Boolean(skyline),
  opacity: skyline ? 0.76 : 1,
  side: THREE.DoubleSide,
});
skylineMaterial.opacity = skyline ? 0.88 : 1;
const wall = add(new THREE.PlaneGeometry(26, 11.5), skylineMaterial, backdrop, 0, 3.35, -9.8);
wall.castShadow = false;
const frameMaterial = mat(0x263139, 0.75, 0.28);
const glassPane = mat(0x99b5be, 0.45, 0.18, { transparent: true, opacity: 0.1, side: THREE.DoubleSide });
for (let x = -12; x <= 12; x += 3.2) box(backdrop, frameMaterial, x, 4.75, -9.5, 0.055, 9.5, 0.09);
for (const y of [0.28, 9.22]) box(backdrop, frameMaterial, 0, y, -9.5, 24, 0.055, 0.09);
const pane = add(new THREE.PlaneGeometry(23.8, 8.9), glassPane, backdrop, 0, 4.75, -9.45);
pane.castShadow = false;
box(scene, dark, 0, 0.14, -9.2, 24, 0.28, 0.42);

function dog() {
  const group = new THREE.Group();
  scene.add(group);
  group.position.set(-0.48, 0, 0.72);
  group.rotation.y = 0.52;
  const chassis = beveledShell(group, white, [
    [-0.68, 0.78], [-0.58, 0.98], [-0.4, 1.02], [0.4, 1.02], [0.63, 0.95], [0.68, 0.79], [0.48, 0.75], [-0.5, 0.75],
  ], 0.36, 0.055);
  chassis.rotation.z = -0.015;
  box(group, carbon, -0.01, 0.77, 0, 1.05, 0.07, 0.32);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) box(group, dark, -0.32 + i * 0.12, 0.86, side * 0.185, 0.025, 0.11, 0.018);
    box(group, yellowMat, -0.02, 0.91, side * 0.195, 0.68, 0.025, 0.018);
  }
  const snout = sphere(group, glass, 0.66, 0.91, 0.02, 0.22, 0.10, 0.16, 3);
  snout.rotation.z = -0.18;
  for (const z of [-0.075, 0.075]) sphere(group, alu, 0.77, 0.92, z + 0.02, 0.025, 0.022, 0.018, 2);

  const legs = [
    [-0.48, 0.17, -0.68, 0.43, -0.62], [0.48, 0.17, 0.62, 0.43, 0.57],
    [-0.48, -0.17, -0.25, 0.43, -0.19], [0.48, -0.17, 0.25, 0.43, 0.19],
  ];
  for (const [hipX, hipZ, kneeX, kneeY, footX] of legs) {
    actuator(group, hipX, 0.78, hipZ, 0.13);
    link(group, [hipX, 0.76, hipZ], [kneeX, kneeY, hipZ], 0.075, 0.06, carbon);
    link(group, [hipX + 0.10, 0.72, hipZ + 0.045], [kneeX + 0.03, kneeY + 0.08, hipZ + 0.045], 0.018, 0.012, alu);
    actuator(group, kneeX, kneeY, hipZ, 0.105);
    link(group, [kneeX, kneeY, hipZ], [footX, 0.105, hipZ], 0.06, 0.035, carbon);
    sphere(group, rubber, footX, 0.085, hipZ, 0.105, 0.075, 0.09, 3);
    contactShadow(group, footX, hipZ, 0.19, 0.15);
    box(group, yellowMat, hipX, 0.80, hipZ + 0.14, 0.17, 0.035, 0.022);
  }
  const puck = new THREE.Group();
  group.add(puck);
  puck.position.set(0.48, 1.06, 0.0);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 48), alu, puck, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.118, 0.118, 0.022, 48), glass, puck, 0, 0.05, 0);
  const lidarRing = add(new THREE.TorusGeometry(0.125, 0.014, 8, 48), gold, puck, 0, 0.06, 0);
  lidarRing.rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.045, 24, 16), yellowMat, puck, 0, 0.065, 0);
  puck.userData.spin = true;
  return group;
}

function humanoid() {
  const group = new THREE.Group();
  scene.add(group);
  group.position.set(1.12, 0, 0.05);
  group.rotation.y = -0.34;
  // Narrow articulated carbon pelvis and waist.
  box(group, dark, 0, 0.98, -0.005, 0.26, 0.18, 0.20);
  box(group, carbon, 0, 1.075, -0.015, 0.20, 0.075, 0.16);
  for (const side of [-1, 1]) {
    actuator(group, side * 0.15, 0.91, 0, 0.095);
    box(group, alu, side * 0.13, 1.01, 0.015, 0.055, 0.13, 0.13);
  }
  // Layered V-taper titanium chest with visible dark spine ribs.
  beveledShell(group, alu, [[-0.17, 1.14], [-0.22, 1.31], [-0.28, 1.54], [-0.17, 1.56], [0, 1.49], [0.17, 1.56], [0.28, 1.54], [0.22, 1.31], [0.17, 1.14]], 0.25, 0.035);
  beveledShell(group, white, [[-0.15, 1.17], [-0.19, 1.32], [-0.23, 1.51], [-0.14, 1.52], [0, 1.45], [0.14, 1.52], [0.23, 1.51], [0.19, 1.32], [0.15, 1.17]], 0.29, 0.032);
  for (let i = -2; i <= 2; i += 1) box(group, dark, i * 0.035, 1.29, -0.156, 0.018, 0.27 - Math.abs(i) * 0.025, 0.025);
  box(group, yellowMat, 0, 1.38, 0.17, 0.09, 0.085, 0.022);
  // Slim articulated neck and compact dome helmet.
  actuator(group, 0, 1.59, 0, 0.065);
  add(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 24), dark, group, 0, 1.635, 0);
  sphere(group, white, 0, 1.72, 0.01, 0.115, 0.135, 0.13, 3);
  sphere(group, glass, 0, 1.72, 0.104, 0.094, 0.071, 0.028, 3);
  const visor = mat(0xc8f4ff, 0.1, 0.1, { emissive: 0x8ae8ff, emissiveIntensity: 1.4 });
  box(group, visor, 0, 1.72, 0.134, 0.132, 0.014, 0.009);
  for (const side of [-1, 1]) {
    const hipX = side * 0.15;
    // Long, tapered legs with compact QDD joints and low-profile feet.
    link(group, [hipX, 0.88, 0], [side * 0.16, 0.49, 0.01], 0.072, 0.048, carbon);
    link(group, [side * 0.19, 0.84, 0.055], [side * 0.20, 0.53, 0.055], 0.034, 0.023, alu);
    actuator(group, side * 0.16, 0.48, 0.01, 0.072);
    link(group, [side * 0.16, 0.45, 0.01], [side * 0.17, 0.09, 0.03], 0.052, 0.032, dark);
    beveledShell(group, alu, [[side * 0.12, 0.41], [side * 0.21, 0.41], [side * 0.205, 0.16], [side * 0.17, 0.11], [side * 0.13, 0.16]], 0.075, 0.012);
    actuator(group, side * 0.17, 0.085, 0.03, 0.048);
    box(group, rubber, side * 0.17, 0.035, 0.095, 0.14, 0.07, 0.24);
    contactShadow(group, side * 0.15, 0.05, 0.24, 0.28);

    // Relaxed arms bend slightly forward and outward.
    const shoulderX = side * 0.265;
    actuator(group, shoulderX, 1.46, 0, 0.09);
    link(group, [shoulderX, 1.43, 0.01], [side * 0.34, 1.15, 0.075], 0.052, 0.039, carbon);
    actuator(group, side * 0.34, 1.14, 0.075, 0.066);
    link(group, [side * 0.34, 1.12, 0.075], [side * 0.30, 0.86, 0.13], 0.039, 0.024, alu);
    actuator(group, side * 0.30, 0.85, 0.13, 0.045);
    sphere(group, dark, side * 0.30, 0.80, 0.14, 0.045, 0.065, 0.035, 2);
    for (let i = 0; i < 4; i += 1) link(group, [side * (0.275 + i * 0.017), 0.78, 0.16], [side * (0.27 + i * 0.017), 0.72, 0.18], 0.009, 0.006, alu);
    box(group, yellowMat, side * 0.30, 1.455, 0.055, 0.025, 0.09, 0.018);
  }
  return group;
}

function industrialArm() {
  const group = new THREE.Group();
  scene.add(group);
  group.position.set(2.58, 0, -0.82);
  group.rotation.y = -0.42;
  box(group, dark, 0, 0.18, 0, 0.84, 0.36, 0.75);
  contactShadow(group, 0, 0, 0.62, 0.56);
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.25, 0.25]) {
      const bolt = add(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16), alu, group, x, 0.37, z);
      bolt.rotation.x = Math.PI / 2;
    }
  }
  add(new THREE.CylinderGeometry(0.33, 0.39, 0.22, 48), dark, group, 0, 0.48, 0);
  const cautionRing = add(new THREE.TorusGeometry(0.31, 0.027, 8, 48), yellowMat, group, 0, 0.61, 0);
  cautionRing.rotation.x = Math.PI / 2;
  actuator(group, 0, 0.82, 0, 0.25);
  link(group, [0, 0.86, 0], [0.4, 1.35, 0], 0.18, 0.14, alu);
  actuator(group, 0.4, 1.35, 0, 0.2);
  link(group, [0.4, 1.35, 0], [0.91, 1.64, 0], 0.14, 0.105, dark);
  actuator(group, 0.91, 1.64, 0, 0.15);
  link(group, [0.91, 1.64, 0], [1.1, 1.79, 0], 0.105, 0.075, alu);
  const wrist = add(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 32), dark, group, 1.16, 1.82, 0);
  wrist.rotation.z = Math.PI / 2;
  for (const side of [-1, 1]) link(group, [1.25, 1.82, 0], [1.5, 1.82 + side * 0.12, 0], 0.035, 0.018, alu);
  return group;
}

const dogRoot = dog();
humanoid();
industrialArm();

await document.fonts.ready;
for (let i = 0; i < 3; i += 1) await new Promise(resolve => requestAnimationFrame(resolve));
dogRoot.children.forEach(child => {
  if (child.userData.spin) child.rotation.y += 0.08;
});
renderer.render(scene, camera);
const dataUrl = renderer.domElement.toDataURL('image/png');
if (renderer.domElement.width !== W || renderer.domElement.height !== H) {
  throw new Error('Unexpected canvas dimensions');
}
const response = await fetch('/save-hero', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ dataUrl }),
});
if (!response.ok) throw new Error(await response.text());
} catch (err) {
  const detail = { message: err?.message || String(err), stack: err?.stack || null };
  await fetch('/error', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(detail),
  }).catch(() => {});
  throw err;
}
`;

function studioHtml() {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
      html, body { margin: 0; width: 1600px; height: 900px; overflow: hidden; background: #171b1e; }
      canvas { display: block; width: 1600px; height: 900px; }
    </style>
    <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
    <script>
      (() => {
        const report = detail => {
          const body = typeof detail === 'string' ? detail : JSON.stringify(detail);
          fetch('/error', { method: 'POST', headers: { 'content-type': 'text/plain' }, body }).catch(() => {});
        };
        window.addEventListener('error', event => report({
          message: event.message || 'Uncaught browser error',
          stack: event.error?.stack || null,
          filename: event.filename || null,
          line: event.lineno || null,
          column: event.colno || null,
        }));
        window.addEventListener('unhandledrejection', event => report({
          message: event.reason?.message || String(event.reason),
          stack: event.reason?.stack || null,
        }));
      })();
    </script>
  </head>
  <body><script type="module">${browserCode}</script></body>
</html>`;
}

function safePath(base, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const relative = normalize(decoded).replace(/^([/\\])+/, '');
  if (relative === '..' || relative.startsWith(`..${sep}`) || isAbsolute(relative)) return null;
  const candidate = resolve(base, relative);
  return candidate === base || candidate.startsWith(`${base}${sep}`) ? candidate : null;
}

async function readRequestBody(request, limit = 32 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function browserCandidates() {
  const candidates = [];
  if (process.env.CHROME_BIN) candidates.push(process.env.CHROME_BIN);
  if (process.env.EDGE_BIN) candidates.push(process.env.EDGE_BIN);
  if (process.platform === 'win32') {
    for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (base) {
        candidates.push(
          join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'),
          join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        );
      }
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge',
    );
  }
  return [...new Set(candidates.filter(Boolean))];
}

async function findBrowsers() {
  const found = [];
  for (const candidate of browserCandidates()) {
    try {
      await access(candidate);
      found.push(candidate);
    } catch {
      // Browser executable is not installed at this candidate path.
    }
  }
  return found;
}

let server;
let child;
let profileDir;
let finished = false;
let timer;
let resolveCompletion;
let rejectCompletion;
let completion;

function resetCompletion() {
  finished = false;
  completion = new Promise((resolvePromise, rejectPromise) => {
    resolveCompletion = resolvePromise;
    rejectCompletion = rejectPromise;
  });
}

async function cleanupBrowser() {
  clearTimeout(timer);
  if (child && child.exitCode === null) {
    const currentChild = child;
    currentChild.kill();
    await new Promise(resolvePromise => {
      const killTimer = setTimeout(() => {
        currentChild.kill('SIGKILL');
        resolvePromise();
      }, 2500);
      currentChild.once('exit', () => {
        clearTimeout(killTimer);
        resolvePromise();
      });
    });
  }
  child = null;
  if (profileDir) await rm(profileDir, { recursive: true, force: true });
  profileDir = null;
}

async function closeServer() {
  if (server?.listening) await new Promise(resolvePromise => server.close(resolvePromise));
}

function fail(error) {
  if (finished) return;
  finished = true;
  rejectCompletion(error instanceof Error ? error : new Error(String(error)));
}

server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  try {
    if (request.method === 'POST' && pathname === '/save-hero') {
      const body = await readRequestBody(request);
      let payload;
      const raw = body.toString('utf8');
      if (request.headers['content-type']?.includes('application/json')) payload = JSON.parse(raw);
      const dataUrl = payload?.dataUrl;
      const png = dataUrl
        ? Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
        : request.headers['content-type'] === 'image/png' ? body : null;
      if (!png || png.length < 8 || !png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        throw new Error('Invalid PNG payload');
      }
      await mkdir(dirname(outputPath), { recursive: true });
      await writeFile(outputPath, png);
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('saved');
      finished = true;
      resolveCompletion(outputPath);
      return;
    }
    if (request.method === 'POST' && pathname === '/error') {
      const detail = (await readRequestBody(request)).toString('utf8');
      process.stderr.write(`Browser render error: ${detail}\n`);
      response.writeHead(200).end('logged');
      fail(new Error(`Browser render failed: ${detail}`));
      return;
    }
    if (request.method !== 'GET') {
      response.writeHead(405).end('Method Not Allowed');
      return;
    }
    if (pathname === '/') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(studioHtml());
      return;
    }
    let base;
    let relative;
    if (pathname.startsWith('/node_modules/three/')) {
      base = join(root, 'node_modules', 'three');
      relative = pathname.slice('/node_modules/three/'.length);
    } else if (pathname.startsWith('/public/assets/')) {
      base = join(root, 'public', 'assets');
      relative = pathname.slice('/public/assets/'.length);
    } else {
      response.writeHead(404).end('Not Found');
      return;
    }
    const filePath = safePath(base, relative);
    if (!filePath) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const contents = await readFile(filePath);
    response.writeHead(200, {
      'content-type': mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    }).end(contents);
  } catch (error) {
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(error.message);
    if (pathname === '/save-hero') fail(error);
  }
});

async function launch(executable, port, mode) {
  profileDir = await mkdtemp(join(tmpdir(), 'qianjiang-hero-chrome-'));
  const args = [
    '--headless=new', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle',
    ...(mode === 'swiftshader' ? ['--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'] : []),
    '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`,
    '--hide-scrollbars', '--disable-background-networking', '--disable-extensions',
    `--user-data-dir=${profileDir}`, `http://127.0.0.1:${port}/`,
  ];
  child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  child.stderr.on('data', chunk => {
    const line = chunk.toString();
    if (/ERROR|FATAL|failed to create/i.test(line)) process.stderr.write(line);
  });
  child.once('error', fail);
  child.once('exit', code => {
    if (!finished && code !== 0) fail(new Error(`Browser exited with code ${code}`));
  });
}

async function main() {
  const browsers = await findBrowsers();
  if (!browsers.length) throw new Error('Chrome or Edge was not found. Set CHROME_BIN or EDGE_BIN.');
  await new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise);
    server.listen(0, '127.0.0.1', resolvePromise);
  });
  const port = server.address().port;
  const attempts = browsers.flatMap(executable => [[executable, 'swiftshader'], [executable, 'default']]);
  let lastError;
  for (const [executable, mode] of attempts) {
    resetCompletion();
    timer = setTimeout(() => fail(new Error(`Render timed out after ${timeoutMs}ms`)), timeoutMs);
    try {
      await launch(executable, port, mode);
      const attemptTimeout = new Promise((_, rejectPromise) => {
        setTimeout(() => rejectPromise(new Error(`Browser attempt timed out: ${executable} (${mode})`)), 35_000);
      });
      const result = await Promise.race([completion, attemptTimeout]);
      process.stdout.write(`Saved ${result}\n`);
      return;
    } catch (error) {
      lastError = error;
      await cleanupBrowser();
    }
  }
  throw lastError || new Error('All browser launch attempts failed');
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
} finally {
  await cleanupBrowser();
  await closeServer();
}
