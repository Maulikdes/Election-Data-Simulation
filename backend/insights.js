function overall(state) {
  const totals = Object.fromEntries(state.candidates.map(c => [c.id, 0]));
  let totalVotes = 0;
  for (const pid in state.votesByPrecinct) {
    for (const cid in state.votesByPrecinct[pid]) {
      totals[cid] += state.votesByPrecinct[pid][cid];
      totalVotes += state.votesByPrecinct[pid][cid];
    }
  }
  const rows = state.candidates.map(c => ({
    id: c.id, name: c.name, party: c.party, color: c.color,
    votes: totals[c.id],
    share: totalVotes ? totals[c.id] / totalVotes : 0,
  })).sort((a, b) => b.votes - a.votes);
  const leader = rows[0];
  const runnerUp = rows[1];
  return {
    totalVotes,
    rows,
    leader,
    margin: leader && runnerUp ? leader.share - runnerUp.share : 0,
  };
}

function turnout(state) {
  let registered = 0;
  let cast = 0;
  let reportedSum = 0;
  let fullyReported = 0;
  for (const p of state.precincts) {
    registered += p.registered;
    cast += state.ballotsByPrecinct[p.id];
    reportedSum += state.reportedByPrecinct[p.id];
    if (state.reportedByPrecinct[p.id] >= 1) fullyReported++;
  }
  return {
    registered,
    cast,
    turnoutPct: registered ? cast / registered : 0,
    reportingPct: reportedSum / state.precincts.length,
    precinctsTotal: state.precincts.length,
    precinctsFullyReported: fullyReported,
  };
}

function trends(state) {
  const h = state.history;
  const step = Math.max(1, Math.ceil(h.length / 120));
  const series = state.candidates.map(c => ({
    id: c.id, name: c.name, color: c.color, points: [],
  }));
  for (let i = 0; i < h.length; i += step) {
    const point = h[i];
    state.candidates.forEach((c, idx) => {
      series[idx].points.push({
        t: point.t,
        share: point.shares[idx],
        reportingPct: point.reportingPct,
      });
    });
  }
  return series;
}

function regional(state) {
  return state.regions.map(region => {
    const precincts = state.precincts.filter(p => p.regionId === region.id);
    const totals = Object.fromEntries(state.candidates.map(c => [c.id, 0]));
    let votes = 0;
    let registered = 0;
    let cast = 0;
    let reportedSum = 0;
    for (const p of precincts) {
      registered += p.registered;
      cast += state.ballotsByPrecinct[p.id];
      reportedSum += state.reportedByPrecinct[p.id];
      for (const cid in state.votesByPrecinct[p.id]) {
        totals[cid] += state.votesByPrecinct[p.id][cid];
        votes += state.votesByPrecinct[p.id][cid];
      }
    }
    const rows = state.candidates.map(c => ({
      id: c.id, name: c.name, color: c.color,
      votes: totals[c.id],
      share: votes ? totals[c.id] / votes : 0,
    })).sort((a, b) => b.votes - a.votes);
    return {
      id: region.id,
      name: region.name,
      votes,
      registered,
      cast,
      reportingPct: reportedSum / precincts.length,
      turnoutPct: registered ? cast / registered : 0,
      leader: rows[0],
      rows,
    };
  });
}

function demographics(state) {
  return state.demographics.map(demo => {
    const totals = state.votesByDemo[demo];
    let votes = 0;
    for (const cid in totals) votes += totals[cid];
    const rows = state.candidates.map(c => ({
      id: c.id, name: c.name, color: c.color,
      votes: totals[c.id],
      share: votes ? totals[c.id] / votes : 0,
    })).sort((a, b) => b.votes - a.votes);
    return { demo, votes, leader: rows[0], rows };
  });
}

function bundle(sim) {
  const state = sim.state();
  return {
    candidates: state.candidates,
    overall: overall(state),
    turnout: turnout(state),
    trends: trends(state),
    regional: regional(state),
    demographics: demographics(state),
    elapsedMs: Date.now() - state.startedAt,
  };
}

module.exports = { bundle, overall, turnout, trends, regional, demographics };
