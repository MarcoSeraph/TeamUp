/**
 * WebSocket server for real-time lineup notifications (Task 4.1).
 *
 * - Attach to the same HTTP server via 'upgrade' (path: /ws/lineup?token=<jwt>).
 * - Event semantics mirror the SSE channel: 'connected' / 'lineup_published'.
 *   Messages are JSON: { event, data }.
 * - The SSE channel stays alive until the H5 client is archived (A3) —
 *   lineup.action.js notifies BOTH channels during the transition.
 */
const { WebSocketServer } = require('ws');
const jwt = require('jsonwebtoken');
const wsManager = require('./wsManager');

let wss = null;

/**
 * Extract & verify the JWT from the upgrade request URL.
 * @param {string} url — e.g. /ws/lineup?token=xxx
 * @returns {{ ok: true, userId: number, username: string } | { ok: false, reason: string }}
 */
function verifyUpgrade(url) {
  const parsed = new URL(url, 'http://localhost');
  if (parsed.pathname !== '/ws/lineup') {
    return { ok: false, reason: 'unknown path' };
  }
  const token = parsed.searchParams.get('token');
  if (!token) {
    return { ok: false, reason: 'missing token' };
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return { ok: true, userId: decoded.id, username: decoded.username };
  } catch (err) {
    return { ok: false, reason: err.name === 'TokenExpiredError' ? 'token expired' : 'invalid token' };
  }
}

/** Send a JSON event frame. */
function sendEvent(ws, event, data) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify({ event, data }));
  }
}

/**
 * Attach the WebSocket server to the given HTTP server.
 * Safe to call with a falsy server (e.g. when listen is stubbed in tests).
 */
function init(server) {
  if (!server || typeof server.on !== 'function') return null;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const auth = verifyUpgrade(req.url);
    if (!auth.ok) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, auth);
    });
  });

  wss.on('connection', (ws, _req, auth) => {
    wsManager.register(auth.userId, ws);
    sendEvent(ws, 'connected', { user_id: auth.userId, username: auth.username });

    ws.on('close', () => {
      wsManager.unregister(auth.userId, ws);
    });
    ws.on('error', () => {
      wsManager.unregister(auth.userId, ws);
    });
  });

  return wss;
}

module.exports = { init, verifyUpgrade, sendEvent };
