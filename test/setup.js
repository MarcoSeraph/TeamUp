import { vi } from 'vitest';

process.env.JWT_SECRET = 'test-secret';

// Provide a global mock pool for tests to avoid all Vitest module resolution issues
globalThis.__TEST_POOL__ = {
  query: vi.fn(),
  execute: vi.fn(),
  getConnection: vi.fn(),
};

// Prevent migrations from running and intercepting database mocks during app startup
vi.mock('../src/db/migrate', () => {
  const runMigrations = vi.fn().mockResolvedValue();
  return { default: runMigrations };
});

// Prevent app.listen from starting an actual server
const Koa = require('koa');
Koa.prototype.listen = vi.fn();
