import { describe, it, expect, vi, beforeEach } from 'vitest';
import jwt from 'jsonwebtoken';
import wsServer from '../../util/wsServer';
import wsManager from '../../util/wsManager';

const SECRET = 'test-secret';

describe('wsServer.verifyUpgrade', () => {
  it('rejects unknown path', () => {
    expect(wsServer.verifyUpgrade('/other?token=x').ok).toBe(false);
  });

  it('rejects missing token', () => {
    expect(wsServer.verifyUpgrade('/ws/lineup').ok).toBe(false);
    expect(wsServer.verifyUpgrade('/ws/lineup').reason).toContain('missing');
  });

  it('rejects invalid token', () => {
    expect(wsServer.verifyUpgrade('/ws/lineup?token=bad').ok).toBe(false);
    expect(wsServer.verifyUpgrade('/ws/lineup?token=bad').reason).toContain('invalid');
  });

  it('rejects expired token', () => {
    const expired = jwt.sign({ id: 1, username: 'u' }, SECRET, { expiresIn: '-1s' });
    const result = wsServer.verifyUpgrade(`/ws/lineup?token=${expired}`);
    expect(result.ok).toBe(false);
    expect(result.reason).toContain('expired');
  });

  it('accepts a valid token and returns identity', () => {
    const token = jwt.sign({ id: 7, username: 'u7' }, SECRET, { expiresIn: '1h' });
    const result = wsServer.verifyUpgrade(`/ws/lineup?token=${encodeURIComponent(token)}`);
    expect(result.ok).toBe(true);
    expect(result.userId).toBe(7);
    expect(result.username).toBe('u7');
  });
});

describe('wsManager', () => {
  function mockSocket() {
    return {
      OPEN: 1,
      readyState: 1,
      sent: [],
      send(payload) {
        this.sent.push(payload);
      },
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('notifyUser sends a JSON event frame to open sockets only', () => {
    const open = mockSocket();
    const closed = { ...mockSocket(), readyState: 3 };
    wsManager.register(1, open);
    wsManager.register(1, closed);

    wsManager.notifyUser(1, 'lineup_published', { match_id: 2 });

    expect(open.sent).toHaveLength(1);
    const frame = JSON.parse(open.sent[0]);
    expect(frame.event).toBe('lineup_published');
    expect(frame.data.match_id).toBe(2);
    expect(closed.sent).toHaveLength(0);

    wsManager.unregister(1, open);
    wsManager.unregister(1, closed);
  });

  it('notifyBatch fans out to all listed users', () => {
    const a = mockSocket();
    const b = mockSocket();
    wsManager.register(1, a);
    wsManager.register(2, b);

    wsManager.notifyBatch([1, 2], 'connected', {});

    expect(a.sent).toHaveLength(1);
    expect(b.sent).toHaveLength(1);

    wsManager.unregister(1, a);
    wsManager.unregister(2, b);
  });

  it('unregister removes sockets and empties the registry', () => {
    const s = mockSocket();
    wsManager.register(3, s);
    expect(wsManager.connectionCount()).toBe(1);
    wsManager.unregister(3, s);
    expect(wsManager.connectionCount()).toBe(0);
  });
});
