import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import pool from '../../db/pool';

import jwt from 'jsonwebtoken';

// Helper to get a valid auth token
const getToken = (payload = { id: 1, username: 'testuser', role: 'admin' }) => {
  return 'Bearer ' + jwt.sign(payload, 'test-secret');
};

describe('Match Closed Loop', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should create a match', async () => {
    // Admin user check
    pool.query.mockResolvedValueOnce([[{ role: 'admin' }]]);
    // Insert match
    pool.query.mockResolvedValueOnce([{ insertId: 10 }]);

    const response = await request(app.callback())
      .post('/api/match/create')
      .set('Authorization', getToken())
      .send({
        title: 'Weekly Friendly',
        match_date: new Date(Date.now() + 86400000).toISOString(),
        type: 'friendly',
        max_players: 22
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data.id).toBe(10);
  });

  it('should list matches', async () => {
    // Mock COUNT query
    pool.query.mockResolvedValueOnce([[{ total: 1 }]]);
    // Mock SELECT query
    pool.query.mockResolvedValueOnce([[{
      id: 10,
      title: 'Weekly Friendly',
      status: 'open',
      guests_count: 0
    }]]);

    const response = await request(app.callback())
      .get('/api/match/list')
      .set('Authorization', getToken());

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data.list).toHaveLength(1);
    expect(response.body.data.list[0].id).toBe(10);
  });
  
  it('should close a match', async () => {
    // Check match exists
    pool.query.mockResolvedValueOnce([[{ id: 10, creator_id: 1 }]]);
    // Update match
    pool.query.mockResolvedValueOnce([{}]);

    const response = await request(app.callback())
      .put('/api/match/10')
      .set('Authorization', getToken())
      .send({
        status: 'closed'
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.msg).toMatch(/updated successfully/i);
  });
});
