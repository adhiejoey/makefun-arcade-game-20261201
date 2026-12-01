// VOID SALVAGE — config.js
// Every tuning number in the game lives here and nowhere else.
export function createConfig() {
  return {
    // Simulation
    DT: 1 / 60,
    SEED: 20261201,
    ARENA: 46,            // half-size of the playable square (world units)
    CAM_HEIGHT: 30,
    CAM_TILT: 0.62,       // radians the camera looks down from vertical-ish
    // Ship
    SHIP_ACCEL: 34,
    SHIP_MAX_SPEED: 17,
    SHIP_DRAG: 1.6,
    SHIP_RADIUS: 1.1,
    SHIP_HULL: 100,
    SHIP_DASH_SPEED: 34,
    SHIP_DASH_TIME: 0.22,
    SHIP_DASH_COOLDOWN: 1.4,
    SHIP_FIRE_INTERVAL: 0.16,
    SHIP_BULLET_SPEED: 42,
    SHIP_BULLET_LIFE: 1.1,
    SHIP_OVERHEAT_PER_SHOT: 7,
    SHIP_COOL_RATE: 26,
    // Lives / hull
    LIVES: 3,
    RESPAWN_INVULN: 2.5,
    // Asteroids
    ROCK_HP_SMALL: 1,
    ROCK_HP_MED: 3,
    ROCK_HP_BIG: 6,
    ROCK_SPEED_MIN: 1.6,
    ROCK_SPEED_MAX: 4.2,
    ROCK_SPLIT_CHILDREN: 2,
    // Scoring
    SCORE_ROCK_SMALL: 50,
    SCORE_ROCK_MED: 120,
    SCORE_ROCK_BIG: 250,
    SCORE_POD: 150,
    SCORE_BOSS_HIT: 25,
    SCORE_BOSS_KILL: 2500,
    SCORE_WAVE_CLEAR: 500,
    COMBO_WINDOW: 4.0,
    COMBO_MAX: 8,
    // Salvage credits
    CREDIT_POD: 10,
    CREDIT_ROCK_BIG: 6,
    CREDIT_ROCK_MED: 3,
    CREDIT_ROCK_SMALL: 1,
    CREDIT_WAVE_CLEAR: 25,
    // Waves
    WAVE_ROCKS_BASE: 6,
    WAVE_ROCKS_PER: 3,
    WAVE_BOSS_EVERY: 5,
    BOSS_HP: 420,
    BOSS_RADIUS: 5.2,
    // Echo wingman (the 4D wow: ghosts of lost lives replay beside you)
    ECHO_MAX: 3,
    ECHO_RECORD_HZ: 10,
    ECHO_FADE: 0.55,
    // Upgrades (between waves, bought with salvage credits)
    UPGRADES: [
      { id: 'hull', name: 'REINFORCED HULL', desc: '+40 max hull', cost: 30, max: 3 },
      { id: 'fire', name: 'RAPID CYCLER', desc: '+22% fire rate', cost: 35, max: 3 },
      { id: 'shield', name: 'AEGIS SHIELD', desc: '+25 shield, faster regen', cost: 40, max: 3 },
      { id: 'magnet', name: 'TRACTOR MAGNET', desc: 'salvage flies to you', cost: 25, max: 2 },
      { id: 'dash', name: 'ION DASH', desc: '-35% dash cooldown', cost: 30, max: 2 },
      { id: 'twin', name: 'TWIN CANNON', desc: 'fire two bolts at once', cost: 60, max: 1 },
    ],
    // Missions (per run checklist)
    MISSIONS: [
      { id: 'rocks', text: 'Blast 12 asteroids', target: 12 },
      { id: 'salvage', text: 'Collect 8 salvage pods', target: 8 },
      { id: 'combo', text: 'Reach a x4 combo', target: 4 },
      { id: 'boss', text: 'Break a Dreadnought boss', target: 1 },
      { id: 'flawless', text: 'Clear a wave without hull damage', target: 1 },
    ],
    // Locked poster palette (toon + ink)
    PALETTE: {
      skyTop: 0x0a0620,
      skyMid: 0x1b1440,
      skyHorizon: 0xff5a3c,
      ship: 0xffc233,
      shipDark: 0x8a5a00,
      rock: 0x8a7f8f,
      rockDark: 0x4a4450,
      pod: 0x39f5c8,
      bullet: 0xffe066,
      echo: 0x7dd8ff,
      boss: 0xff3b5c,
      fog: 0x14092e,
      ink: 0x14101e,
    },
    // Radio story lines from dispatcher RAE (one per wave + events)
    RADIO: [
      'RAE: Kestrel-9, belt is collapsing. Salvage what you can, then get out.',
      'RAE: Debris field thickening. Watch your six — rocks are drifting inward.',
      'RAE: A pod convoy broke apart here in 2089. Their cargo is still floating.',
      'RAE: Command says every pod you haul pays double this week. Make it count.',
      'RAE: Something big is moving in the belt. Dreadnought-class. Eyes open.',
      'RAE: Your echo is still flying, Kestrel. The dead don\'t stop shooting here.',
      'RAE: Belt stability at 41%. One more wave and the whole field comes down.',
      'RAE: I can see your transponder from here. You are not alone up there.',
    ],
  };
}
