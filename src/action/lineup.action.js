/**
 * Lineup / Tactical Board API
 *
 * Manages formation lineups for matches — draft/publish workflow,
 * player positioning, and SSE notifications on publish.
 */
const Router = require('koa-router');
const { PassThrough } = require('stream');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');
const sseManager = require('../util/sseManager');
const wsManager = require('../util/wsManager');

const router = new Router({ prefix: '/api/lineup' });

// --------------- Helpers ---------------

/**
 * Check that the authenticated user has the required role.
 * Roles allowed: admin, captain.
 */
async function requireCaptainOrAdmin(ctx) {
  const [rows] = await pool.query(
    'SELECT role FROM `tu_sys_user` WHERE id = ?',
    [ctx.state.user.id]
  );
  if (!rows.length || (rows[0].role !== 'admin' && rows[0].role !== 'captain')) {
    fail(ctx, '无权限：仅队长和管理员可以管理阵容', 403);
    return false;
  }
  return true;
}

/**
 * Query a lineup with its players, joined with user info.
 */
async function getLineupWithPlayers(lineupId) {
  const [lineupRows] = await pool.query(
    `SELECT l.*, u.nickname AS creator_nickname
     FROM tu_match_lineup l
     LEFT JOIN tu_sys_user u ON u.id = l.created_by
     WHERE l.id = ?`,
    [lineupId]
  );
  if (!lineupRows.length) return null;

  const [playerRows] = await pool.query(
    `SELECT lp.*, u.username, COALESCE(NULLIF(u.nickname, ''), lp.nickname, u.username) AS nickname, u.avatar_url, u.position
     FROM tu_match_lineup_player lp
     LEFT JOIN tu_sys_user u ON u.id = lp.user_id
     WHERE lp.lineup_id = ?
     ORDER BY lp.id ASC`,
    [lineupId]
  );

  return {
    lineup: lineupRows[0],
    players: playerRows,
  };
}

// --------------- Routes ---------------

/**
 * GET /api/lineup/events
 * SSE endpoint for real-time lineup notifications.
 * Auth via query param: ?token=<jwt>
 */
router.get('/events', async (ctx) => {
  // Auth is handled by the global auth middleware which now supports query token.
  // If we reach here, ctx.state.user is populated.

  const userId = ctx.state.user.id;

  // Set SSE headers
  ctx.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Use the existing SSE middleware's pattern: attach sse helpers
  const stream = new PassThrough();
  ctx.body = stream;
  ctx.status = 200;

  // Suppress ERR_STREAM_PREMATURE_CLOSE when client disconnects
  stream.on('error', (err) => {
    if (err.code === 'ERR_STREAM_PREMATURE_CLOSE') {
      // Client disconnected — this is normal, not a server error
      return;
    }
    console.error('[SSE] stream error:', err.message);
  });

  ctx.sse = {
    send(event, data) {
      if (stream.destroyed) return;
      const payload = typeof data === 'string' ? data : JSON.stringify(data);
      stream.write(`event: ${event}\ndata: ${payload}\n\n`);
    },
    close() {
      if (!stream.destroyed) {
        stream.end();
      }
    },
  };

  // Clean up the stream when the client disconnects
  ctx.req.on('close', () => {
    if (!stream.destroyed) {
      stream.end();
    }
  });

  // Register with the SSE manager
  sseManager.register(userId, ctx);

  // Send initial connection confirmation
  ctx.sse.send('connected', { message: 'SSE connected' });

  // Keep the connection open (stream stays alive until client disconnects)
});

/**
 * GET /api/lineup/match/:matchId/active
 * Returns all active lineups for a match (set 1-3).
 * For each set: draft first, otherwise latest published.
 */
router.get('/match/:matchId/active', async (ctx) => {
  const { matchId } = ctx.params;

  // Check match exists
  const [matchRows] = await pool.query('SELECT id FROM `tu_match_info` WHERE id = ?', [matchId]);
  if (!matchRows.length) return fail(ctx, '比赛不存在', 404);

  const lineups = [];

  for (let setNumber = 1; setNumber <= 3; setNumber++) {
    // Try draft first for this set
    const [draftRows] = await pool.query(
      `SELECT id FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'draft' LIMIT 1`,
      [matchId, setNumber]
    );

    let lineupId;
    if (draftRows.length > 0) {
      lineupId = draftRows[0].id;
    } else {
      // Fall back to latest published for this set
      const [pubRows] = await pool.query(
        `SELECT id FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'published' ORDER BY published_at DESC LIMIT 1`,
        [matchId, setNumber]
      );
      if (pubRows.length > 0) {
        lineupId = pubRows[0].id;
      }
    }

    if (lineupId) {
      const result = await getLineupWithPlayers(lineupId);
      lineups.push({
        set_number: setNumber,
        lineup: result.lineup,
        players: result.players,
      });
    } else {
      lineups.push({
        set_number: setNumber,
        lineup: null,
        players: [],
      });
    }
  }

  return success(ctx, { lineups }, 'ok');
});

/**
 * GET /api/lineup/match/:matchId/history
 * List all published lineups for a match (without player details).
 */
router.get('/match/:matchId/history', async (ctx) => {
  const { matchId } = ctx.params;

  const [rows] = await pool.query(
    `SELECT l.*, u.nickname AS creator_nickname
     FROM tu_match_lineup l
     LEFT JOIN tu_sys_user u ON u.id = l.created_by
     WHERE l.match_id = ? AND l.status = 'published'
     ORDER BY l.published_at DESC`,
    [matchId]
  );

  return success(ctx, rows, 'ok');
});

/**
 * GET /api/lineup/:id
 * Returns a single lineup with all player positions.
 */
router.get('/:id', async (ctx) => {
  const { id } = ctx.params;

  const result = await getLineupWithPlayers(id);
  if (!result) return fail(ctx, '阵容不存在', 404);

  return success(ctx, result, 'ok');
});

/**
 * POST /api/lineup/match/:matchId/draft
 * Create or update a draft lineup for a specific set. Upserts by (match_id, set_number, status='draft').
 *
 * Body: { set_number, formation, team_size, notes?, players: [{ user_id, pos_x, pos_y, position_label? }] }
 */
router.post('/match/:matchId/draft', async (ctx) => {
  if (!(await requireCaptainOrAdmin(ctx))) return;

  const { matchId } = ctx.params;
  const { set_number, formation, team_size, notes, players } = ctx.request.body;

  // Validate
  if (!set_number || set_number < 1 || set_number > 3) {
    return fail(ctx, '阵容编号必须在 1-3 之间', 400);
  }
  if (!formation || typeof formation !== 'string') {
    return fail(ctx, '请选择阵型', 400);
  }
  if (team_size !== 8 && team_size !== 11) {
    return fail(ctx, '球队人数必须为 8 或 11', 400);
  }
  if (!players || !Array.isArray(players)) {
    return fail(ctx, '请提供球员位置数据', 400);
  }
  if (players.length > team_size) {
    return fail(ctx, `球员数量不能超过 ${team_size} 人`, 400);
  }

  // Check match exists
  const [matchRows] = await pool.query('SELECT id, status FROM `tu_match_info` WHERE id = ?', [matchId]);
  if (!matchRows.length) return fail(ctx, '比赛不存在', 404);
  if (matchRows[0].status === 'cancelled') return fail(ctx, '比赛已取消', 400);

  const createdBy = ctx.state.user.id;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // Upsert draft lineup by (match_id, set_number)
    const [existing] = await conn.query(
      `SELECT id FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'draft' LIMIT 1`,
      [matchId, set_number]
    );

    let lineupId;
    if (existing.length > 0) {
      lineupId = existing[0].id;
      await conn.query(
        `UPDATE tu_match_lineup SET formation = ?, team_size = ?, notes = ?, updated_at = NOW()
         WHERE id = ?`,
        [formation, team_size, notes || null, lineupId]
      );
      // Delete old player positions
      await conn.query('DELETE FROM tu_match_lineup_player WHERE lineup_id = ?', [lineupId]);
    } else {
      const [result] = await conn.query(
        `INSERT INTO tu_match_lineup (match_id, set_number, formation, team_size, status, notes, created_by)
         VALUES (?, ?, ?, ?, 'draft', ?, ?)`,
        [matchId, set_number, formation, team_size, notes || null, createdBy]
      );
      lineupId = result.insertId;
    }

    // Fetch jersey numbers for the assigned players
    const userIds = players.map(p => p.user_id);
    let jerseyMap = {};
    if (userIds.length > 0) {
      const [jerseyRows] = await conn.query(
        `SELECT id, jersey_number FROM tu_sys_user WHERE id IN (${userIds.map(() => '?').join(',')})`,
        userIds
      );
      for (const row of jerseyRows) {
        jerseyMap[row.id] = row.jersey_number;
      }
    }

    // Insert new player positions
    for (const p of players) {
      let jersey = p.jersey_number;
      if (jersey === undefined || jersey === null) {
        jersey = jerseyMap[p.user_id] || null;
      }

      await conn.query(
        `INSERT INTO tu_match_lineup_player (lineup_id, user_id, pos_x, pos_y, position_label, jersey_number, nickname)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          lineupId,
          p.user_id,
          p.pos_x,
          p.pos_y,
          p.position_label || null,
          jersey,
          p.nickname || null,
        ]
      );
    }

    await conn.commit();

    const result = await getLineupWithPlayers(lineupId);
    return success(ctx, result, '草稿已保存');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

/**
 * POST /api/lineup/match/:matchId/publish
 * Publish the draft for a specific set. Transitions draft -> published, sends SSE notifications.
 *
 * Body: { set_number }
 */
router.post('/match/:matchId/publish', async (ctx) => {
  if (!(await requireCaptainOrAdmin(ctx))) return;

  const { matchId } = ctx.params;
  const { set_number } = ctx.request.body || {};

  if (!set_number || set_number < 1 || set_number > 3) {
    return fail(ctx, '阵容编号必须在 1-3 之间', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Find the draft for this set
    const [draftRows] = await conn.query(
      `SELECT id, team_size FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'draft' LIMIT 1`,
      [matchId, set_number]
    );

    if (!draftRows.length) {
      return fail(ctx, '该阵容没有可发布的草稿，请先创建阵容', 400);
    }

    const lineupId = draftRows[0].id;

    // Check at least one player assigned
    const [countRows] = await conn.query(
      'SELECT COUNT(*) AS cnt FROM tu_match_lineup_player WHERE lineup_id = ?',
      [lineupId]
    );
    if (countRows[0].cnt === 0) {
      return fail(ctx, '请至少安排一名球员', 400);
    }

    // Get match title for notification
    const [matchRows] = await conn.query('SELECT title FROM `tu_match_info` WHERE id = ?', [matchId]);
    const matchTitle = matchRows[0]?.title || '';

    // Publish
    await conn.query(
      `UPDATE tu_match_lineup SET status = 'published', published_at = NOW(), updated_at = NOW()
       WHERE id = ?`,
      [lineupId]
    );

    await conn.commit();

    // Fetch the published lineup
    const result = await getLineupWithPlayers(lineupId);

    // Send SSE notification to all confirmed attendees
    const [attendees] = await pool.query(
      `SELECT user_id FROM tu_match_attendance WHERE match_id = ? AND status = 'confirmed'`,
      [matchId]
    );
    const userIds = attendees.map(a => a.user_id);

    sseManager.notifyBatch(userIds, 'lineup_published', {
      match_id: Number(matchId),
      lineup_id: lineupId,
      set_number,
      match_title: matchTitle,
    });

    // WS 双写（Task 4.1）：SSE 通道保留至 H5 归档后再下线（A3）
    wsManager.notifyBatch(userIds, 'lineup_published', {
      match_id: Number(matchId),
      lineup_id: lineupId,
      set_number,
      match_title: matchTitle,
    });

    return success(ctx, result, '阵容已发布');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

/**
 * DELETE /api/lineup/match/:matchId/draft
 * Delete the draft lineup for a specific set.
 *
 * Query: ?set_number=1
 */
router.delete('/match/:matchId/draft', async (ctx) => {
  if (!(await requireCaptainOrAdmin(ctx))) return;

  const { matchId } = ctx.params;
  const setNumber = parseInt(ctx.query.set_number, 10);

  if (!setNumber || setNumber < 1 || setNumber > 3) {
    return fail(ctx, '阵容编号必须在 1-3 之间', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [draftRows] = await conn.query(
      `SELECT id FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'draft' LIMIT 1`,
      [matchId, setNumber]
    );

    if (!draftRows.length) {
      return fail(ctx, '没有可删除的草稿', 404);
    }

    const lineupId = draftRows[0].id;

    await conn.query('DELETE FROM tu_match_lineup_player WHERE lineup_id = ?', [lineupId]);
    await conn.query('DELETE FROM tu_match_lineup WHERE id = ?', [lineupId]);

    await conn.commit();

    return success(ctx, null, '草稿已删除');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

/**
 * POST /api/lineup/match/:matchId/auto-group
 * Auto-group confirmed players into 2 or 3 teams and save as draft lineups.
 * Body: { group_count }  // 2 or 3
 */
router.post('/match/:matchId/auto-group', async (ctx) => {
  if (!(await requireCaptainOrAdmin(ctx))) return;

  const { matchId } = ctx.params;
  const { group_count } = ctx.request.body || {};

  const N = parseInt(group_count, 10);
  if (!N || (N !== 2 && N !== 3)) {
    return fail(ctx, '分组数量必须为 2 或 3', 400);
  }

  // Check match exists
  const [matchRows] = await pool.query('SELECT id, status FROM `tu_match_info` WHERE id = ?', [matchId]);
  if (!matchRows.length) return fail(ctx, '比赛不存在', 404);
  if (matchRows[0].status === 'cancelled') return fail(ctx, '比赛已取消', 400);

  const createdBy = ctx.state.user.id;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Fetch confirmed attendees
    const [players] = await conn.query(
      `SELECT u.id, u.nickname, u.username, u.position, u.jersey_number, u.ability_tier
       FROM tu_match_attendance a
       JOIN \`tu_sys_user\` u ON a.user_id = u.id
       WHERE a.match_id = ? AND a.status = 'confirmed'`,
      [matchId]
    );

    if (players.length === 0) {
      await conn.rollback();
      return fail(ctx, '当前比赛暂无确认报名的球员，无法分组', 400);
    }

    const tierWeights = { A: 4, B: 3, C: 2, D: 1 };

    // 2. Identify Goalkeepers (position contains 'GK')
    const keepers = players.filter(p => (p.position || '').split(',').includes('GK'));
    const outfieldPlayers = players.filter(p => !(p.position || '').split(',').includes('GK'));

    // Sort keepers by ability tier descending
    keepers.sort((a, b) => (tierWeights[b.ability_tier] || 2) - (tierWeights[a.ability_tier] || 2));

    // Initialize N teams
    const teams = Array.from({ length: N }, () => []);

    // Distribute Keepers to teams
    const activeKeepersCount = Math.min(keepers.length, N);
    for (let i = 0; i < activeKeepersCount; i++) {
      teams[i].push({ ...keepers[i], assigned_role: 'GK' });
    }

    // Extra keepers act as field players
    const extraKeepers = keepers.slice(activeKeepersCount);
    outfieldPlayers.push(...extraKeepers);

    // Sort field players by ability tier descending
    outfieldPlayers.sort((a, b) => (tierWeights[b.ability_tier] || 2) - (tierWeights[a.ability_tier] || 2));

    // 3. Snake Draft distribution of field players
    let direction = 1;
    let teamIndex = 0;

    for (const p of outfieldPlayers) {
      teams[teamIndex].push({ ...p, assigned_role: 'FIELD' });

      teamIndex += direction;
      if (teamIndex >= N) {
        teamIndex = N - 1;
        direction = -1;
      } else if (teamIndex < 0) {
        teamIndex = 0;
        direction = 1;
      }
    }

    // For teams that have NO goalkeeper, pick one player (usually lowest rating / last in the team) to act as GK
    for (let i = 0; i < N; i++) {
      const hasGK = teams[i].some(p => p.assigned_role === 'GK');
      if (!hasGK && teams[i].length > 0) {
        teams[i][teams[i].length - 1].assigned_role = 'GK';
      }
    }

    // Define 8-player field coordinates for formation '3-2-2'
    // Position 0 (GK) + 7 Field positions
    const coordinates = [
      { label: 'GK', x: 50.00, y: 90.00 }, // GK
      { label: 'LB', x: 20.00, y: 65.00 }, // Def Left
      { label: 'CB', x: 50.00, y: 70.00 }, // Def Mid
      { label: 'RB', x: 80.00, y: 65.00 }, // Def Right
      { label: 'LM', x: 30.00, y: 45.00 }, // Mid Left
      { label: 'RM', x: 70.00, y: 45.00 }, // Mid Right
      { label: 'LF', x: 35.00, y: 20.00 }, // Fwd Left
      { label: 'RF', x: 65.00, y: 20.00 }  // Fwd Right
    ];

    // 4. Save to Lineups database
    for (let setIdx = 0; setIdx < N; setIdx++) {
      const setNumber = setIdx + 1;
      const teamPlayers = teams[setIdx];

      // Check if draft lineup exists
      const [existing] = await conn.query(
        `SELECT id FROM tu_match_lineup WHERE match_id = ? AND set_number = ? AND status = 'draft' LIMIT 1`,
        [matchId, setNumber]
      );

      let lineupId;
      if (existing.length > 0) {
        lineupId = existing[0].id;
        await conn.query(
          `UPDATE tu_match_lineup SET formation = '3-2-2', team_size = 8, updated_at = NOW()
           WHERE id = ?`,
          [lineupId]
        );
        // Clear previous players
        await conn.query('DELETE FROM tu_match_lineup_player WHERE lineup_id = ?', [lineupId]);
      } else {
        const [result] = await conn.query(
          `INSERT INTO tu_match_lineup (match_id, set_number, formation, team_size, status, created_by)
           VALUES (?, ?, '3-2-2', 8, 'draft', ?)`,
          [matchId, setNumber, createdBy]
        );
        lineupId = result.insertId;
      }

      // Distribute coordinates
      // The GK role gets coordinates[0]. The others get the next available coordinates[1..7].
      let fieldCoordsIdx = 1;
      for (const p of teamPlayers) {
        let label, x, y;
        if (p.assigned_role === 'GK') {
          label = coordinates[0].label;
          x = coordinates[0].x;
          y = coordinates[0].y;
        } else {
          // If we run out of standard coordinates (e.g. team has >8 players), fallback to a random spread
          const coord = coordinates[fieldCoordsIdx] || { label: 'SUB', x: 10.00 + (fieldCoordsIdx * 10) % 80, y: 10.00 };
          label = coord.label;
          x = coord.x;
          y = coord.y;
          fieldCoordsIdx++;
        }

        await conn.query(
          `INSERT INTO tu_match_lineup_player (lineup_id, user_id, pos_x, pos_y, position_label, jersey_number)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [lineupId, p.id, x, y, label, p.jersey_number || null]
        );
      }
    }

    await conn.commit();
    return success(ctx, { teams }, '智能分组已成功生成');

  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

module.exports = router;
