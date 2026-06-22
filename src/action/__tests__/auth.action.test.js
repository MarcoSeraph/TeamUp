import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../../app';
import pool from '../../db/pool';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

describe('Auth Closed Loop', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should register a new user', async () => {
    // Mock user doesn't exist
    pool.query.mockResolvedValueOnce([[]]);
    // Mock insert
    pool.query.mockResolvedValueOnce([{ insertId: 1 }]);

    const response = await request(app.callback())
      .post('/api/auth/register')
      .send({
        username: 'testuser',
        password: 'password123',
        nickname: 'Test User'
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data).toHaveProperty('token');
  });

  it('should login an existing user', async () => {
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    // Mock user exists
    pool.query.mockResolvedValueOnce([[{
      id: 1,
      username: 'testuser',
      password_hash: hashedPassword,
      nickname: 'Test User',
      role: 'member',
      status: 'active'
    }]]);

    const response = await request(app.callback())
      .post('/api/auth/login')
      .send({
        username: 'testuser',
        password: 'password123'
      });

    expect(response.status).toBe(200);
    expect(response.body.code).toBe(200);
    expect(response.body.data).toHaveProperty('token');
    expect(response.body.data.user.username).toBe('testuser');
  });
});
