import { describe, it, expect } from 'vitest'

describe('uni stub 基建（Task 0.2 冒烟）', () => {
  it('storage stub 可读写删', () => {
    uni.setStorageSync('token', 'abc')
    expect(uni.getStorageSync('token')).toBe('abc')
    uni.removeStorageSync('token')
    expect(uni.getStorageSync('token')).toBe('')
  })

  it('每个用例之间 storage 已隔离', () => {
    expect(uni.getStorageSync('token')).toBe('')
  })

  it('showToast stub 可调用', () => {
    uni.showToast({ title: 'hi', icon: 'none' })
    expect(uni.showToast).toHaveBeenCalledWith({ title: 'hi', icon: 'none' })
  })
})
