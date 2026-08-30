import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref } from 'vue';
import { useMatchDetail } from '../useMatchDetail';
import { useUserStore } from '@/stores/user';
import { createPinia, setActivePinia } from 'pinia';
import * as vueRouter from 'vue-router';

vi.mock('vue-router', () => ({
  useRoute: vi.fn(),
  useRouter: vi.fn(() => ({
    push: vi.fn()
  }))
}));

describe('useMatchDetail Hook', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(vueRouter.useRoute).mockReturnValue({
      params: { id: '1' }
    } as any);
  });

  it('canClose logic for admins/captains', () => {
    const store = useUserStore();
    store.token = 'token';
    Object.assign(store.userInfo, { id: 1, role: 'captain' });
    
    const { canClose, match } = useMatchDetail(1);
    
    // Simulate open match
    match.value = {
      ...match.value,
      id: 1,
      status: 'open'
    };
    
    expect(canClose.value).toBe(true);

    // Simulate already closed match
    match.value.status = 'closed';
    expect(canClose.value).toBe(false);
  });

  it('computes progress correctly', () => {
    const { progressPercent, match } = useMatchDetail(1);
    
    match.value = { 
      ...match.value,
      max_players: 10,
      confirmed_count: 3,
      guests_count: 2
    };

    // total is 5 out of 10
    expect(progressPercent.value).toBe(50);
  });
});
