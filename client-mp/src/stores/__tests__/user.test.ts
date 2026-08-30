import { setActivePinia, createPinia } from 'pinia';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useUserStore } from '../user';
import { post } from '@/utils/request';

vi.mock('@/utils/request', () => ({
  post: vi.fn(),
  get: vi.fn()
}));

describe('User Store (mp)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('initializes with loggedOut state', () => {
    const store = useUserStore();
    expect(store.isLoggedIn).toBe(false);
    expect(store.userInfo.id).toBe(0);
  });

  it('updates state upon login and persists to uni storage', async () => {
    const store = useUserStore();
    const mockUser = {
      id: 1,
      username: 'test',
      nickname: 'Test User',
      position: 'Forward',
      avatar_url: '',
      phone: '',
      role: 'member' as const
    };

    vi.mocked(post).mockResolvedValue({
      code: 200,
      msg: 'success',
      data: {
        token: 'mock-token',
        user: mockUser
      }
    });

    await store.login('test', 'password');

    expect(store.isLoggedIn).toBe(true);
    expect(store.token).toBe('mock-token');
    expect(store.userInfo.username).toBe('test');
    expect(store.isAdminOrCaptain).toBe(false);
    expect(uni.getStorageSync('token')).toBe('mock-token');
    expect(uni.getStorageSync('userInfo')).toEqual(mockUser);
  });

  it('identifies admin or captain roles', async () => {
    const store = useUserStore();

    // Test admin
    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        token: 'mock-token',
        user: {
          id: 1,
          username: 'test',
          nickname: 'Test User',
          position: '',
          avatar_url: '',
          phone: '',
          role: 'admin'
        }
      }
    });
    await store.login('admin', 'password');
    expect(store.isAdminOrCaptain).toBe(true);

    // Test captain
    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        token: 'mock-token',
        user: {
          id: 2,
          username: 'test',
          nickname: 'Test User',
          position: '',
          avatar_url: '',
          phone: '',
          role: 'captain'
        }
      }
    });
    await store.login('captain', 'password');
    expect(store.isAdminOrCaptain).toBe(true);
  });

  it('clears state on logout', async () => {
    const store = useUserStore();

    vi.mocked(post).mockResolvedValue({
      code: 200,
      msg: 'success',
      data: {
        token: 'mock-token',
        user: {
          id: 1,
          username: 'test',
          nickname: 'Test User',
          position: '',
          avatar_url: '',
          phone: '',
          role: 'member'
        }
      }
    });
    await store.login('test', 'password');
    store.logout();

    expect(store.isLoggedIn).toBe(false);
    expect(store.token).toBe('');
    expect(store.userInfo.id).toBe(0);
    expect(uni.getStorageSync('token')).toBe('');
    expect(uni.getStorageSync('userInfo')).toBe('');
  });
});
