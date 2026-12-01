// VOID SALVAGE — echo.js
// ECHO WINGMAN (the 4D wow): every life you lose leaves a ghost echo of
// that life's flight. The echo replays the recorded positions and shots
// beside you, firing the same bolts you fired. Time is the 4th dimension:
// the past keeps flying with you. Max 3 echoes; oldest fades out.
import * as THREE from 'three';

export function createEchoes(scene, config) {
  const echoes = []; // { samples: [{t,x,z,angle,shot}], mesh, boltMesh, start }
  let recording = null;
  let recordAcc = 0;

  function buildGhostMesh() {
    // A translucent wireframe echo of the tug: cone nose + box wings.
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: config.PALETTE.echo, transparent: true, opacity: 0.55,
      wireframe: true, depthWrite: false,
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 4), mat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = -0.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 2.2), mat);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.9), mat);
    wing.position.z = 0.5;
    g.add(nose, body, wing);
    g.visible = false;
    scene.add(g);
    return g;
  }

  return {
    // Begin recording a fresh life (called on spawn / wave start).
    startRecording() {
      recording = { t: 0, samples: [] };
      recordAcc = 0;
    },
    record(dt, ship) {
      if (!recording) return;
      recording.t += dt;
      recordAcc += dt;
      if (recordAcc < 1 / config.ECHO_RECORD_HZ) return;
      recordAcc = 0;
      recording.samples.push({
        t: recording.t,
        x: ship.x, z: ship.z, angle: ship.angle,
        shot: ship.firedThisTick || false,
      });
    },
    // The life just ended: freeze its recording into a replaying echo.
    commitLife() {
      if (!recording || recording.samples.length < 10) { recording = null; return; }
      const mesh = buildGhostMesh();
      echoes.push({ samples: recording.samples, mesh, idx: 0, age: 0, shotCooldown: 0 });
      if (echoes.length > config.ECHO_MAX) {
        const old = echoes.shift();
        scene.remove(old.mesh);
      }
      recording = null;
    },
    count() { return echoes.length; },
    // Step all echoes; returns the shots they fire this tick (world-space).
    step(dt, onShot) {
      for (const e of echoes) {
        e.age += dt;
        const dur = e.samples[e.samples.length - 1].t;
        const t = e.age % Math.max(dur, 0.1);
        // Find the sample at time t (samples are time-ordered).
        while (e.idx < e.samples.length - 1 && e.samples[e.idx + 1].t < t) e.idx++;
        while (e.idx > 0 && e.samples[e.idx].t > t) e.idx--;
        const s = e.samples[e.idx];
        const m = e.mesh;
        m.visible = true;
        m.position.set(s.x, 0.6, s.z);
        m.rotation.y = s.angle;
        // Fade with age so the oldest echo is the faintest.
        const fade = config.ECHO_FADE;
        m.children.forEach((c) => { c.material.opacity = fade; });
        if (s.shot && e.shotCooldown <= 0) {
          e.shotCooldown = 0.16;
          if (onShot) onShot(s.x, s.z, s.angle, true);
        }
        e.shotCooldown -= dt;
      }
    },
    clear() {
      for (const e of echoes) scene.remove(e.mesh);
      echoes.length = 0;
      recording = null;
    },
  };
}
