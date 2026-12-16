import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import pool from '../../db/pool';

describe('Branch Action Endpoints', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('GET /api/branch/list should return 200 and list of active branches without authentication', async () => {
    const mockBranches = [
      { id: 1, name: '宁波分舵', city: '宁波', code: 'ningbo', is_active: 1 },
      { id: 2, name: '义乌分舵', city: '义乌', code: 'yiwu', is_active: 1 },
      { id: 3, name: '杭州分舵', city: '杭州', code: 'hangzhou', is_active: 1 },
      { id: 4, name: '广州分舵', city: '广州', code: 'guangzhou', is_active: 1 },
      { id: 5, name: '川渝分舵', city: '川渝', code: 'chuanyu', is_active: 1 },
    ];
    pool.query.mockResolvedValueOnce([mockBranches]);

    const response = await request(app.callback()).get('/api/branch/list');

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data).toHaveLength(5);
    expect(response.body.data[0].name).toBe('宁波分舵');
    expect(response.body.data[4].name).toBe('川渝分舵');
  });

  it('GET /api/branch/:id should return 200 and branch detail if found', async () => {
    const mockBranch = { id: 1, name: '宁波分舵', city: '宁波', code: 'ningbo', is_active: 1 };
    pool.query.mockResolvedValueOnce([[mockBranch]]);

    const response = await request(app.callback()).get('/api/branch/1');

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data.name).toBe('宁波分舵');
  });

  it('GET /api/branch/:id should return 404 if branch not found', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const response = await request(app.callback()).get('/api/branch/999');

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(404);
    expect(response.body.msg).toContain('分舵不存在');
  });
});
