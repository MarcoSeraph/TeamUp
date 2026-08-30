import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../../../app';
import pool from '../../db/pool';

// 测试期间走 code2Session mock：code "u123" -> openid "mock_u123"
const PREV_MOCK = process.env.WX_MOCK_CODE2SESSION;
beforeAll(() => {
  process.env.WX_MOCK_CODE2SESSION = '1';
});
afterAll(() => {
  if (PREV_MOCK === undefined) {
    delete process.env.WX_MOCK_CODE2SESSION;
  } else {
    process.env.WX_MOCK_CODE2SESSION = PREV_MOCK;
  }
});

const SECRET = 'test-secret';

function bindTicket(openid) {
  return jwt.sign({ type: 'wx-bind', openid }, SECRET, { expiresIn: '10m' });
}

function expiredTicket(openid) {
  return jwt.sign({ type: 'wx-bind', openid }, SECRET, { expiresIn: '-1s' });
}

describe('POST /api/auth/wx-login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('missing code -> 400', async () => {
    const res = await request(app.callback()).post('/api/auth/wx-login').send({});
    expect(res.body.code).toBe(400);
  });

  it('openid unknown -> unbound + bind_ticket carrying openid', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const res = await request(app.callback()).post('/api/auth/wx-login').send({ code: 'u123' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('unbound');
    expect(res.body.data.bind_ticket).toBeTruthy();

    const payload = jwt.decode(res.body.data.bind_ticket);
    expect(payload.type).toBe('wx-bind');
    expect(payload.openid).toBe('mock_u123');
  });

  it('openid already bound -> issues JWT with user', async () => {
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'u1', nickname: '老王', avatar_url: '', position: 'ST', jersey_number: 9, ability_tier: 'A', role: 'member' }],
    ]);

    const res = await request(app.callback()).post('/api/auth/wx-login').send({ code: 'u123' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.id).toBe(7);
    expect(res.body.data.user.nickname).toBe('老王');
    // 敏感字段不得外泄
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.body.data.user.openid).toBeUndefined();
  });
});

describe('POST /api/auth/wx-bind', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('binds an existing account with correct password', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    // 1) openid 未被占用  2) 用户名存在且未绑定微信  3) UPDATE
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'pw123456' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe('olduser');
  });

  it('wrong password -> 401', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'wrong!' });

    expect(res.body.code).toBe(401);
    expect(res.body.msg).toContain('用户名或密码错误');
  });

  it('openid already bound to another account -> 409', async () => {
    pool.query.mockResolvedValueOnce([[{ id: 99 }]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'x' });

    expect(res.body.code).toBe(409);
    expect(res.body.msg).toContain('已绑定其他账号');
  });

  it('account already bound to another wechat -> 409', async () => {
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: 'mock_other', password_hash: 'x' }],
    ]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'x' });

    expect(res.body.code).toBe(409);
    expect(res.body.msg).toContain('已绑定其他微信');
  });

  it('unknown account -> 404', async () => {
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([[]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'ghost', password: 'x' });

    expect(res.body.code).toBe(404);
  });

  it('expired ticket -> 401', async () => {
    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: expiredTicket('mock_u123'), username: 'olduser', password: 'x' });

    expect(res.body.code).toBe(401);
    expect(res.body.msg).toContain('过期');
  });
});

describe('POST /api/auth/wx-create', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a pending account with wx_ placeholder username', async () => {
    // 1) openid 未占用  2) INSERT
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ insertId: 42 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '新队员' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe('wx_mock_u123');
    expect(res.body.data.user.role).toBe('pending');
    expect(res.body.data.user.nickname).toBe('新队员');
  });

  it('openid already bound -> 409', async () => {
    pool.query.mockResolvedValueOnce([[{ id: 7 }]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123') });

    expect(res.body.code).toBe(409);
  });

  it('missing ticket -> 400', async () => {
    const res = await request(app.callback()).post('/api/auth/wx-create').send({});
    expect(res.body.code).toBe(400);
  });
});
