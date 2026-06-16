/**
 * Action scanner — auto-discovers and registers all *.action.js route files.
 *
 * Each action file must export a koa-router instance.
 * The scanner uses glob to find them under src/action/ and mounts
 * their routes + allowedMethods on the Koa app.
 */
const path = require('path');
const { globSync } = require('glob');

/**
 * Scan and register all action files on the given Koa app.
 * @param {import('koa')} app - The Koa application instance
 */
function scanActions(app) {
  const pattern = path.join(__dirname, '..', 'action', '*.action.js');
  const files = globSync(pattern);

  if (files.length === 0) {
    console.warn('[ActionScanner] No action files found. Check src/action/ directory.');
    return;
  }

  for (const file of files) {
    const router = require(file);

    // Validate that the export is a koa-router instance
    if (router && typeof router.routes === 'function') {
      app.use(router.routes());
      app.use(router.allowedMethods());

      const fileName = path.basename(file);
      console.log(`[ActionScanner] Registered: ${fileName}`);
    } else {
      console.warn(`[ActionScanner] Skipped ${path.basename(file)} — does not export a koa-router instance.`);
    }
  }
}

module.exports = scanActions;
