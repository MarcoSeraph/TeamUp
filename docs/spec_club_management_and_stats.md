# Spec: Club Player Management and Match Statistics

## Objective
To add a player management and match statistics recording system for a single football club. 
- **Roles & Permissions**: Extend the roles to `admin` (captain/manager, full control), `editor` (delegated recorder, manage matches and stats), and `member` (regular player, view-only).
- **Match Types**: Allow categorizing matches into `friendly` (友谊赛), `league` (联赛), and `cup` (杯赛).
- **Player Registry**: Allow admins/editors to manually add new player accounts to the system with a default password.
- **Match Statistics**: Allow admins/editors to record the number of goals and assists for each player in any completed match.
- **Leaderboards**: Display club leaderboards (Golden Boot, Assist Leader, Top Attendance) filterable by match type.

---

## Tech Stack
- **Backend**: Koa v3, Koa-router, mysql2 (MySQL pool)
- **Frontend**: Vue 3 (SFC), TypeScript, Pinia, Vant UI, Axios
- **CSS**: Vanilla CSS with custom properties (CSS variables)

---

## Commands
- **Dev Server**: `npm run dev` (starts concurrently backend nodemon and frontend Vite dev server)
- **Build Client**: `npm run build` (runs webpack/vite build in `client/` directory and outputs to `server/public`)
- **Backend Run**: `node app.js`

---

## Project Structure
We will follow the existing project structure and place business logic in local `hooks/` directories for the frontend:
```
docs/
  spec_club_management_and_stats.md  → [NEW] Feature specification (this file)
src/
  action/
    home.action.js                  → [NEW] Home statistics API
    match.action.js                 → [MODIFY] Update match list/detail queries & add type field
    attendance.action.js            → [MODIFY] Attendance endpoints
    player.action.js                → [NEW] Player CRUD / user account creation by admins
    stats.action.js                 → [NEW] Leaderboard endpoints (goals, assists, attendance)
client/src/
  stores/
    user.ts                         → [MODIFY] User state & role definitions
  views/
    match/                          → Match modules
      hooks/
        useMatchList.ts             → [MODIFY] Add type filtering
        useMatchCreate.ts           → [MODIFY] Add type dropdown selection
      MatchListPage.vue
      MatchCreatePage.vue
    stats/                          → [NEW] Stats and Leaderboard views
      hooks/
        useLeaderboards.ts          → [NEW] Fetching leaderboard metrics
      LeaderboardPage.vue           → [NEW] Page displaying Golden Boot, Assists, and Attendance
    admin/                          → [NEW] Admin/Editor player management views
      hooks/
        usePlayerManagement.ts      → [NEW] Add player, change roles
        useMatchStatsRecorder.ts    → [NEW] Edit/Record goals and assists for a match
      PlayerManagementPage.vue      → [NEW] Player listing and creation form
      MatchStatsRecordPage.vue      → [NEW] List confirmed attendees to record goals/assists
```

---

## Code Style
We follow Vue 3 Composition API using typescript + setup script, and Koa async/await middleware style:

### Koa Action Router Style:
```javascript
const Router = require('koa-router');
const router = new Router({ prefix: '/api/stats' });

router.get('/leaderboard', async (ctx) => {
  const { type } = ctx.query; // 'friendly' | 'league' | 'cup' | 'all'
  // DB query logic
  ctx.body = { code: 200, data: { list: [...] } };
});
```

### Vue 3 Composition API Hook Style:
```typescript
import { ref } from 'vue'
import { get } from '@/utils/request'

export function useLeaderboards() {
  const selectedType = ref<'friendly' | 'league' | 'cup' | 'all'>('all')
  const goalsLeaderboard = ref([])
  
  async function fetchStats() {
    const res = await get('/stats/leaderboard', { type: selectedType.value })
    goalsLeaderboard.value = res.data.goals
  }

  return { selectedType, goalsLeaderboard, fetchStats }
}
```

---

## Testing Strategy
- Manual verification of API responses via postman/curl or front-end components.
- Complete client production compilation validation using `npm run build`.

---

## Boundaries
- **Always**: Use the connection pool for MySQL queries, sanitize inputs, enforce authentication via `ctx.state.user.id`.
- **Ask First**: Modifying existing tables beyond adding columns, changing database credentials.
- **Never**: Commit plain text database passwords, allow `member` role users to write or modify player stats.

---

## Success Criteria
1. **Database Schema**:
   - `match` table has `type ENUM('friendly', 'league', 'cup') DEFAULT 'friendly'` column.
   - `user.role` column supports `admin`, `editor`, and `member`.
   - `match_player_stats` table exists with fields `id` (int unsigned auto_increment), `match_id` (int unsigned), `user_id` (int unsigned), `goals` (int unsigned default 0), `assists` (int unsigned default 0), and unique key `uk_match_user (match_id, user_id)`.
2. **Access Control**:
   - Only users with `role = 'admin'` can change player roles (delegate recording).
   - Only `admin` and `editor` users can create matches, edit matches, manually register users, and record match statistics.
   - Regular `member` users get 403 Forbidden errors if they access writing endpoints.
3. **Player Statistics Recording**:
   - Admin/editor can submit/update goals and assists for confirmed players in a match.
4. **Leaderboards**:
   - Golden Boot (goals count descending), Assist King (assists count descending), and Top Attendance (confirmed match attendance rate descending) lists correctly fetch and filter by match type.

---

## Open Questions
- None. Requirements have been aligned via the interactive interview process.
