export interface CategoryItem {
  id: string;
  name: string;
  color?: string;
  isPreset?: boolean;
}

export type HabitCategory = string;

export type FrequencyType = 'daily' | 'weekly_days' | 'monthly_days' | 'interval_cycle' | 'weekdays' | 'custom';

export type UrgencyLevel = 'critical' | 'high' | 'medium' | 'low';

export type ThemeMode = 'system' | 'dark' | 'light';

export type CardTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export type ReflectionMood = 'triumph' | 'calm' | 'struggle' | 'proud' | 'breakthrough' | 'neutral' | string;

export type MilestoneType = 'streak_days' | 'total_days' | 'total_count' | 'custom';

export interface HabitMilestone {
  id: string;
  habitId?: string;
  title: string;              // 例如: "初露锋芒 · 连续7天"
  targetType: MilestoneType;  // 'streak_days' | 'total_days' | 'total_count' | 'custom'
  targetValue: number;        // 例如 7, 21, 50, 100
  unit?: string;              // 单位，例如 "天", "次", "分钟", "页"
  rewardPoints: number;       // 达成阶段小目标奖励积分，例如 50, 100, 300
  order?: number;             // 阶段排序
  isCompleted: boolean;       // 是否已达成
  completedAt?: string;       // 达成日期 YYYY-MM-DD
  rewardClaimed?: boolean;    // 积分奖励是否已领取
  notes?: string;             // 阶段说明或达成感悟
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  category: HabitCategory;
  icon: string;
  urgency?: UrgencyLevel;
  order?: number; // 手动排序优先级权重 (0, 1, 2...)
  frequency: FrequencyType;
  weeklyDays?: number[]; // [1..7] (1 = 周一, ..., 7 = 周日)
  monthlyDays?: number[]; // [1..31] (每月指定几号)
  intervalActiveDays?: number; // 间隔轮休：打卡执行天数 (X)
  intervalRestDays?: number; // 间隔轮休：休息天数 (Y)
  targetCount: number;
  unit: string;
  rewardPoints: number;
  currentStreak: number;
  bestStreak: number;
  createdAt: string;
  startDate?: string;
  archivedAt?: string;
  cultivated?: boolean;
  cultivatedAt?: string;
  colorTone: 'sage' | 'amber' | 'stone' | 'terracotta';
  archived?: boolean;
  enableStreakBonus?: boolean; // 是否开启连续签到百分比加成 (默认为 true)
  milestones?: HabitMilestone[]; // 阶段性小目标列表
  backgroundImage?: string; // 习惯专属背景图 (URL 或 Base64)
  bgPositionX?: number; // 背景图水平显示位置 (0% ~ 100%，默认50%)
  bgPositionY?: number; // 背景图垂直显示位置 (0% ~ 100%，默认50%)
  bgFit?: 'cover' | 'contain' | 'fill' | 'tile'; // 背景图适应填充模式
  bgScale?: number; // 背景图细节放大缩放 (100% ~ 250%)
  isChallenge?: boolean; // 是否为极限攻坚挑战
}

export interface CheckInRecord {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  count: number;
  notes?: string;
  mood?: ReflectionMood;
  pointsEarned: number;
  streakBonusEarned?: number;
}

export interface HabitLeaveRecord {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  reason: string;
  tag?: string; // "加班" | "婚礼" | "生病" | "出差" | "聚会" | "调优" | "其他"
  createdAt: string;
  timestamp: number;
}

export interface HabitReflection {
  id: string;
  habitId: string;
  habitTitle?: string;
  date: string; // YYYY-MM-DD
  timestamp: number;
  notes: string;
  mood?: ReflectionMood;
  count?: number;
  unit?: string;
}

// ========================
// 极限挑战 (Challenge) 模型
// 只能设置持续多少天，不可以请假，失败后直接归档，完成后也直接归档
// ========================
export type ChallengeStatus = 'in_progress' | 'success' | 'failed';

export interface Challenge {
  id: string;
  title: string;
  description?: string;
  category: string;
  icon: string;
  durationDays: number; // 持续天数，例如 7, 14, 21, 30, 50, 100 天
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetCount: number;
  unit: string;
  rewardPoints: number; // 终局成功归档大奖
  dailyPoints: number; // 每日打卡奖励
  status: ChallengeStatus;
  currentStreak: number;
  completedDays: number;
  lastCheckinDate?: string; // 最近打卡完成的日期 (YYYY-MM-DD)，严防单日重复打卡
  createdAt: string;
  archivedAt?: string;
  failedDate?: string;
  failedReason?: string;
  backgroundImage?: string; // 极限挑战专属背景图 (URL 或 Base64)
  bgPositionX?: number; // 背景图水平显示位置 (0% ~ 100%)
  bgPositionY?: number; // 背景图垂直显示位置 (0% ~ 100%)
  bgFit?: 'cover' | 'contain' | 'fill' | 'tile';
  bgScale?: number;
}

export type PurchaseLimitType = 'none' | 'daily' | 'weekly' | 'monthly' | 'holding';

export interface PointReward {
  id: string;
  title: string;
  description: string;
  cost: number;
  icon: string;
  tier: CardTier;
  redeemCount: number;
  createdAt: string;
  coverImage?: string; // 奖励卡片封面图 (URL 或 Base64)
  // 限购机制 (防过度放纵与暴饮暴食)
  limitType?: PurchaseLimitType; // 'none' | 'daily' | 'weekly' | 'monthly' | 'holding'
  limitCount?: number; // 周期内限购次数或背包最大持有张数，默认 1
  // 时效机制 (购买后几天内有效，0 或 undefined 表示永久有效)
  validityDays?: number;
}

export interface UserCardItem {
  id: string;
  rewardId: string;
  title: string;
  description: string;
  icon: string;
  tier: CardTier;
  cost: number;
  obtainedAt: number;
  status: 'unused' | 'used' | 'expired';
  usedAt?: number;
  useNote?: string;
  coverImage?: string; // 继承的奖励卡片封面图
  // 时效机制
  validityDays?: number;
  expiresAt?: number; // 过期时间戳 (ms)
}

export interface UserPointsSummary {
  earned: number;
  redeemed: number;
  total: number;
}

export interface PointTransaction {
  id: string;
  type: 'earn' | 'redeem' | 'bonus';
  amount: number;
  description: string;
  timestamp: number;
  relatedHabitId?: string;
  relatedRewardId?: string;
  relatedChallengeId?: string;
}

export interface GrowthStage {
  level: number;
  title: string;
  minPoints: number;
  maxPoints: number;
  icon: string;
  description: string;
}

export interface CloudflareConfig {
  workerUrl: string;
  apiToken: string;
  d1DatabaseName: string;
  autoSync: boolean;
  lastSyncedAt?: string;
}

export interface BackgroundImageConfig {
  enabled: boolean;
  url: string;
  opacity: number;
  blur: number;
  overlayColor?: 'none' | 'dark' | 'light' | 'gradient';
  overlayOpacity?: number;
  positionX?: number; // 水平显示位置 (0% ~ 100%，默认 50%)
  positionY?: number; // 垂直显示位置 (0% ~ 100%，默认 50%)
  fitMode?: 'cover' | 'contain' | 'fill' | 'tile'; // 适应模式
  scale?: number; // 细节放大/缩放 (100% ~ 250%)
}

export interface UserProfile {
  name: string;
  tagline?: string;
  avatar: string;
}

// ========================
// 智能提醒 (Reminder) 模型
// ========================
export type ReminderRepeatType = 'once' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom';

export interface Reminder {
  id: string;
  title: string;
  time: string; // HH:mm 24小时制，例如 "08:30"
  enabled: boolean;
  repeatType: ReminderRepeatType;
  repeatDays?: number[]; // [1..7] (1 = 周一, ..., 7 = 周日)
  monthlyDays?: number[]; // [1..31] (每月指定几号)
  associatedHabitId?: string; // 关联的习惯 ID (可选)
  associatedHabitTitle?: string; // 关联习惯标题 (可选)
  category?: string;
  notes?: string; // 提醒寄语 / ntfy 推送内容
  skipOnLeave?: boolean; // 习惯请假时自动静音/跳过提醒 (默认 true)
  skipOnRest?: boolean; // 习惯轮休/休息日时自动静音/跳过提醒 (默认 true)
  soundEnabled?: boolean;
  lastTriggeredAt?: string;
  createdAt: string;
}

// ========================
// 连续签到（连击）百分比加成与配置模型
// ========================
export interface StreakPercentageTier {
  days: number;               // 连续达成天数门槛 (例如 3, 7, 14, 21, 30, 60, 100)
  percent: number;            // 加成百分比 (例如 10 表示 +10%, 20 表示 +20%, 50 表示 +50%)
  title: string;              // 称号，如 "破冰起航", "周常全勤", "渐入佳境", "21天蜕变", "月度大师", "百日筑基"
  badge: string;              // 短徽章名称，如 "+10%", "+20%", "+30%", "+50%"
  icon: string;               // 图标名
  color: string;              // 颜色分类
  badgeClass: string;         // 样式类
  description: string;        // 阶段说明
}

export interface StreakConfig {
  enabled: boolean;           // 是否开启连续签到百分比加成功能
  tiers: StreakPercentageTier[]; // 阶梯比例配置
}



