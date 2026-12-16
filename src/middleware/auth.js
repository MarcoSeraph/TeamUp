/**
 * JWT authentication middleware.
 *
 * - Extracts the Bearer token from the Authorization header.
 * - Verifies the token and attaches the decoded payload to ctx.state.user.
 * - Skips verification for paths listed in PUBLIC_PATHS.
 */
const jwt = require('jsonwebtoken');

/**
 * Paths that do NOT require authentication.
 * Use prefix matching so sub-paths are also covered where needed.
 */
const PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/wx-login',
  '/api/auth/wx-bind',
  '/api/auth/wx-create',
  '/api/branch',
];

/**
 * Check whether the given path should skip JWT verification.
 * @param {string} reqPath - The request path (ctx.path)
 * @returns {boolean}
 */
function isPublicPath(reqPath) {
  return PUBLIC_PATHS.some((p) => reqPath === p || reqPath.startsWith(`${p}/`));
}

/**
 * JWT auth middleware for Koa.
 * @param {import('koa').Context} ctx
 * @param {Function} next
 */
async function authMiddleware(ctx, next) {
  // Skip authentication for public paths and non-API requests (static files, etc.)
  if (isPublicPath(ctx.path) || !ctx.path.startsWith('/api')) {
    return next();
  }

  let token;

  const authHeader = ctx.get('Authorization');
  if (authHeader) {
    // Expect format: "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      ctx.status = 200;
      ctx.body = { code: 401, data: null, msg: 'Invalid Authorization header format. Use: Bearer <token>' };
      return;
    }
    token = parts[1];
  } else if (ctx.query.token) {
    // Fallback for SSE EventSource which cannot set custom headers
    token = ctx.query.token;
  } else {
    ctx.status = 200;
    ctx.body = { code: 401, data: null, msg: 'Authentication required. No token provided.' };
    return;
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Attach user payload to context state for downstream use
    ctx.state.user = { id: decoded.id, username: decoded.username };
  } catch (err) {
    const msg = err.name === 'TokenExpiredError'
      ? 'Token has expired. Please login again.'
      : 'Invalid token. Please login again.';
    ctx.status = 200;
    ctx.body = { code: 401, data: null, msg };
    return;
  }

  return next();
}

module.exports = authMiddleware;
module.exports.PUBLIC_PATHS = PUBLIC_PATHS;
