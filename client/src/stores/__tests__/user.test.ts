import { setActivePinia, createPinia } from 'pinia';
import { describe, it, expect, beforeEach } from 'vitest';
import { useUserStore } from '../user';

describe('User Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('initializes with loggedOut state', () => {
    const store = useUserStore();
    expect(store.isLoggedIn).toBe(false);
    expect(store.userInfo).toBeNull();
  });

  it('updates state upon login', () => {
    const store = useUserStore();
    store.login('mock-token', {
      id: 1,
      username: 'test',
      role: 'member'
    });

    expect(store.isLoggedIn).toBe(true);
    expect(store.token).toBe('mock-token');
    expect(store.userInfo?.username).toBe('test');
    expect(store.isAdminOrCaptain).toBe(false);
  });

  it('identifies admin or captain roles', () => {
    const store = useUserStore();
    
    store.login('mock-token', { id: 1, username: 'test', role: 'admin' });
    expect(store.isAdminOrCaptain).toBe(true);

    store.login('mock-token', { id: 2, username: 'test', role: 'captain' });
    expect(store.isAdminOrCaptain).toBe(true);
  });

  it('clears state on logout', () => {
    const store = useUserStore();
    store.login('mock-token', { id: 1, username: 'test', role: 'member' });
    store.logout();

    expect(store.isLoggedIn).toBe(false);
    expect(store.token).toBe('');
    expect(store.userInfo).toBeNull();
  });
});
