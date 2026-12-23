// Ellerslie Boxing Day Races 2026 — app.js

let races = [], fields = {}, formData = {};
let liveOdds = null;
let oddsMeta = null;
let tipsData = [];

// ── Scoring algorithm ─────────────────────────────────────────
// Score each horse 0–100 from odds + recent form
function scoreHorse(horse, runs) {
  let score = 0;

  // Odds factor: shorter odds = higher base (max 40pts)
  if (horse.odds <= 2.0)       score += 40;
  else if (horse.odds <= 3.5)  score += 34;
  else if (horse.odds <= 5.0)  score += 26;
  else if (horse.odds <= 8.0)  score += 18;
  else if (horse.odds <= 12.0) score += 10;
  else                          score += 4;

  // Form factor: last 5 runs (max 60pts, weighted recent first)
  const weights = [24, 16, 10, 6, 4];
  runs.slice(0, 5).forEach((r, i) => {
    if (r.pos === 1)      score += weights[i];
    else if (r.pos === 2) score += weights[i] * 0.65;
    else if (r.pos === 3) score += weights[i] * 0.35;
  });

  return Math.round(Math.min(score, 100));
}

// Recommend bet type based on odds + score
function betType(odds, score) {
  if (odds <= 2.5 && score >= 70)  return { label: 'WIN',       color: '#f5c842', desc: 'Strong favourite with good form — back to win.' };
  if (odds <= 4.0 && score >= 55)  return { label: 'EACH WAY',  color: '#30d158', desc: 'Win and place covered — good each way value.' };
  if (odds >= 8.0 && score >= 50)  return { label: 'PLACE',     color: '#64d2ff', desc: 'Value in the place market — bet to place.' };
  if (odds >= 6.0)                  return { label: 'TRIFECTA',  color: '#bf5af2', desc: 'Include in trifectas as a roughy.' };
  return                                   { label: 'EACH WAY',  color: '#30d158', desc: 'Each way covers both win and place.' };
}

function topPickPerRace(raceId) {
  const runners = fields[raceId] || [];
  if (!runners.length) return null;
  let best = null, bestScore = -1;
  runners.forEach(h => {
    const runs = formData[h.name] || [];
    const s = scoreHorse(h, runs);
    if (s > bestScore) { bestScore = s; best = { ...h, score: s }; }
  });
  return best;
}

function bestBetOfDay() {
  let best = null, bestScore = -1;
  races.forEach(r => {
    const pick = topPickPerRace(r.id);
    if (pick && pick.score > bestScore) {
      bestScore = pick.score;
      best = { ...pick, race: r };
    }
  });
  return best;
}

// ── Navigation ────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'odds') renderOdds();
    if (btn.dataset.tab === 'bets') renderBets();
  });
});

// ── Load ──────────────────────────────────────────────────────
async function loadAll() {
  try {
    const [r, f, fm] = await Promise.all([
      fetch('./data/races.json').then(x => x.json()),
      fetch('./data/fields.json').then(x => x.json()),
      fetch('./data/form.json').then(x => x.json()),
    ]);
    races = r; fields = f; formData = fm;

    // Load tips once — silently ignore if missing
    try { tipsData = await fetch('./data/tips.json').then(x => x.json()); } catch (_) {}

    // Try to load live odds — silently fall back to mock if missing
    try {
      const [lo, lm] = await Promise.all([
        fetch('./data/live-odds.json').then(x => x.json()),
        fetch('./data/odds-meta.json').then(x => x.json()),
      ]);
      liveOdds = lo;
      oddsMeta = lm;
      patchFieldsWithLiveOdds();
    } catch (_) {
      // No live odds yet — mock data remains
    }

    renderAll();
  } catch (e) {
    document.getElementById('races-list').textContent = 'Could not load data.';
    console.error(e);
  }
}

// Patch fields odds with live data from the-odds-api.com
// The API returns events with bookmaker odds; match by horse name (fuzzy)
function patchFieldsWithLiveOdds() {
  if (!liveOdds || !Array.isArray(liveOdds)) return;
  liveOdds.forEach(event => {
    // event.home_team / away_team or outcomes contain horse names
    const bookmaker = event.bookmakers && event.bookmakers.find(b => b.key === 'tab' || b.key === 'unibet' || b.key === 'sportsbet');
    if (!bookmaker) return;
    const market = bookmaker.markets && bookmaker.markets.find(m => m.key === 'h2h' || m.key === 'outrights');
    if (!market) return;
    market.outcomes.forEach(outcome => {
      const horseName = outcome.name;
      for (const raceId of Object.keys(fields)) {
        const runner = fields[raceId].find(h => h.name.toLowerCase() === horseName.toLowerCase());
        if (runner) {
          runner.odds = outcome.price;
          runner.live = true;
        }
      }
    });
  });
}

function renderAll() {
  renderBetRecord();
  renderRaces();
  renderOdds();
  renderBets();
}

// ── Countdown ─────────────────────────────────────────────────
function updateCountdown() {
  if (!races.length) return;
  const now = new Date();

  // All races are on Boxing Day 2026-12-26 NZDT (UTC+13)
  // Build race times in NZ local time by using a fixed date string
  let nextRace = null;
  for (const r of races) {
    // "2026-12-26T{time}:00+13:00" gives the exact NZ race time
    const raceTime = new Date(`2026-12-26T${r.time}:00+13:00`);
    if (raceTime > now) { nextRace = { race: r, time: raceTime }; break; }
  }

  const el = document.getElementById('countdown');
  const raceEl = document.getElementById('countdown-race');
  if (!nextRace) {
    el.textContent = 'Racing complete';
    raceEl.textContent = 'All races done for the day';
    return;
  }

  const diff = Math.max(0, nextRace.time - now);
  const days = Math.floor(diff / 86400000);
  const hh   = Math.floor((diff % 86400000) / 3600000);
  const mm   = Math.floor((diff % 3600000) / 60000);
  const ss   = Math.floor((diff % 60000) / 1000);

  if (days > 0) {
    el.textContent = `${days}d ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`;
  } else {
    el.textContent = `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`;
  }
  raceEl.textContent = `Race ${nextRace.race.id} · ${nextRace.race.time} NZDT`;
}
setInterval(updateCountdown, 1000);

// ── Bet Record ────────────────────────────────────────────────
// Each record: { raceId, horse, betType, odds, result: 'win'|'loss'|'pending' }
function loadBetRecord() {
  try { return JSON.parse(localStorage.getItem('ellerslie_bets') || '[]'); } catch { return []; }
}
function saveBetRecord(records) {
  localStorage.setItem('ellerslie_bets', JSON.stringify(records));
}

function renderBetRecord() {
  let records = loadBetRecord();

  // Auto-populate with today's picks if empty (all pending until race day)
  if (!records.length && races.length) {
    records = races.map(r => {
      const pick = topPickPerRace(r.id);
      if (!pick) return null;
      const bt = betType(pick.odds, pick.score);
      return { raceId: r.id, raceName: r.name, raceTime: r.time, horse: pick.name, betType: bt.label, odds: pick.odds, result: 'pending' };
    }).filter(Boolean);
    saveBetRecord(records);
  }

  const wins    = records.filter(r => r.result === 'win').length;
  const losses  = records.filter(r => r.result === 'loss').length;
  const pending = records.filter(r => r.result === 'pending').length;
  const strike  = (wins + losses) > 0 ? Math.round((wins / (wins + losses)) * 100) + '%' : '—';

  document.getElementById('stat-win-num').textContent     = wins;
  document.getElementById('stat-loss-num').textContent    = losses;
  document.getElementById('stat-pending-num').textContent = pending;
  document.getElementById('stat-strike-num').textContent  = strike;

  document.getElementById('bet-record-rows').innerHTML = records.map((rec, i) => `
    <div class="bet-record-row">
      <span class="bet-record-result res-${rec.result === 'pending' ? 'pend' : rec.result}">${rec.result.toUpperCase()}</span>
      <span style="flex:1;font-weight:600">${rec.horse}</span>
      <span style="color:var(--muted)">R${rec.raceId} · ${rec.betType} · $${rec.odds.toFixed(2)}</span>
      <span style="display:flex;gap:4px">
        <button onclick="markBet(${i},'win')"  style="background:#30d15822;color:#30d158;border:none;border-radius:4px;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer">W</button>
        <button onclick="markBet(${i},'loss')" style="background:#ff453a22;color:#ff453a;border:none;border-radius:4px;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer">L</button>
      </span>
    </div>
  `).join('');
}

function markBet(index, result) {
  const records = loadBetRecord();
  if (records[index]) { records[index].result = result; saveBetRecord(records); renderBetRecord(); }
}



// ── Races ─────────────────────────────────────────────────────
function renderRaces() {
  const el = document.getElementById('races-list');
  const now = new Date();
  let nextMarked = false;

  el.innerHTML = races.map(r => {
    const raceTime = new Date(`2026-12-26T${r.time}:00+13:00`);
    const isNext = !nextMarked && raceTime > now;
    if (isNext) nextMarked = true;

    return `
      <div class="race-card${isNext ? ' race-card--next' : ''}">
        <div class="race-card-header" onclick="toggleCard(this)">
          <div class="race-num">R${r.id}</div>
          <div class="race-info">
            <div class="race-name">${r.name}${isNext ? '<span class="race-next-badge">NEXT</span>' : ''}</div>
            <div class="race-sub">${r.distance} · ${r.track} <span class="badge">${r.class}</span></div>
          </div>
          <div class="race-time">${r.time}</div>
          <span class="chevron">▾</span>
        </div>
        <div class="collapsible-body">
          ${renderRunnerRows(r.id, true)}
        </div>
      </div>`;
  }).join('');
}

// ── Fields ────────────────────────────────────────────────────
function renderFields() {
  const el = document.getElementById('fields-list');
  el.innerHTML = races.map(r => `
    <div class="race-card">
      <div class="race-card-header" onclick="toggleCard(this)">
        <div class="race-num">R${r.id}</div>
        <div class="race-info">
          <div class="race-name">${r.name}</div>
          <div class="race-sub">${r.time} · ${r.distance} · ${(fields[r.id]||[]).length} runners</div>
        </div>
        <span class="chevron">▾</span>
      </div>
      <div class="collapsible-body">
        ${renderRunnerRows(r.id, false)}
      </div>
    </div>`).join('');
}

function renderRunnerRows(raceId, compact) {
  const runners = fields[raceId] || [];
  if (!runners.length) return '<p style="padding:12px;color:var(--muted);font-size:13px">No runners loaded.</p>';

  const sortedRunners = [...runners].sort((a, b) => a.odds - b.odds);
  const favNo = sortedRunners[0].no;

  // Score all runners
  const scored = runners.map(h => ({
    ...h,
    score: scoreHorse(h, formData[h.name] || []),
    bt: betType(h.odds, scoreHorse(h, formData[h.name] || []))
  }));
  const topPickNo = scored.reduce((a, b) => b.score > a.score ? b : a).no;

  const rows = scored.map(h => {
    const isFav = h.no === favNo;
    const isPick = h.no === topPickNo;
    const scoreWidth = h.score;

    return `
      <tr>
        <td class="r-num">${h.no}</td>
        <td>
          <div class="r-name">
            ${h.name}
            ${isFav ? '<span class="fav-badge">FAV</span>' : ''}
            ${isPick && !isFav ? '<span class="pick-badge">PICK</span>' : ''}
            <button class="horse-info-btn" onclick="openHorseModal('${h.name.replace(/'/g,"\\'")}',${raceId})">ℹ︎</button>
          </div>
          <div class="r-detail">B${h.barrier} · ${h.jockey} · ${h.trainer}</div>
          ${!compact ? `
          <div class="rating-wrap">
            <div class="rating-bar"><div class="rating-fill" style="width:${scoreWidth}%"></div></div>
            <span class="rating-score">${h.score}</span>
          </div>
          <div style="margin-top:3px">
            <span style="font-size:10px;font-weight:700;color:${h.bt.color};background:${h.bt.color}18;padding:2px 6px;border-radius:4px">${h.bt.label}</span>
          </div>` : ''}
        </td>
        <td class="r-odds">
          <span class="odds-win">$${h.odds.toFixed(2)}</span>
          <span class="odds-pl">Pl $${h.place_odds.toFixed(2)}</span>
        </td>
      </tr>`;
  }).join('');

  return `
    <table class="runner-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Horse</th>
          <th style="text-align:right">Win / Pl</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ── Odds ──────────────────────────────────────────────────────
function renderOdds() {
  const el = document.getElementById('odds-list');
  const now = new Date();

  // Status bar: live or mock, with last-updated time
  let statusHtml;
  if (oddsMeta && oddsMeta.updated) {
    const updated = new Date(oddsMeta.updated);
    const mins = Math.round((now - updated) / 60000);
    statusHtml = `<span style="color:#30d158;font-weight:700">● LIVE</span> &nbsp;Updated ${mins < 1 ? 'just now' : mins + 'm ago'} · ${oddsMeta.source}`;
  } else if (oddsMeta && !oddsMeta.updated) {
    statusHtml = `<span style="color:#ff9f0a;font-weight:700">● PENDING</span> &nbsp;Race day data loads 26 Dec — mock odds shown`;
  } else {
    statusHtml = `<span style="color:#ff9f0a;font-weight:700">● MOCK</span> &nbsp;Demo data — real odds load on race day`;
  }
  document.getElementById('odds-time').innerHTML = statusHtml;

  el.innerHTML = races.map(r => {
    const runners = (fields[r.id] || []).map(h => {
      const fluctuation = (Math.random() * 0.3 - 0.15);
      const liveOdds = Math.max(1.01, h.odds + fluctuation);
      const livePlace = Math.max(1.01, h.place_odds + fluctuation * 0.3);
      const isFav = h.no === [...(fields[r.id]||[])].sort((a,b) => a.odds-b.odds)[0].no;
      const score = scoreHorse(h, formData[h.name] || []);
      const bt = betType(liveOdds, score);
      return { ...h, liveOdds, livePlace, isFav, bt, score };
    });

    const rows = runners.sort((a,b) => a.liveOdds - b.liveOdds).map(h => `
      <tr>
        <td class="r-num">${h.no}</td>
        <td>
          <div class="r-name">${h.name}${h.isFav ? '<span class="fav-badge">FAV</span>' : ''}</div>
          <span style="font-size:10px;font-weight:700;color:${h.bt.color};background:${h.bt.color}18;padding:2px 6px;border-radius:4px;display:inline-block;margin-top:3px">${h.bt.label}</span>
        </td>
        <td class="r-odds">
          <span class="odds-win">$${h.liveOdds.toFixed(2)}</span>
          <span class="odds-pl">Pl $${h.livePlace.toFixed(2)}</span>
        </td>
      </tr>`).join('');

    return `
      <div class="race-card">
        <div class="race-card-header" onclick="toggleCard(this)">
          <div class="race-num">R${r.id}</div>
          <div class="race-info">
            <div class="race-name">${r.name}</div>
            <div class="race-sub">${r.time} · ${r.distance}</div>
          </div>
          <span class="chevron">▾</span>
        </div>
        <div class="collapsible-body">
          <table class="runner-table">
            <thead><tr><th>#</th><th>Horse / Bet Type</th><th style="text-align:right">Win / Pl</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  }).join('');
}

// ── Form ──────────────────────────────────────────────────────
function renderFormSelect() {
  const picker = document.getElementById('horse-picker');
  const allHorses = Object.keys(formData).sort();
  allHorses.forEach(h => {
    const opt = document.createElement('option');
    opt.value = h; opt.textContent = h;
    picker.appendChild(opt);
  });
}

function renderHorseForm(horse) {
  const el = document.getElementById('form-output');
  if (!horse) { el.innerHTML = ''; return; }
  const runs = formData[horse] || [];
  if (!runs.length) { el.innerHTML = '<p class="loading-state">No form on record.</p>'; return; }

  const rows = runs.map(r => {
    const cls = r.pos === 1 ? 'p1' : r.pos === 2 ? 'p2' : r.pos === 3 ? 'p3' : 'p4';
    return `
      <div class="form-run">
        <div class="form-pos-pill ${cls}">${r.pos}</div>
        <div class="form-info">
          <div class="form-track">${r.track} · ${r.dist}</div>
          <div class="form-sub">${r.date} · ${r.jockey}</div>
        </div>
        <div class="form-margin">${r.margin}</div>
      </div>`;
  }).join('');

  // Find this horse in fields to show score + bet type
  let horseData = null;
  for (const rid of Object.keys(fields)) {
    const found = fields[rid].find(h => h.name === horse);
    if (found) { horseData = found; break; }
  }

  const scoreHtml = horseData ? (() => {
    const s = scoreHorse(horseData, runs);
    const bt = betType(horseData.odds, s);
    return `
      <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border)">
        <div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;letter-spacing:0.8px;text-transform:uppercase">Form Score</div>
          <div style="font-size:22px;font-weight:800;color:var(--gold)">${s}<span style="font-size:13px;color:var(--muted)">/100</span></div>
        </div>
        <div>
          <div style="font-size:10px;color:var(--muted);font-weight:700;letter-spacing:0.8px;text-transform:uppercase">Suggested Bet</div>
          <div style="margin-top:3px">
            <span style="font-size:13px;font-weight:800;color:${bt.color};background:${bt.color}18;padding:3px 10px;border-radius:6px">${bt.label}</span>
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px">${bt.desc}</div>
        </div>
      </div>`;
  })() : '';

  el.innerHTML = `
    <div class="race-card">
      <div class="race-card-header" style="cursor:default">
        <div class="race-info">
          <div class="race-name">${horse}</div>
          <div class="race-sub">Last ${runs.length} starts</div>
        </div>
      </div>
      <div class="collapsible-body open">
        ${scoreHtml}
        ${rows}
      </div>
    </div>`;
}

// ── Bets Tab ──────────────────────────────────────────────────
// For each race pick top 3 horses by score, show WIN / PLACE / TRIFECTA cards
function renderBets() {
  const el = document.getElementById('bets-list');
  if (!races.length) { el.innerHTML = '<p class="loading-state">Loading…</p>'; return; }

  el.innerHTML = races.map(r => {
    const runners = fields[r.id] || [];
    if (!runners.length) return '';

    // Score all runners and sort best first
    const scored = runners
      .map(h => ({ ...h, score: scoreHorse(h, formData[h.name] || []) }))
      .sort((a, b) => b.score - a.score);

    const top3 = scored.slice(0, 3);
    if (!top3.length) return '';

    // WIN recommendation: highest score
    const winPick = top3[0];
    // PLACE recommendation: best value (high score + longer odds = overlay)
    const placePick = [...top3].sort((a,b) => (b.score * b.odds) - (a.score * a.odds))[0];
    // TRIFECTA: top 3 by score
    const trifectaHorses = top3.map(h => `${h.no}. ${h.name}`).join(' → ');

    const betCard = (type, color, icon, horse, reason, extraHtml) => `
      <div style="background:var(--card2);border:1px solid ${color}33;border-radius:10px;padding:12px 14px;margin-bottom:8px">
        <div style="font-size:9px;font-weight:800;letter-spacing:1.2px;color:${color};margin-bottom:4px">${icon} ${type}</div>
        <div style="font-size:15px;font-weight:800;color:#fff">${horse}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:2px">${reason}</div>
        ${extraHtml || ''}
      </div>`;

    const winCard = betCard(
      'WIN', '#f5c842', '🥇',
      `${winPick.no}. ${winPick.name}`,
      `Score ${winPick.score}/100 · $${winPick.odds.toFixed(2)} win · B${winPick.barrier} · ${winPick.jockey}`,
      `<div style="margin-top:8px;font-size:11px;color:var(--muted)">Back this horse to win outright.</div>`
    );

    const placeCard = betCard(
      'PLACE', '#30d158', '🎯',
      `${placePick.no}. ${placePick.name}`,
      `Score ${placePick.score}/100 · $${placePick.place_odds.toFixed(2)} place · B${placePick.barrier} · ${placePick.jockey}`,
      `<div style="margin-top:8px;font-size:11px;color:var(--muted)">Finish 1st, 2nd or 3rd — lower risk.</div>`
    );

    const trifectaCard = `
      <div style="background:var(--card2);border:1px solid #bf5af233;border-radius:10px;padding:12px 14px;margin-bottom:8px">
        <div style="font-size:9px;font-weight:800;letter-spacing:1.2px;color:#bf5af2;margin-bottom:4px">🔀 TRIFECTA BOX</div>
        <div style="font-size:13px;font-weight:700;color:#fff">${top3.map(h => `${h.no}. ${h.name}`).join(', ')}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px">Box these 3 horses in any order for 1st, 2nd, 3rd.</div>
        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
          ${top3.map(h => `<span style="font-size:10px;font-weight:700;background:rgba(191,90,242,0.1);color:#bf5af2;padding:3px 8px;border-radius:5px">#${h.no} $${h.odds.toFixed(2)}</span>`).join('')}
        </div>
      </div>`;

    return `
      <div class="race-card">
        <div class="race-card-header" onclick="toggleCard(this)">
          <div class="race-num">R${r.id}</div>
          <div class="race-info">
            <div class="race-name">${r.name}</div>
            <div class="race-sub">${r.time} · ${r.distance}</div>
          </div>
          <span class="chevron">▾</span>
        </div>
        <div class="collapsible-body" style="padding:10px 12px">
          ${winCard}
          ${placeCard}
          ${trifectaCard}
          ${(() => {
            const tip = tipsData.find(t => t.race === r.id);
            if (!tip) return '';
            return `<div style="background:rgba(255,255,255,0.03);border:1px solid var(--border);border-radius:10px;padding:11px 13px;margin-top:4px">
              <div style="font-size:9px;font-weight:800;letter-spacing:1.2px;color:var(--muted);margin-bottom:5px">💬 TIP · ${tip.source}</div>
              <div style="font-size:13px;color:var(--text);line-height:1.5">${tip.tip}</div>
            </div>`;
          })()}
        </div>
      </div>`;
  }).join('');
}


function renderNews() {
  const items = [
    { tag: 'TIP', title: 'Verry Elleegant dominant in final trial', body: 'The champion mare worked brilliantly over 1400m. Trainer Pete Clouston confident of a big Boxing Day run. Suggested bet: WIN.', link: 'https://www.tab.co.nz/racing' },
    { tag: 'MARKET', title: 'Sacred Elixir firming — now $2.20', body: 'Strong market support after a stunning Te Rapa trial win. Bosson retains the ride for the Group 3. Each way value at current odds.', link: 'https://www.loveracing.nz' },
    { tag: 'PREVIEW', title: 'Boxing Day tips: full race analysis', body: 'Eight races on the card. Race 5 is the highlight — the Ellerslie Classic 2400m. Watch Ethereal Star fresh from an Australian prep.', link: 'https://www.loveracing.nz' },
    { tag: 'ALERT', title: 'Scratching deadline: 9am Boxing Day', body: 'Trainers can scratch until 9am. Check TAB NZ for any late changes to the fields before placing bets.', link: 'https://www.tab.co.nz/racing' },
  ];

  document.getElementById('news-list').innerHTML = items.map(i => `
    <div class="news-item">
      <div class="news-tag">${i.tag}</div>
      <div class="news-title">${i.title}</div>
      <div class="news-body">${i.body}</div>
      <a class="news-link" href="${i.link}" target="_blank" rel="noopener noreferrer">Read more →</a>
    </div>`).join('');
}

// ── Horse Modal ───────────────────────────────────────────────
function openHorseModal(horseName, raceId) {
  const raceRunners = fields[raceId] || [];
  const h = raceRunners.find(r => r.name === horseName);
  if (!h) return;

  const runs = formData[h.name] || [];
  const score = scoreHorse(h, runs);
  const bt = betType(h.odds, score);

  const formRows = runs.length
    ? runs.map(r => {
        const cls = r.pos === 1 ? 'pos-1' : r.pos === 2 ? 'pos-2' : r.pos === 3 ? 'pos-3' : 'pos-other';
        return `<div class="modal-row">
          <span class="modal-row-label">${r.date} · ${r.track} ${r.dist}</span>
          <span class="modal-row-value"><span class="form-pos-pill ${cls === 'pos-1' ? 'p1' : cls === 'pos-2' ? 'p2' : cls === 'pos-3' ? 'p3' : 'p4'}" style="display:inline-flex;width:20px;height:20px;border-radius:5px;align-items:center;justify-content:center;font-size:11px;font-weight:800">${r.pos}</span> ${r.margin}</span>
        </div>`;
      }).join('')
    : '<div style="font-size:13px;color:var(--muted);padding:6px 0">No form on record.</div>';

  document.getElementById('modal-content').innerHTML = `
    <div class="modal-horse-name">${h.name}</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:4px">Race ${raceId} · Barrier ${h.barrier}</div>
    <div style="margin-top:4px">
      <span style="font-size:12px;font-weight:800;color:${bt.color};background:${bt.color}18;padding:3px 10px;border-radius:6px">${bt.label}</span>
      <span style="font-size:12px;color:var(--gold);font-weight:700;margin-left:8px">Score ${score}/100</span>
    </div>

    <div class="modal-section-label">Horse Info</div>
    <div class="modal-row"><span class="modal-row-label">Trainer</span><span class="modal-row-value">${h.trainer}</span></div>
    <div class="modal-row"><span class="modal-row-label">Jockey</span><span class="modal-row-value">${h.jockey}</span></div>
    <div class="modal-row"><span class="modal-row-label">Weight</span><span class="modal-row-value">${h.weight} kg</span></div>
    <div class="modal-row"><span class="modal-row-label">Barrier</span><span class="modal-row-value">${h.barrier}</span></div>
    <div class="modal-row"><span class="modal-row-label">Win Odds</span><span class="modal-row-value">$${h.odds.toFixed(2)}</span></div>
    <div class="modal-row"><span class="modal-row-label">Place Odds</span><span class="modal-row-value">$${h.place_odds.toFixed(2)}</span></div>

    <div class="modal-section-label">Owner / Connections</div>
    <div class="modal-row"><span class="modal-row-label">Owner</span><span class="modal-row-value">NZ Thoroughbreds Ltd</span></div>
    <div class="modal-row"><span class="modal-row-label">Colours</span><span class="modal-row-value">—</span></div>

    <div class="modal-section-label">Past Performance</div>
    ${formRows}
  `;
  document.getElementById('horse-modal').classList.add('open');
}

function closeHorseModal() {
  document.getElementById('horse-modal').classList.remove('open');
}

function closeModal(event) {
  if (event.target === document.getElementById('horse-modal')) closeHorseModal();
}


function toggleCard(header) {
  const body = header.nextElementSibling;
  const chev = header.querySelector('.chevron');
  if (!body) return;
  body.classList.toggle('open');
  if (chev) chev.classList.toggle('open');
}

// ── Init ──────────────────────────────────────────────────────
loadAll();
