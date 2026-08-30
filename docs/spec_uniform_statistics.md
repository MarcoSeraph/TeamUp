# Spec: Player Uniform & Physical Info Statistics (队服及体测数据统计)

## Objective
To build a uniform and physical statistics dashboard for players, allowing data recorders to track sizing and player physical stats.
- **Roles & Permissions**: Access to this feature is restricted to users with the `editor` role (data recorders).
- **Physical Fields**: Add `height` (身高, cm), `weight` (体重, kg), and `shirt_size` (球衣尺码) columns to the `user` table.
- **Data Display**: A paginated list displaying:
  - Player display name (Nickname / Username)
  - Jersey number (球衣号码)
  - Height (身高)
  - Weight (体重)
  - Shirt Size (尺码)
  - Most Recent Match Time (最近一次参赛时间)
- **Sorting**: Ordered by `jersey_number` ascending.
- **Responsive Layout**: Designed to look premium and spacious on PC screens, while remaining functional on mobile devices.
- **Performance Optimization**: Add database indexes to speed up the paginated join query.

---

## Tech Stack
- **Backend**: Koa, mysql2 (MySQL connection pool)
- **Frontend**: Vue 3 (Composition API, Script Setup), TypeScript, Vant UI
- **Styling**: Glassmorphism dark mode CSS

---

## Commands
- **Run dev environment**: `npm run dev`
- **Verify schema migrations**: `node src/db/migrate.js`

---

## Project Structure
We will place the logic in the following folders:
```
docs/
  spec_uniform_statistics.md        → [NEW] This specification file
src/
  action/
    uniform.action.js               → [NEW] Uniform statistics API router
client/src/
  views/
    admin/
      UniformStatsPage.vue          → [NEW] Desktop-friendly uniform dashboard view
      hooks/
        useUniformStats.ts          → [NEW] Hook managing pagination, editing, and API fetching
```

---

## Database Optimization & Schema
To store the physical data and ensure high performance, we will make the following adjustments:

### 1. New Table Columns on `user`
- `height`: `INT UNSIGNED DEFAULT NULL` (Height in cm)
- `weight`: `DECIMAL(5,2) DEFAULT NULL` (Weight in kg)
- `shirt_size`: `VARCHAR(10) DEFAULT NULL` (Size, e.g., 'S', 'M', 'L', 'XL', 'XXL')

### 2. Indexes for Performance Optimization
- **`user(jersey_number)`**: Index to speed up sorting by jersey number and offset-based pagination.
- **`attendance(user_id, status)`**: Composite index to quickly filter confirmed attendances for calculating the most recent match date.

### 3. Core Query (Optimized)
```sql
SELECT 
  u.id,
  u.username,
  u.nickname,
  u.jersey_number,
  u.height,
  u.weight,
  u.shirt_size,
  (
    SELECT MAX(m.match_date)
    FROM attendance a
    JOIN `match` m ON a.match_id = m.id
    WHERE a.user_id = u.id AND a.status = 'confirmed' AND m.status != 'cancelled'
  ) AS last_match_date
FROM `user` u
ORDER BY u.jersey_number ASC
LIMIT ? OFFSET ?
```

---

## Backend APIs
We will create a new router prefix `/api/uniform` in `src/action/uniform.action.js`.

### 1. `GET /api/uniform/list`
- **Access**: Only `role = 'editor'`
- **Query Params**: `page` (default 1), `limit` (default 10)
- **Response**:
  ```json
  {
    "code": 200,
    "data": {
      "list": [
        {
          "id": 1,
          "username": "Frank",
          "nickname": "Frank（林赞）",
          "jersey_number": 1,
          "height": 178,
          "weight": 70,
          "shirt_size": "L",
          "last_match_date": "2026-06-25 20:00:00"
        }
      ],
      "total": 28,
      "page": 1,
      "limit": 10
    },
    "msg": "获取成功"
  }
  ```

### 2. `PUT /api/uniform/:id`
- **Access**: Only `role = 'editor'`
- **Body**: `{ height?, weight?, shirt_size? }`
- **Response**: `{ "code": 200, "msg": "修改成功" }`

---

## Code Style

### Backend Middleware Check (`requireEditor`):
```javascript
async function requireEditor(ctx, next) {
  const userId = ctx.state.user.id;
  const [rows] = await pool.query('SELECT role FROM `user` WHERE id = ?', [userId]);
  if (rows.length === 0 || rows[0].role !== 'editor') {
    return fail(ctx, '权限不足，仅数据记录员可查看队服统计', 403);
  }
  return next();
}
```

---

## Testing Strategy
- Add unit tests for API endpoints verifying role restriction (`member` receives 403, `editor` receives 200).
- Run production build to ensure client compiles.

---

## Success Criteria
1. **Access Control**: Only `role = 'editor'` users can retrieve or edit uniform/physical data. Admin or captain users should get 403 if they try to access (per strict request, though we should ask first).
2. **PC Layout**: The page exhibits a wide, multi-column desktop layout on screen widths $> 960px$, showing all fields on a single row without wrapping.
3. **Database Performance**: Query utilizes `jersey_number` index and runs in $< 50ms$ even with large player datasets.

---

## Open Questions
1. **Strictly Editor Role?**: The prompt requested "仅 editor role 的用户能够使用". Should `admin` users be blocked too, or should `admin` be allowed as a fallback? We will implement it strictly for `editor` unless specified otherwise.
2. **Size List Options**: Do we restrict the `shirt_size` input to a picker list like `['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL']`? We will implement a dropdown picker with these values for a clean UI.
