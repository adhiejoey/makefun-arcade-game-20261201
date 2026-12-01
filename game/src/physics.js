// VOID SALVAGE — physics.js
// The ship model, bullets, rocks, pods, boss behaviour and collisions.
// Pure step function of (state, input, dt). All numbers come from config.
export function createPhysics(config, world, rng, scoring, missions, particles, audio, echoes) {
  const A = config.ARENA;
  const ship = {
    x: 0, z: 8, vx: 0, vz: 0, angle: 0, hull: config.SHIP_HULL, maxHull: config.SHIP_HULL,
    shield: 50, maxShield: 50, overheat: 0, fireTimer: 0, dashTimer: 0, dashCooldown: 0,
    invuln: 0, alive: true, firedThisTick: false, thrust: 0,
  };
  const state = {
    wave: 1, rocksLeft: 0, spawning: false, spawnQueue: 0, spawnTimer: 0,
    waveState: 'fight', // 'fight' | 'clear' | 'boss'
    boss: null, time: 0, waveDamageTaken: false,
  };
  const upgrades = { hull: 0, fire: 0, shield: 0, magnet: 0, dash: 0, twin: 0 };

  function fireRate() { return config.SHIP_FIRE_INTERVAL * Math.pow(0.78, upgrades.fire); }
  function dashCooldownMax() { return config.SHIP_DASH_COOLDOWN * Math.pow(0.65, upgrades.dash); }
  function magnetRadius() { return upgrades.magnet > 0 ? 6 + upgrades.magnet * 4 : 0; }

  function spawnRock(kind, x, z, vx, vz) {
    const r = world.rocks.find((o) => !o.active);
    if (!r) return;
    const size = kind === 'big' ? 2.6 : kind === 'med' ? 1.7 : 1.0;
    r.active = true; r.kind = kind; r.r = size;
    r.hp = kind === 'big' ? config.ROCK_HP_BIG : kind === 'med' ? config.ROCK_HP_MED : config.ROCK_HP_SMALL;
    r.maxHp = r.hp;
    r.x = x; r.z = z; r.vx = vx; r.vz = vz;
    r.spin = rng.range(-1.2, 1.2); r.rot = rng.angle();
    r.mesh.visible = true;
    r.mesh.scale.setScalar(size);
    r.mesh.position.set(x, 0, z);
    state.rocksLeft++;
  }

  function spawnWave(n) {
    state.wave = n;
    state.waveState = 'fight';
    state.waveDamageTaken = false;
    const bossWave = n % config.WAVE_BOSS_EVERY === 0;
    const count = config.WAVE_ROCKS_BASE + (n - 1) * config.WAVE_ROCKS_PER;
    state.spawnQueue = count;
    state.spawnTimer = 0;
    missions.nextRadio(n);
    if (bossWave) {
      state.waveState = 'boss';
      const b = world.boss;
      b.active = true;
      b.hp = config.BOSS_HP + (n / config.WAVE_BOSS_EVERY - 1) * 140;
      b.maxHp = b.hp;
      b.x = 0; b.z = -A * 0.55; b.angle = 0;
      b.mesh.visible = true;
      b.mesh.position.set(b.x, 0, b.z);
      state.boss = b;
      audio.bossAlarm();
      missions.setRadio('RAE: DREADNOUGHT on scope, Wave ' + n + '. Break its core — aim for the glow.');
    }
  }

  function spawnPod(x, z) {
    const p = world.pods.find((o) => !o.active);
    if (!p) return;
    p.active = true; p.x = x; p.z = z;
    const a = rng.angle();
    p.vx = Math.cos(a) * rng.range(0.5, 1.5);
    p.vz = Math.sin(a) * rng.range(0.5, 1.5);
    p.t = rng.angle();
    p.mesh.visible = true;
    p.mesh.position.set(x, 0.4, z);
  }

  function fireBullet(x, z, angle, echo) {
    const b = world.bullets.find((o) => !o.active);
    if (!b) return;
    b.active = true; b.echo = !!echo;
    b.x = x; b.z = z;
    b.vx = -Math.sin(angle) * config.SHIP_BULLET_SPEED;
    b.vz = -Math.cos(angle) * config.SHIP_BULLET_SPEED;
    b.life = config.SHIP_BULLET_LIFE;
    b.mesh.visible = true;
    b.mesh.position.set(x, 0.6, z);
    if (!echo) scoring.noteShot();
  }

  function shipShoot() {
    const a = ship.angle;
    const nx = ship.x - Math.sin(a) * 1.6;
    const nz = ship.z - Math.cos(a) * 1.6;
    fireBullet(nx, nz, a, false);
    if (upgrades.twin) {
      const px = Math.cos(a) * 0.8;
      const pz = -Math.sin(a) * 0.8;
      fireBullet(nx + px, nz + pz, a, false);
      fireBullet(nx - px, nz - pz, a, false);
    }
  }

  function damageShip(amount) {
    if (ship.invuln > 0 || !ship.alive) return;
    let rest = amount;
    if (ship.shield > 0) {
      const absorbed = Math.min(ship.shield, rest);
      ship.shield -= absorbed;
      rest -= absorbed;
    }
    if (rest > 0) {
      ship.hull -= rest;
      missions.noteHullDamage();
      state.waveDamageTaken = true;
      audio.hit();
    }
    particles.burst(ship.x, 0.6, ship.z, 14, 0.6, rng);
    if (ship.hull <= 0) {
      ship.alive = false;
      ship.hull = 0;
      particles.burst(ship.x, 0.6, ship.z, 60, 2.2, rng);
      audio.explosion(true);
      echoes.commitLife();
    }
  }

  function destroyRock(r, byBullet) {
    r.active = false;
    r.mesh.visible = false;
    state.rocksLeft--;
    scoring.addKill(r.kind);
    missions.bump('rocks', 1);
    particles.burst(r.x, 0, r.z, r.kind === 'big' ? 34 : 18, r.kind === 'big' ? 1.6 : 0.9, rng);
    audio.explosion(r.kind === 'big');
    if (r.kind === 'big') {
      for (let i = 0; i < config.ROCK_SPLIT_CHILDREN; i++) {
        const a = rng.angle();
        spawnRock('med', r.x + Math.cos(a), r.z + Math.sin(a), Math.cos(a) * 3, Math.sin(a) * 3);
      }
      spawnPod(r.x, r.z);
    } else if (r.kind === 'med') {
      for (let i = 0; i < config.ROCK_SPLIT_CHILDREN; i++) {
        const a = rng.angle();
        spawnRock('small', r.x + Math.cos(a) * 0.7, r.z + Math.sin(a) * 0.7, Math.cos(a) * 4, Math.sin(a) * 4);
      }
      if (rng.next() < 0.6) spawnPod(r.x, r.z);
    } else if (rng.next() < 0.35) {
      spawnPod(r.x, r.z);
    }
  }

  function dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; }

  function step(dt, input) {
    state.time += dt;
    ship.firedThisTick = false;

    // --- Ship steering: thrust vector from keys, aim from mouse ---
    if (ship.alive) {
      const ax = input.axisX();
      const ay = input.axisY();
      ship.vx += ax * config.SHIP_ACCEL * dt;
      ship.vz += ay * config.SHIP_ACCEL * dt;
      const drag = Math.exp(-config.SHIP_DRAG * dt);
      ship.vx *= drag; ship.vz *= drag;
      const sp = Math.hypot(ship.vx, ship.vz);
      if (sp > config.SHIP_MAX_SPEED) {
        ship.vx = (ship.vx / sp) * config.SHIP_MAX_SPEED;
        ship.vz = (ship.vz / sp) * config.SHIP_MAX_SPEED;
      }
      // Dash
      ship.dashCooldown -= dt;
      if (input.pressed('shift') && ship.dashCooldown <= 0 && sp > 1) {
        ship.dashTimer = config.SHIP_DASH_TIME;
        ship.dashCooldown = dashCooldownMax();
        audio.dash();
      }
      if (ship.dashTimer > 0) {
        ship.dashTimer -= dt;
        ship.vx = (ship.vx / sp) * config.SHIP_DASH_SPEED;
        ship.vz = (ship.vz / sp) * config.SHIP_DASH_SPEED;
      }
      ship.x += ship.vx * dt;
      ship.z += ship.vz * dt;
      // Arena bounds: soft bounce.
      if (Math.abs(ship.x) > A) { ship.x = Math.sign(ship.x) * A; ship.vx *= -0.5; }
      if (Math.abs(ship.z) > A) { ship.z = Math.sign(ship.z) * A; ship.vz *= -0.5; }
      // Aim: mouse position projected onto the arena plane.
      const rect = world.renderer.domElement.getBoundingClientRect();
      const mx = (input.mouse.x * 2 - 1) * (A * 1.15);
      const mz = (input.mouse.y * 2 - 1) * (A * 1.15);
      const dx = mx - ship.x, dz = mz - ship.z;
      if (dx * dx + dz * dz > 0.5) ship.angle = Math.atan2(-dx, -dz);
      ship.thrust = Math.min(sp / config.SHIP_MAX_SPEED, 1);

      // Firing: Space or mouse held. Overheat gates the trigger.
      ship.fireTimer -= dt;
      ship.overheat = Math.max(0, ship.overheat - config.SHIP_COOL_RATE * dt);
      const wantFire = input.held('space') || input.mouse.down;
      if (wantFire && ship.fireTimer <= 0 && ship.overheat < 100) {
        ship.fireTimer = fireRate();
        ship.overheat += config.SHIP_OVERHEAT_PER_SHOT;
        shipShoot();
        ship.firedThisTick = true;
        audio.shoot();
      }
      // Shield regen (slow) and invulnerability timer.
      ship.shield = Math.min(ship.maxShield, ship.shield + 2.2 * dt);
      ship.invuln = Math.max(0, ship.invuln - dt);
      // Engine trail particles.
      if (sp > 3) {
        particles.trail(ship.x + Math.sin(ship.angle) * 1.6, 0.6, ship.z + Math.cos(ship.angle) * 1.6,
          ship.vx, ship.vz, sp);
      }
      // Echo recording (time-as-4th-dimension replay data).
      echoes.record(dt, ship);
    }

    // --- Echo wingmen fire the shots their life fired ---
    echoes.step(dt, (x, z, angle) => fireBullet(x, z, angle, true));

    // --- Bullets ---
    for (const b of world.bullets) {
      if (!b.active) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 0.6, b.z);
      if (b.life <= 0 || Math.abs(b.x) > A + 4 || Math.abs(b.z) > A + 4) {
        b.active = false; b.mesh.visible = false; continue;
      }
      // Bullet vs rocks.
      for (const r of world.rocks) {
        if (!r.active) continue;
        const rr = r.r + 0.4;
        if (dist2(b.x, b.z, r.x, r.z) < rr * rr) {
          b.active = false; b.mesh.visible = false;
          r.hp -= 1;
          scoring.noteHit();
          particles.sparkle(b.x, 0.6, b.z, 4, rng);
          if (r.hp <= 0) destroyRock(r, true);
          break;
        }
      }
      if (!b.active) continue;
      // Bullet vs boss.
      const boss = world.boss;
      if (boss.active) {
        const rr = boss.r + 0.4;
        if (dist2(b.x, b.z, boss.x, boss.z) < rr * rr) {
          b.active = false; b.mesh.visible = false;
          boss.hp -= 1;
          scoring.addBossHit();
          particles.sparkle(b.x, 0.6, b.z, 3, rng);
          if (boss.hp <= 0) {
            boss.active = false;
            boss.mesh.visible = false;
            state.boss = null;
            scoring.addBossKill();
            missions.bump('boss', 1);
            particles.burst(boss.x, 0, boss.z, 90, 3.2, rng);
            audio.explosion(true);
            missions.setRadio('RAE: Dreadnought down! That core is worth a fortune — scoop it all.');
            for (let i = 0; i < 5; i++) spawnPod(boss.x + rng.range(-4, 4), boss.z + rng.range(-4, 4));
          }
        }
      }
    }

    // --- Rocks drift + spin + collide with the ship ---
    for (const r of world.rocks) {
      if (!r.active) continue;
      r.x += r.vx * dt;
      r.z += r.vz * dt;
      r.rot += r.spin * dt;
      r.mesh.position.set(r.x, 0, r.z);
      r.mesh.rotation.y = r.rot;
      r.mesh.rotation.x = r.rot * 0.4;
      if (Math.abs(r.x) > A + 6) r.vx *= -1;
      if (Math.abs(r.z) > A + 6) r.vz *= -1;
      if (ship.alive) {
        const rr = r.r + config.SHIP_RADIUS;
        if (dist2(ship.x, ship.z, r.x, r.z) < rr * rr) {
          damageShip(r.kind === 'big' ? 34 : r.kind === 'med' ? 22 : 14);
          // Knock the rock away so it cannot multi-hit in one pass.
          const dx = r.x - ship.x, dz = r.z - ship.z;
          const d = Math.hypot(dx, dz) || 1;
          r.vx = (dx / d) * 6; r.vz = (dz / d) * 6;
          ship.vx += (-dx / d) * 8; ship.vz += (-dz / d) * 8;
        }
      }
    }

    // --- Boss drift + ram ---
    const boss = world.boss;
    if (boss.active) {
      boss.angle += dt * 0.35;
      boss.x = Math.sin(boss.angle * 0.6) * A * 0.45;
      boss.z = -A * 0.4 + Math.cos(boss.angle * 0.4) * 8;
      boss.mesh.position.set(boss.x, 0, boss.z);
      boss.mesh.rotation.y = boss.angle;
      boss.core.scale.setScalar(1 + Math.sin(state.time * 6) * 0.15);
      if (ship.alive) {
        const rr = boss.r + config.SHIP_RADIUS;
        if (dist2(ship.x, ship.z, boss.x, boss.z) < rr * rr) {
          damageShip(40);
          const dx = ship.x - boss.x, dz = ship.z - boss.z;
          const d = Math.hypot(dx, dz) || 1;
          ship.vx = (dx / d) * 14; ship.vz = (dz / d) * 14;
        }
      }
    }

    // --- Pods drift, magnetise, collect ---
    const mag = magnetRadius();
    for (const p of world.pods) {
      if (!p.active) continue;
      p.t += dt;
      if (mag > 0 && ship.alive) {
        const d = Math.hypot(ship.x - p.x, ship.z - p.z);
        if (d < mag && d > 0.1) {
          p.vx += ((ship.x - p.x) / d) * 26 * dt;
          p.vz += ((ship.z - p.z) / d) * 26 * dt;
        }
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 0.4 + Math.sin(p.t * 3) * 0.25, p.z);
      p.mesh.rotation.y = p.t * 2;
      if (ship.alive && dist2(ship.x, ship.z, p.x, p.z) < 2.6) {
        p.active = false; p.mesh.visible = false;
        scoring.addPod();
        missions.bump('salvage', 1);
        particles.sparkle(p.x, 0.6, p.z, 10, rng);
        audio.coin();
      }
    }

    // --- Wave spawner ---
    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = 0.55;
        state.spawnQueue--;
        const a = rng.angle();
        const r = rng.range(A * 0.55, A * 0.95);
        const kind = rng.next() < 0.18 ? 'big' : rng.next() < 0.45 ? 'med' : 'small';
        const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        const inA = rng.angle();
        spawnRock(kind, cx, cz, Math.cos(inA) * rng.range(config.ROCK_SPEED_MIN, config.ROCK_SPEED_MAX),
          Math.sin(inA) * rng.range(config.ROCK_SPEED_MIN, config.ROCK_SPEED_MAX));
      }
    }

    // --- Wave clear check ---
    if (state.waveState === 'fight' && state.spawnQueue === 0 && state.rocksLeft === 0) {
      state.waveState = 'clear';
      scoring.addWaveClear();
      missions.waveCleared();
      missions.bump('combo', scoring.state.bestCombo >= 4 ? 4 : 0);
      audio.waveClear();
    }
    if (state.waveState === 'boss' && !boss.active && state.spawnQueue === 0 && state.rocksLeft === 0) {
      state.waveState = 'clear';
      scoring.addWaveClear();
      missions.waveCleared();
      audio.waveClear();
    }

    scoring.step(dt);
    missions.step(dt);
  }

  function applyUpgrade(id) {
    const def = config.UPGRADES.find((u) => u.id === id);
    if (!def || upgrades[id] >= def.max) return false;
    if (!scoring.spend(def.cost)) return false;
    upgrades[id]++;
    if (id === 'hull') {
      ship.maxHull += 40;
      ship.hull = Math.min(ship.maxHull, ship.hull + 40);
    }
    if (id === 'shield') {
      ship.maxShield += 25;
      ship.shield = ship.maxShield;
    }
    audio.powerup();
    return true;
  }

  function respawn() {
    ship.x = 0; ship.z = 8; ship.vx = 0; ship.vz = 0;
    ship.hull = ship.maxHull;
    ship.shield = ship.maxShield;
    ship.invuln = config.RESPAWN_INVULN;
    ship.alive = true;
    ship.overheat = 0;
    echoes.startRecording();
  }

  function reset() {
    for (const r of world.rocks) { r.active = false; r.mesh.visible = false; }
    for (const p of world.pods) { p.active = false; p.mesh.visible = false; }
    for (const b of world.bullets) { b.active = false; b.mesh.visible = false; }
    world.boss.active = false;
    world.boss.mesh.visible = false;
    state.boss = null;
    state.wave = 1; state.rocksLeft = 0; state.spawnQueue = 0; state.waveState = 'fight';
    state.time = 0;
    upgrades.hull = 0; upgrades.fire = 0; upgrades.shield = 0;
    upgrades.magnet = 0; upgrades.dash = 0; upgrades.twin = 0;
    ship.maxHull = config.SHIP_HULL;
    ship.maxShield = 50;
    respawn();
    echoes.clear();
  }

  return {
    ship, state, upgrades,
    step, spawnWave, applyUpgrade, respawn, reset,
    spawnRock, spawnPod,
    waveCleared() { return state.waveState === 'clear'; },
    bossActive() { return !!world.boss.active; },
  };
}
