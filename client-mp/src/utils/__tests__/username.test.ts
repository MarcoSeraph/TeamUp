import { describe, it, expect } from 'vitest'
import { validateUsername, USERNAME_MAX_LENGTH } from '../username'

describe('validateUsername (mp)', () => {
  it('非字符串与空白输入视为「未提供」', () => {
    expect(validateUsername(undefined).provided).toBe(false)
    expect(validateUsername(null).provided).toBe(false)
    expect(validateUsername('').provided).toBe(false)
    expect(validateUsername('   ').provided).toBe(false)
  })

  it('合法值 trim 后返回', () => {
    const r = validateUsername('  xiaowang  ')
    expect(r.ok).toBe(true)
    expect(r.value).toBe('xiaowang')
  })

  it('长度按 Unicode 码点计，2-20 个字符', () => {
    expect(validateUsername('ab').ok).toBe(true)
    expect(validateUsername('a').ok).toBe(false)
    expect(validateUsername('a'.repeat(USERNAME_MAX_LENGTH)).ok).toBe(true)
    expect(validateUsername('a'.repeat(USERNAME_MAX_LENGTH + 1)).ok).toBe(false)
    expect(validateUsername('陈'.repeat(20)).ok).toBe(true)
    expect(validateUsername('陈'.repeat(21)).ok).toBe(false)
  })

  it('拒绝空白与 @', () => {
    expect(validateUsername('小 王').ok).toBe(false)
    expect(validateUsername('wang@x').ok).toBe(false)
  })

  it('兼容球队真实用户名', () => {
    expect(validateUsername('Frank（林赞）').ok).toBe(true)
    expect(validateUsername('陈科荣').ok).toBe(true)
  })

  it('拒绝 wx_ / player_ 保留前缀且大小写不敏感', () => {
    expect(validateUsername('wx_abc').ok).toBe(false)
    expect(validateUsername('WX_abc').ok).toBe(false)
    expect(validateUsername('player_000123').ok).toBe(false)
    expect(validateUsername('abwx_cd').ok).toBe(true)
  })

  it('与当前值相同时跳过校验', () => {
    const r = validateUsername('player_000042', 'player_000042')
    expect(r.ok).toBe(true)
    expect(r.unchanged).toBe(true)
    expect(validateUsername('player_000042').ok).toBe(false)
  })

  it('非法时给出可读中文提示', () => {
    expect(validateUsername('a b').message).toBe('用户名不能包含空格')
    expect(validateUsername('wx_1').message).toBe('该用户名不可用，请换一个')
    expect(validateUsername('a').message).toContain('2-20')
  })
})
