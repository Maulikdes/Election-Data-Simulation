const socket = io();

const fmtPct = v => (v * 100).toFixed(1) + '%';
const fmtNum = v => v.toLocaleString();

let trendChart = null;

socket.on('connect', () => {
  const s = document.getElementById('status');
  s.textContent = 'LIVE';
  s.classList.add('live');
});
socket.on('disconnect', () => {
  const s = document.getElementById('status');
  s.textContent = 'Disconnected';
  s.classList.remove('live');
});
socket.on('insights', render);

function render(data) {
  renderHero(data);
  renderBars(data);
  renderTrend(data);
  renderRegional(data);
  renderDemographics(data);
  renderElapsed(data);
}

function renderHero(data) {
  const { overall, turnout } = data;
  if (overall.leader) {
    const name = document.getElementById('leader-name');
    name.textContent = overall.leader.name;
    name.style.color = overall.leader.color;
    document.getElementById('leader-party').textContent = overall.leader.party;
    document.getElementById('leader-margin').textContent =
      `${fmtPct(overall.leader.share)} · margin ${fmtPct(overall.margin)}`;
  }
  document.getElementById('reporting-pct').textContent = fmtPct(turnout.reportingPct);
  document.getElementById('reporting-detail').textContent =
    `${turnout.precinctsFullyReported}/${turnout.precinctsTotal} precincts fully reported`;
  document.getElementById('turnout-pct').textContent = fmtPct(turnout.turnoutPct);
  document.getElementById('turnout-detail').textContent =
    `${fmtNum(turnout.cast)} of ${fmtNum(turnout.registered)} registered`;
  document.getElementById('total-votes').textContent = fmtNum(overall.totalVotes);
}

function renderBars(data) {
  const container = document.getElementById('bars');
  container.innerHTML = '';
  for (const row of data.overall.rows) {
    const el = document.createElement('div');
    el.className = 'bar-row';
    el.innerHTML = `
      <div class="bar-name"><span class="color-dot" style="background:${row.color}"></span>${row.name} <span style="color:var(--muted);font-weight:400;font-size:12px;">${row.party}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${(row.share * 100).toFixed(1)}%;background:${row.color}"></div></div>
      <div class="bar-value">${fmtPct(row.share)} · ${fmtNum(row.votes)}</div>
    `;
    container.appendChild(el);
  }
}

function renderTrend(data) {
  const points = data.trends[0]?.points || [];
  const labels = points.map(p => (p.t / 1000).toFixed(0) + 's');
  const datasets = data.trends.map(s => ({
    label: s.name,
    data: s.points.map(p => p.share * 100),
    borderColor: s.color,
    backgroundColor: s.color + '22',
    tension: 0.25,
    pointRadius: 0,
    borderWidth: 2,
  }));
  if (!trendChart) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    trendChart = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: '#9aa6bb', maxTicksLimit: 8 }, grid: { color: '#243352' } },
          y: { ticks: { color: '#9aa6bb', callback: v => v + '%' }, grid: { color: '#243352' }, min: 0, max: 65 },
        },
        plugins: { legend: { labels: { color: '#e6ecf3' } } },
      },
    });
  } else {
    trendChart.data.labels = labels;
    trendChart.data.datasets.forEach((ds, i) => { ds.data = datasets[i].data; });
    trendChart.update('none');
  }
}

function renderRegional(data) {
  const tbody = document.querySelector('#regional-table tbody');
  tbody.innerHTML = '';
  for (const r of data.regional) {
    const margin = r.rows[1] ? r.leader.share - r.rows[1].share : 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.name}</td>
      <td class="leader-cell"><span class="color-dot" style="background:${r.leader.color}"></span>${r.leader.name}</td>
      <td>${fmtPct(margin)}</td>
      <td>${fmtPct(r.reportingPct)}</td>
      <td>${fmtPct(r.turnoutPct)}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderDemographics(data) {
  const container = document.getElementById('demographics');
  container.innerHTML = '';
  for (const d of data.demographics) {
    const ordered = data.candidates.map(c => d.rows.find(r => r.id === c.id));
    const stack = ordered.map(r =>
      `<div style="width:${(r.share * 100).toFixed(1)}%;background:${r.color}" title="${r.name} ${fmtPct(r.share)}"></div>`
    ).join('');
    const legend = ordered.map(r =>
      `<span><span class="color-dot" style="background:${r.color}"></span>${r.name.split(' ')[0]} ${fmtPct(r.share)}</span>`
    ).join('');
    const el = document.createElement('div');
    el.className = 'demo-group';
    el.innerHTML = `
      <div class="demo-title"><strong>${d.demo}</strong><span>${fmtNum(d.votes)} votes</span></div>
      <div class="demo-stack">${stack}</div>
      <div class="demo-legend">${legend}</div>
    `;
    container.appendChild(el);
  }
}

function renderElapsed(data) {
  const s = Math.floor(data.elapsedMs / 1000);
  const m = Math.floor(s / 60);
  document.getElementById('elapsed').textContent = `${m}m ${s % 60}s elapsed`;
}
