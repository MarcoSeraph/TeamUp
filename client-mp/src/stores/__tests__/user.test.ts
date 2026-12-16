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

  it('handles wxLogin for already-bound user and unbound user', async () => {
    const store = useUserStore();

    // 1. Unbound user: returns bind_ticket without setting session
    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        status: 'unbound',
        bind_ticket: 'ticket-123',
      },
    });

    const resUnbound = await store.wxLogin('wx-code-1');
    expect(resUnbound.status).toBe('unbound');
    expect(resUnbound.bind_ticket).toBe('ticket-123');
    expect(store.isLoggedIn).toBe(false);
    // 普通静默登录必须显式带 switch_account: false，不能靠服务端默认值兜底
    expect(post).toHaveBeenCalledWith('/auth/wx-login', {
      code: 'wx-code-1',
      switch_account: false,
    });

    // 2. Bound user: sets session
    const mockUser = {
      id: 10,
      username: 'player_wx',
      nickname: 'WeChat Player',
      position: 'CM',
      avatar_url: '',
      phone: '',
      role: 'member' as const,
    };
    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        status: 'ok',
        token: 'wx-token-abc',
        user: mockUser,
      },
    });

    const resBound = await store.wxLogin('wx-code-2');
    expect(resBound.status).toBe('ok');
    expect(store.isLoggedIn).toBe(true);
    expect(store.token).toBe('wx-token-abc');
    expect(store.userInfo.nickname).toBe('WeChat Player');
  });

  it('handles wxLogin with switchAccount intent', async () => {
    const store = useUserStore();

    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: '请用账号密码确认要切换到的账号',
      data: {
        status: 'unbound',
        bind_ticket: 'ticket-switch',
      },
    });

    const res = await store.wxLogin('wx-code-switch', { switchAccount: true });

    expect(res.status).toBe('unbound');
    expect(res.bind_ticket).toBe('ticket-switch');
    expect(post).toHaveBeenCalledWith('/auth/wx-login', {
      code: 'wx-code-switch',
      switch_account: true,
    });
    // 切号只换票据，不下发会话
    expect(store.isLoggedIn).toBe(false);
  });

  it('handles wxBind successfully', async () => {
    const store = useUserStore();
    const mockUser = {
      id: 5,
      username: 'old_account',
      nickname: 'Old Member',
      position: 'ST',
      avatar_url: '',
      phone: '',
      role: 'member' as const,
    };

    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        status: 'ok',
        token: 'bind-token',
        user: mockUser,
      },
    });

    const res = await store.wxBind('ticket-xyz', 'old_account', 'pass123');
    expect(res.status).toBe('ok');
    expect(store.isLoggedIn).toBe(true);
    expect(store.userInfo.username).toBe('old_account');
  });

  it('handles wxCreate for new player onboarding', async () => {
    const store = useUserStore();
    const mockPendingUser = {
      id: 8,
      username: 'wx_user_8',
      nickname: 'New Rookie',
      position: '',
      avatar_url: 'https://example.com/avatar.png',
      phone: '',
      role: 'pending' as const,
    };

    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        status: 'ok',
        token: 'create-token',
        user: mockPendingUser,
      },
    });

    const res = await store.wxCreate('ticket-new', 'New Rookie', 'https://example.com/avatar.png');
    expect(res.status).toBe('ok');
    expect(store.isLoggedIn).toBe(true);
    expect(store.userInfo.role).toBe('pending');
    expect(store.userInfo.nickname).toBe('New Rookie');

    // 未填用户名时显式送空串，交由后端自动生成短号
    const body = vi.mocked(post).mock.calls[0][1] as Record<string, unknown>;
    expect(body.username).toBe('');
  });

  it('wxCreate 正确透传 branchId 与 username（锁住位置参数顺序）', async () => {
    const store = useUserStore();
    vi.mocked(post).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: {
        status: 'ok',
        token: 'create-token',
        user: {
          id: 9,
          username: 'xiaowang',
          nickname: '小王',
          position: '',
          avatar_url: '',
          phone: '',
          role: 'pending' as const,
        },
      },
    });

    await store.wxCreate('ticket-new', '小王', '', 3, '  xiaowang  ');

    const body = vi.mocked(post).mock.calls[0][1] as Record<string, unknown>;
    // 逐个断言而非 deep-equal：一旦 branchId 与 username 位置写反，两处都会失败
    expect(body.bind_ticket).toBe('ticket-new')
    expect(body.nickname).toBe('小王')
    expect(body.branch_id).toBe(3)
    expect(body.username).toBe('xiaowang')
  });

  describe('hydrateFromStorage —— 清缓存后内存态必须同步失效', () => {
    const pendingUser = {
      id: 8,
      username: 'player_000008',
      nickname: '新队员',
      position: '',
      avatar_url: '',
      phone: '',
      role: 'pending' as const,
    };

    async function loginAsPending() {
      vi.mocked(post).mockResolvedValueOnce({
        code: 200,
        msg: 'success',
        data: {
          status: 'ok',
          token: 'tok-pending',
          user: pendingUser,
        },
      });
      const store = useUserStore();
      await store.wxCreate('ticket', '新队员');
      return store;
    }

    it('storage 被清空后，内存 token/userInfo 一并清掉（否则页面会误判为已登录）', async () => {
      const store = await loginAsPending();
      expect(store.isLoggedIn).toBe(true);
      expect(store.userInfo.role).toBe('pending');

      // 模拟用户「清除缓存」：storage 没了，但 Pinia 单例仍在内存里
      uni.clearStorageSync();
      expect(uni.getStorageSync('token')).toBe('');
      // 内存残留 —— 这正是卡 pending 的根源
      expect(store.token).toBe('tok-pending');

      store.hydrateFromStorage();

      expect(store.token).toBe('');
      expect(store.isLoggedIn).toBe(false);
      expect(store.userInfo.id).toBe(0);
      expect(store.userInfo.role).toBe('member');
    });

    it('storage 里已有更新后的角色时，对齐后不再停留在旧快照', async () => {
      const store = await loginAsPending();

      // 队长审核通过后，服务端角色已变；storage 由 fetchProfile 写过新值
      uni.setStorageSync('token', 'tok-pending');
      uni.setStorageSync('userInfo', { ...pendingUser, role: 'member' });

      store.hydrateFromStorage();

      expect(store.isLoggedIn).toBe(true);
      expect(store.userInfo.role).toBe('member');
    });
  });
});

