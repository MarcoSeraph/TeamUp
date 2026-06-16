/**
 * Global error handler middleware.
 *
 * Wraps downstream middleware in try-catch so that any thrown or
 * uncaught error is serialized into the unified response envelope.
 * In development mode the stack trace is included for easier debugging.
 */

/**
 * @param {import('koa').Context} ctx
 * @param {Function} next
 */
async function errorHandler(ctx, next) {
  try {
    await next();
  } catch (err) {
    const status = err.status || err.statusCode || 500;

    // Log the error for server-side diagnostics
    console.error(`[ErrorHandler] ${ctx.method} ${ctx.url} — ${err.message}`);
    if (err.stack) {
      console.error(err.stack);
    }

    ctx.status = status >= 500 ? status : 200;
    ctx.body = {
      code: status,
      data: null,
      msg: err.message || 'Internal Server Error',
    };

    // Include stack trace in development for debugging convenience
    if (process.env.NODE_ENV === 'development') {
      ctx.body.stack = err.stack;
    }
  }
}

module.exports = errorHandler;
