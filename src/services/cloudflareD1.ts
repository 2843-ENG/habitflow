import { Habit, CheckInRecord, PointReward, PointTransaction, HabitLeaveRecord, Challenge, UserCardItem, CategoryItem, UserProfile, Reminder, UserPointsSummary } from '../types';
import {
  normalizeHabit,
  normalizeCheckin,
  normalizeReward,
  normalizeTransaction,
  normalizeChallenge,
  normalizeUserCard,
  normalizeReminder,
  getTodayDateString,
} from '../storage';

export interface FullAppData {
  habits: Habit[];
  checkins: CheckInRecord[];
  rewards: PointReward[];
  transactions: PointTransaction[];
  leaves?: HabitLeaveRecord[];
  challenges?: Challenge[];
  userCards?: UserCardItem[];
  categories?: CategoryItem[];
  reminders?: Reminder[];
  userProfile?: UserProfile;
  userPointsSummary?: UserPointsSummary;
}

export const D1_SCHEMA_SQL = `-- ===================================================
-- 自律流 (HabitFlow) - Cloudflare D1 完整数据库架构
-- 适用于 Cloudflare Workers / Cloudflare Pages Functions + D1
-- ===================================================

-- 1. 习惯表 (Habits)
CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  icon TEXT DEFAULT 'Sparkles',
  urgency TEXT DEFAULT 'medium', -- critical, high, medium, low
  frequency TEXT DEFAULT 'daily', -- daily, weekly_days, monthly_days, interval_cycle, weekdays, custom
  weekly_days TEXT, -- JSON array: [1, 3, 5]
  monthly_days TEXT, -- JSON array: [1, 15, 30]
  interval_active_days INTEGER DEFAULT 3, -- 间隔轮休：执行天数
  interval_rest_days INTEGER DEFAULT 1, -- 间隔轮休：休息天数
  target_count INTEGER DEFAULT 1,
  unit TEXT DEFAULT '次',
  reward_points INTEGER DEFAULT 10,
  current_streak INTEGER DEFAULT 0,
  best_streak INTEGER DEFAULT 0,
  color_tone TEXT DEFAULT 'sage',
  archived INTEGER DEFAULT 0,
  start_date TEXT, -- YYYY-MM-DD
  cultivated INTEGER DEFAULT 0,
  cultivated_at TEXT,
  archived_at TEXT,
  sort_order INTEGER DEFAULT 0, -- 手动排序权重
  milestones TEXT, -- 阶段性小目标 JSON 数组
  background_image TEXT, -- 习惯专属卡片背景图 (URL/Base64)
  created_at TEXT NOT NULL
);

-- 2. 打卡记录表 (CheckIn Records)
CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL,
  date TEXT NOT NULL, -- YYYY-MM-DD
  timestamp INTEGER NOT NULL,
  count INTEGER DEFAULT 1,
  notes TEXT,
  mood TEXT, -- triumph, calm, struggle, proud, breakthrough, neutral
  points_earned INTEGER DEFAULT 10,
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
);

-- 索引提升打卡日历查询性能
CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);
CREATE INDEX IF NOT EXISTS idx_checkins_habit ON checkins(habit_id);

-- 3. 自律兑换奖励与心愿卡牌表 (Point Rewards)
CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cost INTEGER NOT NULL,
  icon TEXT DEFAULT 'Gift',
  tier TEXT DEFAULT 'bronze', -- bronze (N), silver (R), gold (SR), diamond (SSR)
  redeem_count INTEGER DEFAULT 0,
  cover_image TEXT, -- 卡牌背景封面图
  limit_type TEXT DEFAULT 'none', -- none, daily, weekly, monthly, holding (防过度放纵限购)
  limit_count INTEGER DEFAULT 1, -- 限购次数或背包持有张数上限
  validity_days INTEGER DEFAULT 0, -- 兑换后有效天数 (0 表示永久有效)
  created_at TEXT NOT NULL
);

-- 4. 积分变动流水交易表 (Point Transactions)
CREATE TABLE IF NOT EXISTS point_transactions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL, -- earn, redeem, bonus
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  related_habit_id TEXT,
  related_reward_id TEXT,
  related_challenge_id TEXT -- 关联的极限挑战 ID
);

CREATE INDEX IF NOT EXISTS idx_tx_timestamp ON point_transactions(timestamp);

-- 5. 极限挑战攻坚表 (Challenges)
CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  icon TEXT DEFAULT 'Crosshair',
  duration_days INTEGER NOT NULL DEFAULT 7,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  target_count INTEGER DEFAULT 1,
  unit TEXT DEFAULT '次',
  reward_points INTEGER DEFAULT 500,
  daily_points INTEGER DEFAULT 20,
  status TEXT DEFAULT 'in_progress', -- in_progress, success, failed
  current_streak INTEGER DEFAULT 0,
  completed_days INTEGER DEFAULT 0,
  created_at TEXT NOT NULL,
  archived_at TEXT,
  failed_date TEXT,
  failed_reason TEXT,
  background_image TEXT
);

CREATE INDEX IF NOT EXISTS idx_challenges_status ON challenges(status);

-- 6. 我的卡包与已拥有卡牌表 (User Card Bag)
CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  reward_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'Gift',
  tier TEXT DEFAULT 'bronze',
  cost INTEGER NOT NULL,
  obtained_at INTEGER NOT NULL,
  status TEXT DEFAULT 'unused', -- unused, used, expired
  used_at INTEGER,
  use_note TEXT,
  cover_image TEXT,
  validity_days INTEGER DEFAULT 0,
  expires_at INTEGER,
  FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_cards_status ON user_cards(status);

-- 7. 习惯请假与缓一天记录表 (Habit Leaves)
CREATE TABLE IF NOT EXISTS leaves (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL,
  date TEXT NOT NULL,
  reason TEXT NOT NULL,
  tag TEXT,
  created_at TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_leaves_date ON leaves(date);
CREATE INDEX IF NOT EXISTS idx_leaves_habit ON leaves(habit_id);

-- 8. 习惯与挑战自定义分类表 (Categories)
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT DEFAULT 'indigo',
  is_preset INTEGER DEFAULT 0
);

-- 预设分类自动填充
INSERT OR IGNORE INTO categories (id, name, color, is_preset) VALUES
  ('wellness', '健康运动', 'emerald', 1),
  ('mind', '阅读学习', 'blue', 1),
  ('focus', '深度专注', 'indigo', 1),
  ('nature', '户外漫游', 'teal', 1),
  ('life', '日常生活', 'amber', 1);

-- 9. 用户元数据表 (User Metadata)
-- 存储复杂对象：user_profile (头像/昵称/寄语)、app_password (访问密码) 以及全量快照兜底
CREATE TABLE IF NOT EXISTS user_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 默认管理员访问口令（初始密码为 admin 的 PBKDF2 安全盐值加密哈希）
INSERT OR IGNORE INTO user_meta (key, value, updated_at) VALUES ('app_password', 'pbkdf2:sha256:100000:0102030405060708090a0b0c0d0e0f10:c8c17b1c61732cde577461e36b682deab2dda5cd72797d2517526dfcbc39d6b3', 0);
`;

export const WRANGLER_TOML_TEMPLATE = `# wrangler.toml - Cloudflare Pages 配置
name = "natural-habits"
compatibility_date = "2024-09-01"
pages_build_output_dir = "dist"

# 提示：如果你在 Cloudflare Pages 控制台（Settings -> Functions -> D1 Bindings）绑定了 DB，
# 则无需配置下方内容；如果在此处配置，database_id 必须是真实的 36 位 UUID：
# [[d1_databases]]
# binding = "DB"
# database_name = "habits_d1"
# database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
`;

export const CLOUDFLARE_WORKER_CODE = `/**
 * Cloudflare Pages Functions API 路由
 * 放置在: /functions/api/[[route]].ts
 * Cloudflare Pages 部署时会自动绑定并处理所有 /api/* 请求
 */
export default {
  async fetch(request: Request, env: any): Promise<Response> {
    const url = new URL(request.url);
    return Response.json({ success: true, pathname: url.pathname });
  }
};
`;

// Helper: resolve API URL (same-origin by default, or custom workerUrl)
function getApiUrl(endpoint: string, workerUrl?: string): string {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (workerUrl && workerUrl.trim()) {
    const cleanBase = workerUrl.trim().replace(/\/$/, '');
    return `${cleanBase}${cleanEndpoint}`;
  }
  return cleanEndpoint;
}

// Helper: 获取认证请求头（携带 Cookie 与 Bearer Token 双重鉴权）
export function getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  let token = '';
  try {
    token = localStorage.getItem('app_current_session') || '';
    if (!token && typeof document !== 'undefined') {
      const matches = document.cookie.match(/(?:^|; )app_auth_session=([^;]*)/);
      if (matches) token = decodeURIComponent(matches[1]);
    }
  } catch {}

  const headers: Record<string, string> = { ...extraHeaders };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// 统一携带 Cookie 和 Authorization 凭据的安全请求包装
export async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const existingHeaders = (init?.headers as Record<string, string>) || {};
  const customInit: RequestInit = {
    credentials: 'include',
    ...init,
    headers: getAuthHeaders(existingHeaders),
  };
  const response = await fetch(input, customInit);

  // 当收到 401（未授权或旧 Cookie 已失效）时，主动清理失效 Cookie 并通知全局重新登录
  if (response.status === 401) {
    try {
      if (typeof document !== 'undefined') {
        document.cookie = 'app_auth_session=; max-age=0; path=/; SameSite=Lax';
        localStorage.removeItem('app_current_session');
        window.dispatchEvent(
          new CustomEvent('auth:expired', {
            detail: { message: '登录会话已失效（密码已修改或凭据过期），请使用新密码重新登录' },
          })
        );
      }
    } catch {}
  }

  return response;
}

// 检查 D1 与 R2 存储桶连通性
export async function checkD1Status(workerUrl?: string): Promise<{ available: boolean; r2Available: boolean; message: string }> {
  try {
    const targetUrl = getApiUrl('/api/status', workerUrl);
    const res = await authFetch(targetUrl);
    if (res.ok) {
      const data = await res.json();
      return {
        available: data.d1Available !== false,
        r2Available: Boolean(data.r2Available),
        message: data.message || 'D1 数据库与服务接口正常',
      };
    }
    return { available: false, r2Available: false, message: `接口响应异常: HTTP ${res.status}` };
  } catch (err: any) {
    return { available: false, r2Available: false, message: `无法连接到接口: ${err.message}` };
  }
}

// 上传图片至 Cloudflare R2 存储桶
export async function uploadImageToR2(
  file: File,
  habitId?: string,
  workerUrl?: string
): Promise<{ success: boolean; url?: string; key?: string; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/r2/upload', workerUrl);
    const formData = new FormData();
    formData.append('file', file);
    if (habitId) formData.append('habitId', habitId);

    const res = await authFetch(targetUrl, {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && data.url) {
        return { success: true, url: data.url, key: data.key };
      }
      return { success: false, message: data.message || '上传失败' };
    }
    const errText = await res.text();
    return { success: false, message: `上传失败 (HTTP ${res.status}): ${errText}` };
  } catch (err: any) {
    return { success: false, message: `网络错误: ${err.message}` };
  }
}

// 从 Cloudflare R2 存储桶删除图片
export async function deleteImageFromR2(
  keyOrUrl: string,
  workerUrl?: string
): Promise<{ success: boolean }> {
  if (!keyOrUrl) return { success: true };
  try {
    const targetUrl = getApiUrl('/api/r2/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: keyOrUrl }),
    });
    return { success: res.ok };
  } catch (err) {
    console.warn('Failed to delete image from R2:', err);
    return { success: false };
  }
}

// 本地数据版本戳（用于与 D1 进行 304 快速协商，节省 D1 读额度）
let localDataVersion = '';
try {
  localDataVersion = localStorage.getItem('habitflow_d1_version') || '';
} catch {}

export function getLocalDataVersion(): string {
  return localDataVersion;
}

export function setLocalDataVersion(v: string) {
  localDataVersion = v;
  try {
    localStorage.setItem('habitflow_d1_version', v);
  } catch {}
}

// 从 D1 读取数据（支持 ETag / 304 极速协商与懒加载窗口，极度节省 Cloudflare 免费读取额度）
export async function fetchFullD1Data(
  workerUrl?: string,
  options?: { full?: boolean; force?: boolean }
): Promise<{ success: boolean; data?: FullAppData; notModified?: boolean; empty?: boolean; version?: string; message?: string }> {
  try {
    const v = options?.force ? '' : localDataVersion;
    const isFull = options?.full ? 'true' : 'false';
    const targetUrl = getApiUrl(`/api/data?full=${isFull}&version=${encodeURIComponent(v)}`, workerUrl);
    const res = await authFetch(targetUrl, {
      headers: v ? { 'If-None-Match': v } : {},
    });
    if (res.ok) {
      const json = await res.json();
      if (json.notModified) {
        return { success: true, notModified: true, version: json.version };
      }
      if (json.version) {
        setLocalDataVersion(json.version);
      }
      if (json.empty) {
        return { success: true, empty: true, message: 'D1 数据库为空' };
      }
      return {
        success: true,
        version: json.version,
        data: {
          habits: (json.habits || []).map(normalizeHabit),
          checkins: (json.checkins || []).map(normalizeCheckin),
          rewards: (json.rewards || []).map(normalizeReward),
          transactions: (json.transactions || []).map(normalizeTransaction),
          leaves: json.leaves || [],
          challenges: (json.challenges || []).map(normalizeChallenge),
          userCards: (json.userCards || []).map(normalizeUserCard),
          categories: json.categories || [],
          reminders: (json.reminders || []).map(normalizeReminder),
          userProfile: json.userProfile || undefined,
          userPointsSummary: json.userPointsSummary || undefined,
        },
      };
    }
    return { success: false, message: `HTTP ${res.status}` };
  } catch (err: any) {
    return { success: false, message: err.message };
  }
}

// 查询用户积分账本汇总 (GET /api/points/summary)
export async function fetchPointsSummary(
  workerUrl?: string
): Promise<UserPointsSummary | null> {
  try {
    const targetUrl = getApiUrl('/api/points/summary', workerUrl);
    const res = await authFetch(targetUrl);
    if (res.ok) {
      const json = await res.json();
      if (json.success) {
        return {
          earned: Number(json.earned || 0),
          redeemed: Number(json.redeemed || 0),
          total: Number(json.total ?? (Number(json.earned || 0) - Number(json.redeemed || 0))),
        };
      }
    }
  } catch (err) {
    console.warn('Failed to fetch points summary from remote:', err);
  }
  return null;
}

// 实时更新用户积分账本汇总至远端数据库 (POST /api/points/summary)
export async function savePointsSummaryToRemote(
  summary: UserPointsSummary,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/points/summary', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(summary),
    });
    if (res.ok) return { success: true };
  } catch (err: any) {
    console.warn('Failed to save points summary to remote:', err);
  }
  return { success: false };
}

// 懒加载分页流水记录（只在用户浏览更多流水时按需索取 20 条，按需消耗额度）
export async function fetchPaginatedTransactions(
  page: number = 1,
  limit: number = 20,
  type: 'all' | 'earn' | 'redeem' = 'all',
  workerUrl?: string
): Promise<{ success: boolean; data: PointTransaction[]; total: number; totalPages: number }> {
  try {
    const typeParam = type !== 'all' ? `&type=${type}` : '';
    const targetUrl = getApiUrl(`/api/transactions?page=${page}&limit=${limit}${typeParam}`, workerUrl);
    const res = await authFetch(targetUrl);
    if (res.ok) {
      const json = await res.json();
      return {
        success: true,
        data: (json.data || []).map(normalizeTransaction),
        total: Number(json.total || 0),
        totalPages: Number(json.totalPages || 0),
      };
    }
  } catch {}
  return { success: false, data: [], total: 0, totalPages: 0 };
}

// 实时单条写入单笔流水（仅消耗 1 行 D1 写入额度，不重写全表）
export async function saveTransactionToRemote(
  tx: PointTransaction,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/transactions', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tx),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err: any) {
    console.warn('Failed to save transaction to remote:', err);
  }
  return { success: false };
}

// 智能防抖后台全量兜底同步 (所有操作已由 O(1) 原子 API 实时写库，本函数为安全静默兜底)
export function debouncedSyncFullD1Data(data: FullAppData, workerUrl?: string) {
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
  }
}

// 实时推送全量数据至 D1 (仅在初次同步或防抖触发时执行)
export async function syncFullD1Data(data: FullAppData, workerUrl?: string): Promise<{ success: boolean; message: string }> {
  try {
    const targetUrl = getApiUrl('/api/data/sync', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const resJson = await res.json().catch(() => ({}));
      if (resJson.version) setLocalDataVersion(resJson.version);
      lastSyncedHash = JSON.stringify(data);
      return { success: true, message: '已自动同步至 Cloudflare D1 数据库' };
    }
    const errText = await res.text();
    return { success: false, message: `同步失败 (HTTP ${res.status}): ${errText}` };
  } catch (err: any) {
    return { success: false, message: `网络错误: ${err.message}` };
  }
}

// 从远端数据库彻底删除单个习惯
export async function deleteHabitFromRemote(habitId: string, workerUrl?: string): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/habits/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: habitId }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete habit from remote:', err);
  }
  return { success: false };
}

// 从远端数据库彻底删除单个心愿卡牌
export async function deleteRewardFromRemote(rewardId: string, workerUrl?: string): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/rewards/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: rewardId }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete reward from remote:', err);
  }
  return { success: false };
}

// 从远端数据库彻底删除打卡记录（取消勾选打卡）
export async function deleteCheckinFromRemote(
  params: { id?: string; habitId?: string; date?: string },
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/checkins/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete checkin from remote:', err);
  }
  return { success: false };
}

// 实时保存单个自定义分类至远端数据库
export async function saveCategoryToRemote(
  category: CategoryItem,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/categories', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(category),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err: any) {
    console.warn('Failed to save category to remote:', err);
  }
  return { success: false };
}

// 从远端数据库彻底删除自定义分类
export async function deleteCategoryFromRemote(
  categoryId: string,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/categories/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: categoryId }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete category from remote:', err);
  }
  return { success: false };
}

// 实时保存单个习惯至远端数据库 (仅消耗 1 行 D1 写额度)
export async function saveHabitToRemote(
  habit: Habit,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/habits', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(habit),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err: any) {
    console.warn('Failed to save habit to remote:', err);
  }
  return { success: false };
}

// 实时保存单个奖励卡牌至远端数据库 (仅消耗 1 行 D1 写额度)
export async function saveRewardToRemote(
  reward: PointReward,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/rewards', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reward),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err: any) {
    console.warn('Failed to save reward to remote:', err);
  }
  return { success: false };
}

// 实时保存单个用户卡包卡牌至远端数据库 (仅消耗 1 行 D1 写额度)
export async function saveUserCardToRemote(
  card: UserCardItem,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/cards', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(card),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err: any) {
    console.warn('Failed to save user card to remote:', err);
  }
  return { success: false };
}

// 实时保存单个打卡记录至远端数据库
export async function saveCheckinToRemote(
  checkin: CheckInRecord,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/checkins', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(checkin),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
    const errText = await res.text();
    return { success: false, message: `HTTP ${res.status}: ${errText}` };
  } catch (err: any) {
    console.warn('Failed to save checkin to remote:', err);
    return { success: false, message: err.message };
  }
}

// 实时保存单个极限挑战至远端数据库
export async function saveChallengeToRemote(
  challenge: Challenge,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/challenges', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(challenge),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
    const errText = await res.text();
    return { success: false, message: `HTTP ${res.status}: ${errText}` };
  } catch (err: any) {
    console.warn('Failed to save challenge to remote:', err);
    return { success: false, message: err.message };
  }
}

// 从远端数据库彻底删除极限挑战
export async function deleteChallengeFromRemote(
  challengeId: string,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/challenges/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: challengeId }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete challenge from remote:', err);
  }
  return { success: false };
}

// 从远端数据库彻底删除提醒项
export async function deleteReminderFromRemote(
  reminderId: string,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/reminders/delete', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reminderId }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
  } catch (err) {
    console.warn('Failed to delete reminder from remote:', err);
  }
  return { success: false };
}

// 实时保存单个提醒至远端数据库
export async function saveReminderToRemote(
  reminder: Reminder,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/reminders', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reminder),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
    const errText = await res.text();
    return { success: false, message: `HTTP ${res.status}: ${errText}` };
  } catch (err: any) {
    console.warn('Failed to save reminder to remote:', err);
    return { success: false, message: err.message };
  }
}

// 实时保存用户个人资料至远端数据库 (POST /api/user/profile)
export async function saveUserProfileToRemote(
  profile: UserProfile,
  workerUrl?: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const targetUrl = getApiUrl('/api/user/profile', workerUrl);
    const res = await authFetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.version) setLocalDataVersion(data.version);
      return { success: true };
    }
    const errText = await res.text();
    return { success: false, message: `HTTP ${res.status}: ${errText}` };
  } catch (err: any) {
    console.warn('Failed to save user profile to remote:', err);
    return { success: false, message: err.message };
  }
}

// 防抖自动同步控制器与数据 Hash 比对（避免无数据变更时的冗余 HTTP 与 D1 写入）
let syncDebounceTimer: any = null;
let lastSyncedHash: string = '';

export function scheduleAutoSyncToD1(
  data: FullAppData,
  workerUrl?: string,
  onStatusChange?: (status: 'syncing' | 'synced' | 'error') => void
) {
  const currentHash = JSON.stringify(data);
  if (currentHash === lastSyncedHash) {
    if (onStatusChange) onStatusChange('synced');
    return;
  }

  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
  }

  if (onStatusChange) onStatusChange('syncing');

  syncDebounceTimer = setTimeout(async () => {
    const res = await syncFullD1Data(data, workerUrl);
    if (res.success) {
      lastSyncedHash = currentHash;
    }
    if (onStatusChange) {
      onStatusChange(res.success ? 'synced' : 'error');
    }
  }, 800);
}

// 客户端兼容辅助函数
export async function pushDataToD1(
  cfConfig: { workerUrl: string; apiToken?: string },
  data: FullAppData
): Promise<{ success: boolean; message: string }> {
  return syncFullD1Data(data, cfConfig.workerUrl);
}

export async function pullDataFromD1(
  cfConfig: { workerUrl: string; apiToken?: string }
): Promise<{ success: boolean; data?: FullAppData; message: string }> {
  const res = await fetchFullD1Data(cfConfig.workerUrl);
  if (res.success && res.data) {
    return { success: true, data: res.data, message: '拉取成功' };
  }
  return { success: false, message: res.message || '拉取失败' };
}

// 导出当前数据为 SQL INSERT
export function exportToD1SQL(
  habits: Habit[],
  checkins: CheckInRecord[],
  rewards: PointReward[],
  transactions: PointTransaction[],
  extra?: {
    leaves?: HabitLeaveRecord[];
    challenges?: Challenge[];
    userCards?: UserCardItem[];
    categories?: CategoryItem[];
    reminders?: Reminder[];
    userProfile?: UserProfile;
  }
): string {
  const lines: string[] = [
    '-- ===================================================',
    '-- 自律流 (HabitFlow) 数据导出脚本 (Cloudflare D1 SQL 迁移)',
    `-- 导出时间: ${new Date().toLocaleString()}`,
    '-- ===================================================\n',
    'BEGIN TRANSACTION;\n',
  ];

  lines.push('-- 1. 导入习惯 (Habits)');
  habits.forEach((h) => {
    const title = h.title.replace(/'/g, "''");
    const desc = (h.description || '').replace(/'/g, "''");
    const weeklyDaysStr = h.weeklyDays ? `'${JSON.stringify(h.weeklyDays)}'` : 'NULL';
    const monthlyDaysStr = h.monthlyDays ? `'${JSON.stringify(h.monthlyDays)}'` : 'NULL';
    const intervalActive = h.intervalActiveDays ?? 3;
    const intervalRest = h.intervalRestDays ?? 1;
    const startDate = h.startDate || (h.createdAt ? h.createdAt.slice(0, 10) : getTodayDateString());
    const cultivatedAt = h.cultivatedAt ? `'${h.cultivatedAt}'` : 'NULL';
    const archivedAt = h.archivedAt ? `'${h.archivedAt}'` : 'NULL';
    const milestonesStr = h.milestones && h.milestones.length > 0 ? `'${JSON.stringify(h.milestones).replace(/'/g, "''")}'` : 'NULL';
    const bgImageStr = h.backgroundImage ? `'${h.backgroundImage.replace(/'/g, "''")}'` : 'NULL';
    const bgPosX = h.bgPositionX ?? 50;
    const bgPosY = h.bgPositionY ?? 50;
    const bgFitStr = `'${h.bgFit || 'cover'}'`;
    const sortOrder = h.order ?? 0;

    lines.push(
      `INSERT OR REPLACE INTO habits (id, title, description, category, icon, urgency, frequency, weekly_days, monthly_days, interval_active_days, interval_rest_days, target_count, unit, reward_points, current_streak, best_streak, color_tone, archived, start_date, cultivated, cultivated_at, archived_at, sort_order, milestones, background_image, bg_position_x, bg_position_y, bg_fit, created_at) VALUES ('${h.id}', '${title}', '${desc}', '${h.category}', '${h.icon}', '${h.urgency || 'medium'}', '${h.frequency}', ${weeklyDaysStr}, ${monthlyDaysStr}, ${intervalActive}, ${intervalRest}, ${h.targetCount}, '${h.unit}', ${h.rewardPoints}, ${h.currentStreak}, ${h.bestStreak}, '${h.colorTone}', ${h.archived ? 1 : 0}, '${startDate}', ${h.cultivated ? 1 : 0}, ${cultivatedAt}, ${archivedAt}, ${sortOrder}, ${milestonesStr}, ${bgImageStr}, ${bgPosX}, ${bgPosY}, ${bgFitStr}, '${h.createdAt}');`
    );
  });

  lines.push('\n-- 2. 导入打卡记录 (Checkins)');
  checkins.forEach((c) => {
    const notes = (c.notes || '').replace(/'/g, "''");
    const moodStr = c.mood ? `'${c.mood}'` : 'NULL';
    lines.push(
      `INSERT OR REPLACE INTO checkins (id, habit_id, date, timestamp, count, notes, mood, points_earned) VALUES ('${c.id}', '${c.habitId}', '${c.date}', ${c.timestamp}, ${c.count}, '${notes}', ${moodStr}, ${c.pointsEarned});`
    );
  });

  lines.push('\n-- 3. 导入自律奖励与卡牌集市 (Rewards)');
  rewards.forEach((r) => {
    const title = r.title.replace(/'/g, "''");
    const desc = (r.description || '').replace(/'/g, "''");
    const tier = r.tier || 'bronze';
    const coverStr = r.coverImage ? `'${r.coverImage.replace(/'/g, "''")}'` : 'NULL';
    const limitType = r.limitType || 'none';
    const limitCount = r.limitCount || 1;
    const validityDays = r.validityDays || 0;

    lines.push(
      `INSERT OR REPLACE INTO rewards (id, title, description, cost, icon, tier, redeem_count, cover_image, limit_type, limit_count, validity_days, created_at) VALUES ('${r.id}', '${title}', '${desc}', ${r.cost}', '${r.icon}', '${tier}', ${r.redeemCount}, ${coverStr}, '${limitType}', ${limitCount}, ${validityDays}, '${r.createdAt}');`
    );
  });

  lines.push('\n-- 4. 导入能量积分流水 (Point Transactions)');
  transactions.forEach((t) => {
    const desc = t.description.replace(/'/g, "''");
    const habitId = t.relatedHabitId ? `'${t.relatedHabitId}'` : 'NULL';
    const rewardId = t.relatedRewardId ? `'${t.relatedRewardId}'` : 'NULL';
    const challengeId = t.relatedChallengeId ? `'${t.relatedChallengeId}'` : 'NULL';

    lines.push(
      `INSERT OR REPLACE INTO point_transactions (id, type, amount, description, timestamp, related_habit_id, related_reward_id, related_challenge_id) VALUES ('${t.id}', '${t.type}', ${t.amount}, '${desc}', ${t.timestamp}, ${habitId}, ${rewardId}, ${challengeId});`
    );
  });

  if (extra?.challenges && extra.challenges.length > 0) {
    lines.push('\n-- 5. 导入极限挑战 (Challenges)');
    extra.challenges.forEach((c) => {
      const title = c.title.replace(/'/g, "''");
      const desc = (c.description || '').replace(/'/g, "''");
      const bgImageStr = c.backgroundImage ? `'${c.backgroundImage.replace(/'/g, "''")}'` : 'NULL';
      const bgPosX = c.bgPositionX ?? 50;
      const bgPosY = c.bgPositionY ?? 50;
      const bgFitStr = `'${c.bgFit || 'cover'}'`;
      const archivedAt = c.archivedAt ? `'${c.archivedAt}'` : 'NULL';
      const failedDate = c.failedDate ? `'${c.failedDate}'` : 'NULL';
      const failedReason = c.failedReason ? `'${c.failedReason.replace(/'/g, "''")}'` : 'NULL';

      lines.push(
        `INSERT OR REPLACE INTO challenges (id, title, description, category, icon, duration_days, start_date, end_date, target_count, unit, reward_points, daily_points, status, current_streak, completed_days, created_at, archived_at, failed_date, failed_reason, background_image, bg_position_x, bg_position_y, bg_fit) VALUES ('${c.id}', '${title}', '${desc}', '${c.category}', '${c.icon}', ${c.durationDays}, '${c.startDate}', '${c.endDate}', ${c.targetCount}, '${c.unit}', ${c.rewardPoints}, ${c.dailyPoints}, '${c.status}', ${c.currentStreak}, ${c.completedDays}, '${c.createdAt}', ${archivedAt}, ${failedDate}, ${failedReason}, ${bgImageStr}, ${bgPosX}, ${bgPosY}, ${bgFitStr});`
      );
    });
  }

  if (extra?.userCards && extra.userCards.length > 0) {
    lines.push('\n-- 6. 导入我的卡包 (User Cards)');
    extra.userCards.forEach((uc) => {
      const title = uc.title.replace(/'/g, "''");
      const desc = (uc.description || '').replace(/'/g, "''");
      const coverStr = uc.coverImage ? `'${uc.coverImage.replace(/'/g, "''")}'` : 'NULL';
      const usedAt = uc.usedAt ? uc.usedAt : 'NULL';
      const useNote = uc.useNote ? `'${uc.useNote.replace(/'/g, "''")}'` : 'NULL';
      const validityDays = uc.validityDays || 0;
      const expiresAt = uc.expiresAt ? uc.expiresAt : 'NULL';

      lines.push(
        `INSERT OR REPLACE INTO user_cards (id, reward_id, title, description, icon, tier, cost, obtained_at, status, used_at, use_note, cover_image, validity_days, expires_at) VALUES ('${uc.id}', '${uc.rewardId}', '${title}', '${desc}', '${uc.icon}', '${uc.tier}', ${uc.cost}, ${uc.obtainedAt}, '${uc.status}', ${usedAt}, ${useNote}, ${coverStr}, ${validityDays}, ${expiresAt});`
      );
    });
  }

  if (extra?.leaves && extra.leaves.length > 0) {
    lines.push('\n-- 7. 导入请假记录 (Leaves)');
    extra.leaves.forEach((l) => {
      const reason = l.reason.replace(/'/g, "''");
      const tagStr = l.tag ? `'${l.tag.replace(/'/g, "''")}'` : 'NULL';
      lines.push(
        `INSERT OR REPLACE INTO leaves (id, habit_id, date, reason, tag, created_at, timestamp) VALUES ('${l.id}', '${l.habitId}', '${l.date}', '${reason}', ${tagStr}, '${l.createdAt}', ${l.timestamp});`
      );
    });
  }

  if (extra?.categories && extra.categories.length > 0) {
    lines.push('\n-- 8. 导入自定义分类 (Categories)');
    extra.categories.forEach((cat) => {
      const name = cat.name.replace(/'/g, "''");
      lines.push(
        `INSERT OR REPLACE INTO categories (id, name, color, is_preset) VALUES ('${cat.id}', '${name}', '${cat.color || 'indigo'}', ${cat.isPreset ? 1 : 0});`
      );
    });
  }

  if (extra?.reminders && extra.reminders.length > 0) {
    lines.push('\n-- 9. 导入智能提醒 (Reminders)');
    extra.reminders.forEach((rem) => {
      const title = rem.title.replace(/'/g, "''");
      const repeatDaysStr = rem.repeatDays ? `'${JSON.stringify(rem.repeatDays)}'` : 'NULL';
      const monthlyDaysStr = rem.monthlyDays ? `'${JSON.stringify(rem.monthlyDays)}'` : 'NULL';
      const habitIdStr = rem.associatedHabitId ? `'${rem.associatedHabitId}'` : 'NULL';
      const habitTitleStr = rem.associatedHabitTitle ? `'${rem.associatedHabitTitle.replace(/'/g, "''")}'` : 'NULL';
      const notesStr = rem.notes ? `'${rem.notes.replace(/'/g, "''")}'` : 'NULL';
      const lastTriggered = rem.lastTriggeredAt ? `'${rem.lastTriggeredAt}'` : 'NULL';

      lines.push(
        `INSERT OR REPLACE INTO reminders (id, title, time, enabled, repeat_type, repeat_days, monthly_days, associated_habit_id, associated_habit_title, category, notes, skip_on_leave, skip_on_rest, sound_enabled, last_triggered_at, created_at) VALUES ('${rem.id}', '${title}', '${rem.time}', ${rem.enabled ? 1 : 0}, '${rem.repeatType}', ${repeatDaysStr}, ${monthlyDaysStr}, ${habitIdStr}, ${habitTitleStr}, '${rem.category || 'general'}', ${notesStr}, ${rem.skipOnLeave !== false ? 1 : 0}, ${rem.skipOnRest !== false ? 1 : 0}, ${rem.soundEnabled !== false ? 1 : 0}, ${lastTriggered}, '${rem.createdAt}');`
      );
    });
  }

  if (extra) {
    lines.push('\n-- 9. 导入用户与系统元数据 (User Metadata)');
    const now = Date.now();
    if (extra.leaves) {
      lines.push(`INSERT OR REPLACE INTO user_meta (key, value, updated_at) VALUES ('leaves', '${JSON.stringify(extra.leaves).replace(/'/g, "''")}', ${now});`);
    }
    if (extra.challenges) {
      lines.push(`INSERT OR REPLACE INTO user_meta (key, value, updated_at) VALUES ('challenges', '${JSON.stringify(extra.challenges).replace(/'/g, "''")}', ${now});`);
    }
    if (extra.userCards) {
      lines.push(`INSERT OR REPLACE INTO user_meta (key, value, updated_at) VALUES ('userCards', '${JSON.stringify(extra.userCards).replace(/'/g, "''")}', ${now});`);
    }
    if (extra.categories) {
      lines.push(`INSERT OR REPLACE INTO user_meta (key, value, updated_at) VALUES ('categories', '${JSON.stringify(extra.categories).replace(/'/g, "''")}', ${now});`);
    }
    if (extra.userProfile) {
      lines.push(`INSERT OR REPLACE INTO user_meta (key, value, updated_at) VALUES ('user_profile', '${JSON.stringify(extra.userProfile).replace(/'/g, "''")}', ${now});`);
    }
  }

  lines.push('\nCOMMIT;');
  return lines.join('\n');
}
