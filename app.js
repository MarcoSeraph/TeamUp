/**
 * TeamUp — Main Koa Application Entry Point
 *
 * Initializes middleware stack and auto-registers all action routes.
 */
require('dotenv').config();

const Koa = require('koa');
const cors = require('@koa/cors');
const bodyParser = require('koa-bodyparser');
const serve = require('koa-static');
const path = require('path');

const errorHandler = require('./src/middleware/errorHandler');
const authMiddleware = require('./src/middleware/auth');
const scanActions = require('./src/util/actionScanner');

const app = new Koa();

// --------------- Middleware Stack (order matters) ---------------

// 1. Global error handler — catches all downstream errors
app.use(errorHandler);

// 2. CORS — allow cross-origin requests during development
app.use(cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// 3. Body parser — parse JSON and form request bodies
app.use(bodyParser({
  enableTypes: ['json', 'form'],
  jsonLimit: '5mb',
}));

// 4. Static file serving — serves files from server/public/
app.use(serve(path.join(__dirname, 'server/public')));

// 5. JWT authentication — verifies token on protected routes
app.use(authMiddleware);

// --------------- Auto-register Action Routes ---------------
scanActions(app);

// --------------- Run Database Migrations ---------------
const runMigrations = require('./src/db/migrate');
runMigrations().catch(err => {
  console.error('[TeamUp] Migration failed on startup:', err);
});

// --------------- Start Server ---------------
const PORT = parseInt(process.env.PORT, 10) || 3000;

const server = app.listen(PORT, () => {
  console.log(`[TeamUp] Server running on http://localhost:${PORT}`);
  console.log(`[TeamUp] Environment: ${process.env.NODE_ENV || 'development'}`);
});

// --------------- WebSocket (realtime lineup notifications) ---------------
// 同一 HTTP server 的 upgrade 通道（Task 4.1）；listen 被测试 stub 时跳过
if (server && typeof server.on === 'function') {
  const wsServer = require('./src/util/wsServer');
  wsServer.init(server);
  console.log('[TeamUp] WebSocket server ready on ws://<host>:' + PORT + '/ws/lineup');
}

module.exports = app;
