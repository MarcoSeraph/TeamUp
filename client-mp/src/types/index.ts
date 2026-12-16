export type UserRole = 'admin' | 'captain' | 'editor' | 'member' | 'pending'
export type MatchType = 'friendly' | 'league' | 'cup'
export type MatchStatus = 'open' | 'full' | 'closed' | 'completed' | 'cancelled'

export interface BranchInfo {
  id: number
  name: string
  city: string
  code: string
  logo_url: string
  description?: string
  is_active: number
}

export interface UserInfo {
  id: number
  username: string
  nickname: string
  position: string
  avatar_url: string
  phone: string
  role: UserRole
  jersey_number?: number
  ability_tier?: 'A' | 'B' | 'C' | 'D'
  branch_id?: number
  branch_name?: string
}

export interface MatchInfo {
  id: number
  title: string
  match_date: string
  end_time?: string
  location: string
  max_players: number
  cost_per_person: number
  description: string
  status: MatchStatus
  type: MatchType
  creator_id: number
  creator_nickname: string
  confirmed_count: number
  waiting_count: number
  guests_count: number
  created_at: string
  has_stats?: boolean
  branch_id?: number
  branch_name?: string
}

export interface SignupInfo {
  id: number
  match_id: number
  user_id: number
  status: 'confirmed' | 'waiting' | 'cancelled'
  nickname: string
  position: string
  avatar_url: string
  guests_count?: number
  signed_up_at: string
}

export interface ApiResponse<T = unknown> {
  code: number
  data: T
  msg: string
}

export interface LoginData {
  token: string
  user: UserInfo
}

export interface RegisterParams {
  username: string
  password: string
  jersey_number?: number
  position: string
}

export interface MatchCreateParams {
  title: string
  match_date: string
  location: string
  max_players: number
  cost_per_person: number
  description: string
  type: MatchType
}

export interface MatchListData {
  list: MatchInfo[]
  total: number
}

export interface MatchDetailData {
  match: MatchInfo
  confirmed: SignupInfo[]
  waiting: SignupInfo[]
  my_signup: SignupInfo | null
}

export interface HomeStats {
  upcoming_count: number
  my_signups: number
  total_played: number
}

export interface HomeData {
  stats: HomeStats
  upcoming_matches: MatchInfo[]
}

// ---------- Club Management & Stats Types ----------

export interface PlayerInfo extends UserInfo {
  created_at: string
}

export interface PlayerAddParams {
  username: string
  jersey_number?: number
  phone?: string
  position?: string
}

export interface MatchPlayerStat {
  user_id: number
  nickname: string
  avatar_url: string
  position: string
  goals: number
  assists: number
}

export interface MatchStatsSubmitItem {
  user_id: number
  goals: number
  assists: number
}

export interface LeaderboardEntry {
  user_id: number
  nickname: string
  avatar_url: string
  position: string
  total_goals?: number
  total_assists?: number
  attended?: number
  attendance_rate?: number
}

export interface LeaderboardData {
  goals: LeaderboardEntry[]
  assists: LeaderboardEntry[]
  attendance: LeaderboardEntry[]
  total_matches: number
}

// ---------- Lineup / Tactical Board Types ----------

export interface LineupInfo {
  id: number
  match_id: number
  set_number: number
  formation: string
  team_size: number
  status: 'draft' | 'published'
  notes: string | null
  created_by: number
  creator_nickname?: string
  published_at: string | null
  created_at: string
  updated_at: string
}

export interface LineupPlayerInfo {
  id: number
  lineup_id: number
  user_id: number
  pos_x: number
  pos_y: number
  position_label: string | null
  jersey_number: number | null
  username?: string
  nickname?: string
  avatar_url?: string
  position?: string
}

export interface LineupSetData {
  set_number: number
  lineup: LineupInfo | null
  players: LineupPlayerInfo[]
}

export interface LineupData {
  lineups: LineupSetData[]
}

export interface LineupSaveParams {
  set_number: number
  formation: string
  team_size: number
  notes?: string
  players: Array<{
    user_id: number
    pos_x: number
    pos_y: number
    position_label?: string
    nickname?: string
    jersey_number?: number | null
  }>
}

// ---------- WeChat Mini Program Login (wx-login) ----------

export interface WxAuthData {
  /** ok = 已绑定/已建号并签发 token；unbound = 微信未绑定任何账号 */
  status: 'ok' | 'unbound'
  token?: string
  user?: UserInfo
  /** status=unbound 时返回，供 /auth/wx-bind 与 /auth/wx-create 消费（10 分钟有效） */
  bind_ticket?: string
}
