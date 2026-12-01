// VOID SALVAGE — world.js
// The 3D scene: custom GLSL sky dome, low-poly toon meshes with ink
// keylines (EdgesGeometry), pooled meshes for rocks/pods/bullets, the boss,
// and the chase camera. All motion is posed by the composer; this module
// only builds and poses meshes.
import * as THREE from 'three';

function inkEdges(geo, color) {
  const edges = new THREE.EdgesGeometry(geo, 28);
  const mat = new THREE.LineBasicMaterial({ color: color || 0x14101e });
  return new THREE.LineSegments(edges, mat);
}

function makeSky(config) {
  // Gradient dome + sun disc + halo, pure GLSL. depthWrite off so the
  // depth buffer stays 1.0 behind it (sky is exempt from fog/ink).
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(config.PALETTE.skyTop) },
      uMid: { value: new THREE.Color(config.PALETTE.skyMid) },
      uHorizon: { value: new THREE.Color(config.PALETTE.skyHorizon) },
      uSunDir: { value: new THREE.Vector3(0.42, 0.30, -1).normalize() },
      uSunColor: { value: new THREE.Color(0xffd9a0) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      uniform vec3 uSunDir; uniform vec3 uSunColor; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col = h > 0.22 ? mix(uMid, uTop, smoothstep(0.22, 0.85, h))
                            : mix(uHorizon, uMid, smoothstep(-0.08, 0.22, h));
        float sun = pow(max(dot(normalize(vDir), uSunDir), 0.0), 32.0);
        float halo = pow(max(dot(normalize(vDir), uSunDir), 0.0), 5.0);
        col += uSunColor * (sun * 1.5 + halo * 0.30);
        gl_FragColor = vec4(col, 1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 18), mat);
  dome.renderOrder = -10;
  return dome;
}

function makeShipMesh(config) {
  const g = new THREE.Group();
  const p = config.PALETTE;
  const hull = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 2.6, 5),
    new THREE.MeshLambertMaterial({ color: p.ship, flatShading: true }));
  hull.rotation.x = -Math.PI / 2; // cone tip (+Y) rotates to -Z: the ship faces -Z at angle 0
  hull.position.z = -0.4;
  hull.add(inkEdges(hull.geometry));
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.42, 2.0),
    new THREE.MeshLambertMaterial({ color: p.ship, flatShading: true }));
  body.add(inkEdges(body.geometry));
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.14, 1.0),
    new THREE.MeshLambertMaterial({ color: p.shipDark, flatShading: true }));
  wing.position.z = 0.55;
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 10, 8),
    new THREE.MeshLambertMaterial({ color: 0x9fe8ff, flatShading: true }));
  cockpit.position.set(0, 0.32, -0.3);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.5, 6),
    new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.9 }));
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 1.6;
  flame.name = 'flame';
  g.add(hull, body, wing, cockpit, flame);
  return g;
}

function makeRockMesh(config, size, rng) {
  const geo = new THREE.IcosahedronGeometry(size, 0);
  // Jitter vertices for a craggy low-poly rock (deterministic per seed).
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = 1 + (rng.range(-0.22, 0.22));
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: config.PALETTE.rock, flatShading: true });
  const m = new THREE.Mesh(geo, mat);
  const edge = inkEdges(geo);
  m.add(edge);
  return m;
}

export function createWorld(config, rng) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.PALETTE.fog);
  scene.fog = new THREE.Fog(config.PALETTE.fog, 55, 150);

  // Cinematic lighting rig: warm key + cool fill + cool rim.
  scene.add(new THREE.AmbientLight(0x445588, 1.05));
  const key = new THREE.DirectionalLight(0xffc27a, 2.0);
  key.position.set(18, 26, 10);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x66aaff, 0.8);
  rim.position.set(-14, 10, -26);
  scene.add(rim);

  scene.add(makeSky(config));

  // Arena floor: dark grid disc + boundary ring so the playfield reads.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(config.ARENA + 6, 48),
    new THREE.MeshLambertMaterial({ color: 0x2a1a44, flatShading: true }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.6;
  scene.add(floor);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(config.ARENA, 0.28, 8, 72),
    new THREE.MeshBasicMaterial({ color: 0x39f5c8 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.4;
  scene.add(ring);

  // Distant drifting wreckage: faint silhouettes outside the ring.
  const wreckRng = rng.fork(777);
  for (let i = 0; i < 26; i++) {
    const a = wreckRng.angle();
    const r = wreckRng.range(config.ARENA + 12, config.ARENA + 55);
    const w = makeRockMesh(config, wreckRng.range(2, 6), wreckRng.fork(i));
    w.position.set(Math.cos(a) * r, wreckRng.range(-2, 6), Math.sin(a) * r);
    w.material = new THREE.MeshLambertMaterial({ color: 0x2c2140, flatShading: true });
    scene.add(w);
  }

  // Starfield: 500 static points far out.
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(500 * 3);
  const starRng = rng.fork(4242);
  for (let i = 0; i < 500; i++) {
    const a = starRng.angle();
    const r = starRng.range(90, 190);
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = starRng.range(8, 90);
    starPos[i * 3 + 2] = Math.sin(a) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xcfd8ff, size: 0.9, sizeAttenuation: true, fog: false,
  }));
  scene.add(stars);

  const camera = new THREE.PerspectiveCamera(52, 1280 / 720, 0.1, 400);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(1280, 720);

  const ship = makeShipMesh(config);
  scene.add(ship);

  // Bullet pool: 48 small glowing bolts, reused.
  const bullets = [];
  const bulletGeo = new THREE.SphereGeometry(0.22, 8, 6);
  for (let i = 0; i < 48; i++) {
    const b = new THREE.Mesh(bulletGeo, new THREE.MeshBasicMaterial({ color: config.PALETTE.bullet }));
    b.visible = false;
    scene.add(b);
    bullets.push({ mesh: b, active: false, x: 0, z: 0, vx: 0, vz: 0, life: 0, echo: false });
  }

  // Rock pool: 40 meshes, resized per spawn.
  const rocks = [];
  for (let i = 0; i < 40; i++) {
    const m = makeRockMesh(config, 1, rng.fork(1000 + i));
    m.visible = false;
    scene.add(m);
    rocks.push({ mesh: m, active: false, x: 0, z: 0, vx: 0, vz: 0, r: 1, hp: 1, maxHp: 1, kind: 'small', spin: 0, rot: 0 });
  }

  // Pod pool: 24 glowing salvage octahedrons.
  const pods = [];
  const podGeo = new THREE.OctahedronGeometry(0.7, 0);
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(podGeo, new THREE.MeshBasicMaterial({ color: config.PALETTE.pod }));
    m.add(inkEdges(podGeo, 0x0a3a2e));
    m.visible = false;
    scene.add(m);
    pods.push({ mesh: m, active: false, x: 0, z: 0, vx: 0, vz: 0, t: 0, magnet: false });
  }

  // Boss: one big dreadnought rock with a glowing core and turret ring.
  const boss = { active: false, mesh: null, hp: 0, maxHp: 1, angle: 0, x: 0, z: 0, r: config.BOSS_RADIUS };
  {
    const g = new THREE.Group();
    const bodyGeo = new THREE.IcosahedronGeometry(config.BOSS_RADIUS, 1);
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0x8a3a48, flatShading: true }));
    body.add(inkEdges(bodyGeo, 0x1a0508));
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.0, 0),
      new THREE.MeshBasicMaterial({ color: config.PALETTE.boss }));
    // The core must poke out of the rock's top surface (body radius 5.2),
    // or the camera never sees the weak point.
    core.position.set(0, 4.4, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tur = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.5, 1.6, 6),
        new THREE.MeshLambertMaterial({ color: 0x2a2a33, flatShading: true }));
      tur.position.set(Math.cos(a) * (config.BOSS_RADIUS * 0.88), 2.0, Math.sin(a) * (config.BOSS_RADIUS * 0.88));
      tur.rotation.z = Math.cos(a) * 1.1;
      tur.rotation.x = -Math.sin(a) * 1.1;
      g.add(tur);
    }
    g.add(body, core);
    g.visible = false;
    scene.add(g);
    boss.mesh = g;
    boss.core = core;
  }

  return {
    scene, camera, renderer, ship, bullets, rocks, pods, boss,
    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    },
    // Chase camera: above and behind the ship, looking ahead of it.
    poseCamera(shipX, shipZ, shipAngle, dt, snap) {
      const back = 13;
      const cx = shipX + Math.sin(shipAngle) * back;
      const cz = shipZ + Math.cos(shipAngle) * back;
      const cy = config.CAM_HEIGHT;
      const lookX = shipX - Math.sin(shipAngle) * 6;
      const lookZ = shipZ - Math.cos(shipAngle) * 6;
      if (snap) {
        camera.position.set(cx, cy, cz);
      } else {
        const k = 1 - Math.pow(0.001, dt);
        camera.position.x += (cx - camera.position.x) * k;
        camera.position.y += (cy - camera.position.y) * k;
        camera.position.z += (cz - camera.position.z) * k;
      }
      camera.lookAt(lookX, 0, lookZ);
    },
    render() { renderer.render(scene, camera); },
  };
}
