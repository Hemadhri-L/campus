import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

import apiV1Routes from './routes/v1/index.js';
import notesRoutes from './routes/notes.js';
import complaintsRoutes from './routes/complaints.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 10000;

// Middleware
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: '10mb' }));

// Simple request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// Explicit CSP Resilience (Only if helmet or browser defaults are too strict)
app.use((req, res, next) => {
  res.setHeader("Content-Security-Policy", "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; script-src * 'unsafe-inline' 'unsafe-eval'; style-src * 'unsafe-inline';");
  next();
});

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'public'), { index: false }));

// Landing page at root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'landing.html'));
});

// App (dashboard) page
app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// API Routes
app.use('/api/v1', apiV1Routes);
app.use('/api/notes', notesRoutes);
app.use('/api/complaints', complaintsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 Handler for API routes (MUST return JSON, not HTML) ──────
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.', path: req.path });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════╗
║        🎓 3D Smart Campus OS                  ║
║        Server running on port ${PORT}            ║
║        http://localhost:${PORT}                  ║
╚═══════════════════════════════════════════════╝
  `);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`
Port ${PORT} is already in use — another process is listening (often a previous server instance).

Fix options:
  • Stop the other process, then run again.
  • Or set a different port:  set PORT=3001  (PowerShell: $env:PORT=3001)

Windows — find PID on port ${PORT}:
  netstat -ano | findstr :${PORT}

Then end the task (replace <PID>):
  taskkill /PID <PID> /F
`);
    process.exit(1);
  }
  throw err;
});
