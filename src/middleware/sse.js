/**
 * SSE (Server-Sent Events) streaming utility middleware.
 *
 * Usage in a route handler:
 *   router.get('/api/events', sseMiddleware, async (ctx) => {
 *     ctx.sse.send('message', { hello: 'world' });
 *     // ... keep connection open or close when done
 *     ctx.sse.close();
 *   });
 *
 * The middleware sets the required SSE headers and provides
 * ctx.sse.send() / ctx.sse.close() helpers.
 */
const { PassThrough } = require('stream');

/**
 * SSE middleware for Koa.
 * Attaches a ctx.sse object with send() and close() methods.
 *
 * @param {import('koa').Context} ctx
 * @param {Function} next
 */
async function sseMiddleware(ctx, next) {
  // Set SSE response headers
  ctx.set('Content-Type', 'text/event-stream');
  ctx.set('Cache-Control', 'no-cache');
  ctx.set('Connection', 'keep-alive');
  ctx.set('X-Accel-Buffering', 'no'); // Disable Nginx buffering if behind a proxy

  const stream = new PassThrough();
  ctx.status = 200;
  ctx.body = stream;

  /**
   * @type {{ send: Function, close: Function }}
   */
  ctx.sse = {
    /**
     * Send an SSE event to the client.
     * @param {string} event - Event name (the "event:" field)
     * @param {*} data - Data payload (will be JSON-stringified if not a string)
     */
    send(event, data) {
      const payload = typeof data === 'string' ? data : JSON.stringify(data);
      stream.write(`event: ${event}\n`);
      stream.write(`data: ${payload}\n\n`);
    },

    /**
     * Close the SSE connection.
     */
    close() {
      stream.end();
    },
  };

  // Handle client disconnect
  ctx.req.on('close', () => {
    stream.end();
  });

  await next();
}

module.exports = sseMiddleware;
