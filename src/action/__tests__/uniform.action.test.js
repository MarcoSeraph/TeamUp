import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import pool from '../../db/pool';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

function generateToken(userId, role = 'member') {
  return jwt.sign({ id: userId, role }, JWT_SECRET, { expiresIn: '1h' });
}

describe('Uniform Action Endpoints', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/uniform/list', () => {
    it('should return 401 if no authorization header is provided', async () => {
      const response = await request(app.callback())
        .get('/api/uniform/list');

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(401);
    });

    it('should return 403 if role is member', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'member' }]]);

      const token = generateToken(1, 'member');
      const response = await request(app.callback())
        .get('/api/uniform/list')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(403);
      expect(response.body.msg).toContain('权限不足');
    });

    it('should return 200 and player list if role is editor', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'editor' }]]);
      // Mock uniform list select query
      pool.query.mockResolvedValueOnce([
        [
          { id: 2, username: 'player1', nickname: 'P1', jersey_number: 10, height: 180, weight: 75, shirt_size: 'L', last_match_date: '2026-06-25 20:00:00' }
        ]
      ]);
      // Mock uniform count select query
      pool.query.mockResolvedValueOnce([[{ total: 1 }]]);
      // Mock uniform stats summary query
      pool.query.mockResolvedValueOnce([[{ avg_height: 180, avg_weight: 75, count_S: 0, count_M: 0, count_L: 1, count_XL: 0, count_XXL: 0, count_3XL: 0, count_4XL: 0 }]]);

      const token = generateToken(1, 'editor');
      const response = await request(app.callback())
        .get('/api/uniform/list')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(200);
      expect(response.body.data.list[0].username).toBe('player1');
      expect(response.body.data.total).toBe(1);
    });

    it('should return 200 and player list if role is admin', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'admin' }]]);
      // Mock uniform list select query
      pool.query.mockResolvedValueOnce([
        [
          { id: 2, username: 'player1', nickname: 'P1', jersey_number: 10, height: 180, weight: 75, shirt_size: 'L', last_match_date: '2026-06-25 20:00:00' }
        ]
      ]);
      // Mock uniform count select query
      pool.query.mockResolvedValueOnce([[{ total: 1 }]]);
      // Mock uniform stats summary query
      pool.query.mockResolvedValueOnce([[{ avg_height: 180, avg_weight: 75, count_S: 0, count_M: 0, count_L: 1, count_XL: 0, count_XXL: 0, count_3XL: 0, count_4XL: 0 }]]);

      const token = generateToken(1, 'admin');
      const response = await request(app.callback())
        .get('/api/uniform/list')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(200);
    });
  });

  describe('PUT /api/uniform/:id', () => {
    it('should update height, weight, and size successfully if role is editor', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'editor' }]]);
      // Mock checking target player exists
      pool.query.mockResolvedValueOnce([[{ id: 2 }]]);
      // Mock update query
      pool.query.mockResolvedValueOnce([{}]);

      const token = generateToken(1, 'editor');
      const response = await request(app.callback())
        .put('/api/uniform/2')
        .set('Authorization', `Bearer ${token}`)
        .send({
          height: 185,
          weight: 78,
          shirt_size: 'XL'
        });

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(200);
      expect(response.body.msg).toContain('成功');
    });

    it('should return 400 if invalid height is provided', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'editor' }]]);
      // Mock checking target player exists
      pool.query.mockResolvedValueOnce([[{ id: 2 }]]);

      const token = generateToken(1, 'editor');
      const response = await request(app.callback())
        .put('/api/uniform/2')
        .set('Authorization', `Bearer ${token}`)
        .send({
          height: 300 // invalid (max 250)
        });

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(400);
      expect(response.body.msg).toContain('身高必须是介于 50 到 250 之间的数字');
    });

    it('should return 400 if invalid shirt size is provided', async () => {
      // Mock user role query in middleware
      pool.query.mockResolvedValueOnce([[{ role: 'editor' }]]);
      // Mock checking target player exists
      pool.query.mockResolvedValueOnce([[{ id: 2 }]]);

      const token = generateToken(1, 'editor');
      const response = await request(app.callback())
        .put('/api/uniform/2')
        .set('Authorization', `Bearer ${token}`)
        .send({
          shirt_size: 'XXXXXL' // invalid size
        });

      expect(response.status).toBe(200);
      expect(response.body.code).toBe(400);
      expect(response.body.msg).toContain('无效的队服尺码');
    });
  });
});
