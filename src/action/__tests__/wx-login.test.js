import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../../../app';
import pool from '../../db/pool';
import { buildTempUsername } from '../../util/username';

/** 自动生成的临时占位名（固定 20 字符，不受 openid 长度影响） */
const TEMP_USERNAME = buildTempUsername('mock_u123');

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

  it('switch_account -> 即便 openid 已绑定也下发 bind_ticket 且不发会话', async () => {
    // 刻意不给 pool.query 任何 mock：切号分支不应查库
    const res = await request(app.callback())
      .post('/api/auth/wx-login')
      .send({ code: 'u123', switch_account: true });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('unbound');
    expect(res.body.data.token).toBeUndefined();
    expect(pool.query).not.toHaveBeenCalled();

    const payload = jwt.decode(res.body.data.bind_ticket);
    expect(payload.type).toBe('wx-bind');
    expect(payload.openid).toBe('mock_u123');
  });

  it('switch_account 只在显式 true 时生效', async () => {
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'u1', nickname: '老王', role: 'member' }],
    ]);

    const res = await request(app.callback())
      .post('/api/auth/wx-login')
      .send({ code: 'u123', switch_account: 'true' });

    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
  });
});

describe('POST /api/auth/wx-bind', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** 事务连接替身（pool.getConnection 在测试里是 vi.fn()） */
  function fakeConn() {
    return {
      query: vi.fn().mockResolvedValue([{ affectedRows: 1 }]),
      beginTransaction: vi.fn().mockResolvedValue(undefined),
      commit: vi.fn().mockResolvedValue(undefined),
      rollback: vi.fn().mockResolvedValue(undefined),
      release: vi.fn(),
    };
  }

  it('binds an existing account with correct password', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    // 1) 账号查询  2) openid 归属查询（未被占用）  3) UPDATE
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'pw123456' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe('olduser');
    // 无换号：不走事务
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  it('wrong password -> 400（401 会被小程序请求层当成会话过期清态跳登录页）', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'wrong!' });

    expect(res.body.code).toBe(400);
    expect(res.body.msg).toContain('用户名或密码错误');
    // 密码错误不得产生任何写入
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  it('换号：openid 已挂在旧账号上时迁移到目标账号（事务两步写）', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    const conn = fakeConn();
    pool.getConnection.mockResolvedValue(conn);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);
    pool.query.mockResolvedValueOnce([[{ id: 99 }]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'pw123456' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.msg).toContain('切换账号');

    expect(conn.beginTransaction).toHaveBeenCalledTimes(1);
    // 先摘旧号（释放 uk_openid），再挂新号
    expect(conn.query.mock.calls[0][0]).toContain('openid = NULL');
    expect(conn.query.mock.calls[0][1]).toEqual([99]);
    expect(conn.query.mock.calls[1][0]).toContain('SET openid = ?');
    expect(conn.query.mock.calls[1][1]).toEqual(['mock_u123', 7]);
    expect(conn.commit).toHaveBeenCalledTimes(1);
    expect(conn.release).toHaveBeenCalledTimes(1);
  });

  it('换号中途失败：回滚并释放连接，不留下半迁移状态', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    const conn = fakeConn();
    conn.query.mockReset();
    conn.query.mockRejectedValueOnce(new Error('boom'));
    pool.getConnection.mockResolvedValue(conn);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: null, password_hash: hash }],
    ]);
    pool.query.mockResolvedValueOnce([[{ id: 99 }]]);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'pw123456' });
    errorSpy.mockRestore();

    expect(res.body.code).toBe(500);
    expect(conn.rollback).toHaveBeenCalledTimes(1);
    expect(conn.commit).not.toHaveBeenCalled();
    expect(conn.release).toHaveBeenCalledTimes(1);
  });

  it('account already bound to another wechat -> 409', async () => {
    const hash = await bcrypt.hash('pw123456', 10);
    pool.query.mockResolvedValueOnce([
      [{ id: 7, username: 'olduser', nickname: '老王', role: 'member', openid: 'mock_other', password_hash: hash }],
    ]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'olduser', password: 'pw123456' });

    expect(res.body.code).toBe(409);
    expect(res.body.msg).toContain('已绑定其他微信');
    // 抢绑别的微信：不做任何写入
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  it('unknown account -> 404', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-bind')
      .send({ bind_ticket: bindTicket('mock_u123'), username: 'ghost', password: 'x' });

    expect(res.body.code).toBe(404);
    expect(pool.query).toHaveBeenCalledTimes(1);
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

  /** 取出第 n 次 pool.query 的 (sql, params) */
  function callAt(n) {
    const [sql, params] = pool.query.mock.calls[n] || [];
    return { sql: String(sql || ''), params: params || [] };
  }

  it('未自选用户名时生成 player_ + 补零 id 短号', async () => {
    // 1) openid 未占用  2) INSERT  3) UPDATE 改名为短号
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ insertId: 42 }]);
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '新队员' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.username).toBe('player_000042');
    expect(res.body.data.user.role).toBe('pending');
    expect(res.body.data.user.nickname).toBe('新队员');

    // 中途占位名不能是 wx_<openid>：openid 最长 64 位，会溢出 username 的 50 字符
    expect(callAt(1).params[0]).toBe(TEMP_USERNAME);
    expect(callAt(1).params[0]).toHaveLength(20);
    // 改名 UPDATE 带短号与自增 id
    expect(callAt(2).sql).toContain('UPDATE `tu_sys_user` SET username');
    expect(callAt(2).params).toEqual(['player_000042', 42]);
  });

  it('自选合法用户名时直接落库，不再二次改名', async () => {
    // 1) openid 未占用  2) 用户名未被占用  3) INSERT
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ insertId: 42 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王', username: '  xiaowang  ' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.user.username).toBe('xiaowang');
    expect(callAt(2).params[0]).toBe('xiaowang');
    // 恰好 3 次查询：没有多余的改名 UPDATE
    expect(pool.query).toHaveBeenCalledTimes(3);
  });

  it('自选用户名已被占用 -> 409', async () => {
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([[{ id: 99 }]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王', username: 'xiaowang' });

    expect(res.body.code).toBe(409);
    expect(res.body.msg).toContain('该用户名已存在');
    // 没有 INSERT
    expect(pool.query).toHaveBeenCalledTimes(2);
  });

  it('自选用户名格式非法 -> 400', async () => {
    pool.query.mockResolvedValueOnce([[]]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王', username: 'a b' });

    expect(res.body.code).toBe(400);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it('username 为 null / 空串 / 非字符串时视为未提供，走自动生成', async () => {
    for (const weird of [null, '', '   ', 123]) {
      vi.clearAllMocks();
      // 1) openid 未占用  2) INSERT  3) UPDATE
      pool.query.mockResolvedValueOnce([[]]);
      pool.query.mockResolvedValueOnce([{ insertId: 42 }]);
      pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

      const res = await request(app.callback())
        .post('/api/auth/wx-create')
        .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王', username: weird });

      expect(res.body.code).toBe(200);
      expect(res.body.data.user.username).toBe('player_000042');
    }
  });

  it('自动改名撞唯一键时退化为带随机后缀的短号', async () => {
    const dupErr = Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' });
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ insertId: 42 }]);
    pool.query.mockRejectedValueOnce(dupErr);
    pool.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.user.username).toMatch(/^player_000042_[0-9a-f]{4}$/);
  });

  it('两次改名都被占用时保留占位名，账号仍然创建成功', async () => {
    const dupErr = Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' });
    pool.query.mockResolvedValueOnce([[]]);
    pool.query.mockResolvedValueOnce([{ insertId: 42 }]);
    pool.query.mockRejectedValueOnce(dupErr);
    pool.query.mockRejectedValueOnce(dupErr);

    const res = await request(app.callback())
      .post('/api/auth/wx-create')
      .send({ bind_ticket: bindTicket('mock_u123'), nickname: '小王' });

    expect(res.body.code).toBe(200);
    expect(res.body.data.user.username).toBe(TEMP_USERNAME);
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
