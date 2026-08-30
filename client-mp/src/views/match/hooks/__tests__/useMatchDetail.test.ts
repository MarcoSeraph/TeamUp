import { describe, it, expect, beforeEach } from 'vitest';
import { useMatchDetail } from '../useMatchDetail';
import { useUserStore } from '@/stores/user';
import { createPinia, setActivePinia } from 'pinia';

describe('useMatchDetail Hook (mp)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('canClose logic for admins/captains', () => {
    const store = useUserStore();
    store.token = 'token';
    Object.assign(store.userInfo, { id: 1, role: 'captain' });

    const { canClose, match } = useMatchDetail(1);

    // Simulate open match created by current user (creator_id must match)
    match.value = {
      ...match.value,
      id: 1,
      creator_id: 1,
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
