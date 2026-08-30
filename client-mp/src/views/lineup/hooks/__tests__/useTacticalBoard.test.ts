import { describe, it, expect, beforeEach } from 'vitest';
import { useTacticalBoard } from '../useTacticalBoard';
import type { UserInfo } from '@/types';

describe('useTacticalBoard Hook', () => {
  let board: ReturnType<typeof useTacticalBoard>;

  beforeEach(() => {
    board = useTacticalBoard(1);
  });

  it('initializes with default state', () => {
    // hook 默认 8 人制 2-3-2（H5 侧测试断言 '4-4-2' 为存量失效断言，见 DEVLOG）
    expect(board.formation.value).toBe('2-3-2');
    expect(board.pitchPlayers.value).toEqual([]);
    expect(board.unplacedPlayers.value).toEqual([]);
    expect(board.activeSet.value).toBe(1);
  });

  it('places a player on the pitch', () => {
    const player = { id: 10, username: 'messi', role: 'member', nickname: 'Messi' } as UserInfo;
    
    board.placePlayer(player);

    expect(board.pitchPlayers.value.length).toBe(1);
    expect(board.pitchPlayers.value[0].user_id).toBe(10);
    expect(board.pitchPlayers.value[0].pos_x).toBe(50);
    expect(board.pitchPlayers.value[0].pos_y).toBe(50);
  });

  it('updates position of player already on pitch', () => {
    const player = { id: 10, username: 'messi', role: 'member', nickname: 'Messi' } as UserInfo;
    
    board.placePlayer(player);
    board.updatePlayerPosition({ userId: 10, posX: 80, posY: 80 });

    expect(board.pitchPlayers.value[0].pos_x).toBe(80);
    expect(board.pitchPlayers.value[0].pos_y).toBe(80);
  });

  it('removes a player from the pitch', () => {
    const player = { id: 10, username: 'messi', role: 'member', nickname: 'Messi' } as UserInfo;
    
    board.placePlayer(player);
    expect(board.pitchPlayers.value.length).toBe(1);

    board.removePlayer(10);
    expect(board.pitchPlayers.value.length).toBe(0);
  });
});
