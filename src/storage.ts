import { Habit, CheckInRecord, PointReward, PointTransaction, CloudflareConfig, CategoryItem, UrgencyLevel, FrequencyType, CardTier, UserCardItem, HabitLeaveRecord, Challenge, PurchaseLimitType, HabitMilestone, MilestoneType, BackgroundImageConfig, UserProfile, Reminder, UserPointsSummary, StreakPercentageTier, StreakConfig } from './types';
import { PRESET_WALLPAPERS } from './data/presetWallpapers';
export { PRESET_WALLPAPERS };
import { INITIAL_HABITS, INITIAL_REWARDS, INITIAL_USER_CARDS, INITIAL_LEAVES, INITIAL_CHALLENGES, generatePastCheckins, GROWTH_STAGES } from './data/initialData';

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: '自律开拓者',
  tagline: '先锋领航',
  avatar: '',
};

const STORAGE_KEY_USER_PROFILE = 'habitflow_user_profile_v1';
const STORAGE_KEY_REMINDERS = 'habitflow_reminders_v1';

export const INITIAL_REMINDERS: Reminder[] = [
  {
    id: 'reminder-1',
    title: '晨间专注与自律打卡',
    time: '08:00',
    enabled: true,
    repeatType: 'daily',
    category: 'mind',
    notes: '一日之计在于晨，开启专注一天',
    soundEnabled: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'reminder-2',
    title: '晚间复盘与习惯结算',
    time: '21:30',
    enabled: true,
    repeatType: 'daily',
    category: 'wellness',
    notes: '沉淀今日收获，结算成长积分',
    soundEnabled: true,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: 'wellness', name: '健康运动', color: 'emerald', isPreset: true },
  { id: 'mind', name: '阅读学习', color: 'blue', isPreset: true },
  { id: 'focus', name: '深度专注', color: 'indigo', isPreset: true },
  { id: 'nature', name: '户外漫游', color: 'teal', isPreset: true },
  { id: 'life', name: '日常生活', color: 'amber', isPreset: true },
];

export interface UrgencyMeta {
  id: UrgencyLevel;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  dotColor: string;
  order: number;
}

export const URGENCY_CONFIG: Record<UrgencyLevel, UrgencyMeta> = {
  critical: {
    id: 'critical',
    label: '紧急 · 必办',
    shortLabel: '紧急',
    description: '核心优先任务，今日必须完成',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
    bgClass: 'bg-rose-500',
    borderClass: 'border-rose-200',
    textClass: 'text-rose-600',
    dotColor: 'bg-rose-500',
    order: 1,
  },
  high: {
    id: 'high',
    label: '重要 · 优先',
    shortLabel: '重要',
    description: '高价值成长习惯，建议优先推进',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-200',
    textClass: 'text-amber-600',
    dotColor: 'bg-amber-500',
    order: 2,
  },
  medium: {
    id: 'medium',
    label: '常规 · 稳步',
    shortLabel: '常规',
    description: '日常固定习惯，按节律完成',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    bgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-200',
    textClass: 'text-emerald-600',
    dotColor: 'bg-emerald-500',
    order: 3,
  },
  low: {
    id: 'low',
    label: '随性 · 弹性',
    shortLabel: '次要',
    description: '弹性自律项目，按需随心执行',
    badgeClass: 'bg-slate-50 text-slate-600 border-slate-200/80',
    bgClass: 'bg-slate-400',
    borderClass: 'border-slate-200',
    textClass: 'text-slate-500',
    dotColor: 'bg-slate-400',
    order: 4,
  },
};

export function getUrgencyConfig(urgency?: UrgencyLevel): UrgencyMeta {
  if (urgency && URGENCY_CONFIG[urgency]) {
    return URGENCY_CONFIG[urgency];
  }
  return URGENCY_CONFIG.medium;
}

export interface CardTierMeta {
  tier: CardTier;
  grade: 'N' | 'R' | 'SR' | 'SSR';
  gradeLabel: string;
  name: string;
  title: string;
  subtitle: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  cardBgLight: string;
  cardBgDark: string;
  cardBorderLight: string;
  cardBorderDark: string;
  accentColor: string;
  iconBgLight: string;
  iconBgDark: string;
  headerGradient: string;
  glowShadow: string;
  outerFrame: string;
  innerGlow: string;
  buttonGradient: string;
  foilEffect: string;
}

export const CARD_TIER_CONFIG: Record<CardTier, CardTierMeta> = {
  bronze: {
    tier: 'bronze',
    grade: 'N',
    gradeLabel: '日常小确幸',
    name: '铜卡',
    title: '铜卡 · 小确幸',
    subtitle: '日常闲适与即时放松犒赏',
    badgeBg: 'bg-amber-100/90 dark:bg-amber-950/80',
    badgeBorder: 'border-amber-300 dark:border-amber-700',
    badgeText: 'text-amber-900 dark:text-amber-300',
    cardBgLight: 'bg-gradient-to-b from-amber-50/80 via-orange-50/30 to-white',
    cardBgDark: 'dark:from-stone-900 dark:via-amber-950/30 dark:to-slate-900',
    cardBorderLight: 'border-amber-200/90 hover:border-amber-400/80',
    cardBorderDark: 'dark:border-amber-900/60 dark:hover:border-amber-600/70',
    accentColor: '#d97706',
    iconBgLight: 'bg-gradient-to-br from-amber-100 to-orange-100 text-amber-800 shadow-inner',
    iconBgDark: 'dark:bg-gradient-to-br dark:from-amber-950 dark:to-orange-950 dark:text-amber-300',
    headerGradient: 'from-amber-500/15 via-orange-400/10 to-transparent',
    glowShadow: 'shadow-amber-600/10',
    outerFrame: 'hover:shadow-[0_8px_30px_rgb(217,119,6,0.12)] ring-1 ring-amber-200/60 dark:ring-amber-900/40',
    innerGlow: 'from-amber-400/10 via-transparent to-transparent',
    buttonGradient: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white shadow-amber-600/20',
    foilEffect: 'border-amber-200/80 dark:border-amber-800/60',
  },
  silver: {
    tier: 'silver',
    grade: 'R',
    gradeLabel: '稀有进阶',
    name: '银卡',
    title: '银卡 · 进阶体验',
    subtitle: '精致好物与深度精神充能',
    badgeBg: 'bg-slate-200/90 dark:bg-slate-800',
    badgeBorder: 'border-slate-300 dark:border-slate-600',
    badgeText: 'text-slate-800 dark:text-slate-200',
    cardBgLight: 'bg-gradient-to-b from-slate-100/90 via-sky-50/30 to-white',
    cardBgDark: 'dark:from-slate-900 dark:via-slate-850 dark:to-slate-950',
    cardBorderLight: 'border-slate-300/90 hover:border-sky-400',
    cardBorderDark: 'dark:border-slate-700/90 dark:hover:border-slate-500',
    accentColor: '#64748b',
    iconBgLight: 'bg-gradient-to-br from-slate-200 to-sky-100 text-slate-800 shadow-inner',
    iconBgDark: 'dark:bg-gradient-to-br dark:from-slate-800 dark:to-slate-700 dark:text-slate-200',
    headerGradient: 'from-slate-400/20 via-sky-400/10 to-transparent',
    glowShadow: 'shadow-sky-500/10',
    outerFrame: 'hover:shadow-[0_8px_30px_rgb(100,116,139,0.15)] ring-1 ring-slate-300/70 dark:ring-slate-700/60',
    innerGlow: 'from-sky-400/10 via-transparent to-transparent',
    buttonGradient: 'bg-gradient-to-r from-slate-700 to-indigo-700 hover:from-slate-800 hover:to-indigo-800 text-white shadow-slate-700/20',
    foilEffect: 'border-slate-300 dark:border-slate-700',
  },
  gold: {
    tier: 'gold',
    grade: 'SR',
    gradeLabel: '史诗高光',
    name: '金卡',
    title: '金卡 · 高光奖励',
    subtitle: '心仪装备、远足与里程碑盛宴',
    badgeBg: 'bg-gradient-to-r from-amber-200 to-yellow-200 dark:from-amber-950 dark:to-yellow-950',
    badgeBorder: 'border-amber-400 dark:border-amber-600',
    badgeText: 'text-amber-950 dark:text-yellow-200',
    cardBgLight: 'bg-gradient-to-b from-amber-100/70 via-yellow-50/40 to-white',
    cardBgDark: 'dark:from-amber-950/80 dark:via-stone-900/90 dark:to-slate-950',
    cardBorderLight: 'border-amber-400/80 hover:border-amber-500',
    cardBorderDark: 'dark:border-amber-700/80 dark:hover:border-amber-500',
    accentColor: '#f59e0b',
    iconBgLight: 'bg-gradient-to-br from-amber-200 to-yellow-200 text-amber-950 shadow-inner border border-amber-300/70',
    iconBgDark: 'dark:bg-gradient-to-br dark:from-amber-900 dark:to-yellow-900 dark:text-amber-200 dark:border-amber-700/60',
    headerGradient: 'from-amber-500/25 via-yellow-400/20 to-transparent',
    glowShadow: 'shadow-amber-500/20',
    outerFrame: 'hover:shadow-[0_10px_35px_rgb(245,158,11,0.22)] ring-1.5 ring-amber-300/80 dark:ring-amber-600/60',
    innerGlow: 'from-amber-400/20 via-yellow-400/5 to-transparent',
    buttonGradient: 'bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 hover:from-amber-600 hover:to-yellow-700 text-white font-black shadow-amber-500/25',
    foilEffect: 'border-amber-300 dark:border-amber-600',
  },
  diamond: {
    tier: 'diamond',
    grade: 'SSR',
    gradeLabel: '传说终极',
    name: '钻卡',
    title: '钻卡 · 终极心愿',
    subtitle: '顶级自律成就，彻底兑现人生心愿',
    badgeBg: 'bg-gradient-to-r from-cyan-100 via-indigo-100 to-purple-100 dark:from-cyan-950 dark:via-indigo-950 dark:to-purple-950',
    badgeBorder: 'border-cyan-300 dark:border-indigo-700',
    badgeText: 'text-indigo-950 dark:text-cyan-200',
    cardBgLight: 'bg-gradient-to-b from-cyan-50/90 via-indigo-50/40 to-white',
    cardBgDark: 'dark:from-cyan-950/70 dark:via-indigo-950/50 dark:to-slate-950',
    cardBorderLight: 'border-indigo-300/90 hover:border-cyan-400',
    cardBorderDark: 'dark:border-indigo-700/80 dark:hover:border-cyan-400',
    accentColor: '#6366f1',
    iconBgLight: 'bg-gradient-to-br from-cyan-100 via-indigo-100 to-purple-100 text-indigo-900 shadow-inner border border-indigo-200/80',
    iconBgDark: 'dark:bg-gradient-to-br dark:from-indigo-950 dark:via-purple-950 dark:to-cyan-950 dark:text-cyan-200 dark:border-indigo-800',
    headerGradient: 'from-cyan-500/30 via-indigo-500/25 to-purple-500/20',
    glowShadow: 'shadow-indigo-500/30',
    outerFrame: 'hover:shadow-[0_12px_40px_rgb(99,102,241,0.28)] ring-1.5 ring-indigo-300/80 dark:ring-indigo-600/70',
    innerGlow: 'from-cyan-400/20 via-indigo-400/10 to-transparent',
    buttonGradient: 'bg-gradient-to-r from-cyan-600 via-indigo-600 to-purple-600 hover:from-cyan-700 hover:via-indigo-700 hover:to-purple-700 text-white font-black shadow-indigo-600/30',
    foilEffect: 'border-cyan-300 dark:border-indigo-600',
  },
};

export function inferTierByCost(cost: number): CardTier {
  if (cost >= 600) return 'diamond';
  if (cost >= 250) return 'gold';
  if (cost >= 120) return 'silver';
  return 'bronze';
}

// 挑战持续天数预设配置
export interface ChallengeDurationPreset {
  days: number;
  title: string;
  subtitle: string;
  badge: string;
  recommendedBonus: number;
  dailyPoints: number;
}

export const CHALLENGE_DURATION_PRESETS: ChallengeDurationPreset[] = [
  {
    days: 7,
    title: '7天极速冲刺',
    subtitle: '',
    badge: '',
    recommendedBonus: 100,
    dailyPoints: 10,
  },
  {
    days: 14,
    title: '14天双周蜕变',
    subtitle: '',
    badge: '',
    recommendedBonus: 150,
    dailyPoints: 12,
  },
  {
    days: 21,
    title: '21天心智重塑',
    subtitle: '',
    badge: '',
    recommendedBonus: 220,
    dailyPoints: 15,
  },
  {
    days: 30,
    title: '30天钢铁自律',
    subtitle: '',
    badge: '',
    recommendedBonus: 350,
    dailyPoints: 18,
  },
  {
    days: 50,
    title: '50天深度跃迁',
    subtitle: '',
    badge: '',
    recommendedBonus: 600,
    dailyPoints: 20,
  },
  {
    days: 100,
    title: '100天硬核登峰',
    subtitle: '',
    badge: '',
    recommendedBonus: 1200,
    dailyPoints: 25,
  },
];

// Presets for Leave tags
export interface LeaveTagPreset {
  id: string;
  label: string;
  icon: string;
  defaultReason: string;
  badgeClass: string;
}

export const LEAVE_TAG_PRESETS: LeaveTagPreset[] = [
  {
    id: '加班',
    label: '紧急加班',
    icon: 'Briefcase',
    defaultReason: '突发工作项目攻坚，加班至深夜，精力耗尽',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  {
    id: '婚礼',
    label: '婚礼喜宴',
    icon: 'PartyPopper',
    defaultReason: '参加亲朋挚友婚礼喜宴与聚餐庆祝',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  {
    id: '生病',
    label: '身体抱恙',
    icon: 'Activity',
    defaultReason: '身体不适或发热感冒，需卧床静养休息',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  },
  {
    id: '出差',
    label: '差旅出行',
    icon: 'Plane',
    defaultReason: '跨城出差或旅途中环境不便执行打卡',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  },
  {
    id: '聚会',
    label: '亲友社交',
    icon: 'Users',
    defaultReason: '重要家庭团聚或久别好友聚会',
    badgeClass: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  {
    id: '调优',
    label: '蓄力休整',
    icon: 'Sparkles',
    defaultReason: '周期性身心放松与精力重新校准，蓄力再发',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  {
    id: '其他',
    label: '特殊事由',
    icon: 'CalendarOff',
    defaultReason: '因特殊紧急事务请假',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
];

export function getLeaveTagMeta(tagOrLabel?: string): LeaveTagPreset {
  if (!tagOrLabel) return LEAVE_TAG_PRESETS[0];
  const found = LEAVE_TAG_PRESETS.find((p) => p.id === tagOrLabel || p.label === tagOrLabel || tagOrLabel.includes(p.label));
  return found || {
    id: 'custom',
    label: tagOrLabel,
    icon: 'CalendarOff',
    defaultReason: tagOrLabel,
    badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  };
}

const STORAGE_KEY_HABITS = 'natural_habits_list_v1';
const STORAGE_KEY_CHECKINS = 'natural_habits_checkins_v1';
const STORAGE_KEY_LEAVES = 'natural_habits_leaves_v1';
const STORAGE_KEY_CHALLENGES = 'natural_habits_challenges_v1';
const STORAGE_KEY_REWARDS = 'natural_habits_rewards_v1';
const STORAGE_KEY_USER_CARDS = 'natural_habits_user_cards_v1';
const STORAGE_KEY_TX = 'natural_habits_tx_v1';
const STORAGE_KEY_CF = 'natural_habits_cf_config_v1';
const STORAGE_KEY_CATEGORIES = 'natural_habits_categories_v1';
export const STORAGE_KEY_POINTS_SUMMARY = 'natural_habits_points_summary_v1';
export const STORAGE_KEY_INITIALIZED = 'natural_habits_initialized_v1';

export function loadPointsSummary(): UserPointsSummary {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_POINTS_SUMMARY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (typeof parsed === 'object' && parsed !== null) {
        const earned = Number(parsed.earned || 0);
        const redeemed = Number(parsed.redeemed || 0);
        const total = Number(parsed.total ?? (earned - redeemed));
        return { earned, redeemed, total };
      }
    }
  } catch (e) {
    console.error('Failed to load points summary', e);
  }
  return { earned: 0, redeemed: 0, total: 0 };
}

export function savePointsSummary(summary: UserPointsSummary) {
  try {
    localStorage.setItem(STORAGE_KEY_POINTS_SUMMARY, JSON.stringify(summary));
  } catch (e) {
    console.error('Failed to save points summary', e);
  }
}

export function getTodayDateString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeMilestone(raw: any, habitId?: string): HabitMilestone {
  return {
    id: String(raw.id || `milestone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    habitId: raw.habitId || raw.habit_id || habitId,
    title: String(raw.title || '阶段小目标'),
    targetType: (raw.targetType || raw.target_type || 'streak_days') as MilestoneType,
    targetValue: Math.max(1, Number(raw.targetValue ?? raw.target_value ?? 7)),
    unit: raw.unit ? String(raw.unit) : '天',
    rewardPoints: Math.max(0, Number(raw.rewardPoints ?? raw.reward_points ?? 50)),
    order: raw.order !== undefined && raw.order !== null ? Number(raw.order) : undefined,
    isCompleted: Boolean(raw.isCompleted ?? raw.is_completed),
    completedAt: raw.completedAt || raw.completed_at || undefined,
    rewardClaimed: Boolean(raw.rewardClaimed ?? raw.reward_claimed ?? (raw.isCompleted || raw.is_completed)),
    notes: raw.notes ? String(raw.notes) : undefined,
  };
}

export function normalizeHabit(raw: any): Habit {
  if (!raw) {
    return {
      id: `habit-${Date.now()}`,
      title: '习惯',
      category: 'wellness',
      icon: 'Sparkles',
      urgency: 'medium',
      frequency: 'daily',
      targetCount: 1,
      unit: '次',
      rewardPoints: 10,
      currentStreak: 0,
      bestStreak: 0,
      createdAt: new Date().toISOString(),
      startDate: getTodayDateString(),
      colorTone: 'sage',
      milestones: [],
    };
  }

  const todayStr = getTodayDateString();
  const createdAt = raw.createdAt || raw.created_at || new Date().toISOString();
  const startDate = raw.startDate || raw.start_date || (typeof createdAt === 'string' ? createdAt.slice(0, 10) : todayStr);

  let weeklyDays = raw.weeklyDays || raw.weekly_days;
  if (typeof weeklyDays === 'string') {
    try {
      weeklyDays = JSON.parse(weeklyDays);
    } catch {}
  }

  let monthlyDays = raw.monthlyDays || raw.monthly_days;
  if (typeof monthlyDays === 'string') {
    try {
      monthlyDays = JSON.parse(monthlyDays);
    } catch {}
  }

  const intervalActiveDays = raw.intervalActiveDays ?? raw.interval_active_days;
  const intervalRestDays = raw.intervalRestDays ?? raw.interval_rest_days;

  let milestonesRaw = raw.milestones;
  if (typeof milestonesRaw === 'string') {
    try {
      milestonesRaw = JSON.parse(milestonesRaw);
    } catch {}
  }
  const milestones: HabitMilestone[] = Array.isArray(milestonesRaw)
    ? milestonesRaw.map((m: any) => normalizeMilestone(m, raw.id))
    : [];

  return {
    id: String(raw.id || `habit-${Date.now()}`),
    title: String(raw.title || '习惯'),
    description: raw.description ? String(raw.description) : '',
    category: raw.category || 'wellness',
    icon: raw.icon || 'Sparkles',
    urgency: (raw.urgency as UrgencyLevel) || 'medium',
    order: raw.order !== undefined && raw.order !== null ? Number(raw.order) : undefined,
    frequency: (raw.frequency as FrequencyType) || 'daily',
    weeklyDays: Array.isArray(weeklyDays) ? weeklyDays : undefined,
    monthlyDays: Array.isArray(monthlyDays) ? monthlyDays : undefined,
    intervalActiveDays: intervalActiveDays !== undefined ? Math.max(1, Number(intervalActiveDays)) : undefined,
    intervalRestDays: intervalRestDays !== undefined ? Math.max(1, Number(intervalRestDays)) : undefined,
    targetCount: Number(raw.targetCount ?? raw.target_count ?? 1),
    unit: raw.unit ? String(raw.unit) : '次',
    rewardPoints: Number(raw.rewardPoints ?? raw.reward_points ?? 10),
    currentStreak: Number(raw.currentStreak ?? raw.current_streak ?? 0),
    bestStreak: Number(raw.bestStreak ?? raw.best_streak ?? 0),
    createdAt: typeof createdAt === 'string' ? createdAt : new Date().toISOString(),
    startDate: startDate,
    archivedAt: raw.archivedAt || raw.archived_at,
    cultivated: Boolean(raw.cultivated === 1 || raw.cultivated === true || raw.cultivated === '1' || raw.cultivated === 'true'),
    cultivatedAt: raw.cultivatedAt || raw.cultivated_at,
    colorTone: raw.colorTone || raw.color_tone || 'sage',
    archived: Boolean(raw.archived === 1 || raw.archived === true || raw.archived === '1' || raw.archived === 'true'),
    enableStreakBonus: raw.enableStreakBonus !== undefined ? Boolean(raw.enableStreakBonus) : (raw.enable_streak_bonus !== undefined ? Boolean(raw.enable_streak_bonus) : true),
    milestones,
    backgroundImage: raw.backgroundImage || raw.background_image || undefined,
    bgPositionX: raw.bgPositionX !== undefined && raw.bgPositionX !== null ? Number(raw.bgPositionX) : (raw.bg_position_x !== undefined && raw.bg_position_x !== null ? Number(raw.bg_position_x) : undefined),
    bgPositionY: raw.bgPositionY !== undefined && raw.bgPositionY !== null ? Number(raw.bgPositionY) : (raw.bg_position_y !== undefined && raw.bg_position_y !== null ? Number(raw.bg_position_y) : undefined),
    bgFit: raw.bgFit || raw.bg_fit || undefined,
    bgScale: raw.bgScale !== undefined && raw.bgScale !== null ? Number(raw.bgScale) : (raw.bg_scale !== undefined && raw.bg_scale !== null ? Number(raw.bg_scale) : undefined),
  };
}

export function normalizeChallenge(raw: any): Challenge {
  if (!raw) {
    return {
      id: `challenge-${Date.now()}`,
      title: '极限挑战',
      category: 'wellness',
      icon: 'Crosshair',
      durationDays: 7,
      startDate: getTodayDateString(),
      endDate: getTodayDateString(),
      targetCount: 1,
      unit: '次',
      rewardPoints: 500,
      dailyPoints: 20,
      status: 'in_progress',
      currentStreak: 0,
      completedDays: 0,
      createdAt: new Date().toISOString(),
    };
  }

  const durationDays = Number(raw.durationDays ?? raw.duration_days ?? 7);
  const startDate = raw.startDate || raw.start_date || getTodayDateString();
  const endDate = raw.endDate || raw.end_date || startDate;

  return {
    id: String(raw.id || `challenge-${Date.now()}`),
    title: String(raw.title || '极限挑战'),
    description: raw.description ? String(raw.description) : '',
    category: raw.category || 'wellness',
    icon: raw.icon || 'Crosshair',
    durationDays: Math.max(1, durationDays),
    startDate: startDate,
    endDate: endDate,
    targetCount: Number(raw.targetCount ?? raw.target_count ?? 1),
    unit: raw.unit ? String(raw.unit) : '次',
    rewardPoints: Number(raw.rewardPoints ?? raw.reward_points ?? 500),
    dailyPoints: Number(raw.dailyPoints ?? raw.daily_points ?? 20),
    status: (raw.status as any) || 'in_progress',
    currentStreak: Number(raw.currentStreak ?? raw.current_streak ?? 0),
    completedDays: Number(raw.completedDays ?? raw.completed_days ?? 0),
    lastCheckinDate: raw.lastCheckinDate || raw.last_checkin_date || undefined,
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
    archivedAt: raw.archivedAt || raw.archived_at || undefined,
    failedDate: raw.failedDate || raw.failed_date || undefined,
    failedReason: raw.failedReason || raw.failed_reason || undefined,
    backgroundImage: raw.backgroundImage || raw.background_image || undefined,
    bgPositionX: raw.bgPositionX !== undefined && raw.bgPositionX !== null ? Number(raw.bgPositionX) : (raw.bg_position_x !== undefined && raw.bg_position_x !== null ? Number(raw.bg_position_x) : undefined),
    bgPositionY: raw.bgPositionY !== undefined && raw.bgPositionY !== null ? Number(raw.bgPositionY) : (raw.bg_position_y !== undefined && raw.bg_position_y !== null ? Number(raw.bg_position_y) : undefined),
    bgFit: raw.bgFit || raw.bg_fit || undefined,
  };
}

export function normalizeReminder(raw: any): Reminder {
  if (!raw) {
    return {
      id: `reminder-${Date.now()}`,
      title: '每日自律提醒',
      time: '08:00',
      enabled: true,
      repeatType: 'daily',
      createdAt: new Date().toISOString(),
    };
  }

  return {
    id: String(raw.id || `reminder-${Date.now()}`),
    title: String(raw.title || '自律提醒'),
    time: String(raw.time || '08:00'),
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : true,
    repeatType: raw.repeatType || raw.repeat_type || 'daily',
    repeatDays: Array.isArray(raw.repeatDays)
      ? raw.repeatDays
      : (raw.repeat_days ? (typeof raw.repeat_days === 'string' ? JSON.parse(raw.repeat_days) : raw.repeat_days) : undefined),
    monthlyDays: Array.isArray(raw.monthlyDays)
      ? raw.monthlyDays
      : (raw.monthly_days ? (typeof raw.monthly_days === 'string' ? JSON.parse(raw.monthly_days) : raw.monthly_days) : undefined),
    associatedHabitId: raw.associatedHabitId || raw.associated_habit_id || undefined,
    associatedHabitTitle: raw.associatedHabitTitle || raw.associated_habit_title || undefined,
    category: raw.category || 'general',
    notes: raw.notes ? String(raw.notes) : undefined,
    skipOnLeave: raw.skipOnLeave !== undefined ? Boolean(raw.skipOnLeave) : (raw.skip_on_leave !== undefined ? Boolean(raw.skip_on_leave) : true),
    skipOnRest: raw.skipOnRest !== undefined ? Boolean(raw.skipOnRest) : (raw.skip_on_rest !== undefined ? Boolean(raw.skip_on_rest) : true),
    soundEnabled: raw.soundEnabled !== undefined ? Boolean(raw.soundEnabled) : (raw.sound_enabled !== undefined ? Boolean(raw.sound_enabled) : true),
    lastTriggeredAt: raw.lastTriggeredAt || raw.last_triggered_at || undefined,
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
  };
}

export function normalizeCheckin(raw: any): CheckInRecord {
  return {
    id: String(raw.id || `checkin-${Date.now()}`),
    habitId: String(raw.habitId || raw.habit_id || ''),
    date: String(raw.date || getTodayDateString()),
    timestamp: Number(raw.timestamp || Date.now()),
    count: Number(raw.count || 1),
    notes: raw.notes ? String(raw.notes) : undefined,
    mood: raw.mood || undefined,
    pointsEarned: Number(raw.pointsEarned ?? raw.points_earned ?? 10),
    streakBonusEarned: raw.streakBonusEarned !== undefined ? Number(raw.streakBonusEarned) : (raw.streak_bonus_earned !== undefined ? Number(raw.streak_bonus_earned) : undefined),
  };
}

export function normalizeReward(raw: any): PointReward {
  const cost = Number(raw.cost || 50);
  return {
    id: String(raw.id || `reward-${Date.now()}`),
    title: String(raw.title || '奖励'),
    description: raw.description ? String(raw.description) : '',
    cost: cost,
    icon: raw.icon || 'Gift',
    tier: raw.tier || inferTierByCost(cost),
    redeemCount: Number(raw.redeemCount ?? raw.redeem_count ?? 0),
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
    coverImage: raw.coverImage || raw.cover_image || undefined,
    limitType: (raw.limitType || raw.limit_type || 'none') as PurchaseLimitType,
    limitCount: Number(raw.limitCount ?? raw.limit_count ?? 1),
    validityDays: Number(raw.validityDays ?? raw.validity_days ?? 0),
  };
}

export function normalizeUserCard(raw: any, now = Date.now()): UserCardItem {
  const obtainedAt = Number(raw.obtainedAt || raw.obtained_at || now);
  const validityDays = Number(raw.validityDays ?? raw.validity_days ?? 0);
  let expiresAt = raw.expiresAt ? Number(raw.expiresAt) : undefined;
  if (!expiresAt && validityDays > 0) {
    expiresAt = obtainedAt + validityDays * 86400000;
  }

  let status: 'unused' | 'used' | 'expired' = raw.status || 'unused';
  if (status === 'unused' && expiresAt && now > expiresAt) {
    status = 'expired';
  }

  return {
    id: String(raw.id || `card-${now}`),
    rewardId: String(raw.rewardId || raw.reward_id || ''),
    title: String(raw.title || '心愿卡牌'),
    description: String(raw.description || ''),
    icon: raw.icon || 'Gift',
    tier: raw.tier || 'bronze',
    cost: Number(raw.cost || 50),
    obtainedAt: obtainedAt,
    status: status,
    usedAt: raw.usedAt ? Number(raw.usedAt) : undefined,
    useNote: raw.useNote || undefined,
    coverImage: raw.coverImage || raw.cover_image || undefined,
    validityDays: validityDays > 0 ? validityDays : undefined,
    expiresAt: expiresAt,
  };
}

export function getCardEffectiveStatus(card: UserCardItem, now = Date.now()): 'unused' | 'used' | 'expired' {
  if (card.status === 'used') return 'used';
  if (card.status === 'expired') return 'expired';
  if (card.expiresAt && now > card.expiresAt) return 'expired';
  return 'unused';
}

export interface PurchaseLimitInfo {
  limitType: PurchaseLimitType;
  limitCount: number;
  currentCount: number;
  remainingCount: number;
  isReached: boolean;
  label: string;
  reason?: string;
  resetText?: string;
}

export function getRewardPurchaseLimitInfo(
  reward: PointReward,
  userCards: UserCardItem[],
  now = Date.now()
): PurchaseLimitInfo {
  const limitType = (reward.limitType || 'none') as PurchaseLimitType;
  const limitCount = Math.max(1, reward.limitCount || 1);

  if (limitType === 'none') {
    return {
      limitType: 'none',
      limitCount: 0,
      currentCount: 0,
      remainingCount: Infinity,
      isReached: false,
      label: '不限购',
    };
  }

  const nowDate = new Date(now);

  if (limitType === 'holding') {
    const holdingCount = userCards.filter(
      (c) => c.rewardId === reward.id && getCardEffectiveStatus(c, now) === 'unused'
    ).length;
    const remaining = Math.max(0, limitCount - holdingCount);
    return {
      limitType: 'holding',
      limitCount,
      currentCount: holdingCount,
      remainingCount: remaining,
      isReached: holdingCount >= limitCount,
      label: `背包限存 ${limitCount} 张`,
      reason: `背包中已有 ${holdingCount} 张待使用（上限 ${limitCount} 张），请先使用再兑换，避免囤积！`,
      resetText: '使用已持有卡牌后恢复',
    };
  }

  let startTime = 0;
  let resetText = '';
  let periodName = '';

  if (limitType === 'daily') {
    periodName = '今日';
    const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
    startTime = startOfToday.getTime();
    resetText = '明日 00:00 重置';
  } else if (limitType === 'weekly') {
    periodName = '本周';
    const day = nowDate.getDay(); // 0 = Sun, 1 = Mon...
    const distance = day === 0 ? 6 : day - 1; // distance from Mon
    const monday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - distance);
    monday.setHours(0, 0, 0, 0);
    startTime = monday.getTime();
    resetText = '下周一 00:00 重置';
  } else if (limitType === 'monthly') {
    periodName = '本月';
    const firstOfMonth = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1);
    firstOfMonth.setHours(0, 0, 0, 0);
    startTime = firstOfMonth.getTime();
    resetText = '下月 1 日重置';
  }

  // Count cards redeemed for this reward in current period
  const periodRedeemed = userCards.filter(
    (c) => c.rewardId === reward.id && c.obtainedAt >= startTime
  ).length;

  const remaining = Math.max(0, limitCount - periodRedeemed);
  const label =
    limitType === 'daily'
      ? `每日限 ${limitCount} 次`
      : limitType === 'weekly'
      ? `每周限 ${limitCount} 次`
      : `每月限 ${limitCount} 次`;

  return {
    limitType,
    limitCount,
    currentCount: periodRedeemed,
    remainingCount: remaining,
    isReached: periodRedeemed >= limitCount,
    label,
    reason: `${periodName}限购 ${limitCount} 次（已兑 ${periodRedeemed} 次），克制放纵更健康！`,
    resetText,
  };
}

export function formatCardValidity(card: UserCardItem, now = Date.now()): {
  text: string;
  shortText: string;
  status: 'unused' | 'used' | 'expired';
  isExpiringSoon: boolean;
  isExpired: boolean;
} {
  const status = getCardEffectiveStatus(card, now);
  if (status === 'used') {
    return {
      text: '已在日常使用',
      shortText: '已使用',
      status: 'used',
      isExpiringSoon: false,
      isExpired: false,
    };
  }

  if (!card.expiresAt) {
    return {
      text: '永久有效',
      shortText: '永久有效',
      status: 'unused',
      isExpiringSoon: false,
      isExpired: false,
    };
  }

  const diffMs = card.expiresAt - now;
  if (diffMs <= 0 || status === 'expired') {
    const expDateStr = new Date(card.expiresAt).toLocaleDateString('zh-CN', {
      month: 'numeric',
      day: 'numeric',
    });
    return {
      text: `已于 ${expDateStr} 过期失效`,
      shortText: '已过期失效',
      status: 'expired',
      isExpiringSoon: false,
      isExpired: true,
    };
  }

  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.ceil(diffMs / 86400000);

  if (diffHours < 24) {
    return {
      text: `今日到期 · 还剩 ${Math.max(1, diffHours)} 小时`,
      shortText: `${Math.max(1, diffHours)}h 到期`,
      status: 'unused',
      isExpiringSoon: true,
      isExpired: false,
    };
  }

  const expDateStr = new Date(card.expiresAt).toLocaleDateString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
  });
  return {
    text: `剩余 ${diffDays} 天有效 (至 ${expDateStr})`,
    shortText: `剩 ${diffDays} 天`,
    status: 'unused',
    isExpiringSoon: diffDays <= 2,
    isExpired: false,
  };
}

export function normalizeTransaction(raw: any): PointTransaction {
  return {
    id: String(raw.id || `tx-${Date.now()}`),
    type: raw.type || 'earn',
    amount: Number(raw.amount || 0),
    description: String(raw.description || ''),
    timestamp: Number(raw.timestamp || Date.now()),
    relatedHabitId: raw.relatedHabitId || raw.related_habit_id || undefined,
    relatedRewardId: raw.relatedRewardId || raw.related_reward_id || undefined,
    relatedChallengeId: raw.relatedChallengeId || raw.related_challenge_id || undefined,
  };
}

export function loadInitialData() {
  let habits: Habit[] = [];
  let checkins: CheckInRecord[] = [];
  let leaves: HabitLeaveRecord[] = [];
  let challenges: Challenge[] = [];
  let rewards: PointReward[] = [];
  let userCards: UserCardItem[] = [];
  let transactions: PointTransaction[] = [];
  let categories: CategoryItem[] = DEFAULT_CATEGORIES;
  let cfConfig: CloudflareConfig = {
    workerUrl: '',
    apiToken: '',
    d1DatabaseName: 'habits_d1',
    autoSync: false,
  };

  const isAlreadyInitialized = localStorage.getItem(STORAGE_KEY_INITIALIZED) === 'true';

  try {
    const savedHabits = localStorage.getItem(STORAGE_KEY_HABITS);
    const savedCheckins = localStorage.getItem(STORAGE_KEY_CHECKINS);
    const savedLeaves = localStorage.getItem(STORAGE_KEY_LEAVES);
    const savedChallenges = localStorage.getItem(STORAGE_KEY_CHALLENGES);
    const savedRewards = localStorage.getItem(STORAGE_KEY_REWARDS);
    const savedUserCards = localStorage.getItem(STORAGE_KEY_USER_CARDS);
    const savedTx = localStorage.getItem(STORAGE_KEY_TX);
    const savedCf = localStorage.getItem(STORAGE_KEY_CF);
    const savedCategories = localStorage.getItem(STORAGE_KEY_CATEGORIES);

    // If completely first time visit (never initialized)
    if (!isAlreadyInitialized && savedHabits === null) {
      habits = INITIAL_HABITS.map(normalizeHabit);
      rewards = INITIAL_REWARDS.map(normalizeReward);
      userCards = INITIAL_USER_CARDS;
      leaves = INITIAL_LEAVES;
      challenges = INITIAL_CHALLENGES;
      const generated = generatePastCheckins();
      checkins = generated.checkins.map(normalizeCheckin);
      transactions = generated.transactions.map(normalizeTransaction);

      const pointsSummary = calculatePoints(transactions);
      savePointsSummary(pointsSummary);
      saveHabits(habits);
      saveCheckins(checkins);
      saveLeaves(leaves);
      saveChallenges(challenges);
      saveRewards(rewards);
      saveUserCards(userCards);
      saveTransactions(transactions);
      saveCategories(categories);
      saveReminders(INITIAL_REMINDERS);
      localStorage.setItem(STORAGE_KEY_INITIALIZED, 'true');
      return { habits, checkins, leaves, challenges, rewards, userCards, transactions, categories, reminders: INITIAL_REMINDERS, cfConfig, pointsSummary };
    }

    localStorage.setItem(STORAGE_KEY_INITIALIZED, 'true');

    if (savedHabits !== null) {
      try {
        const parsedHabits: any[] = JSON.parse(savedHabits);
        if (Array.isArray(parsedHabits)) {
          // Normalize and filter out any challenge objects that might have been erroneously saved into habits
          habits = parsedHabits
            .filter((h) => !h.isChallenge && !h.durationDays)
            .map(normalizeHabit);
          if (habits.some((h) => h.order !== undefined)) {
            habits.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          }
        }
      } catch (err) {
        console.error('Failed to parse saved habits', err);
      }
    }
    if (savedCheckins) {
      const parsed = JSON.parse(savedCheckins);
      if (Array.isArray(parsed)) checkins = parsed.map(normalizeCheckin);
    }
    if (savedLeaves) leaves = JSON.parse(savedLeaves);
    if (savedChallenges) {
      const parsedChallenges = JSON.parse(savedChallenges);
      if (Array.isArray(parsedChallenges)) {
        challenges = parsedChallenges.map(normalizeChallenge);
      }
    }
    if (savedRewards) {
      const parsedRewards = JSON.parse(savedRewards);
      if (Array.isArray(parsedRewards)) {
        rewards = parsedRewards.map(normalizeReward);
      }
    }
    if (savedUserCards) {
      const parsedCards = JSON.parse(savedUserCards);
      if (Array.isArray(parsedCards)) {
        userCards = parsedCards.map((c) => normalizeUserCard(c));
      }
    }
    if (savedCategories) {
      const parsed = JSON.parse(savedCategories);
      if (Array.isArray(parsed) && parsed.length > 0) categories = parsed;
    }
    if (savedTx) {
      const parsedTx = JSON.parse(savedTx);
      if (Array.isArray(parsedTx)) {
        transactions = parsedTx.map(normalizeTransaction).filter((t) => !t.description.includes('撤销今日'));
      }
    }
    let userProfile = loadUserProfile();
    if (savedCf) cfConfig = { ...cfConfig, ...JSON.parse(savedCf) };
  } catch (e) {
    console.error('Failed to parse saved data from localStorage', e);
  }

  const userProfile = loadUserProfile();
  const reminders = getReminders();
  let pointsSummary = loadPointsSummary();
  // 核心：以 user_meta / 本地 pointsSummary 权威缓存为准，仅在首次全新安装且从无本地记录时兜底由流水计算
  const hasSavedSummary = localStorage.getItem(STORAGE_KEY_POINTS_SUMMARY) !== null;
  if (!hasSavedSummary && transactions.length > 0) {
    pointsSummary = calculatePoints(transactions);
    savePointsSummary(pointsSummary);
  }

  return { habits, checkins, leaves, challenges, rewards, userCards, transactions, categories, reminders, cfConfig, userProfile, pointsSummary };
}

export function loadUserProfile(): UserProfile {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_USER_PROFILE);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Clean up legacy unsplash hardcoded photo if present from old version
      const rawAvatar = parsed.avatar !== undefined ? String(parsed.avatar || '') : '';
      const cleanAvatar = rawAvatar.includes('photo-1534528741775-53994a69daeb') ? '' : rawAvatar;
      return {
        name: parsed.name || DEFAULT_USER_PROFILE.name,
        tagline: parsed.tagline !== undefined ? parsed.tagline : DEFAULT_USER_PROFILE.tagline,
        avatar: cleanAvatar,
      };
    }
  } catch (e) {
    console.error('Failed to load user profile', e);
  }
  return DEFAULT_USER_PROFILE;
}

export function saveUserProfile(profile: UserProfile) {
  try {
    localStorage.setItem(STORAGE_KEY_USER_PROFILE, JSON.stringify(profile));
  } catch (e) {
    console.error('Failed to save user profile', e);
  }
}

export function saveLeaves(leaves: HabitLeaveRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY_LEAVES, JSON.stringify(leaves));
  } catch (e) {
    console.error('Failed to save leaves', e);
  }
}

export function saveChallenges(challenges: Challenge[]) {
  try {
    localStorage.setItem(STORAGE_KEY_CHALLENGES, JSON.stringify(challenges));
  } catch (e) {
    console.error('Failed to save challenges', e);
  }
}

/**
 * 严格断签失败检测：
 * 挑战不可以请假，若开始日期到昨天之间有任何一天没有打卡，立即判定失败并直接归档
 */
export function checkAndExpireChallenges(
  challenges: Challenge[],
  checkins: CheckInRecord[],
  todayDateStr: string
): { updatedChallenges: Challenge[]; newlyFailed: Challenge[] } {
  const newlyFailed: Challenge[] = [];
  const today = new Date(todayDateStr);
  today.setHours(0, 0, 0, 0);

  const updatedChallenges = challenges.map((c) => {
    if (c.status !== 'in_progress') return c;

    const startDate = new Date(c.startDate);
    startDate.setHours(0, 0, 0, 0);

    // If start date is in the future, it's pending
    if (startDate > today) return c;

    const challengeCheckinDates = new Set(
      checkins.filter((chk) => chk.habitId === c.id).map((chk) => chk.date)
    );

    // Check all days from startDate up to yesterday
    const cur = new Date(startDate);
    let isBroken = false;
    let missedDateStr = '';

    while (cur < today) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${d}`;

      if (!challengeCheckinDates.has(dateStr)) {
        isBroken = true;
        missedDateStr = dateStr;
        break;
      }
      cur.setDate(cur.getDate() + 1);
    }

    if (isBroken) {
      const failedChallenge: Challenge = {
        ...c,
        status: 'failed',
        failedDate: missedDateStr,
        failedReason: `在 ${missedDateStr} 未打卡，挑战触发「断签即败」规则，已自动判定失败并归档。`,
        archivedAt: new Date().toISOString(),
      };
      newlyFailed.push(failedChallenge);
      return failedChallenge;
    }

    return c;
  });

  return { updatedChallenges, newlyFailed };
}

export function saveHabits(habits: Habit[]) {
  try {
    localStorage.setItem(STORAGE_KEY_HABITS, JSON.stringify(habits));
  } catch (e) {
    console.error('Failed to save habits', e);
  }
}

export function saveCheckins(checkins: CheckInRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY_CHECKINS, JSON.stringify(checkins));
  } catch (e) {
    console.error('Failed to save checkins', e);
  }
}

export function saveRewards(rewards: PointReward[]) {
  try {
    localStorage.setItem(STORAGE_KEY_REWARDS, JSON.stringify(rewards));
  } catch (e) {
    console.error('Failed to save rewards', e);
  }
}

export function saveUserCards(userCards: UserCardItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY_USER_CARDS, JSON.stringify(userCards));
  } catch (e) {
    console.error('Failed to save user cards', e);
  }
}

export function saveTransactions(transactions: PointTransaction[]) {
  try {
    localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(transactions));
  } catch (e) {
    console.error('Failed to save transactions', e);
  }
}

export function saveCloudflareConfig(config: CloudflareConfig) {
  try {
    localStorage.setItem(STORAGE_KEY_CF, JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save Cloudflare config', e);
  }
}

export function saveCategories(categories: CategoryItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  } catch (e) {
    console.error('Failed to save categories', e);
  }
}

export function getReminders(): Reminder[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_REMINDERS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.map(normalizeReminder);
    }
  } catch (err) {
    console.error('Failed to parse reminders from localStorage', err);
  }
  return INITIAL_REMINDERS;
}

export function saveReminders(reminders: Reminder[]) {
  try {
    localStorage.setItem(STORAGE_KEY_REMINDERS, JSON.stringify(reminders));
  } catch (e) {
    console.error('Failed to save reminders', e);
  }
}

export function calculatePoints(transactions: PointTransaction[]): { total: number; earned: number; redeemed: number } {
  let earned = 0;
  let redeemed = 0;

  transactions.forEach((tx) => {
    if (tx.type === 'earn' || tx.type === 'bonus') {
      earned += tx.amount;
    } else if (tx.type === 'redeem') {
      redeemed += tx.amount;
    }
  });

  return {
    total: Math.max(0, earned - redeemed),
    earned,
    redeemed,
  };
}

export function getGrowthStage(earnedPoints: number) {
  for (let i = GROWTH_STAGES.length - 1; i >= 0; i--) {
    if (earnedPoints >= GROWTH_STAGES[i].minPoints) {
      return GROWTH_STAGES[i];
    }
  }
  return GROWTH_STAGES[0];
}

export function isHabitScheduledForDate(habit: Habit, date: Date): boolean {
  if (habit.archived) return false;

  // If habit has a start date, and the date being checked is strictly before startDate
  if (habit.startDate) {
    const start = new Date(habit.startDate + 'T00:00:00');
    const checkD = new Date(date);
    checkD.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    if (checkD.getTime() < start.getTime()) {
      return false;
    }
  }

  const freq = habit.frequency || 'daily';
  if (freq === 'daily') return true;

  if (freq === 'weekdays') {
    const day = date.getDay();
    return day >= 1 && day <= 5;
  }

  if (freq === 'weekly_days') {
    if (!habit.weeklyDays || habit.weeklyDays.length === 0) return true;
    let jsDay = date.getDay();
    let isoDay = jsDay === 0 ? 7 : jsDay;
    return habit.weeklyDays.includes(isoDay);
  }

  if (freq === 'monthly_days') {
    if (!habit.monthlyDays || habit.monthlyDays.length === 0) return true;
    const dayOfMonth = date.getDate();
    return habit.monthlyDays.includes(dayOfMonth);
  }

  if (freq === 'interval_cycle') {
    const activeDays = Math.max(1, habit.intervalActiveDays || 3);
    const restDays = Math.max(1, habit.intervalRestDays || 1);
    const cycleLength = activeDays + restDays;

    const startDateStr = habit.startDate || (habit.createdAt ? habit.createdAt.slice(0, 10) : getTodayDateString());
    const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
    const start = new Date(sYear, (sMonth || 1) - 1, sDay || 1, 0, 0, 0, 0);
    const checkD = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

    const diffMs = checkD.getTime() - start.getTime();
    if (diffMs < 0) return false;

    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const dayInCycle = diffDays % cycleLength;
    return dayInCycle < activeDays;
  }

  return true;
}

export function formatFrequencyLabel(habit: Habit): string {
  const freq = habit.frequency || 'daily';
  if (freq === 'daily') return '每日执行';
  if (freq === 'weekdays') return '工作日 (周一至周五)';
  if (freq === 'weekly_days') {
    if (!habit.weeklyDays || habit.weeklyDays.length === 0) return '每周指定日';
    const dayNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const days = habit.weeklyDays.map((d) => dayNames[d]).filter(Boolean).join('、');
    return `每周 (${days})`;
  }
  if (freq === 'monthly_days') {
    if (!habit.monthlyDays || habit.monthlyDays.length === 0) return '每月指定日';
    const days = habit.monthlyDays.map((d) => `${d}号`).join('、');
    return `每月 (${days})`;
  }
  if (freq === 'interval_cycle') {
    const active = habit.intervalActiveDays || 3;
    const rest = habit.intervalRestDays || 1;
    return `打卡 ${active} 天，休息 ${rest} 天`;
  }
  return '自定义频次';
}

export function getIntervalCycleStatus(habit: Habit, date: Date): {
  isRestDay: boolean;
  dayInCycle: number;
  activeDays: number;
  restDays: number;
  label: string;
} | null {
  if (habit.frequency !== 'interval_cycle') return null;

  const activeDays = Math.max(1, habit.intervalActiveDays || 3);
  const restDays = Math.max(1, habit.intervalRestDays || 1);
  const cycleLength = activeDays + restDays;

  const startDateStr = habit.startDate || (habit.createdAt ? habit.createdAt.slice(0, 10) : getTodayDateString());
  const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
  const start = new Date(sYear, (sMonth || 1) - 1, sDay || 1, 0, 0, 0, 0);

  const checkD = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

  const diffMs = checkD.getTime() - start.getTime();
  if (diffMs < 0) return null;

  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const posInCycle = diffDays % cycleLength;

  if (posInCycle < activeDays) {
    return {
      isRestDay: false,
      dayInCycle: posInCycle + 1,
      activeDays,
      restDays,
      label: `打卡期第 ${posInCycle + 1}/${activeDays} 天`,
    };
  } else {
    const restIndex = posInCycle - activeDays + 1;
    return {
      isRestDay: true,
      dayInCycle: posInCycle + 1,
      activeDays,
      restDays,
      label: `轮休休息中 (第 ${restIndex}/${restDays} 天)`,
    };
  }
}

export interface MoodMeta {
  id: string;
  label: string;
  iconName: string;
  color: string;
  badgeClass: string;
}

export const REFLECTION_MOODS: Record<string, MoodMeta> = {
  insight: {
    id: 'insight',
    label: '心得感悟',
    iconName: 'Sparkles',
    color: 'indigo',
    badgeClass: 'bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] border-[#5c67f2]/40 dark:border-[#5c67f2]/50 shadow-2xs',
  },
  triumph: {
    id: 'triumph',
    label: '胜利凯旋',
    iconName: 'Trophy',
    color: 'emerald',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70',
  },
  proud: {
    id: 'proud',
    label: '坚定从容',
    iconName: 'Sparkles',
    color: 'amber',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70',
  },
  calm: {
    id: 'calm',
    label: '心流平静',
    iconName: 'Smile',
    color: 'teal',
    badgeClass: 'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border-teal-200/80 dark:border-teal-800/70',
  },
  breakthrough: {
    id: 'breakthrough',
    label: '意志破圈',
    iconName: 'Zap',
    color: 'blue',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/70',
  },
  struggle: {
    id: 'struggle',
    label: '略有波折',
    iconName: 'Compass',
    color: 'slate',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
};

export function getMoodConfig(moodId?: string): MoodMeta {
  if (moodId && REFLECTION_MOODS[moodId]) {
    return REFLECTION_MOODS[moodId];
  }
  if (moodId === 'neutral' || moodId === 'peaceful' || moodId === 'relieved' || !moodId) {
    return REFLECTION_MOODS.insight;
  }
  return REFLECTION_MOODS.insight;
}

export function calculateStreakForHabit(
  habitId: string,
  checkins: CheckInRecord[],
  leaves: HabitLeaveRecord[] = [],
  habit?: Habit
): { currentStreak: number; bestStreak: number } {
  const habitCheckins = checkins
    .filter((c) => c.habitId === habitId)
    .map((c) => c.date);

  const habitLeaves = leaves
    .filter((l) => l.habitId === habitId)
    .map((l) => l.date);

  const checkinSet = new Set(habitCheckins);
  const leaveSet = new Set(habitLeaves);

  if (checkinSet.size === 0 && leaveSet.size === 0) {
    return { currentStreak: 0, bestStreak: Number(habit?.bestStreak || 0) };
  }

  const formatLocalDate = (dt: Date): string => {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayStr = getTodayDateString();
  const [tY, tM, tD] = todayStr.split('-').map(Number);
  const today = new Date(tY, tM - 1, tD, 12, 0, 0);

  // 起始日期判定（若习惯设置了开始日期或创建日期，早于此日期则不再往前追溯）
  const startDateStr = habit?.startDate || (habit?.createdAt ? habit.createdAt.slice(0, 10) : '2020-01-01');

  // 判断指定日期对于该习惯是否为排期日（若未传 habit 则默认按每日 daily 处理）
  const isScheduledDate = (dt: Date): boolean => {
    if (!habit) return true;
    const dtStr = formatLocalDate(dt);
    if (dtStr < startDateStr) return false;
    return isHabitScheduledForDate(habit, dt);
  };

  // --- 1. 计算当前连击 (Current Streak) ---
  let streak = 0;
  // 今天是否已打卡或请假
  const isTodayDone = checkinSet.has(todayStr) || leaveSet.has(todayStr);

  let checkDate = new Date(today);
  if (!isTodayDone) {
    // 今天尚未打卡/请假：
    // 如果今天是非排期日（轮休日/非计划日），本来就不需要打卡，连击应当保持并向前推寻；
    // 如果今天是排期日，因为今天还未过完，不应立即判死归零，应从昨日继续向前核算有效连击！
    checkDate.setDate(checkDate.getDate() - 1);
  }

  // 向历史倒序遍历，统计连续达成天数
  let loopCount = 0;
  while (loopCount < 3650) {
    loopCount++;
    const curStr = formatLocalDate(checkDate);
    if (curStr < startDateStr) {
      break; // 已追溯至习惯创建/开启之前，自然终止
    }

    const scheduled = isScheduledDate(checkDate);

    if (!scheduled) {
      // 非排期日（工作日外的周末、每周未排期的日子、或打X休Y中的轮休日）：
      // 轮休日本身不属于违约断签，自动桥接（Bridge）保护连击！
      // 若用户在轮休日也额外完成了打卡，计入连击数
      if (checkinSet.has(curStr)) {
        streak++;
      }
      checkDate.setDate(checkDate.getDate() - 1);
      continue;
    }

    // 排期日：必须已打卡或有请假记录保护
    if (checkinSet.has(curStr)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (leaveSet.has(curStr)) {
      // 官方请假卡记录：豁免此排期日，平稳桥接连击，不断签
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      // 核心断签条件：在明确排期的工作/计划日中，既未打卡也未请假，连击在此中断
      break;
    }
  }

  // --- 2. 计算历史最佳连击 (Best Streak) ---
  // 从习惯开启日（或最早打卡日）一直遍历到今日，准确统计历史最长连续打卡段
  const earliestStr = habitCheckins.length > 0
    ? habitCheckins.concat(startDateStr).reduce((min, cur) => (cur < min ? cur : min), startDateStr)
    : startDateStr;

  const [eY, eM, eD] = earliestStr.split('-').map(Number);
  let iterDate = new Date(eY, eM - 1, eD, 12, 0, 0);
  const nowTs = today.getTime();

  let maxStreak = 0;
  let running = 0;
  let iterCount = 0;

  while (iterDate.getTime() <= nowTs && iterCount < 3650) {
    iterCount++;
    const curStr = formatLocalDate(iterDate);
    const scheduled = isScheduledDate(iterDate);

    if (!scheduled) {
      if (checkinSet.has(curStr)) {
        running++;
      }
      // 非排期日平稳过渡，不重置 running
    } else {
      if (checkinSet.has(curStr)) {
        running++;
      } else if (leaveSet.has(curStr)) {
        // 请假平稳过渡
      } else {
        // 若当前轮询正好是「今天」，而今天还未打卡，不应在此时把历史积累的连击一票清零
        if (curStr !== todayStr) {
          running = 0;
        }
      }
    }

    if (running > maxStreak) {
      maxStreak = running;
    }

    iterDate.setDate(iterDate.getDate() + 1);
  }

  const existingBest = Number(habit?.bestStreak || 0);
  const finalBest = Math.max(maxStreak, streak, existingBest);

  return {
    currentStreak: streak,
    bestStreak: finalBest,
  };
}

export interface MilestoneProgressInfo {
  milestone: HabitMilestone;
  currentValue: number;
  targetValue: number;
  percentage: number;
  isAchieved: boolean;
  remaining: number;
  unitText: string;
  typeLabel: string;
  summaryText: string;
}

export function getMilestoneTypeLabel(type: MilestoneType): string {
  switch (type) {
    case 'streak_days':
      return '连续打卡';
    case 'total_days':
      return '累计天数';
    case 'total_count':
      return '累计完成量';
    case 'custom':
      return '自由目标';
    default:
      return '阶段小目标';
  }
}

export function getMilestoneProgress(
  milestone: HabitMilestone,
  habit: Habit,
  checkins: CheckInRecord[] = []
): MilestoneProgressInfo {
  const habitCheckins = checkins.filter((c) => c.habitId === habit.id);
  const typeLabel = getMilestoneTypeLabel(milestone.targetType);
  const targetVal = Math.max(1, milestone.targetValue || 1);

  let currentVal = 0;
  let unitText = milestone.unit || '天';

  if (milestone.targetType === 'streak_days') {
    // Current streak or best streak reached
    currentVal = Math.max(habit.currentStreak || 0, milestone.isCompleted ? targetVal : 0);
    unitText = '天';
  } else if (milestone.targetType === 'total_days') {
    // Distinct checkin days count
    const uniqueDates = new Set(habitCheckins.map((c) => c.date));
    currentVal = Math.max(uniqueDates.size, milestone.isCompleted ? targetVal : 0);
    unitText = '天';
  } else if (milestone.targetType === 'total_count') {
    // Sum of checkin counts
    const sumCount = habitCheckins.reduce((acc, c) => acc + (c.count || 1), 0);
    currentVal = Math.max(sumCount, milestone.isCompleted ? targetVal : 0);
    unitText = milestone.unit || habit.unit || '次';
  } else {
    // Custom: if completed, it's 100%, else 0%
    currentVal = milestone.isCompleted ? targetVal : 0;
    unitText = milestone.unit || '阶段';
  }

  const isAchieved = milestone.isCompleted || currentVal >= targetVal;
  const percentage = isAchieved ? 100 : Math.min(100, Math.round((currentVal / targetVal) * 100));
  const remaining = Math.max(0, targetVal - currentVal);

  const summaryText = isAchieved
    ? `已达成 (${currentVal}/${targetVal} ${unitText})`
    : `还差 ${remaining} ${unitText} (${currentVal}/${targetVal} ${unitText}, ${percentage}%)`;

  return {
    milestone,
    currentValue: currentVal,
    targetValue: targetVal,
    percentage,
    isAchieved,
    remaining,
    unitText,
    typeLabel,
    summaryText,
  };
}

export function getHabitMilestonesSummary(
  habit: Habit,
  checkins: CheckInRecord[] = []
): {
  total: number;
  completedCount: number;
  percentage: number;
  nextMilestone: MilestoneProgressInfo | null;
  allAchieved: boolean;
} {
  const milestones = habit.milestones || [];
  if (milestones.length === 0) {
    return {
      total: 0,
      completedCount: 0,
      percentage: 0,
      nextMilestone: null,
      allAchieved: false,
    };
  }

  const progressList = milestones.map((m) => getMilestoneProgress(m, habit, checkins));
  const completedCount = progressList.filter((p) => p.isAchieved).length;
  const nextMilestone = progressList.find((p) => !p.isAchieved) || null;
  const allAchieved = completedCount === milestones.length && milestones.length > 0;
  const percentage = Math.round((completedCount / milestones.length) * 100);

  return {
    total: milestones.length,
    completedCount,
    percentage,
    nextMilestone,
    allAchieved,
  };
}

export function checkAndEvaluateHabitMilestones(
  habit: Habit,
  checkins: CheckInRecord[] = [],
  todayDateStr: string = getTodayDateString()
): {
  updatedHabit: Habit;
  newlyCompleted: HabitMilestone[];
} {
  if (!habit.milestones || habit.milestones.length === 0) {
    return { updatedHabit: habit, newlyCompleted: [] };
  }

  const newlyCompleted: HabitMilestone[] = [];
  const updatedMilestones = habit.milestones.map((m) => {
    // If already marked completed and claimed, preserve as-is
    if (m.isCompleted && m.rewardClaimed) {
      return m;
    }

    const progress = getMilestoneProgress(m, habit, checkins);
    if (progress.isAchieved) {
      const completedMilestone: HabitMilestone = {
        ...m,
        isCompleted: true,
        completedAt: m.completedAt || todayDateStr,
        rewardClaimed: true,
      };
      if (!m.isCompleted) {
        newlyCompleted.push(completedMilestone);
      }
      return completedMilestone;
    }

    return m;
  });

  return {
    updatedHabit: {
      ...habit,
      milestones: updatedMilestones,
    },
    newlyCompleted,
  };
}

export interface MilestoneTemplate {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  description: string;
  stages: Array<Omit<HabitMilestone, 'id' | 'isCompleted'>>;
}

export const PRESET_MILESTONE_TEMPLATES: Record<string, (habitUnit?: string) => MilestoneTemplate> = {
  ladder_21: () => ({
    id: 'ladder_21',
    name: '21天阶梯养成 (连击定型)',
    tagline: '从破冰到定型，循序渐进搭建神经回路',
    badge: '推荐首选',
    description: '3天破冰 -> 7天萌芽 -> 14天巩固 -> 21天蜕变',
    stages: [
      {
        title: '破冰起航 · 3天连击',
        targetType: 'streak_days',
        targetValue: 3,
        unit: '天',
        rewardPoints: 30,
        notes: '跨过万事开头难的第一道心理门槛',
      },
      {
        title: '萌芽初成 · 7天连击',
        targetType: 'streak_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 80,
        notes: '渡过第一个完整周，身心建立积极节律',
      },
      {
        title: '节律渐成 · 14天连击',
        targetType: 'streak_days',
        targetValue: 14,
        unit: '天',
        rewardPoints: 160,
        notes: '抗阻力大幅衰减，习惯雏形与自控力稳固',
      },
      {
        title: '习惯定型 · 21天蜕变',
        targetType: 'streak_days',
        targetValue: 21,
        unit: '天',
        rewardPoints: 300,
        notes: '大脑神经回路牢固构筑，习惯成为不可剥离的日常本能',
      },
    ],
  }),
  hundred_days: () => ({
    id: 'hundred_days',
    name: '百日沉淀计划 (长效自律)',
    tagline: '累计坚持见证长久蜕变，即便偶有请假也不失势头',
    badge: '长期主义',
    description: '累计打卡 7天 -> 21天 -> 50天 -> 100天',
    stages: [
      {
        title: '坚实起步 · 累计7天',
        targetType: 'total_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 50,
        notes: '累计打卡满1周，自律种子破土而出',
      },
      {
        title: '持续精进 · 累计21天',
        targetType: 'total_days',
        targetValue: 21,
        unit: '天',
        rewardPoints: 150,
        notes: '累计坚持3周，积累坚实的成长势能',
      },
      {
        title: '半百沉淀 · 累计50天',
        targetType: 'total_days',
        targetValue: 50,
        unit: '天',
        rewardPoints: 350,
        notes: '半百时光，健康自律已融入呼吸与日常',
      },
      {
        title: '百日卓越 · 累计100天',
        targetType: 'total_days',
        targetValue: 100,
        unit: '天',
        rewardPoints: 800,
        notes: '百日筑基，生命之树郁郁葱葱，蜕变为全新自我',
      },
    ],
  }),
  volume_accum: (habitUnit = '次') => ({
    id: 'volume_accum',
    name: `量化突破阶梯 (以${habitUnit}度量)`,
    tagline: `以具体${habitUnit}为衡量尺度，积跬步以致千里`,
    badge: '量化深耕',
    description: `累计达成 10${habitUnit} -> 50${habitUnit} -> 100${habitUnit} -> 300${habitUnit}`,
    stages: [
      {
        title: `积跬步 · 累计10${habitUnit}`,
        targetType: 'total_count',
        targetValue: 10,
        unit: habitUnit,
        rewardPoints: 50,
        notes: `完成了最初的10${habitUnit}量化突破`,
      },
      {
        title: `渐入佳境 · 累计50${habitUnit}`,
        targetType: 'total_count',
        targetValue: 50,
        unit: habitUnit,
        rewardPoints: 150,
        notes: `数量积累带来质的感觉与掌控力`,
      },
      {
        title: `登堂入室 · 累计100${habitUnit}`,
        targetType: 'total_count',
        targetValue: 100,
        unit: habitUnit,
        rewardPoints: 300,
        notes: `达成百次里程碑，成果斐然`,
      },
      {
        title: `破茧成蝶 · 累计300${habitUnit}`,
        targetType: 'total_count',
        targetValue: 300,
        unit: habitUnit,
        rewardPoints: 700,
        notes: `长期主义的巨大复利回报，卓越境界`,
      },
    ],
  }),
};

export const DEFAULT_BACKGROUND_CONFIG: BackgroundImageConfig = {
  enabled: false,
  url: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80',
  opacity: 0.37,
  blur: 0,
  overlayColor: 'none',
  overlayOpacity: 0.2,
  positionX: 50,
  positionY: 50,
  fitMode: 'cover',
  scale: 100,
};

export function loadBackgroundConfig(): BackgroundImageConfig {
  try {
    const raw = localStorage.getItem('habitflow_bg_config');
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_BACKGROUND_CONFIG, ...parsed };
    }
  } catch (err) {
    console.error('Failed to load background config', err);
  }
  return DEFAULT_BACKGROUND_CONFIG;
}

export function saveBackgroundConfig(config: BackgroundImageConfig) {
  try {
    localStorage.setItem('habitflow_bg_config', JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save background config', err);
  }
}

// ==========================================
// 连续签到（连击）百分比加成体系与配置
// ==========================================

const STORAGE_KEY_STREAK_CONFIG = 'habitflow_streak_config_v3';

export const DEFAULT_STREAK_TIERS: StreakPercentageTier[] = [
  {
    days: 3,
    percent: 5,
    title: '破冰起航',
    badge: '+5%',
    icon: 'Sparkles',
    color: 'emerald',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
    description: '连续达成 3 天，开启初阶行为复利加成 (+5%)',
  },
  {
    days: 7,
    percent: 10,
    title: '周常全勤',
    badge: '+10%',
    icon: 'Flame',
    color: 'amber',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700',
    description: '连续达成 7 天，跨越首个完整周周期 (+10%)',
  },
  {
    days: 14,
    percent: 15,
    title: '渐入佳境',
    badge: '+15%',
    icon: 'Zap',
    color: 'blue',
    badgeClass: 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700',
    description: '连续达成 14 天，习惯阻力大幅降低，节律稳固 (+15%)',
  },
  {
    days: 21,
    percent: 20,
    title: '21天定型',
    badge: '+20%',
    icon: 'Trophy',
    color: 'indigo',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700',
    description: '连续达成 21 天，重塑神经回路，积分大幅跃升 (+20%)',
  },
  {
    days: 30,
    percent: 25,
    title: '月度大师',
    badge: '+25%',
    icon: 'Crown',
    color: 'purple',
    badgeClass: 'bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700',
    description: '连续达成 30 天，月度全勤自律先锋 (+25%)',
  },
  {
    days: 60,
    percent: 40,
    title: '双月坚毅',
    badge: '+40%',
    icon: 'ShieldCheck',
    color: 'rose',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700',
    description: '连续达成 60 天，卓越自控力如磐石坚定 (+40%)',
  },
  {
    days: 100,
    percent: 50,
    title: '百日筑基',
    badge: '+50% 翻倍',
    icon: 'Award',
    color: 'amber',
    badgeClass: 'bg-gradient-to-r from-amber-100 to-yellow-100 dark:from-amber-950 dark:to-yellow-950 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600 shadow-xs',
    description: '连续达成 100 天，百日蜕变享受积分双倍收益 (+50%)',
  },
  {
    days: 365,
    percent: 60,
    title: '年度神话',
    badge: '+60% 爆发',
    icon: 'Sparkles',
    color: 'cyan',
    badgeClass: 'bg-gradient-to-r from-cyan-100 via-indigo-100 to-fuchsia-100 dark:from-cyan-950 dark:via-indigo-950 dark:to-fuchsia-950 text-indigo-900 dark:text-cyan-200 border-indigo-400 dark:border-indigo-600 shadow-md',
    description: '四季轮转坚持整整一年，至尊神话加成 (+60%)',
  },
];

export const DEFAULT_STREAK_CONFIG: StreakConfig = {
  enabled: true,
  tiers: DEFAULT_STREAK_TIERS,
};

export function loadStreakConfig(): StreakConfig {
  try {
    // 清理旧版本缓存键，避免旧百分比数值覆盖代码设定
    localStorage.removeItem('habitflow_streak_config_v2');

    const raw = localStorage.getItem(STORAGE_KEY_STREAK_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : true,
        tiers: DEFAULT_STREAK_TIERS, // 始终应用 DEFAULT_STREAK_TIERS 中的最新数值
      };
    }
  } catch (err) {
    console.error('Failed to load streak config', err);
  }
  return DEFAULT_STREAK_CONFIG;
}

export function saveStreakConfig(config: StreakConfig) {
  try {
    localStorage.setItem(STORAGE_KEY_STREAK_CONFIG, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save streak config', err);
  }
}

/**
 * 计算连续签到（连击）获得的加成积分：
 * 按照当前任务设定的积分百分比，四舍五入 (Math.round) 的原则计算。
 */
export function calculateStreakPercentageBonus(
  habitRewardPoints: number,
  streak: number,
  config?: StreakConfig
): {
  bonusPoints: number;
  percent: number;
  tier: StreakPercentageTier | null;
  totalPoints: number;
} {
  const cfg = config || loadStreakConfig();
  const basePoints = Math.max(0, Number(habitRewardPoints || 10));

  if (!cfg.enabled || streak < 3) {
    return {
      bonusPoints: 0,
      percent: 0,
      tier: null,
      totalPoints: basePoints,
    };
  }

  const sortedTiers = [...cfg.tiers].sort((a, b) => a.days - b.days);
  let activeTier: StreakPercentageTier | null = null;
  for (let i = sortedTiers.length - 1; i >= 0; i--) {
    if (streak >= sortedTiers[i].days) {
      activeTier = sortedTiers[i];
      break;
    }
  }

  if (!activeTier || activeTier.percent <= 0) {
    return {
      bonusPoints: 0,
      percent: 0,
      tier: null,
      totalPoints: basePoints,
    };
  }

  // 四舍五入原则：Math.round((basePoints * percent) / 100)
  const bonusPoints = Math.round((basePoints * activeTier.percent) / 100);

  return {
    bonusPoints,
    percent: activeTier.percent,
    tier: activeTier,
    totalPoints: basePoints + bonusPoints,
  };
}

/**
 * 获取当前连续打卡天数所处的百分比加成阶梯
 */
export function getCurrentStreakTier(streak: number, config?: StreakConfig): StreakPercentageTier | null {
  const cfg = config || loadStreakConfig();
  if (!cfg.enabled || streak < 3) return null;

  const sortedTiers = [...cfg.tiers].sort((a, b) => a.days - b.days);
  for (let i = sortedTiers.length - 1; i >= 0; i--) {
    if (streak >= sortedTiers[i].days) {
      return sortedTiers[i];
    }
  }
  return null;
}

/**
 * 获取下一个即将解锁的连击加成百分比阶梯及倒计时天数
 */
export function getNextStreakTier(
  streak: number,
  config?: StreakConfig
): {
  nextTier: StreakPercentageTier | null;
  remainingDays: number;
  progressPercent: number;
  prevDays: number;
} {
  const cfg = config || loadStreakConfig();
  const sortedTiers = [...cfg.tiers].sort((a, b) => a.days - b.days);

  const nextTier = sortedTiers.find((t) => t.days > streak) || null;
  if (!nextTier) {
    const highest = sortedTiers[sortedTiers.length - 1];
    return {
      nextTier: null,
      remainingDays: 0,
      progressPercent: 100,
      prevDays: highest ? highest.days : 0,
    };
  }

  let prevDays = 0;
  for (let i = sortedTiers.length - 1; i >= 0; i--) {
    if (sortedTiers[i].days <= streak) {
      prevDays = sortedTiers[i].days;
      break;
    }
  }

  const remainingDays = Math.max(0, nextTier.days - streak);
  const range = Math.max(1, nextTier.days - prevDays);
  const currentInRange = Math.max(0, streak - prevDays);
  const progressPercent = Math.min(100, Math.max(0, Math.round((currentInRange / range) * 100)));

  return {
    nextTier,
    remainingDays,
    progressPercent,
    prevDays,
  };
}



