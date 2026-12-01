// VOID SALVAGE — screens.js
// The screen state machine and every non-play screen. One string holds the
// screen: 'title' | 'howto' | 'briefing' | 'play' | 'pause' | 'shop' |
// 'over'. The composer owns transitions; this module renders the screens.
export function createScreens(config) {
  const screens = ['title', 'howto', 'briefing', 'play', 'pause', 'shop', 'over'];
  let current = 'title';

  function show(name) {
    current = name;
    for (const s of screens) {
      const el = document.getElementById('screen-' + s);
      if (el) el.classList.toggle('active', s === name);
    }
    document.getElementById('hud').classList.toggle('hidden', name !== 'play' && name !== 'pause' && name !== 'shop');
  }

  function fillBriefing(scoring, physics, missions) {
    const el = document.getElementById('briefing-body');
    el.innerHTML =
      '<p class="brief-line">CONTRACT: <b>KESTREL-9</b> — salvage tug, belt sector 7G.</p>' +
      '<p class="brief-line">Blast the collapsing asteroid belt. Haul salvage pods. ' +
      'Spend credits on upgrades between waves. A Dreadnought hunts every 5th wave.</p>' +
      '<p class="brief-line">LOSE A LIFE, KEEP THE PILOT: every life you lose leaves an <b>ECHO WINGMAN</b> — ' +
      'a ghost of that life\'s flight that replays beside you and fires what you fired.</p>' +
      '<p class="brief-line">MISSIONS THIS RUN:</p>' +
      missions.all().map((m) => '<p class="brief-mission">○ ' + m.text + '</p>').join('') +
      '<p class="brief-line">Press <b>ENTER</b> to launch. <b>WASD</b> fly · <b>MOUSE</b> aim · ' +
      '<b>CLICK / SPACE</b> fire · <b>SHIFT</b> dash · <b>P</b> pause · <b>M</b> mute.</p>';
  }

  function fillShop(scoring, physics) {
    const wrap = document.getElementById('shop-items');
    let html = '';
    for (const u of config.UPGRADES) {
      const lvl = physics.upgrades[u.id];
      const maxed = lvl >= u.max;
      const afford = scoring.state.credits >= u.cost;
      html += '<div class="shop-item' + (maxed ? ' maxed' : afford ? '' : ' poor') + '" data-upgrade="' + u.id + '">' +
        '<div class="shop-name">' + u.name + ' <span class="shop-lvl">' + '●'.repeat(lvl) + '○'.repeat(u.max - lvl) + '</span></div>' +
        '<div class="shop-desc">' + u.desc + '</div>' +
        '<div class="shop-cost">' + (maxed ? 'MAXED OUT' : '◈ ' + u.cost + ' credits — press ' + (config.UPGRADES.indexOf(u) + 1)) + '</div>' +
        '</div>';
    }
    wrap.innerHTML = html;
    document.getElementById('shop-credits').textContent = '◈ ' + scoring.state.credits + ' SALVAGE CREDITS';
    document.getElementById('shop-wave').textContent = 'WAVE ' + physics.state.wave + ' CLEARED — ' + scoring.state.score + ' PTS';
  }

  function fillOver(scoring, physics, missions, lives) {
    const sc = scoring.state;
    const rows = missions.all().map((m) =>
      '<tr><td>' + (m.done ? '✓' : '✗') + ' ' + m.text + '</td><td>' + m.have + '/' + m.target + '</td></tr>').join('');
    document.getElementById('over-body').innerHTML =
      '<div class="over-score">FINAL SCORE ' + sc.score + '</div>' +
      '<div class="over-grade">GRADE ' + scoring.grade() + '</div>' +
      '<table class="over-table"><tr><th>MISSION</th><th>RESULT</th></tr>' + rows + '</table>' +
      '<p class="over-stats">Waves survived: ' + physics.state.wave +
      ' · Asteroids blasted: ' + sc.kills +
      ' · Pods hauled: ' + sc.pods +
      ' · Bosses broken: ' + sc.bossKills +
      ' · Best combo: x' + sc.bestCombo +
      ' · Accuracy: ' + scoring.accuracy() + '%</p>' +
      '<p class="over-flavor">Dispatcher RAE: "Kestrel-9, your echoes are still out there flying. ' +
      'The belt remembers every pilot. Come back and finish the salvage."</p>' +
      '<p class="over-hint">Press <b>ENTER</b> to fly again · <b>ESC</b> for title</p>';
  }

  function setBest(score) {
    try {
      const prev = Number(localStorage.getItem('void-salvage-best') || 0);
      if (score > prev) localStorage.setItem('void-salvage-best', String(score));
      return Math.max(prev, score);
    } catch (e) { return score; }
  }

  function getBest() {
    try { return Number(localStorage.getItem('void-salvage-best') || 0); }
    catch (e) { return 0; }
  }

  return {
    get current() { return current; },
    show, fillBriefing, fillShop, fillOver, setBest, getBest,
  };
}
