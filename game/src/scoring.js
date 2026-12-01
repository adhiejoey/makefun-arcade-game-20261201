// VOID SALVAGE — scoring.js
// Points, combo multiplier, salvage credits, grade. Pure state + methods;
// the composer decides when to call them.
export function createScoring(config) {
  const s = {
    score: 0,
    credits: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    kills: 0,
    pods: 0,
    bossKills: 0,
    shotsFired: 0,
    shotsHit: 0,
  };

  function mult() { return 1 + Math.min(s.combo, config.COMBO_MAX) * 0.25; }

  return {
    state: s,
    multiplier() { return mult(); },
    addKill(kind) {
      const base = kind === 'big' ? config.SCORE_ROCK_BIG
        : kind === 'med' ? config.SCORE_ROCK_MED : config.SCORE_ROCK_SMALL;
      s.score += Math.round(base * mult());
      s.kills++;
      s.combo++;
      s.comboTimer = config.COMBO_WINDOW;
      if (s.combo > s.bestCombo) s.bestCombo = s.combo;
      s.credits += kind === 'big' ? config.CREDIT_ROCK_BIG
        : kind === 'med' ? config.CREDIT_ROCK_MED : config.CREDIT_ROCK_SMALL;
    },
    addPod() {
      s.score += Math.round(config.SCORE_POD * mult());
      s.pods++;
      s.credits += config.CREDIT_POD;
    },
    addBossHit() { s.score += config.SCORE_BOSS_HIT; },
    addBossKill() {
      s.score += config.SCORE_BOSS_KILL;
      s.bossKills++;
      s.credits += 50;
    },
    addWaveClear() {
      s.score += config.SCORE_WAVE_CLEAR;
      s.credits += config.CREDIT_WAVE_CLEAR;
    },
    spend(n) {
      if (s.credits < n) return false;
      s.credits -= n;
      return true;
    },
    noteShot() { s.shotsFired++; },
    noteHit() { s.shotsHit++; },
    step(dt) {
      if (s.comboTimer > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) s.combo = 0;
      }
    },
    grade() {
      const acc = s.shotsFired ? s.shotsHit / s.shotsFired : 0;
      const pts = s.score + s.pods * 200 + s.bossKills * 1500 + (acc > 0.5 ? 1000 : 0);
      if (pts >= 20000) return 'S';
      if (pts >= 12000) return 'A';
      if (pts >= 6000) return 'B';
      if (pts >= 2500) return 'C';
      return 'D';
    },
    accuracy() {
      return s.shotsFired ? Math.round((s.shotsHit / s.shotsFired) * 100) : 0;
    },
    reset() {
      s.score = 0; s.credits = 0; s.combo = 0; s.comboTimer = 0;
      s.bestCombo = 0; s.kills = 0; s.pods = 0; s.bossKills = 0;
      s.shotsFired = 0; s.shotsHit = 0;
    },
  };
}
