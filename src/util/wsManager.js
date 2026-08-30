/**
 * WebSocket Connection Manager (Task 4.1)
 *
 * In-memory registry of active WS sockets keyed by user ID.
 * Mirrors sseManager.js so the notify call sites can double-write
 * to both channels with the same API shape.
 */

/** @type {Map<number, Set<import('ws').WebSocket>>} */
const connections = new Map();

function register(userId, ws) {
  if (!connections.has(userId)) {
    connections.set(userId, new Set());
  }
  connections.get(userId).add(ws);
}

function unregister(userId, ws) {
  const userConns = connections.get(userId);
  if (!userConns) return;
  userConns.delete(ws);
  if (userConns.size === 0) {
    connections.delete(userId);
  }
}

/**
 * Send a JSON event to all sockets of a user.
 * @param {number} userId
 * @param {string} event
 * @param {*} data
 */
function notifyUser(userId, event, data) {
  const userConns = connections.get(userId);
  if (!userConns) return;
  for (const ws of userConns) {
    try {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({ event, data }));
      }
    } catch (_) {
      // Dead socket; 'close' handles cleanup
    }
  }
}

/**
 * Broadcast an event to multiple users.
 * @param {number[]} userIds
 * @param {string} event
 * @param {*} data
 */
function notifyBatch(userIds, event, data) {
  for (const userId of userIds) {
    notifyUser(userId, event, data);
  }
}

function connectionCount() {
  return connections.size;
}

module.exports = { register, unregister, notifyUser, notifyBatch, connectionCount };
