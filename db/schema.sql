-- ===================================================
-- 自律流 (HabitFlow) - PostgreSQL 数据库架构
-- 与原 Cloudflare D1 (SQLite) 表结构保持字段级兼容
-- 后端启动时会自动执行本文件（幂等）
-- ===================================================

-- 1. 习惯表 (Habits)
CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  icon TEXT DEFAULT 'Sparkles',
  urgency TEXT DEFAULT 'medium',
  frequency TEXT DEFAULT 'daily',
  weekly_days TEXT,
  monthly_days TEXT,
  interval_active_days INTEGER DEFAULT 3,
  interval_rest_days INTEGER DEFAULT 1,
  target_count INTEGER DEFAULT 1,
  unit TEXT DEFAULT '次',
  reward_points INTEGER DEFAULT 10,
  current_streak INTEGER DEFAULT 0,
  best_streak INTEGER DEFAULT 0,
  color_tone TEXT DEFAULT 'sage',
  archived INTEGER DEFAULT 0,
  start_date TEXT,
  cultivated INTEGER DEFAULT 0,
  cultivated_at TEXT,
  archived_at TEXT,
  sort_order INTEGER DEFAULT 0,
  milestones TEXT,
  background_image TEXT,
  bg_position_x INTEGER DEFAULT 50,
  bg_position_y INTEGER DEFAULT 50,
  bg_fit TEXT DEFAULT 'cover',
  created_at TEXT NOT NULL
);

-- 2. 打卡记录表 (Checkins)
CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL,
  date TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  count INTEGER DEFAULT 1,
  notes TEXT,
  mood TEXT,
  points_earned INTEGER DEFAULT 10
);

CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);
CREATE INDEX IF NOT EXISTS idx_checkins_habit ON checkins(habit_id);

-- 3. 自律兑换奖励与心愿卡牌表 (Rewards)
CREATE TABLE IF NOT EXISTS rewards (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cost INTEGER NOT NULL,
  icon TEXT DEFAULT 'Gift',
  tier TEXT DEFAULT 'bronze',
  redeem_count INTEGER DEFAULT 0,
  cover_image TEXT,
  limit_type TEXT DEFAULT 'none',
  limit_count INTEGER DEFAULT 1,
  validity_days INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

-- 4. 积分变动流水交易表 (Point Transactions)
CREATE TABLE IF NOT EXISTS point_transactions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  related_habit_id TEXT,
  related_reward_id TEXT,
  related_challenge_id TEXT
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
  status TEXT DEFAULT 'in_progress',
  current_streak INTEGER DEFAULT 0,
  completed_days INTEGER DEFAULT 0,
  last_checkin_date TEXT,
  created_at TEXT NOT NULL,
  archived_at TEXT,
  failed_date TEXT,
  failed_reason TEXT,
  background_image TEXT,
  bg_position_x INTEGER DEFAULT 50,
  bg_position_y INTEGER DEFAULT 50,
  bg_fit TEXT DEFAULT 'cover'
);

CREATE INDEX IF NOT EXISTS idx_challenges_status ON challenges(status);

-- 6. 我的卡包与已拥有卡牌表 (User Cards)
CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  reward_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'Gift',
  tier TEXT DEFAULT 'bronze',
  cost INTEGER NOT NULL,
  obtained_at BIGINT NOT NULL,
  status TEXT DEFAULT 'unused',
  used_at BIGINT,
  use_note TEXT,
  cover_image TEXT,
  validity_days INTEGER DEFAULT 0,
  expires_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_user_cards_status ON user_cards(status);

-- 7. 习惯请假与缓一天记录表 (Leaves)
CREATE TABLE IF NOT EXISTS leaves (
  id TEXT PRIMARY KEY,
  habit_id TEXT NOT NULL,
  date TEXT NOT NULL,
  reason TEXT NOT NULL,
  tag TEXT,
  created_at TEXT NOT NULL,
  timestamp BIGINT NOT NULL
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

INSERT INTO categories (id, name, color, is_preset) VALUES
  ('wellness', '健康运动', 'emerald', 1),
  ('mind', '阅读学习', 'blue', 1),
  ('focus', '深度专注', 'indigo', 1),
  ('nature', '户外漫游', 'teal', 1),
  ('life', '日常生活', 'amber', 1)
ON CONFLICT (id) DO NOTHING;

-- 9. 智能提醒表 (Reminders)
CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  time TEXT NOT NULL,
  enabled INTEGER DEFAULT 1,
  repeat_type TEXT DEFAULT 'daily',
  repeat_days TEXT,
  monthly_days TEXT,
  associated_habit_id TEXT,
  associated_habit_title TEXT,
  category TEXT DEFAULT 'general',
  notes TEXT,
  skip_on_leave INTEGER DEFAULT 1,
  skip_on_rest INTEGER DEFAULT 1,
  sound_enabled INTEGER DEFAULT 1,
  last_triggered_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reminders_enabled ON reminders(enabled);

-- 10. 用户元数据表 (User Meta)
CREATE TABLE IF NOT EXISTS user_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at BIGINT NOT NULL
);

-- 默认管理员访问口令（初始密码 admin 的 PBKDF2 哈希）
INSERT INTO user_meta (key, value, updated_at) VALUES
  ('app_password', 'pbkdf2:sha256:100000:0102030405060708090a0b0c0d0e0f10:c8c17b1c61732cde577461e36b682deab2dda5cd72797d2517526dfcbc39d6b3', 0)
ON CONFLICT (key) DO NOTHING;
