/**
 * SSE (Server-Sent Events) Connection Manager
 *
 * In-memory registry of active SSE connections keyed by user ID.
 * Supports broadcasting events to individual users or batches.
 *
 * Lifecycle:
 * - register(userId, ctx) — adds a connection; auto-cleans on close
 * - notifyUser(userId, event, data) — sends to one user's connections
 * - notifyBatch(userIds, event, data) — sends to multiple users
 */

/** @type {Map<number, Set<import('koa').Context>>} */
const connections = new Map();

/**
 * Register an SSE connection for a user.
 * Automatically removes the connection when the client disconnects.
 *
 * @param {number} userId
 * @param {import('koa').Context} ctx — Koa context with ctx.sse attached (from sse middleware)
 */
function register(userId, ctx) {
  if (!connections.has(userId)) {
    connections.set(userId, new Set());
  }
  connections.get(userId).add(ctx);

  // Auto-cleanup on client disconnect
  ctx.req.on('close', () => {
    const userConns = connections.get(userId);
    if (userConns) {
      userConns.delete(ctx);
      if (userConns.size === 0) {
        connections.delete(userId);
      }
    }
    // Ensure the SSE stream is properly closed
    if (ctx.sse) {
      try { ctx.sse.close(); } catch (_) { /* already closed */ }
    }
  });
}

/**
 * Send an SSE event to all connections of a specific user.
 *
 * @param {number} userId
 * @param {string} event - SSE event name
 * @param {*} data - JSON-serializable payload
 */
function notifyUser(userId, event, data) {
  const userConns = connections.get(userId);
  if (!userConns) return;
  for (const ctx of userConns) {
    try {
      ctx.sse.send(event, data);
    } catch (_) {
      // Connection may already be dead; cleanup handles it
    }
  }
}

/**
 * Broadcast an SSE event to multiple users.
 *
 * @param {number[]} userIds
 * @param {string} event
 * @param {*} data
 */
function notifyBatch(userIds, event, data) {
  for (const userId of userIds) {
    notifyUser(userId, event, data);
  }
}

/**
 * Get the count of currently connected users.
 * @returns {number}
 */
function connectionCount() {
  return connections.size;
}

module.exports = { register, notifyUser, notifyBatch, connectionCount };
