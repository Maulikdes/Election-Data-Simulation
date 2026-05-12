const CANDIDATES = [
  { id: 'A', name: 'Alex Rivera',  party: 'Progressive',  color: '#2563eb' },
  { id: 'B', name: 'Brooke Chen',  party: 'Conservative', color: '#dc2626' },
  { id: 'C', name: 'Casey Morgan', party: 'Centrist',     color: '#16a34a' },
  { id: 'D', name: 'Dana Patel',   party: 'Independent',  color: '#ca8a04' },
];

const DEMOGRAPHICS = ['Urban', 'Suburban', 'Rural'];

const REGIONS = [
  { id: 'north',   name: 'North',   lean: [0.42, 0.28, 0.18, 0.12], demoMix: { Urban: 0.55, Suburban: 0.30, Rural: 0.15 } },
  { id: 'south',   name: 'South',   lean: [0.20, 0.55, 0.15, 0.10], demoMix: { Urban: 0.20, Suburban: 0.35, Rural: 0.45 } },
  { id: 'east',    name: 'East',    lean: [0.35, 0.30, 0.25, 0.10], demoMix: { Urban: 0.40, Suburban: 0.45, Rural: 0.15 } },
  { id: 'west',    name: 'West',    lean: [0.45, 0.22, 0.22, 0.11], demoMix: { Urban: 0.50, Suburban: 0.35, Rural: 0.15 } },
  { id: 'central', name: 'Central', lean: [0.30, 0.35, 0.20, 0.15], demoMix: { Urban: 0.30, Suburban: 0.40, Rural: 0.30 } },
];

// How each demographic skews candidate preference (multiplier per candidate).
const DEMO_SKEW = {
  Urban:    [1.4, 0.6, 1.1, 1.0],
  Suburban: [1.0, 1.0, 1.2, 1.0],
  Rural:    [0.5, 1.6, 0.7, 1.1],
};

const PRECINCTS_PER_REGION = 20;

function weightedPick(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

function pickDemo(mix) {
  const entries = Object.entries(mix);
  const idx = weightedPick(entries.map(([, w]) => w));
  return entries[idx][0];
}

function buildPrecincts() {
  const precincts = [];
  for (const region of REGIONS) {
    for (let i = 0; i < PRECINCTS_PER_REGION; i++) {
      precincts.push({
        id: `${region.id}-${i + 1}`,
        regionId: region.id,
        registered: 1000 + Math.floor(Math.random() * 4000),
        // Per-precinct noise so neighbors aren't identical clones of the region lean.
        leanNoise: region.lean.map(() => (Math.random() - 0.5) * 0.06),
      });
    }
  }
  return precincts;
}

class ElectionSimulation {
  constructor() {
    this.candidates = CANDIDATES;
    this.regions = REGIONS;
    this.demographics = DEMOGRAPHICS;
    this.precincts = buildPrecincts();
    this.startedAt = Date.now();

    this.votesByPrecinct = {};
    this.ballotsByPrecinct = {};
    this.reportedByPrecinct = {};
    this.votesByDemo = {};

    for (const p of this.precincts) {
      this.votesByPrecinct[p.id] = Object.fromEntries(CANDIDATES.map(c => [c.id, 0]));
      this.ballotsByPrecinct[p.id] = 0;
      this.reportedByPrecinct[p.id] = 0;
    }
    for (const d of DEMOGRAPHICS) {
      this.votesByDemo[d] = Object.fromEntries(CANDIDATES.map(c => [c.id, 0]));
    }

    this.history = [];
    this.snapshot();
  }

  tick() {
    const unfinished = this.precincts.filter(p => this.reportedByPrecinct[p.id] < 1);
    if (unfinished.length === 0) return false;

    const batchCount = Math.max(1, Math.ceil(unfinished.length * 0.10));
    const batch = unfinished.sort(() => Math.random() - 0.5).slice(0, batchCount);

    for (const precinct of batch) {
      const region = REGIONS.find(r => r.id === precinct.regionId);
      const stepPct = 0.05 + Math.random() * 0.20;
      const newReported = Math.min(1, this.reportedByPrecinct[precinct.id] + stepPct);
      const deltaPct = newReported - this.reportedByPrecinct[precinct.id];
      this.reportedByPrecinct[precinct.id] = newReported;

      const turnout = 0.65 + (Math.random() - 0.5) * 0.20;
      const ballotsToReport = Math.floor(precinct.registered * turnout * deltaPct);
      this.ballotsByPrecinct[precinct.id] += ballotsToReport;

      for (let b = 0; b < ballotsToReport; b++) {
        const demo = pickDemo(region.demoMix);
        const skew = DEMO_SKEW[demo];
        const weights = region.lean.map((w, i) =>
          Math.max(0.001, (w + precinct.leanNoise[i]) * skew[i])
        );
        const candidateIdx = weightedPick(weights);
        const candidateId = CANDIDATES[candidateIdx].id;
        this.votesByPrecinct[precinct.id][candidateId]++;
        this.votesByDemo[demo][candidateId]++;
      }
    }

    this.snapshot();
    return true;
  }

  snapshot() {
    const totals = Object.fromEntries(CANDIDATES.map(c => [c.id, 0]));
    let totalVotes = 0;
    for (const pid in this.votesByPrecinct) {
      for (const cid in this.votesByPrecinct[pid]) {
        totals[cid] += this.votesByPrecinct[pid][cid];
        totalVotes += this.votesByPrecinct[pid][cid];
      }
    }
    const shares = CANDIDATES.map(c => totalVotes ? totals[c.id] / totalVotes : 0);
    const reportedSum = Object.values(this.reportedByPrecinct).reduce((a, b) => a + b, 0);
    this.history.push({
      t: Date.now() - this.startedAt,
      shares,
      reportingPct: reportedSum / this.precincts.length,
    });
    if (this.history.length > 600) this.history.shift();
  }

  state() {
    return {
      candidates: this.candidates,
      regions: this.regions,
      demographics: this.demographics,
      precincts: this.precincts,
      votesByPrecinct: this.votesByPrecinct,
      ballotsByPrecinct: this.ballotsByPrecinct,
      reportedByPrecinct: this.reportedByPrecinct,
      votesByDemo: this.votesByDemo,
      history: this.history,
      startedAt: this.startedAt,
    };
  }
}

module.exports = { ElectionSimulation, CANDIDATES, REGIONS, DEMOGRAPHICS };
