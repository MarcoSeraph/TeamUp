/**
 * Unified JSON response helpers.
 * Every API endpoint should use these to ensure consistent response format.
 *
 * Response envelope: { code: Number, data: Any, msg: String }
 */

/**
 * Send a successful response.
 * @param {import('koa').Context} ctx - Koa context
 * @param {*} data - Response payload (default: null)
 * @param {string} msg - Human-readable message (default: 'ok')
 */
function success(ctx, data = null, msg = 'ok') {
  ctx.status = 200;
  ctx.body = {
    code: 200,
    data,
    msg,
  };
}

/**
 * Send a failure response.
 * @param {import('koa').Context} ctx - Koa context
 * @param {string} msg - Error message (default: 'error')
 * @param {number} code - HTTP-style error code (default: 400)
 */
function fail(ctx, msg = 'error', code = 400) {
  ctx.status = code >= 500 ? code : 200; // Keep HTTP 200 for client-handled errors
  ctx.body = {
    code,
    data: null,
    msg,
  };
}

module.exports = { success, fail };
