require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { initializeFirebase } = require('./config/firebase');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

initializeFirebase();

app.use(cors());
app.use(express.json());
app.set('io', io);

// Routes
app.use('/api/incidents', require('./routes/incidents'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/responders', require('./routes/responders'));

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: { firebase: 'connected', ai: 'ready', realtime: 'active' },
  });
});

const { dispatchEscalation } = require('./services/dispatchService');

// Auto-escalation background job (runs every 2 minutes)
const runEscalationCheck = async () => {
  try {
    const { dbAdapter } = require('./config/db-adapter');
    const db = dbAdapter;
    const snapshot = await db().collection('incidents').where('status', '==', 'pending').get();
    const now = new Date();
    snapshot.forEach(async (doc) => {
      const incident = doc.data();
      const ageMs = now - new Date(incident.created_at);
      if (ageMs > 5 * 60 * 1000 && incident.escalation_level >= 4) {
        const escalationEvent = {
          id: require('uuid').v4(),
          type: 'auto_escalated',
          message: `Auto-escalated: No response after ${Math.round(ageMs / 60000)} minutes`,
          timestamp: now.toISOString(),
          actor: 'System',
        };
        await db().collection('incidents').doc(incident.id).update({
          events: [...incident.events, escalationEvent],
          updated_at: now.toISOString(),
        });
        await dispatchEscalation(incident, db, io);
      }
    });
  } catch (error) {
    console.error('Escalation check error:', error);
  }
};
setInterval(runEscalationCheck, 2 * 60 * 1000);

// Socket.IO
io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);
  socket.on('disconnect', () => console.log('❌ Client disconnected:', socket.id));
  socket.on('join:incident', (id) => socket.join(`incident:${id}`));
  socket.on('leave:incident', (id) => socket.leave(`incident:${id}`));
});

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║      ResQAI Backend Server Running       ║
║                                          ║
║  Port     : ${PORT}                         ║
║  Env      : ${(process.env.NODE_ENV || 'development').padEnd(28)}║
║                                          ║
║  📡 Real-time (Socket.IO)  ...  enabled  ║
║  🔥 Firebase               ...  ready    ║
║  🤖 AI Classifier (Gemini) ...  ready    ║
║  📧 Email Dispatch         ...  ${process.env.SMTP_HOST ? 'active' : 'no key '}  ║
╚══════════════════════════════════════════╝
  `);
});

module.exports = { app, server, io };
