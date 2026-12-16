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

describe('PUT /api/auth/update-profile', () => {
  const token = jwt.sign({ id: 1, username: 'oldname' }, 'test-secret', { expiresIn: '7d' });

  const put = (body) =>
    request(app.callback())
      .put('/api/auth/update-profile')
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('可以修改用户名（查重排除自身）', async () => {
    pool.query.mockResolvedValueOnce([[{ username: 'oldname' }]]); // 当前用户名
    pool.query.mockResolvedValueOnce([[]]); // 查重：无人占用
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]); // UPDATE

    const response = await put({ username: 'newname' });

    expect(response.body.code).toBe(200);
    const [updateSql, updateParams] = pool.query.mock.calls[2];
    expect(updateSql).toContain('username = ?');
    expect(updateParams).toEqual(['newname', 1]);
    // 查重语句必须排除自身
    expect(pool.query.mock.calls[1][0]).toContain('id <> ?');
  });

  it('与他人重名 -> 409', async () => {
    pool.query.mockResolvedValueOnce([[{ username: 'oldname' }]]);
    pool.query.mockResolvedValueOnce([[{ id: 99 }]]);

    const response = await put({ username: 'newname' });

    expect(response.body.code).toBe(409);
    expect(response.body.msg).toContain('该用户名已存在');
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  it('格式非法 -> 400，不写库', async () => {
    pool.query.mockResolvedValueOnce([[{ username: 'oldname' }]]);

    const response = await put({ username: 'a b' });

    expect(response.body.code).toBe(400);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it('提交值等于当前用户名时跳过校验（系统生成的 player_xxxxxx 可原样重提）', async () => {
    pool.query.mockResolvedValueOnce([[{ username: 'player_000042' }]]);
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]); // 仅改昵称

    const response = await put({ nickname: '新昵称', username: 'player_000042' });

    expect(response.body.code).toBe(200);
    expect(pool.query).toHaveBeenCalledTimes(2);
    const [updateSql, updateParams] = pool.query.mock.calls[1];
    expect(updateSql).not.toContain('username = ?');
    expect(updateParams).toEqual(['新昵称', 1]);
  });

  it('username 为空串 / 未提供时不参与更新', async () => {
    for (const body of [{ nickname: '新昵称' }, { nickname: '新昵称', username: '' }, { nickname: '新昵称', username: null }]) {
      vi.resetAllMocks();
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      const response = await put(body);

      expect(response.body.code).toBe(200);
      // 没有为用户名多发一次查询
      expect(pool.query).toHaveBeenCalledTimes(1);
      expect(pool.query.mock.calls[0][1]).toEqual(['新昵称', 1]);
    }
  });

  it('账号不存在 -> 404', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const response = await put({ username: 'newname' });

    expect(response.body.code).toBe(404);
  });
});
