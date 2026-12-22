// Ellerslie Boxing Day Races — app.js

const BASE = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? '.'
  : '.';

let races = [];
let fields = {};
let form = {};
let oddsLastUpdated = null;

// ── Navigation ────────────────────────────────────────────────
document.querySelectorAll('nav button').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(tab).classList.add('active');
    if (tab === 'odds') renderOdds();
    if (tab === 'form') renderFormSelect();
  });
});

// ── Load data ─────────────────────────────────────────────────
async function loadAll() {
  try {
    const [r, f, fm] = await Promise.all([
      fetch(`${BASE}/data/races.json`).then(x => x.json()),
      fetch(`${BASE}/data/fields.json`).then(x => x.json()),
      fetch(`${BASE}/data/form.json`).then(x => x.json()),
    ]);
    races = r;
    fields = f;
    form = fm;
    renderSchedule();
    renderFields();
  } catch (e) {
    document.getElementById('schedule').innerHTML = '<p class="loading">Could not load data.</p>';
    console.error(e);
  }
}

// ── Schedule ──────────────────────────────────────────────────
function renderSchedule() {
  const el = document.getElementById('schedule');
  el.innerHTML = races.map(r => `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">R${r.id} · ${r.name}</div>
          <div class="card-meta">${r.track} · ${r.distance} <span class="card-badge">${r.class}</span></div>
        </div>
        <div class="card-time">${r.time}</div>
      </div>
    </div>
  `).join('');
}

// ── Fields ────────────────────────────────────────────────────
function renderFields() {
  const el = document.getElementById('fields');
  el.innerHTML = races.map(r => {
    const runners = fields[r.id] || [];
    const rows = runners.map(h => `
      <tr>
        <td class="runner-no">${h.no}</td>
        <td>
          <div class="runner-name">${h.name}</div>
          <div class="runner-detail">${h.jockey} · ${h.trainer} · ${h.weight}kg · B${h.barrier}</div>
        </td>
        <td class="odds-win">$${h.odds.toFixed(2)}<br><span class="odds-place">$${h.place_odds.toFixed(2)}</span></td>
      </tr>
    `).join('');
    return `
      <div class="card">
        <div class="card-header" onclick="toggleCard(this)">
          <div>
            <div class="card-title">R${r.id} · ${r.name}</div>
            <div class="card-meta">${r.time} · ${r.distance} · ${runners.length} runners</div>
          </div>
          <span class="chevron">▼</span>
        </div>
        <div class="card-body">
          <table class="runner-table">
            <thead><tr><th>#</th><th>Horse / Jockey / Trainer</th><th style="text-align:right">Win / Pl</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');
}

// ── Odds ──────────────────────────────────────────────────────
function renderOdds() {
  const el = document.getElementById('odds');
  oddsLastUpdated = new Date();
  const timeStr = oddsLastUpdated.toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' });

  const cards = races.map(r => {
    const runners = fields[r.id] || [];
    // Simulate small fluctuation for demo
    const rows = runners.map(h => {
      const fluctuation = (Math.random() * 0.4 - 0.2);
      const odds = Math.max(1.01, h.odds + fluctuation);
      return `
        <tr>
          <td class="runner-no">${h.no}</td>
          <td class="runner-name">${h.name}</td>
          <td class="odds-win">$${odds.toFixed(2)}</td>
        </tr>
      `;
    }).join('');
    return `
      <div class="card">
        <div class="card-header" onclick="toggleCard(this)">
          <div>
            <div class="card-title">R${r.id} · ${r.name}</div>
            <div class="card-meta">${r.time} · ${r.distance}</div>
          </div>
          <span class="chevron">▼</span>
        </div>
        <div class="card-body">
          <table class="runner-table">
            <thead><tr><th>#</th><th>Horse</th><th style="text-align:right">Win</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="refresh-bar">
      <span>Updated ${timeStr}</span>
      <button class="refresh-btn" onclick="renderOdds()">↻ Refresh</button>
    </div>
    ${cards}
  `;
}

// ── Form / Past Performance ───────────────────────────────────
function renderFormSelect() {
  const el = document.getElementById('form');
  const allHorses = Object.keys(form).sort();
  if (!allHorses.length) {
    el.innerHTML = '<p class="loading">No form data available.</p>';
    return;
  }
  const options = allHorses.map(h => `<option value="${h}">${h}</option>`).join('');
  el.innerHTML = `
    <div class="horse-select-wrap">
      <select id="horse-picker" onchange="renderHorseForm(this.value)">
        <option value="">— Select a horse —</option>
        ${options}
      </select>
    </div>
    <div id="horse-form-output"></div>
  `;
}

function renderHorseForm(horse) {
  const el = document.getElementById('horse-form-output');
  if (!horse) { el.innerHTML = ''; return; }
  const runs = form[horse] || [];
  if (!runs.length) { el.innerHTML = '<p class="loading">No form on record.</p>'; return; }

  const rows = runs.map(r => {
    const posClass = r.pos === 1 ? 'pos-1' : r.pos === 2 ? 'pos-2' : r.pos === 3 ? 'pos-3' : 'pos-other';
    return `
      <div class="form-row">
        <span class="form-pos ${posClass}">${r.pos}</span>
        <div class="form-info">
          <div class="form-track">${r.track} · ${r.dist}</div>
          <div class="form-date">${r.date} · ${r.jockey}</div>
        </div>
        <span class="form-margin">${r.margin}</span>
      </div>
    `;
  }).join('');

  el.innerHTML = `
    <div class="card">
      <div class="card-header" style="cursor:default">
        <div>
          <div class="card-title">${horse}</div>
          <div class="card-meta">Last ${runs.length} starts</div>
        </div>
      </div>
      <div class="card-body open">${rows}</div>
    </div>
  `;
}

// ── News ──────────────────────────────────────────────────────
function renderNews() {
  const items = [
    {
      title: "Verry Elleegant dominant in final Ellerslie trial",
      body: "The champion mare worked brilliantly over 1400m this week, with trainer Peter Clouston confident of a big run on Boxing Day.",
      link: "https://www.tab.co.nz/racing"
    },
    {
      title: "Sacred Elixir firming favourite for the Group 3",
      body: "Market support has pushed Sacred Elixir into $2.20 after a stunning trial win at Te Rapa. Bosson retains the ride.",
      link: "https://www.loveracing.nz"
    },
    {
      title: "Ellerslie Boxing Day preview: Tips and analysis",
      body: "Eight races on the card. The highlight is Race 5 — the Ellerslie Classic over 2400m. Watch for Ethereal Star fresh from an Australian prep.",
      link: "https://www.loveracing.nz"
    },
    {
      title: "Scratching alert: check TAB for late changes",
      body: "Trainers have until 9am Boxing Day to scratch. Check the official TAB site for any late changes to the fields.",
      link: "https://www.tab.co.nz/racing"
    }
  ];

  document.getElementById('news').innerHTML = items.map(i => `
    <div class="news-card">
      <h3>${i.title}</h3>
      <p>${i.body}</p>
      <a href="${i.link}" target="_blank" rel="noopener">Read more →</a>
    </div>
  `).join('');
}

// ── Helpers ───────────────────────────────────────────────────
function toggleCard(header) {
  const body = header.nextElementSibling;
  const chevron = header.querySelector('.chevron');
  body.classList.toggle('open');
  chevron.classList.toggle('open');
}

// ── Init ──────────────────────────────────────────────────────
loadAll();
renderNews();
