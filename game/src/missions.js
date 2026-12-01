// VOID SALVAGE — missions.js
// Per-run mission checklist + dispatcher radio story lines.
// Each mission has a pass/fail condition the debrief screen shows.
export function createMissions(config) {
  const defs = config.MISSIONS;
  let progress = {};
  let radioIdx = 0;
  let radioText = config.RADIO[0];
  let radioTimer = 0;
  let flawlessWave = true;

  function fresh() {
    progress = {};
    for (const m of defs) progress[m.id] = 0;
    flawlessWave = true;
  }
  fresh();

  return {
    progress,
    get radio() { return radioText; },
    reset() { fresh(); radioIdx = 0; radioText = config.RADIO[0]; radioTimer = 0; },
    bump(id, n) {
      progress[id] = Math.min((progress[id] || 0) + (n || 1), defs.find((d) => d.id === id).target);
    },
    passed(id) {
      const d = defs.find((x) => x.id === id);
      return (progress[id] || 0) >= d.target;
    },
    all() {
      return defs.map((d) => ({
        id: d.id, text: d.text, target: d.target,
        have: progress[d.id] || 0, done: (progress[d.id] || 0) >= d.target,
      }));
    },
    countPassed() { return defs.filter((d) => (progress[d.id] || 0) >= d.target).length; },
    // Called when the ship takes hull damage during a wave.
    noteHullDamage() { flawlessWave = false; },
    // Called when a wave clears; awards the flawless mission if earned.
    waveCleared() {
      if (flawlessWave) this.bump('flawless', 1);
      flawlessWave = true;
    },
    // Radio line rotates on wave start; events can push a specific line.
    nextRadio(wave) {
      radioIdx = (wave - 1) % config.RADIO.length;
      radioText = config.RADIO[radioIdx];
      radioTimer = 6;
    },
    setRadio(text) { radioText = text; radioTimer = 6; },
    step(dt) {
      if (radioTimer > 0) radioTimer -= dt;
    },
  };
}
