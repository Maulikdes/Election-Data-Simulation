const path = require('path');
const express = require('express');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');

const { ElectionSimulation } = require('./simulation');
const insights = require('./insights');

const app = express();
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

const sim = new ElectionSimulation();

app.get('/api/insights',     (req, res) => res.json(insights.bundle(sim)));
app.get('/api/overall',      (req, res) => res.json(insights.overall(sim.state())));
app.get('/api/turnout',      (req, res) => res.json(insights.turnout(sim.state())));
app.get('/api/trends',       (req, res) => res.json(insights.trends(sim.state())));
app.get('/api/regional',     (req, res) => res.json(insights.regional(sim.state())));
app.get('/api/demographics', (req, res) => res.json(insights.demographics(sim.state())));

io.on('connection', socket => {
  socket.emit('insights', insights.bundle(sim));
});

const TICK_MS = Number(process.env.TICK_MS) || 2000;
setInterval(() => {
  sim.tick();
  io.emit('insights', insights.bundle(sim));
}, TICK_MS);

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Election dashboard running at http://localhost:${PORT}`);
});
