import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import pool from '../../db/pool';

import jwt from 'jsonwebtoken';

// Helper to get a valid auth token
const getToken = (payload = { id: 2, username: 'testuser2', role: 'member' }) => {
  return 'Bearer ' + jwt.sign(payload, 'test-secret');
};

describe('Attendance Closed Loop', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should sign up for an open match', async () => {
    // 1. Check match status
    pool.query.mockResolvedValueOnce([[{ id: 10, status: 'open', max_players: 22 }]]);
    // 2. Check if already signed up
    pool.query.mockResolvedValueOnce([[]]);
    // 3. Check current count
    pool.query.mockResolvedValueOnce([[{ confirmed_count: 20 }]]);
    // 4. Insert attendance
    pool.query.mockResolvedValueOnce([{ insertId: 100 }]);
    // 5. Re-check count
    pool.query.mockResolvedValueOnce([[{ confirmed_count: 21 }]]);

    const response = await request(app.callback())
      .post('/api/attendance/signup')
      .set('Authorization', getToken())
      .send({
        match_id: 10,
        guests_count: 0
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
  });

  it('should put user on waiting list if match is full', async () => {
    // 1. Check match status
    pool.query.mockResolvedValueOnce([[{ id: 10, status: 'full', max_players: 22 }]]);
    // 2. Check if already signed up
    pool.query.mockResolvedValueOnce([[]]);
    // 3. Check current count
    pool.query.mockResolvedValueOnce([[{ confirmed_count: 22 }]]);
    // 4. Get max queue order for waiting list
    pool.query.mockResolvedValueOnce([[{ max_order: 5 }]]);
    // 5. Insert attendance
    pool.query.mockResolvedValueOnce([{ insertId: 101 }]);

    const response = await request(app.callback())
      .post('/api/attendance/signup')
      .set('Authorization', getToken())
      .send({
        match_id: 10,
        guests_count: 0
      });

    expect(response.status).toBe(200);
    expect(response.body.msg).toMatch(/waitlist/i);
  });

  it('should cancel signup', async () => {
    // 1. Find attendance record
    pool.query.mockResolvedValueOnce([[{ id: 100, status: 'confirmed', guests_count: 0 }]]);
    // 2. Update to cancelled
    pool.query.mockResolvedValueOnce([{}]);
    // 3. Waiting list check (no one waiting)
    pool.query.mockResolvedValueOnce([[]]);
    // 4. Recheck confirmed count
    pool.query.mockResolvedValueOnce([[{ cnt: 19 }]]);
    // 5. Get match status
    pool.query.mockResolvedValueOnce([[{ max_players: 22, status: 'full' }]]);
    // 6. Update match to open
    pool.query.mockResolvedValueOnce([{}]);

    const response = await request(app.callback())
      .post('/api/attendance/cancel')
      .set('Authorization', getToken())
      .send({
        match_id: 10
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
  });
});
