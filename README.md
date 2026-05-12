# Election Data Simulation

A real-time election dashboard that simulates a live vote count and transforms the raw data into simple, intuitive insights — current leader, turnout, reporting progress, vote-share trends over time, regional breakdowns, and demographic splits.

The backend simulates votes streaming in across regions and precincts. The frontend renders an updating dashboard via Socket.io — no refresh needed.

## Quick start

```bash
cd backend
npm install
npm start
```

Open http://localhost:3000.

Optional env vars:
- `PORT` — server port (default `3000`)
- `TICK_MS` — simulation tick interval in ms (default `2000`)

## What you'll see

The dashboard updates every tick:

- **Current Leader** — leading candidate, party, vote share, and margin over runner-up
- **Reporting** — % of precincts reporting and how many are fully reported
- **Turnout** — ballots cast vs registered voters
- **Total Votes** — running count
- **Vote Share by Candidate** — horizontal bars, percentage and raw count
- **Vote Share Trend** — line chart of each candidate's share as votes accumulate
- **Regional Breakdown** — leader, margin, reporting, and turnout per region
- **Demographic Breakdown** — stacked bars showing each candidate's share within Urban / Suburban / Rural voters

## How the simulation works

[backend/simulation.js](backend/simulation.js) builds 5 regions × 20 precincts × 4 candidates, with 3 demographic groups (Urban / Suburban / Rural).

Each region has:
- A baseline candidate lean (e.g. South skews Conservative, West skews Progressive)
- A demographic mix

Each precinct adds per-precinct noise to its region's lean, so neighboring precincts aren't identical.

Each tick:
1. Pick ~10% of precincts that aren't fully reported yet.
2. Report another 5–25% of each precinct's ballots.
3. For every ballot: sample a demographic group from the region's mix, then sample a candidate using `region_lean × precinct_noise × demographic_skew` as weights.
4. Snapshot the totals to the trend history.
5. Broadcast the latest insights bundle to all connected Socket.io clients.

Urban voters skew toward the Progressive candidate; Rural voters skew toward the Conservative candidate. This is deliberate — it makes the regional and demographic breakdowns produce visibly different leaders.

## Architecture

```
backend/
  simulation.js   — election simulation engine (state + tick)
  insights.js     — pure functions that turn state into user-facing insights
  index.js        — Express + Socket.io server
  public/
    index.html    — dashboard markup
    app.js        — client-side rendering + Chart.js trend chart
    styles.css    — styling
```

The split keeps the simulation deterministic-per-tick and the insight functions side-effect-free, so they're easy to test or repurpose (e.g. swap the simulation for a real data feed without touching the insight layer).

## REST API

All endpoints return JSON.

| Endpoint | Returns |
|---|---|
| `GET /api/insights` | Full bundle: overall, turnout, trends, regional, demographics |
| `GET /api/overall` | Per-candidate totals, percentages, leader, margin |
| `GET /api/turnout` | Registered voters, ballots cast, turnout %, reporting % |
| `GET /api/trends` | Time-series of vote share per candidate (downsampled to ~120 points) |
| `GET /api/regional` | Per-region results, leader, turnout, reporting |
| `GET /api/demographics` | Per-demographic results and leader |

## Socket.io

Connect to the server and listen for the `insights` event. The full insights bundle is emitted on connection and then on every tick.

```js
const socket = io();
socket.on('insights', data => {
  console.log(data.overall.leader.name, data.overall.leader.share);
});
```

## Extending

- **Add a candidate / region / demographic group:** edit the constants at the top of [backend/simulation.js](backend/simulation.js). The dashboard adapts automatically.
- **Plug in real data:** replace `ElectionSimulation` with anything that exposes the same `state()` shape. The insight functions in [backend/insights.js](backend/insights.js) don't care where the state came from.
- **Add an insight:** add a pure function to `insights.js`, expose it as an endpoint in `index.js`, and render it in `public/app.js`.

## Tech

Node.js, Express 5, Socket.io 4, Chart.js (via CDN). No build step.
