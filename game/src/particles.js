// VOID SALVAGE — particles.js
// One pooled THREE.Points system with a custom shader: per-point size +
// alpha, soft round sprites, additive blending. Trails, bursts and sparks
// are all the same pool with different spawn recipes. No per-frame allocation.
import * as THREE from 'three';

export function createParticles(scene, max) {
  const N = max || 900;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const alpha = new Float32Array(N);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);      // remaining life
  const lifeMax = new Float32Array(N);
  const grow = new Float32Array(N);
  let head = 0;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
      varying float vA; varying vec3 vC;
      void main(){ vA = aAlpha; vC = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (260.0 / max(-mv.z, 1.0));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA; varying vec3 vC;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float a = smoothstep(0.5, 0.05, d) * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC, a); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);

  function spawn(x, y, z, vx, vy, vz, lifeSec, sizePx, r, g, b, growRate) {
    const i = head;
    head = (head + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = lifeSec; lifeMax[i] = lifeSec;
    size[i] = sizePx; grow[i] = growRate || 0;
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
    alpha[i] = 1;
  }

  return {
    // Engine trail: short-lived amber dots behind a moving ship.
    trail(x, y, z, vx, vz, speed) {
      spawn(x, y, z, -vx * 0.12 + (Math.random() - 0.5) * 0.6, 0.4, -vz * 0.12,
        0.55, 2.2 + speed * 0.05, 1.0, 0.62, 0.15, -1.5);
    },
    // Explosion burst: radial seeded directions, orange-red.
    burst(x, y, z, count, power, rng) {
      for (let n = 0; n < count; n++) {
        const a = rng.angle();
        const sp = rng.range(2, 3 + power * 2.2);
        const up = rng.range(0.5, 2.5);
        spawn(x, y, z, Math.cos(a) * sp, up, Math.sin(a) * sp,
          rng.range(0.5, 1.1), rng.range(2.5, 5.5), 1.0, 0.45, 0.12, 2.0);
      }
      // A few white-hot core sparks.
      for (let n = 0; n < Math.floor(count / 4); n++) {
        const a = rng.angle();
        spawn(x, y, z, Math.cos(a) * 6, 1.5, Math.sin(a) * 6,
          0.3, 3.5, 1.0, 0.9, 0.6, 0);
      }
    },
    // Salvage sparkle: cyan-green rising motes.
    sparkle(x, y, z, count, rng) {
      for (let n = 0; n < count; n++) {
        spawn(x + rng.range(-0.6, 0.6), y, z + rng.range(-0.6, 0.6),
          rng.range(-0.4, 0.4), rng.range(1.5, 3), rng.range(-0.4, 0.4),
          rng.range(0.4, 0.9), rng.range(1.8, 3.2), 0.22, 0.96, 0.78, 1.0);
      }
    },
    // Echo ghost shimmer: pale blue motes along a replaying ghost.
    shimmer(x, y, z, rng) {
      spawn(x, y, z, 0, 0.8, 0, 0.5, 2.0, 0.49, 0.85, 1.0, 0.5);
    },
    step(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { if (alpha[i] !== 0) alpha[i] = 0; continue; }
        life[i] -= dt;
        const k = Math.max(life[i] / lifeMax[i], 0);
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3 + 1] -= 1.2 * dt; // gentle gravity on sparks
        alpha[i] = k;
        size[i] += grow[i] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
    },
    dispose() { scene.remove(points); geo.dispose(); mat.dispose(); },
  };
}
