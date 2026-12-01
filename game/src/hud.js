// VOID SALVAGE — hud.js
// DOM overlay readouts. Reads state only; never changes gameplay.
// HUD must show: score + combo (top), hull/lives (corner), wave number,
// salvage credits, shield/overheat, mission checklist, boss bar, radio line.
export function createHud(config) {
  const el = (id) => document.getElementById(id);
  const scoreEl = el('hud-score');
  const comboEl = el('hud-combo');
  const hullEl = el('hud-hull');
  const livesEl = el('hud-lives');
  const waveEl = el('hud-wave');
  const creditsEl = el('hud-credits');
  const shieldEl = el('hud-shield-fill');
  const shieldText = el('hud-shield-text');
  const heatEl = el('hud-heat-fill');
  const heatText = el('hud-heat-text');
  const missionsEl = el('hud-missions');
  const bossWrap = el('hud-boss');
  const bossFill = el('hud-boss-fill');
  const bossText = el('hud-boss-text');
  const radioEl = el('hud-radio');
  const echoEl = el('hud-echo');
  const dashEl = el('hud-dash-fill');

  function hearts(n) {
    let s = '';
    for (let i = 0; i < 3; i++) s += i < n ? '♥' : '♡';
    return s;
  }

  return {
    update(scoring, physics, missions, echoes, lives) {
      const sc = scoring.state;
      const sh = physics.ship;
      const st = physics.state;
      scoreEl.textContent = String(sc.score).padStart(6, '0');
      const m = scoring.multiplier();
      comboEl.textContent = sc.combo > 1 ? 'COMBO x' + m.toFixed(2).replace(/\.?0+$/, '') : '';
      comboEl.classList.toggle('hot', sc.combo >= 4);
      hullEl.textContent = 'HULL ' + Math.max(Math.ceil(sh.hull), 0) + '/' + sh.maxHull;
      hullEl.classList.toggle('low', sh.hull < 35);
      livesEl.textContent = hearts(lives);
      waveEl.textContent = 'WAVE ' + st.wave;
      creditsEl.textContent = '◈ ' + sc.credits + ' SALVAGE';
      shieldEl.style.width = Math.max((sh.shield / sh.maxShield) * 100, 0) + '%';
      shieldText.textContent = 'SHIELD ' + Math.ceil(sh.shield);
      heatEl.style.width = Math.min(sh.overheat, 100) + '%';
      heatEl.classList.toggle('hot', sh.overheat > 75);
      heatText.textContent = 'HEAT ' + Math.ceil(sh.overheat) + '%';
      dashEl.style.width = Math.max(0, 100 - (sh.dashCooldown / 1.4) * 100) + '%';
      // Mission checklist.
      const list = missions.all();
      let html = '';
      for (const item of list) {
        html += '<div class="mission' + (item.done ? ' done' : '') + '">' +
          (item.done ? '✓ ' : '○ ') + item.text + ' (' + item.have + '/' + item.target + ')</div>';
      }
      missionsEl.innerHTML = html;
      // Boss bar.
      const boss = physics.state.boss;
      if (boss && boss.active) {
        bossWrap.style.display = 'block';
        bossFill.style.width = Math.max((boss.hp / boss.maxHp) * 100, 0) + '%';
        bossText.textContent = '☠ DREADNOUGHT — WAVE ' + st.wave;
      } else {
        bossWrap.style.display = 'none';
      }
      // Radio story line.
      radioEl.textContent = missions.radio;
      // Echo wingman count.
      const n = echoes.count();
      echoEl.textContent = n > 0 ? '◈ ECHO WINGMAN x' + n + ' — your lost lives still fly with you' : '';
      echoEl.style.display = n > 0 ? 'block' : 'none';
    },
  };
}
