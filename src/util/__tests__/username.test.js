import { describe, it, expect } from 'vitest';
import {
  validateUsername,
  buildGeneratedUsername,
  buildTempUsername,
  buildFallbackUsername,
  USERNAME_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
} from '../username';

describe('validateUsername', () => {
  it('非字符串一律视为「未提供」', () => {
    expect(validateUsername(undefined).provided).toBe(false);
    // null 会被 String() 强转成 "null"（长度 4 且全为字母），必须走类型守卫拦下
    expect(validateUsername(null).provided).toBe(false);
    expect(validateUsername(123456).provided).toBe(false);
    expect(validateUsername({}).provided).toBe(false);
    expect(validateUsername([]).provided).toBe(false);
  });

  it('空串与纯空白视为「未提供」', () => {
    expect(validateUsername('').provided).toBe(false);
    expect(validateUsername('   ').provided).toBe(false);
    expect(validateUsername('\t\n').provided).toBe(false);
  });

  it('合法值会被 trim 后返回', () => {
    const r = validateUsername('  xiaowang  ');
    expect(r.provided).toBe(true);
    expect(r.ok).toBe(true);
    expect(r.value).toBe('xiaowang');
  });

  it('长度边界按 Unicode 字符计', () => {
    expect(validateUsername('ab').ok).toBe(true);
    expect(validateUsername('a').ok).toBe(false);

    const exactly20 = 'a'.repeat(USERNAME_MAX_LENGTH);
    expect(validateUsername(exactly20).ok).toBe(true);

    const tooLong = 'a'.repeat(USERNAME_MAX_LENGTH + 1);
    const r = validateUsername(tooLong);
    expect(r.ok).toBe(false);
    expect(r.message).toContain(String(USERNAME_MAX_LENGTH));

    // 20 个中文字符合法（按码点计数，而非 UTF-16 长度）
    expect(validateUsername('陈'.repeat(20)).ok).toBe(true);
    expect(validateUsername('陈'.repeat(21)).ok).toBe(false);
  });

  it('拒绝内部空白字符', () => {
    expect(validateUsername('小 王').ok).toBe(false);
    expect(validateUsername('xiao\twang').ok).toBe(false);
    expect(validateUsername('xiao\nwang').ok).toBe(false);
  });

  it('拒绝包含 @ 的值', () => {
    expect(validateUsername('wang@x').ok).toBe(false);
  });

  it('不做字符集白名单，兼容仓库真实数据', () => {
    // 历史数据里存在全角括号与纯中文用户名
    expect(validateUsername('Frank（林赞）').ok).toBe(true);
    expect(validateUsername('陈科荣').ok).toBe(true);
    expect(validateUsername('阿飞·10号').ok).toBe(true);
  });

  it('拒绝 wx_ 与 player_ 保留前缀，且大小写不敏感', () => {
    expect(validateUsername('wx_abc').ok).toBe(false);
    expect(validateUsername('WX_abc').ok).toBe(false);
    expect(validateUsername('Wx_abc').ok).toBe(false);
    expect(validateUsername('player_000123').ok).toBe(false);
    expect(validateUsername('PLAYER_000123').ok).toBe(false);
    // 前缀出现在中间不算保留
    expect(validateUsername('abwx_cd').ok).toBe(true);
  });

  it('与当前值相同时跳过校验（保证系统生成的 player_xxxxxx 可被原样重提）', () => {
    const r = validateUsername('player_000042', { current: 'player_000042' });
    expect(r.provided).toBe(true);
    expect(r.ok).toBe(true);
    expect(r.unchanged).toBe(true);

    // 没有 current 时同一个值依然非法
    expect(validateUsername('player_000042').ok).toBe(false);
    // 与 current 不同则照常校验
    expect(validateUsername('player_000043', { current: 'player_000042' }).ok).toBe(false);
  });
});

describe('buildGeneratedUsername', () => {
  it('补零到 6 位', () => {
    expect(buildGeneratedUsername(42)).toBe('player_000042');
    expect(buildGeneratedUsername(123456)).toBe('player_123456');
  });

  it('超过 6 位时不截断', () => {
    expect(buildGeneratedUsername(1234567)).toBe('player_1234567');
  });
});

describe('buildTempUsername', () => {
  it('固定 20 字符，不受 openid 长度影响（username 列仅 50 字符）', () => {
    const short = buildTempUsername('mock_u123');
    const veryLong = buildTempUsername('x'.repeat(200));

    expect(short).toMatch(/^tmp_[0-9a-f]{16}$/);
    expect(short).toHaveLength(20);
    expect(veryLong).toHaveLength(20);
  });

  it('同一 openid 稳定映射，不同 openid 不碰撞', () => {
    expect(buildTempUsername('abc')).toBe(buildTempUsername('abc'));
    expect(buildTempUsername('abc')).not.toBe(buildTempUsername('abd'));
  });
});

describe('buildFallbackUsername', () => {
  it('在短号后追加 4 位随机后缀', () => {
    expect(buildFallbackUsername(42)).toMatch(/^player_000042_[0-9a-f]{4}$/);
    expect(buildFallbackUsername(42)).toHaveLength(USERNAME_MAX_LENGTH - 2);
  });
});
