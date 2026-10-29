/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  fetchFullD1Data,
  syncFullD1Data,
  debouncedSyncFullD1Data,
  scheduleAutoSyncToD1,
  checkD1Status,
  deleteHabitFromRemote,
  saveHabitToRemote,
  deleteRewardFromRemote,
  saveRewardToRemote,
  deleteCheckinFromRemote,
  deleteCategoryFromRemote,
  saveCategoryToRemote,
  deleteReminderFromRemote,
  deleteImageFromR2,
  saveReminderToRemote,
  saveCheckinToRemote,
  saveChallengeToRemote,
  deleteChallengeFromRemote,
  saveUserCardToRemote,
  saveTransactionToRemote,
  fetchPointsSummary,
  savePointsSummaryToRemote,
  saveUserProfileToRemote,
} from './services/cloudflareD1';
import {
  Habit,
  CheckInRecord,
  PointReward,
  PointTransaction,
  CloudflareConfig,
  CategoryItem,
  UserCardItem,
  CardTier,
  ReflectionMood,
  HabitLeaveRecord,
  Challenge,
  HabitMilestone,
  UserProfile,
  BackgroundImageConfig,
  Reminder,
  UserPointsSummary,
  StreakPercentageTier,
  StreakConfig,
} from './types';
import {
  loadInitialData,
  saveHabits,
  saveCheckins,
  saveLeaves,
  saveChallenges,
  saveRewards,
  saveUserCards,
  saveTransactions,
  saveCloudflareConfig,
  saveCategories,
  saveReminders,
  getReminders,
  DEFAULT_CATEGORIES,
  DEFAULT_USER_PROFILE,
  loadUserProfile,
  saveUserProfile,
  loadPointsSummary,
  savePointsSummary,
  loadBackgroundConfig,
  saveBackgroundConfig,
  DEFAULT_BACKGROUND_CONFIG,
  getTodayDateString,
  normalizeHabit,
  normalizeCheckin,
  normalizeReward,
  normalizeTransaction,
  normalizeChallenge,
  normalizeUserCard,
  normalizeReminder,
  calculatePoints,
  getGrowthStage,
  calculateStreakForHabit,
  isHabitScheduledForDate,
  inferTierByCost,
  CARD_TIER_CONFIG,
  checkAndExpireChallenges,
  getRewardPurchaseLimitInfo,
  getCardEffectiveStatus,
  calculateStreakPercentageBonus,
  loadStreakConfig,
  saveStreakConfig,
  DEFAULT_STREAK_CONFIG,
} from './storage';
import confetti from 'canvas-confetti';
import { AppSidebar, TabType } from './components/AppSidebar';
import { TodayHabits } from './components/TodayHabits';
import { HabitsOverview } from './components/HabitsOverview';
import { ChallengesView } from './components/ChallengesView';
import { PointsShop } from './components/PointsShop';
import { RemindersView } from './components/RemindersView';
import { HabitModal } from './components/HabitModal';
import { ChallengeModal } from './components/ChallengeModal';
import { HabitReflectionModal } from './components/HabitReflectionModal';
import { HabitLeaveModal } from './components/HabitLeaveModal';
import { EditProfileModal } from './components/EditProfileModal';
import { LoginPage } from './components/LoginPage';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { ToastContainer, showToast } from './components/Toast';
import { checkAuthSession, logoutUser } from './services/authService';
import { ThemeToggle } from './components/ThemeToggle';
import { useTheme } from './hooks/useTheme';
import {
  Menu,
  Plus,
  Coins,
  Sparkles,
  Layers,
  CalendarOff,
  LayoutGrid,
  Crosshair,
  FolderKanban,
  Gift,
  X,
  Flame,
  Image as ImageIcon,
} from 'lucide-react';

export default function App() {
  const { themeMode, isDark, systemIsDark, setThemeMode } = useTheme();
  const [activeTab, setActiveTab] = useState<TabType>('today');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Background Config State
  const [bgConfig, setBgConfig] = useState<BackgroundImageConfig>(loadBackgroundConfig);
  const [isBgModalOpen, setIsBgModalOpen] = useState<boolean>(false);

  // Auth States
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState<boolean>(false);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

  // Core Data States
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checkins, setCheckins] = useState<CheckInRecord[]>([]);
  const [leaves, setLeaves] = useState<HabitLeaveRecord[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [rewards, setRewards] = useState<PointReward[]>([]);
  const [userCards, setUserCards] = useState<UserCardItem[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  // 核心：自律积分账本状态，严格以 user_meta / pointsSummary 为单一数据源
  const [pointsSummary, setPointsSummary] = useState<UserPointsSummary>(() => loadPointsSummary());
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [cfConfig, setCfConfig] = useState<CloudflareConfig>({
    workerUrl: '',
    apiToken: '',
    d1DatabaseName: 'habits_d1',
    autoSync: false,
  });
  const [isR2Available, setIsR2Available] = useState<boolean>(false);

  // Check Cloudflare D1 & R2 connectivity status
  useEffect(() => {
    let isMounted = true;
    async function checkStatus() {
      try {
        const stat = await checkD1Status(cfConfig.workerUrl);
        if (isMounted) {
          setIsR2Available(Boolean(stat.r2Available));
        }
      } catch {}
    }
    checkStatus();
    return () => {
      isMounted = false;
    };
  }, [cfConfig.workerUrl]);

  // Check auth cookie session on startup
  useEffect(() => {
    async function verifyAuth() {
      try {
        const authed = await checkAuthSession(cfConfig.workerUrl);
        setIsAuthenticated(authed);
      } catch (err) {
        setIsAuthenticated(false);
      } finally {
        setIsAuthChecking(false);
      }
    }
    verifyAuth();
  }, [cfConfig.workerUrl]);

  // 监听会话失效事件（当密码被修改或旧 Cookie 失效时，主动切换至登录页并友好提示）
  useEffect(() => {
    const handleAuthExpired = (e: any) => {
      setIsAuthenticated(false);
      const msg = e?.detail?.message || '登录会话已失效（密码已修改），请使用新密码重新登录';
      showToast(msg, 'warning');
    };
    window.addEventListener('auth:expired', handleAuthExpired);
    return () => {
      window.removeEventListener('auth:expired', handleAuthExpired);
    };
  }, []);

  // Habit creation/editing modal state
  const [isHabitModalOpen, setIsHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Challenge creation/editing modal state
  const [isChallengeModalOpen, setIsChallengeModalOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);

  // Global reflection modal state
  const [globalReflectionHabit, setGlobalReflectionHabit] = useState<Habit | null>(null);

  // Leave Modal State
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveTargetHabit, setLeaveTargetHabit] = useState<Habit | null>(null);
  const [leaveTargetDate, setLeaveTargetDate] = useState<string | undefined>(undefined);

  // Continuous Streak (连续签到) Percentage Configuration
  const [streakConfig, setStreakConfig] = useState<StreakConfig>(() => loadStreakConfig());

  // Initialize data on mount
  useEffect(() => {
    const loaded = loadInitialData();
    // 校验极限挑战打卡与记录同步：若挑战标记今天已打卡，校验并补齐打卡记录
    (loaded.challenges || []).forEach((ch) => {
      if (ch.status === 'in_progress' && ch.lastCheckinDate === todayDateStr) {
        const already = (loaded.checkins || []).some((c) => c.habitId === ch.id && c.date === todayDateStr);
        if (!already) {
          loaded.checkins.unshift({
            id: `checkin-challenge-${todayDateStr}-${ch.id}`,
            habitId: ch.id,
            date: todayDateStr,
            timestamp: Date.now(),
            count: ch.targetCount || 1,
            pointsEarned: ch.dailyPoints || 20,
          });
        }
      }
    });

    const calibratedHabits = loaded.habits.map((h) => {
      const { currentStreak, bestStreak } = calculateStreakForHabit(h.id, loaded.checkins, loaded.leaves || [], h);
      return {
        ...h,
        currentStreak,
        bestStreak: Math.max(h.bestStreak || 0, bestStreak),
      };
    });

    setHabits(calibratedHabits);
    setCheckins(loaded.checkins);
    setLeaves(loaded.leaves || []);
    setChallenges(loaded.challenges || []);
    setRewards(loaded.rewards);
    setUserCards(loaded.userCards || []);
    setTransactions(loaded.transactions);
    if (loaded.pointsSummary) {
      setPointsSummary(loaded.pointsSummary);
    }
    setCategories(loaded.categories || DEFAULT_CATEGORIES);
    setReminders(loaded.reminders || []);
    setCfConfig(loaded.cfConfig);
    if (loaded.userProfile) {
      setUserProfile(loaded.userProfile);
    }
  }, []);

  // D1 real-time sync state
  const [d1SyncState, setD1SyncState] = useState<'connected' | 'syncing' | 'error' | 'idle'>('idle');
  const isInitialD1SyncDone = useRef(false);

  // Hydrate from Cloudflare D1 on mount/authentication
  useEffect(() => {
    if (!isAuthenticated) return;

    let isMounted = true;
    async function loadFromD1() {
      try {
        setD1SyncState('syncing');
        const res = await fetchFullD1Data(cfConfig.workerUrl);
        if (!isMounted) return;

        if (res.success && res.notModified) {
          // 本地数据与 D1 远端完全一致，免除全量覆盖重绘，极度节省 Cloudflare 读写额度！
          setD1SyncState('connected');
          return;
        }

        if (res.success && res.data && Array.isArray(res.data.habits)) {
          const normalizedHabits = res.data.habits.map(normalizeHabit);
          const normalizedCheckins = (res.data.checkins || []).map(normalizeCheckin);
          const normalizedRewards = (res.data.rewards || []).map(normalizeReward);
          const normalizedTx = (res.data.transactions || []).map(normalizeTransaction);
          const loadedLeaves = res.data.leaves || [];

          const calibratedHabits = normalizedHabits.map((h) => {
            const { currentStreak, bestStreak } = calculateStreakForHabit(h.id, normalizedCheckins, loadedLeaves, h);
            return {
              ...h,
              currentStreak,
              bestStreak: Math.max(h.bestStreak || 0, bestStreak),
            };
          });

          setHabits(calibratedHabits);
          setCheckins(normalizedCheckins);
          setRewards(normalizedRewards);
          setTransactions(normalizedTx);
          if (res.data.leaves) {
            setLeaves(res.data.leaves);
            saveLeaves(res.data.leaves);
          }
          if (res.data.challenges) {
            const normalizedCh = res.data.challenges.map(normalizeChallenge);
            // 同步检验打卡记录：若极限挑战标记了今日已打卡，确保 checkins 列表中存在记录
            normalizedCh.forEach((ch) => {
              if (ch.status === 'in_progress' && ch.lastCheckinDate === todayDateStr) {
                const already = normalizedCheckins.some((c) => c.habitId === ch.id && c.date === todayDateStr);
                if (!already) {
                  normalizedCheckins.unshift({
                    id: `checkin-challenge-${todayDateStr}-${ch.id}`,
                    habitId: ch.id,
                    date: todayDateStr,
                    timestamp: Date.now(),
                    count: ch.targetCount || 1,
                    pointsEarned: ch.dailyPoints || 20,
                  });
                }
              }
            });
            setChallenges(normalizedCh);
            saveChallenges(normalizedCh);
          }
          if (res.data.userCards) {
            const normalizedUc = res.data.userCards.map(normalizeUserCard);
            setUserCards(normalizedUc);
            saveUserCards(normalizedUc);
          }
          if (res.data.categories) {
            setCategories(res.data.categories);
            saveCategories(res.data.categories);
          }
          if (res.data.reminders) {
            const normalizedRem = res.data.reminders.map(normalizeReminder);
            setReminders(normalizedRem);
            saveReminders(normalizedRem);
          }
          if (res.data.userProfile !== undefined) {
            const profileToSet = res.data.userProfile || DEFAULT_USER_PROFILE;
            setUserProfile(profileToSet);
            saveUserProfile(profileToSet);
          }
          if (res.data.userPointsSummary) {
            setPointsSummary(res.data.userPointsSummary);
            savePointsSummary(res.data.userPointsSummary);
          } else {
            // 兜底从远端获取 user_meta 中的 user_points_summary
            fetchPointsSummary(cfConfig.workerUrl).then((sum) => {
              if (sum) {
                setPointsSummary(sum);
                savePointsSummary(sum);
              }
            });
          }

          saveHabits(normalizedHabits);
          saveCheckins(normalizedCheckins);
          saveRewards(normalizedRewards);
          saveTransactions(normalizedTx);
          setD1SyncState('connected');
        } else if (res.success) {
          // D1 is empty on remote, push current local data to D1
          await syncFullD1Data({
            habits,
            checkins,
            rewards,
            transactions,
            leaves,
            challenges,
            userCards,
            categories,
            reminders,
            userProfile,
            userPointsSummary: pointsSummary,
          }, cfConfig.workerUrl);
          setD1SyncState('connected');
        } else {
          // Check connectivity
          const stat = await checkD1Status(cfConfig.workerUrl);
          setD1SyncState(stat.available ? 'connected' : 'error');
        }
      } catch {
        setD1SyncState('error');
      } finally {
        isInitialD1SyncDone.current = true;
      }
    }

    loadFromD1();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, cfConfig.workerUrl]);

  // Lightweight multi-device sync check on tab focus or visibility change (ETag 304 fast negotiation)
  useEffect(() => {
    if (!isAuthenticated) return;

    let isFetching = false;
    const checkForUpdates = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        const res = await fetchFullD1Data(cfConfig.workerUrl);
        if (res.success && !res.notModified && res.data && Array.isArray(res.data.habits)) {
          const normalizedHabits = res.data.habits.map(normalizeHabit);
          const normalizedCheckins = (res.data.checkins || []).map(normalizeCheckin);
          const normalizedRewards = (res.data.rewards || []).map(normalizeReward);
          const normalizedTx = (res.data.transactions || []).map(normalizeTransaction);

          setHabits(normalizedHabits);
          setCheckins(normalizedCheckins);
          setRewards(normalizedRewards);
          setTransactions(normalizedTx);
          if (res.data.leaves) { setLeaves(res.data.leaves); saveLeaves(res.data.leaves); }
          if (res.data.challenges) {
            const normalizedCh = res.data.challenges.map(normalizeChallenge);
            setChallenges(normalizedCh);
            saveChallenges(normalizedCh);
          }
          if (res.data.userCards) {
            const normalizedUc = res.data.userCards.map(normalizeUserCard);
            setUserCards(normalizedUc);
            saveUserCards(normalizedUc);
          }
          if (res.data.categories) { setCategories(res.data.categories); saveCategories(res.data.categories); }
          if (res.data.reminders) {
            const normalizedRem = res.data.reminders.map(normalizeReminder);
            setReminders(normalizedRem);
            saveReminders(normalizedRem);
          }
          if (res.data.userProfile !== undefined) {
            const profileToSet = res.data.userProfile || DEFAULT_USER_PROFILE;
            setUserProfile(profileToSet);
            saveUserProfile(profileToSet);
          }
          if (res.data.userPointsSummary) { setPointsSummary(res.data.userPointsSummary); savePointsSummary(res.data.userPointsSummary); }

          saveHabits(normalizedHabits);
          saveCheckins(normalizedCheckins);
          saveRewards(normalizedRewards);
          saveTransactions(normalizedTx);
          setD1SyncState('connected');
        }
      } catch {
      } finally {
        isFetching = false;
      }
    };

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdates();
      }
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [isAuthenticated, cfConfig.workerUrl]);

  // All database writes are now 100% atomic O(1) single-record queries.
  // Full-database re-dumps are disabled to ensure zero redundant reads/writes.

  const todayDateStr = getTodayDateString();

  // Scroll to top on tab change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  // Reminders Handlers
  const handleSaveReminder = (reminder: Reminder) => {
    const existingIndex = reminders.findIndex((r) => r.id === reminder.id);
    let updated: Reminder[];
    if (existingIndex >= 0) {
      updated = [...reminders];
      updated[existingIndex] = reminder;
    } else {
      updated = [reminder, ...reminders];
    }
    setReminders(updated);
    saveReminders(updated);
    showToast(existingIndex >= 0 ? '提醒设定已更新' : '已成功创建定时提醒', 'success');

    // 立即持久化写入数据库
    saveReminderToRemote(reminder, cfConfig.workerUrl);
  };

  const handleDeleteReminder = (id: string) => {
    const updated = reminders.filter((r) => r.id !== id);
    setReminders(updated);
    saveReminders(updated);
    deleteReminderFromRemote(id, cfConfig.workerUrl);
    showToast('已删除提醒事项', 'info');
  };

  const handleToggleReminder = (id: string, enabled: boolean) => {
    const updated = reminders.map((r) => (r.id === id ? { ...r, enabled } : r));
    setReminders(updated);
    saveReminders(updated);
    const target = updated.find((r) => r.id === id);
    if (target) {
      saveReminderToRemote(target, cfConfig.workerUrl);
    }
    showToast(enabled ? '已开启该时间提醒' : '已暂停该时间提醒', 'info');
  };

  // Background interval checking engine for Reminders (checks every 25 seconds)
  useEffect(() => {
    if (reminders.length === 0) return;

    const checkReminders = () => {
      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMinutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${currentHours}:${currentMinutes}`;
      const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay(); // 1..7 (1 = Mon, ..., 7 = Sun)

      reminders.forEach((rem) => {
        if (!rem.enabled) return;

        // Check time match
        if (rem.time !== currentTimeStr) return;

        // Check if already triggered within current minute
        const lastTriggered = rem.lastTriggeredAt ? new Date(rem.lastTriggeredAt) : null;
        if (
          lastTriggered &&
          lastTriggered.getFullYear() === now.getFullYear() &&
          lastTriggered.getMonth() === now.getMonth() &&
          lastTriggered.getDate() === now.getDate() &&
          lastTriggered.getHours() === now.getHours() &&
          lastTriggered.getMinutes() === now.getMinutes()
        ) {
          return; // Already triggered this minute
        }

        // Check repeat schedule
        let shouldTrigger = false;
        if (rem.repeatType === 'daily' || rem.repeatType === 'once') {
          shouldTrigger = true;
        } else if (rem.repeatType === 'weekdays') {
          shouldTrigger = dayOfWeek >= 1 && dayOfWeek <= 5;
        } else if (rem.repeatType === 'weekly' && rem.repeatDays) {
          shouldTrigger = rem.repeatDays.includes(dayOfWeek);
        }

        if (shouldTrigger) {
          // Play audio chime if enabled
          if (rem.soundEnabled !== false) {
            try {
              const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = audioCtx.createOscillator();
              const gain = audioCtx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
              osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3);
              gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
              osc.connect(gain);
              gain.connect(audioCtx.destination);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.4);
            } catch {}
          }

          // Show Toast
          showToast(`🔔 提醒响铃：${rem.title}`, 'info');

          // Send HTML5 Notification if granted
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(`🔔 自律提醒：${rem.title}`, {
              body: rem.notes || `时间到：${rem.time}，开启心流与自律打卡！`,
              icon: '/icon-192.png',
            });
          }

          // Update lastTriggeredAt & auto-disable if once
          const nowIso = now.toISOString();
          setReminders((prev) => {
            const updated = prev.map((r) => {
              if (r.id === rem.id) {
                return {
                  ...r,
                  lastTriggeredAt: nowIso,
                  enabled: r.repeatType === 'once' ? false : r.enabled,
                };
              }
              return r;
            });
            saveReminders(updated);
            if (rem.repeatType === 'once') {
              debouncedSyncFullD1Data(
                {
                  habits,
                  checkins,
                  rewards,
                  transactions,
                  leaves,
                  challenges,
                  userCards,
                  categories,
                  reminders: updated,
                  userProfile,
                },
                cfConfig.workerUrl
              );
            }
            return updated;
          });
        }
      });
    };

    checkReminders();
    const interval = setInterval(checkReminders, 25000);
    return () => clearInterval(interval);
  }, [reminders]);

  // Run strict failure check on challenges (断签即败规则)
  useEffect(() => {
    if (challenges.length > 0) {
      const { updatedChallenges, newlyFailed } = checkAndExpireChallenges(
        challenges,
        checkins,
        todayDateStr
      );
      if (newlyFailed.length > 0) {
        setChallenges(updatedChallenges);
        saveChallenges(updatedChallenges);
      }
    }
  }, [todayDateStr, checkins, challenges.length]);

  // Global Keyboard Shortcuts (Cmd+N or Ctrl+N to create habit)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingHabit(null);
        setIsHabitModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Points & Growth stats - 严格以 user_meta / pointsSummary 为单一权威数据源，绝不依赖 transactions 流水
  const totalPoints = pointsSummary.total;
  const earnedPoints = pointsSummary.earned;

  const growthStage = useMemo(
    () => getGrowthStage(earnedPoints),
    [earnedPoints]
  );

  // 每次积分发生变化时，立即同步更新本地 pointsSummary 与远端 user_meta 表中的 user_points_summary
  const updatePointsSummaryState = useCallback(
    (updater: (prev: UserPointsSummary) => UserPointsSummary) => {
      setPointsSummary((prev) => {
        const next = updater(prev);
        const sanitized: UserPointsSummary = {
          earned: Math.max(0, Math.round(Number(next.earned || 0))),
          redeemed: Math.max(0, Math.round(Number(next.redeemed || 0))),
          total: Math.max(0, Math.round(Number(next.total ?? (Number(next.earned || 0) - Number(next.redeemed || 0))))),
        };
        savePointsSummary(sanitized);
        // 实时原子更新远端数据库 user_meta 表中的 user_points_summary
        savePointsSummaryToRemote(sanitized, cfConfig.workerUrl);
        return sanitized;
      });
    },
    [cfConfig.workerUrl]
  );

  // Active counts for today - memoized with Set lookup optimization
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const { scheduledTodayHabits, todayCheckedInHabits } = useMemo(() => {
    const checkinSet = new Set<string>();
    checkins.forEach((c) => {
      if (c.date === todayDateStr) checkinSet.add(c.habitId);
    });

    const leaveSet = new Set<string>();
    leaves.forEach((l) => {
      if (l.date === todayDateStr) leaveSet.add(l.habitId);
    });

    const todayD = new Date();
    const scheduled = activeHabits.filter(
      (h) => isHabitScheduledForDate(h, todayD) || checkinSet.has(h.id) || leaveSet.has(h.id)
    );

    const checkedIn = activeHabits.filter((h) => checkinSet.has(h.id));

    return { scheduledTodayHabits: scheduled, todayCheckedInHabits: checkedIn };
  }, [activeHabits, checkins, leaves, todayDateStr]);

  const activeChallenges = useMemo(
    () => challenges.filter((c) => c.status === 'in_progress'),
    [challenges]
  );

  const unusedCardsCount = useMemo(
    () => userCards.filter((c) => c.status === 'unused').length,
    [userCards]
  );

  // Habit Management Handlers
  const handleSaveHabit = (habitData: Partial<Habit>) => {
    let updatedHabits: Habit[];
    const nowStr = new Date().toISOString();
    let savedTargetHabit: Habit | undefined;

    if (editingHabit) {
      updatedHabits = habits.map((h) => {
        if (h.id === editingHabit.id) {
          const updated: Habit = {
            ...h,
            ...habitData,
            startDate: habitData.startDate || h.startDate || h.createdAt?.slice(0, 10) || todayDateStr,
            urgency: habitData.urgency || h.urgency || 'medium',
          };
          const { currentStreak, bestStreak } = calculateStreakForHabit(updated.id, checkins, leaves, updated);
          updated.currentStreak = currentStreak;
          updated.bestStreak = Math.max(updated.bestStreak || 0, bestStreak);
          savedTargetHabit = updated;
          return updated;
        }
        return h;
      });

      // 如果修改了每次目标 targetCount，且今天已存在打卡，同步更新今日打卡 count 为新目标并实时同步远端
      if (habitData.targetCount && habitData.targetCount !== editingHabit.targetCount) {
        const todayCheckin = checkins.find((c) => c.habitId === editingHabit.id && c.date === todayDateStr);
        if (todayCheckin) {
          const updatedCheckin: CheckInRecord = { ...todayCheckin, count: habitData.targetCount };
          const nextCheckins = checkins.map((c) => (c.id === todayCheckin.id ? updatedCheckin : c));
          setCheckins(nextCheckins);
          saveCheckins(nextCheckins);
          saveCheckinToRemote(updatedCheckin, cfConfig.workerUrl);
        }
      }
    } else {
      const newHabit: Habit = {
        id: `habit-${Date.now()}`,
        title: habitData.title || '新习惯',
        description: habitData.description || '',
        category: habitData.category || 'wellness',
        icon: habitData.icon || 'Sparkles',
        urgency: habitData.urgency || 'medium',
        frequency: habitData.frequency || 'daily',
        weeklyDays: habitData.weeklyDays,
        monthlyDays: habitData.monthlyDays,
        targetCount: habitData.targetCount || 1,
        unit: habitData.unit || '次',
        rewardPoints: habitData.rewardPoints || 10,
        currentStreak: 0,
        bestStreak: 0,
        createdAt: nowStr,
        startDate: habitData.startDate || todayDateStr,
        colorTone: habitData.colorTone || 'sage',
        backgroundImage: habitData.backgroundImage,
        bgPositionX: habitData.bgPositionX,
        bgPositionY: habitData.bgPositionY,
        bgFit: habitData.bgFit,
      };
      updatedHabits = [newHabit, ...habits];
      savedTargetHabit = newHabit;
    }

    setHabits(updatedHabits);
    saveHabits(updatedHabits);
    setIsHabitModalOpen(false);
    setEditingHabit(null);

    // 立即持久化保存至远端 D1 数据库
    if (savedTargetHabit) {
      saveHabitToRemote(savedTargetHabit, cfConfig.workerUrl);
    }
  };

  const handleDeleteHabit = (habitId: string) => {
    const targetHabit = habits.find((h) => h.id === habitId);
    const updatedHabits = habits.filter((h) => h.id !== habitId);
    setHabits(updatedHabits);
    saveHabits(updatedHabits);

    const updatedCheckins = checkins.filter((c) => c.habitId !== habitId);
    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    const updatedLeaves = leaves.filter((l) => l.habitId !== habitId);
    setLeaves(updatedLeaves);
    saveLeaves(updatedLeaves);

    setIsHabitModalOpen(false);
    setEditingHabit(null);

    // 如果习惯背景图存储在 R2 中，删除习惯时一并从 R2 存储桶中删除
    if (targetHabit?.backgroundImage && targetHabit.backgroundImage.includes('/api/r2/')) {
      deleteImageFromR2(targetHabit.backgroundImage, cfConfig.workerUrl);
    }

    // 立即执行远端原子删除
    deleteHabitFromRemote(habitId, cfConfig.workerUrl);
  };

  const handleCultivateHabit = (habitId: string) => {
    const nowStr = new Date().toISOString();
    let target: Habit | undefined;
    const updatedHabits = habits.map((h) => {
      if (h.id === habitId) {
        target = {
          ...h,
          archived: true,
          archivedAt: nowStr,
          cultivated: true,
          cultivatedAt: nowStr,
        };
        return target;
      }
      return h;
    });
    setHabits(updatedHabits);
    saveHabits(updatedHabits);
    if (target) {
      saveHabitToRemote(target, cfConfig.workerUrl);
    }
  };

  const handleUnarchiveHabit = (habitId: string) => {
    let target: Habit | undefined;
    const updatedHabits = habits.map((h) => {
      if (h.id === habitId) {
        target = {
          ...h,
          archived: false,
          archivedAt: undefined,
          cultivated: false,
          cultivatedAt: undefined,
        };
        return target;
      }
      return h;
    });
    setHabits(updatedHabits);
    saveHabits(updatedHabits);
    if (target) {
      saveHabitToRemote(target, cfConfig.workerUrl);
    }
  };

  const handleReorderHabits = (reorderedHabits: Habit[]) => {
    // Strictly preserve only regular habits and strip any challenge objects
    const cleanHabits = reorderedHabits.filter((h) => !h.isChallenge && !(h as any).durationDays);
    const updatedWithOrder = cleanHabits.map((h, idx) => ({ ...h, order: idx }));
    setHabits(updatedWithOrder);
    saveHabits(updatedWithOrder);
    // 立即持久化保存排序至 D1 远端
    updatedWithOrder.forEach((h) => saveHabitToRemote(h, cfConfig.workerUrl));
  };

  // Check-In Actions
  const handleCheckIn = (
    habitId: string,
    count?: number,
    notes?: string,
    mood?: ReflectionMood
  ) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;

    // Remove any conflicting leave record for today
    const updatedLeaves = leaves.filter((l) => !(l.habitId === habitId && l.date === todayDateStr));
    if (updatedLeaves.length !== leaves.length) {
      setLeaves(updatedLeaves);
      saveLeaves(updatedLeaves);
    }

    const points = habit.rewardPoints || 10;
    const now = Date.now();
    const habitTarget = habit.targetCount || 1;

    // If count is omitted or passed as 1 when targetCount > 1, treat as full target completion
    let effectiveCount = habitTarget;
    if (count !== undefined && count > 0) {
      if (count === 1 && habitTarget > 1) {
        effectiveCount = habitTarget;
      } else {
        effectiveCount = count;
      }
    }

    const existingCheckinIdx = checkins.findIndex(
      (c) => c.habitId === habitId && c.date === todayDateStr
    );

    // 预先计算打卡后的连续签到天数，以便准确结算阶梯加成
    const candidateCheckin: CheckInRecord = {
      id: `checkin-${todayDateStr}-${habitId}`,
      habitId,
      date: todayDateStr,
      timestamp: now,
      count: effectiveCount,
      notes,
      mood,
      pointsEarned: points,
    };
    const checkinsWithToday = existingCheckinIdx >= 0
      ? checkins
      : [candidateCheckin, ...checkins];

    const { currentStreak, bestStreak } = calculateStreakForHabit(habitId, checkinsWithToday, updatedLeaves, habit);
    const newStreak = currentStreak;

    // 连续签到（连击）百分比加成计算（基于当前任务设定积分的百分比，四舍五入原则，支持全局与单习惯自由配置是否开启）
    let dailyStreakBonusEarned = 0;
    let streakBonusPercent = 0;

    const isHabitStreakBonusOn = habit.enableStreakBonus !== false;
    if (existingCheckinIdx < 0 && streakConfig.enabled && isHabitStreakBonusOn && newStreak >= 3) {
      const bonusInfo = calculateStreakPercentageBonus(points, newStreak, streakConfig);
      dailyStreakBonusEarned = bonusInfo.bonusPoints;
      streakBonusPercent = bonusInfo.percent;
    }

    const totalEarnedPointsThisCheckin = (existingCheckinIdx < 0 ? points : 0) + dailyStreakBonusEarned;

    let targetCheckin: CheckInRecord;
    let updatedCheckins: CheckInRecord[];
    let currentTx = [...transactions];

    if (existingCheckinIdx >= 0) {
      targetCheckin = {
        ...checkins[existingCheckinIdx],
        count: effectiveCount,
        notes: notes !== undefined ? notes : checkins[existingCheckinIdx].notes,
        mood: mood !== undefined ? mood : checkins[existingCheckinIdx].mood,
        timestamp: now,
      };
      updatedCheckins = [...checkins];
      updatedCheckins[existingCheckinIdx] = targetCheckin;
    } else {
      targetCheckin = {
        id: `checkin-${todayDateStr}-${habitId}`,
        habitId,
        date: todayDateStr,
        timestamp: now,
        count: effectiveCount,
        notes,
        mood,
        pointsEarned: points + dailyStreakBonusEarned,
        streakBonusEarned: dailyStreakBonusEarned > 0 ? dailyStreakBonusEarned : undefined,
      };
      updatedCheckins = [targetCheckin, ...checkins];

      const newTx: PointTransaction = {
        id: `tx-${targetCheckin.id}`,
        type: 'earn',
        amount: points,
        description: `完成习惯「${habit.title}」打卡`,
        timestamp: now,
        relatedHabitId: habitId,
      };
      currentTx = [newTx, ...currentTx];

      if (dailyStreakBonusEarned > 0) {
        const streakTx: PointTransaction = {
          id: `tx-streak-${todayDateStr}-${habitId}`,
          type: 'bonus',
          amount: dailyStreakBonusEarned,
          description: `🔥 习惯「${habit.title}」连续签到 ${newStreak} 天积分加成 (+${streakBonusPercent}%)`,
          timestamp: now + 1,
          relatedHabitId: habitId,
        };
        currentTx.unshift(streakTx);
        showToast(
          `🎉 连续签到 ${newStreak} 天！享受 +${streakBonusPercent}% 积分加成 (+${dailyStreakBonusEarned}分)，本次共获得 +${points + dailyStreakBonusEarned} 积分！`,
          'success'
        );
      } else {
        showToast(`🎉 完成习惯「${habit.title}」打卡，获得 +${points} 积分！`, 'success');
      }

      setTransactions(currentTx);
      saveTransactions(currentTx);
    }

    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    let updatedHabits = habits.map((h) =>
      h.id === habitId
        ? {
            ...h,
            currentStreak: newStreak,
            bestStreak: Math.max(h.bestStreak || 0, bestStreak),
          }
        : h
    );

    setHabits(updatedHabits);
    saveHabits(updatedHabits);

    // 核心：同步更新本地自律能量金库并在 D1 远端 user_meta 表中原子固化 user_points_summary
    if (totalEarnedPointsThisCheckin > 0) {
      updatePointsSummaryState((prev) => ({
        earned: prev.earned + totalEarnedPointsThisCheckin,
        redeemed: prev.redeemed,
        total: prev.total + totalEarnedPointsThisCheckin,
      }));
    }

    // Trigger confetti on successful check-in
    if (existingCheckinIdx < 0) {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#5c67f2', '#34d399', '#f59e0b', '#fb7185'],
      });
    }

    // 立即执行单条打卡与习惯原子持久化
    if (targetCheckin) {
      saveCheckinToRemote(targetCheckin, cfConfig.workerUrl);
    }
    const updatedTargetHabitRecord = updatedHabits.find((h) => h.id === habitId);
    if (updatedTargetHabitRecord) {
      saveHabitToRemote(updatedTargetHabitRecord, cfConfig.workerUrl);
    }
    // 固化打卡及连续签到加成流水至数据库
    const baseTxRecord = currentTx.find((t) => t.id === `tx-checkin-${todayDateStr}-${habitId}` || t.id === `tx-${targetCheckin.id}`);
    if (baseTxRecord) {
      saveTransactionToRemote(baseTxRecord, cfConfig.workerUrl);
    }
    if (dailyStreakBonusEarned > 0) {
      const streakTxRecord = currentTx.find((t) => t.id === `tx-streak-${todayDateStr}-${habitId}`);
      if (streakTxRecord) {
        saveTransactionToRemote(streakTxRecord, cfConfig.workerUrl);
      }
    }
  };

  const handleUncheckIn = (habitId: string) => {
    const isChallenge = challenges.some((c) => c.id === habitId);
    const targetHabit = habits.find((h) => h.id === habitId);
    const targetChallenge = challenges.find((c) => c.id === habitId);
    const habitTitle = targetHabit?.title || targetChallenge?.title || '习惯';

    const checkinToDelete = checkins.find(
      (c) => c.habitId === habitId && c.date === todayDateStr
    );
    const checkinId = checkinToDelete?.id || `checkin-${todayDateStr}-${habitId}`;

    const updatedCheckins = checkins.filter(
      (c) => !(c.habitId === habitId && c.date === todayDateStr)
    );
    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    // 准确仅过滤掉今天该习惯或挑战产生的本次打卡积分流水及连续签到额外加成流水，严禁误删历史记录
    const todayStart = new Date(todayDateStr + 'T00:00:00').getTime();
    const todayEnd = new Date(todayDateStr + 'T23:59:59.999').getTime();

    const txsToRemove: PointTransaction[] = [];
    const updatedTx = transactions.filter((tx) => {
      const isTarget = tx.relatedHabitId === habitId || tx.relatedChallengeId === habitId;
      if (isTarget) {
        // 1. 精确匹配当前取消打卡的基础交易流水 ID
        const isExactBaseMatch =
          tx.id === `tx-${checkinId}` ||
          (checkinToDelete && tx.id === `tx-${checkinToDelete.id}`) ||
          tx.id === checkinId ||
          tx.id === `tx-checkin-${todayDateStr}-${habitId}` ||
          tx.id === `tx-challenge-${todayDateStr}-${habitId}`;

        // 2. 精确匹配连续签到加成流水（包括确定性 ID、时间戳 ID 以及连击描述特征）
        const isStreakBonusMatch =
          tx.id === `tx-streak-${todayDateStr}-${habitId}` ||
          tx.id === `tx-streak-pct-${todayDateStr}-${habitId}` ||
          (tx.type === 'bonus' &&
            (tx.id.startsWith('tx-streak-') ||
             tx.description.includes('连续签到') ||
             tx.description.includes('连击') ||
             tx.description.includes('积分加成')) &&
            (tx.id.includes(todayDateStr) || (tx.timestamp >= todayStart && tx.timestamp <= todayEnd)));

        // 3. 兜底安全匹配：只针对【今天】产生的打卡增加流水 (type === 'earn')
        let isTodayEarn = false;
        if (tx.type === 'earn') {
          const d = new Date(tx.timestamp);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          const txDateStr = `${y}-${m}-${day}`;

          isTodayEarn =
            txDateStr === todayDateStr ||
            tx.id.includes(todayDateStr) ||
            (tx.timestamp >= todayStart && tx.timestamp <= todayEnd);
        }

        if (isExactBaseMatch || isStreakBonusMatch || isTodayEarn) {
          txsToRemove.push(tx);
          return false;
        }
      }
      return true;
    });

    setTransactions(updatedTx);
    saveTransactions(updatedTx);

    // 核心修复：回退积分精确对齐实际发放积分（优先取本次打卡+加成流水之和，严防额外奖励被重复叠加扣除）
    const txPointsSum = txsToRemove.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
    const checkinPoints = Number(checkinToDelete?.pointsEarned || 0);
    const fallbackBase = isChallenge ? (targetChallenge?.dailyPoints || 20) : (targetHabit?.rewardPoints || 10);

    const deductedPoints = txPointsSum > 0 ? txPointsSum : Math.max(checkinPoints, fallbackBase);

    // 核心：取消打卡时扣减积分账本，并实时同步更新远端 user_meta 表中的 user_points_summary
    if (deductedPoints > 0) {
      updatePointsSummaryState((prev) => ({
        earned: Math.max(0, prev.earned - deductedPoints),
        redeemed: prev.redeemed,
        total: Math.max(0, prev.total - deductedPoints),
      }));
    }

    showToast(`已取消「${habitTitle}」打卡，已扣回 ${deductedPoints} 积分`, 'info');

    let nextHabits = habits;
    let nextChallenges = challenges;

    if (isChallenge) {
      nextChallenges = challenges.map((c) => {
        if (c.id === habitId) {
          const revertedDays = Math.max(0, c.completedDays - 1);
          const revertedStreak = Math.max(0, c.currentStreak - 1);
          const reverted: Challenge = {
            ...c,
            completedDays: revertedDays,
            currentStreak: revertedStreak,
            lastCheckinDate: undefined,
            status: 'in_progress',
            archivedAt: undefined,
          };
          saveChallengeToRemote(reverted, cfConfig.workerUrl);
          return reverted;
        }
        return c;
      });
      setChallenges(nextChallenges);
      saveChallenges(nextChallenges);
    } else {
      const { currentStreak, bestStreak } = calculateStreakForHabit(habitId, updatedCheckins, leaves, targetHabit);
      nextHabits = habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              currentStreak,
              bestStreak,
            }
          : h
      );
      setHabits(nextHabits);
      saveHabits(nextHabits);
      const revertedHabit = nextHabits.find((h) => h.id === habitId);
      if (revertedHabit) {
        saveHabitToRemote(revertedHabit, cfConfig.workerUrl);
      }
    }

    // 立即执行远端原子删除
    deleteCheckinFromRemote({ id: checkinId, habitId, date: todayDateStr }, cfConfig.workerUrl);
  };

  // Leave Actions
  const handleOpenLeaveModal = (habit?: Habit, date?: string) => {
    setLeaveTargetHabit(habit || null);
    setLeaveTargetDate(date || todayDateStr);
    setIsLeaveModalOpen(true);
  };

  const handleSaveLeave = (habitId: string, dates: string[], reason: string, tag: string) => {
    const now = Date.now();
    const newRecords: HabitLeaveRecord[] = dates.map((d) => ({
      id: `leave-${now}-${habitId}-${d}`,
      habitId,
      date: d,
      reason,
      tag,
      createdAt: new Date().toISOString(),
      timestamp: now,
    }));

    const dateSet = new Set(dates);
    const filteredExisting = leaves.filter(
      (l) => !(l.habitId === habitId && dateSet.has(l.date))
    );

    const updatedLeaves = [...newRecords, ...filteredExisting];
    setLeaves(updatedLeaves);
    saveLeaves(updatedLeaves);

    const targetHabit = habits.find((h) => h.id === habitId);
    const { currentStreak, bestStreak } = calculateStreakForHabit(habitId, checkins, updatedLeaves, targetHabit);
    const updatedHabits = habits.map((h) =>
      h.id === habitId
        ? {
            ...h,
            currentStreak,
            bestStreak: Math.max(h.bestStreak || 0, bestStreak),
          }
        : h
    );
    setHabits(updatedHabits);
    saveHabits(updatedHabits);
  };

  const handleCancelLeave = (leaveId: string) => {
    const targetLeave = leaves.find((l) => l.id === leaveId);
    const updatedLeaves = leaves.filter((l) => l.id !== leaveId);
    setLeaves(updatedLeaves);
    saveLeaves(updatedLeaves);

    if (targetLeave) {
      const targetHabit = habits.find((h) => h.id === targetLeave.habitId);
      const { currentStreak, bestStreak } = calculateStreakForHabit(
        targetLeave.habitId,
        checkins,
        updatedLeaves,
        targetHabit
      );
      const updatedHabits = habits.map((h) =>
        h.id === targetLeave.habitId
          ? {
              ...h,
              currentStreak,
              bestStreak,
            }
          : h
      );
      setHabits(updatedHabits);
      saveHabits(updatedHabits);
    }
  };

  // ==========================================
  // 极限挑战 (Challenges) Actions
  // 只能设置持续天数 · 严禁请假 · 断签即归档 · 通关自动归档
  // ==========================================
  const handleSaveChallenge = (challengeData: Partial<Challenge>) => {
    let updated: Challenge[];
    let targetChallenge: Challenge;

    if (editingChallenge) {
      updated = challenges.map((c) =>
        c.id === editingChallenge.id
          ? {
              ...c,
              ...challengeData,
              backgroundImage: challengeData.backgroundImage,
            }
          : c
      );
      targetChallenge = updated.find((c) => c.id === editingChallenge.id)!;
      setEditingChallenge(null);
    } else {
      const newChallenge: Challenge = {
        id: `challenge-${Date.now()}`,
        title: challengeData.title || '新极限自律挑战',
        description: challengeData.description || '',
        category: challengeData.category || 'wellness',
        icon: challengeData.icon || 'Flame',
        durationDays: challengeData.durationDays || 21,
        startDate: challengeData.startDate || todayDateStr,
        endDate: challengeData.endDate || todayDateStr,
        targetCount: challengeData.targetCount || 1,
        unit: challengeData.unit || '次',
        rewardPoints: challengeData.rewardPoints || 200,
        dailyPoints: challengeData.dailyPoints || 15,
        status: 'in_progress',
        currentStreak: 0,
        completedDays: 0,
        createdAt: new Date().toISOString(),
        backgroundImage: challengeData.backgroundImage,
      };

      updated = [newChallenge, ...challenges];
      targetChallenge = newChallenge;
    }

    setChallenges(updated);
    saveChallenges(updated);

    // 立即执行远端单条原子写入
    saveChallengeToRemote(targetChallenge, cfConfig.workerUrl);
  };

  const handleCheckInChallenge = (challengeId: string, notes?: string, mood?: ReflectionMood) => {
    const challenge = challenges.find((c) => c.id === challengeId);
    if (!challenge || challenge.status !== 'in_progress') return;

    if (challenge.startDate && challenge.startDate > todayDateStr) {
      showToast(`该挑战未到起步日期（将于 ${challenge.startDate.slice(5).replace('-', '/')} 开启）`, 'info');
      return;
    }

    const alreadyChecked =
      challenge.lastCheckinDate === todayDateStr ||
      checkins.some((c) => c.habitId === challengeId && c.date === todayDateStr);
    if (alreadyChecked) {
      showToast('今日已完成该极限挑战攻坚打卡，请勿重复打卡', 'info');
      return;
    }

    const now = Date.now();
    const newCheckin: CheckInRecord = {
      id: `checkin-challenge-${todayDateStr}-${challengeId}`,
      habitId: challengeId,
      date: todayDateStr,
      timestamp: now,
      count: challenge.targetCount,
      notes,
      mood,
      pointsEarned: challenge.dailyPoints,
    };

    const updatedCheckins = [newCheckin, ...checkins.filter(c => !(c.habitId === challengeId && c.date === todayDateStr))];
    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    const newCompletedDays = challenge.completedDays + 1;
    const isFinished = newCompletedDays >= challenge.durationDays;

    const newTx: PointTransaction[] = [...transactions];

    // Add daily checkin reward
    const dailyTx: PointTransaction = {
      id: `tx-challenge-${todayDateStr}-${challengeId}`,
      type: 'earn',
      amount: challenge.dailyPoints,
      description: `完成极限挑战「${challenge.title}」第${newCompletedDays}天攻坚打卡`,
      timestamp: now,
      relatedChallengeId: challengeId,
    };
    newTx.unshift(dailyTx);

    let updatedChallenge: Challenge;

    if (isFinished) {
      // Completed all days! Auto-archive and award grand reward!
      updatedChallenge = {
        ...challenge,
        completedDays: newCompletedDays,
        currentStreak: challenge.currentStreak + 1,
        lastCheckinDate: todayDateStr,
        status: 'success',
        archivedAt: new Date().toISOString(),
      };

      // Grand reward bonus
      const grandTx: PointTransaction = {
        id: `tx-challenge-grand-${now}`,
        type: 'bonus',
        amount: challenge.rewardPoints,
        description: `🏆 圆满通关极限挑战「${challenge.title}」终局大奖`,
        timestamp: now + 1,
        relatedChallengeId: challengeId,
      };
      newTx.unshift(grandTx);
      saveTransactionToRemote(grandTx, cfConfig.workerUrl);
    } else {
      updatedChallenge = {
        ...challenge,
        completedDays: newCompletedDays,
        currentStreak: challenge.currentStreak + 1,
        lastCheckinDate: todayDateStr,
      };
    }

    const updatedChallenges = challenges.map((c) =>
      c.id === challengeId ? updatedChallenge : c
    );

    setChallenges(updatedChallenges);
    saveChallenges(updatedChallenges);
    setTransactions(newTx);
    saveTransactions(newTx);

    // 核心：挑战攻坚打卡与终局通关大奖同步更新自律能量金库与 user_meta
    const challengeEarned = (challenge.dailyPoints || 20) + (isFinished ? (challenge.rewardPoints || 500) : 0);
    updatePointsSummaryState((prev) => ({
      earned: prev.earned + challengeEarned,
      redeemed: prev.redeemed,
      total: prev.total + challengeEarned,
    }));

    // 立即执行远端单条原子写入
    saveCheckinToRemote(newCheckin, cfConfig.workerUrl);
    saveChallengeToRemote(updatedChallenge, cfConfig.workerUrl);
    saveTransactionToRemote(dailyTx, cfConfig.workerUrl);
  };

  const handleForfeitChallenge = (challengeId: string) => {
    let forfeited: Challenge | null = null;
    const updated = challenges.map((c) => {
      if (c.id === challengeId) {
        forfeited = {
          ...c,
          status: 'failed' as const,
          failedDate: todayDateStr,
          failedReason: '自愿放弃挑战攻坚，已触发直接归档。',
          archivedAt: new Date().toISOString(),
        };
        return forfeited;
      }
      return c;
    });
    setChallenges(updated);
    saveChallenges(updated);

    if (forfeited) {
      saveChallengeToRemote(forfeited, cfConfig.workerUrl);
    }
  };

  const handleDeleteChallenge = (challengeId: string) => {
    const updated = challenges.filter((c) => c.id !== challengeId);
    setChallenges(updated);
    saveChallenges(updated);

    deleteChallengeFromRemote(challengeId, cfConfig.workerUrl);
    showToast('极限挑战已删除', 'info');
  };

  // Reflection Actions
  const handleSaveReflection = async (
    habitId: string,
    date: string,
    notes: string,
    mood?: ReflectionMood
  ) => {
    const existingCheckinIdx = checkins.findIndex(
      (c) => c.habitId === habitId && c.date === date
    );

    const now = Date.now();
    let updatedCheckins: CheckInRecord[];
    let targetCheckin: CheckInRecord;

    if (existingCheckinIdx >= 0) {
      targetCheckin = {
        ...checkins[existingCheckinIdx],
        notes,
        mood: mood || checkins[existingCheckinIdx].mood || 'insight',
        timestamp: now,
      };
      updatedCheckins = [...checkins];
      updatedCheckins[existingCheckinIdx] = targetCheckin;
    } else {
      const habit = habits.find((h) => h.id === habitId);
      const challenge = challenges.find((c) => c.id === habitId);
      const points = habit?.rewardPoints || challenge?.dailyPoints || 10;
      const targetCount = habit?.targetCount || challenge?.targetCount || 1;
      targetCheckin = {
        id: `checkin-${date}-${habitId}`,
        habitId,
        date,
        timestamp: now,
        count: targetCount,
        notes,
        mood: mood || 'insight',
        pointsEarned: points,
      };
      updatedCheckins = [targetCheckin, ...checkins];

      const newTx: PointTransaction = {
        id: `tx-${targetCheckin.id}`,
        type: 'earn',
        amount: points,
        description: `记录「${habit?.title || challenge?.title || '自律目标'}」心得打卡`,
        timestamp: now,
        relatedHabitId: habit ? habitId : undefined,
        relatedChallengeId: challenge ? habitId : undefined,
      };
      const updatedTx = [newTx, ...transactions];
      setTransactions(updatedTx);
      saveTransactions(updatedTx);
      saveTransactionToRemote(newTx, cfConfig.workerUrl);

      // Recalculate streak & update habit
      if (habit) {
        const { currentStreak, bestStreak } = calculateStreakForHabit(habitId, updatedCheckins, leaves, habit);
        const updatedHabits = habits.map((h) =>
          h.id === habitId
            ? { ...h, currentStreak, bestStreak: Math.max(h.bestStreak || 0, bestStreak) }
            : h
        );
        setHabits(updatedHabits);
        saveHabits(updatedHabits);
        const savedHabit = updatedHabits.find((h) => h.id === habitId);
        if (savedHabit) {
          saveHabitToRemote(savedHabit, cfConfig.workerUrl);
        }
      }

      updatePointsSummaryState((prev) => ({
        earned: prev.earned + points,
        redeemed: prev.redeemed,
        total: prev.total + points,
      }));
    }

    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    // 立即执行打卡与心得随笔原子持久化至远端数据库
    const saveRes = await saveCheckinToRemote(targetCheckin, cfConfig.workerUrl);
    if (saveRes && saveRes.success === false) {
      showToast(`心得已保存在本地，但同步数据库异常: ${saveRes.message || '网络错误'}`, 'error');
    } else {
      showToast('心得随笔已成功保存至数据库', 'success');
    }
  };

  const handleDeleteReflection = async (checkinId: string) => {
    let updatedTargetCheckin: CheckInRecord | undefined;
    const updatedCheckins = checkins.map((c) => {
      if (c.id === checkinId) {
        updatedTargetCheckin = { ...c, notes: '', mood: undefined };
        return updatedTargetCheckin;
      }
      return c;
    });

    setCheckins(updatedCheckins);
    saveCheckins(updatedCheckins);

    if (updatedTargetCheckin) {
      await saveCheckinToRemote(updatedTargetCheckin, cfConfig.workerUrl);
      showToast('心得随笔已从数据库删除', 'info');
    }
  };

  // Category Actions
  const handleAddCategory = (name: string): CategoryItem => {
    const trimmed = name.trim();
    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      name: trimmed,
      color: 'emerald',
      isPreset: false,
    };
    const updated = [...categories, newCat];
    setCategories(updated);
    saveCategories(updated);
    saveCategoryToRemote(newCat, cfConfig.workerUrl);
    showToast(`已创建新分类「${trimmed}」`, 'success');
    return newCat;
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) {
      showToast('至少需要保留一个分类，无法全部删除。', 'warning');
      return;
    }
    const catToDelete = categories.find((c) => c.id === catId);
    const updated = categories.filter((c) => c.id !== catId);
    setCategories(updated);
    saveCategories(updated);

    // Reassign any habits using this deleted category to the first remaining category
    const fallbackCatId = updated[0].id;
    let nextHabits = habits;
    const hasAffectedHabits = habits.some((h) => h.category === catId);
    if (hasAffectedHabits) {
      nextHabits = habits.map((h) =>
        h.category === catId ? { ...h, category: fallbackCatId } : h
      );
      setHabits(nextHabits);
      saveHabits(nextHabits);
      nextHabits.filter((h) => h.category === fallbackCatId).forEach((h) => saveHabitToRemote(h, cfConfig.workerUrl));
    }

    // Reassign any challenges using this deleted category
    let nextChallenges = challenges;
    const hasAffectedChallenges = challenges.some((c) => c.category === catId);
    if (hasAffectedChallenges) {
      nextChallenges = challenges.map((c) =>
        c.category === catId ? { ...c, category: fallbackCatId } : c
      );
      setChallenges(nextChallenges);
      saveChallenges(nextChallenges);
      nextChallenges.filter((c) => c.category === fallbackCatId).forEach((c) => saveChallengeToRemote(c, cfConfig.workerUrl));
    }

    // 立即执行远端持久化删除
    deleteCategoryFromRemote(catId, cfConfig.workerUrl);

    showToast(`已成功删除分类「${catToDelete?.name || ''}」`, 'success');
  };

  const handleUpdateCategory = (catId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    let targetCat: CategoryItem | undefined;
    const updated = categories.map((c) => {
      if (c.id === catId) {
        targetCat = { ...c, name: trimmed };
        return targetCat;
      }
      return c;
    });
    setCategories(updated);
    saveCategories(updated);
    if (targetCat) {
      saveCategoryToRemote(targetCat, cfConfig.workerUrl);
    }
    showToast(`分类已重命名为「${trimmed}」`, 'success');
  };

  const handleResetCategories = () => {
    setCategories(DEFAULT_CATEGORIES);
    saveCategories(DEFAULT_CATEGORIES);
    DEFAULT_CATEGORIES.forEach((cat) => saveCategoryToRemote(cat, cfConfig.workerUrl));
    showToast('已恢复预设的 5 个默认分类', 'success');
  };

  // Reward Store & Card Bag Actions
  const handleRedeemReward = (reward: PointReward): boolean => {
    if (totalPoints < reward.cost) return false;

    // 检查限购机制 (每日/每周/每月/背包持有上限)
    const limitInfo = getRewardPurchaseLimitInfo(reward, userCards);
    if (limitInfo.isReached) {
      alert(`无法兑换：${limitInfo.reason}`);
      return false;
    }

    const now = Date.now();
    const validityDays = reward.validityDays && reward.validityDays > 0 ? reward.validityDays : undefined;
    const expiresAt = validityDays ? now + validityDays * 86400000 : undefined;

    const newTx: PointTransaction = {
      id: `tx-redeem-${now}`,
      type: 'redeem',
      amount: reward.cost,
      description: `兑换「${reward.title}」`,
      timestamp: now,
      relatedRewardId: reward.id,
    };
    const updatedTx = [newTx, ...transactions];
    setTransactions(updatedTx);
    saveTransactions(updatedTx);

    const newCard: UserCardItem = {
      id: `card-${now}-${Math.random().toString(36).substring(2, 6)}`,
      rewardId: reward.id,
      title: reward.title,
      description: reward.description,
      icon: reward.icon,
      tier: reward.tier || inferTierByCost(reward.cost),
      cost: reward.cost,
      obtainedAt: now,
      status: 'unused',
      coverImage: reward.coverImage,
      validityDays,
      expiresAt,
    };
    const updatedCards = [newCard, ...userCards];
    setUserCards(updatedCards);
    saveUserCards(updatedCards);

    const updatedRewards = rewards.map((r) =>
      r.id === reward.id ? { ...r, redeemCount: (r.redeemCount || 0) + 1 } : r
    );
    setRewards(updatedRewards);
    saveRewards(updatedRewards);

    // 核心：兑换卡牌扣除可用能量并累加已兑换，同步更新自律能量金库与 user_meta
    updatePointsSummaryState((prev) => ({
      earned: prev.earned,
      redeemed: prev.redeemed + reward.cost,
      total: Math.max(0, prev.total - reward.cost),
    }));

    // 立即执行远端单条原子写入
    saveUserCardToRemote(newCard, cfConfig.workerUrl);
    saveTransactionToRemote(newTx, cfConfig.workerUrl);
    const targetReward = updatedRewards.find((r) => r.id === reward.id);
    if (targetReward) {
      saveRewardToRemote(targetReward, cfConfig.workerUrl);
    }
    return true;
  };

  const handleUseCard = (cardId: string, useNote?: string) => {
    const now = Date.now();
    let updatedTargetCard: UserCardItem | null = null;
    const updatedCards = userCards.map((c) => {
      if (c.id !== cardId) return c;
      const effectiveStatus = getCardEffectiveStatus(c, now);
      if (effectiveStatus === 'expired') {
        alert('该卡牌已过期失效，无法使用。自律在于及时行乐，请制定更合理的时效节奏！');
        return c;
      }
      updatedTargetCard = {
        ...c,
        status: 'used' as const,
        usedAt: now,
        useNote: useNote || '已在日常生活中兑现奖励',
      };
      return updatedTargetCard;
    });
    setUserCards(updatedCards);
    saveUserCards(updatedCards);

    if (updatedTargetCard) {
      saveUserCardToRemote(updatedTargetCard, cfConfig.workerUrl);
    }
  };

  const handleUpdateReward = (updatedReward: PointReward) => {
    const updated = rewards.map((r) => (r.id === updatedReward.id ? updatedReward : r));
    setRewards(updated);
    saveRewards(updated);
    saveRewardToRemote(updatedReward, cfConfig.workerUrl);
  };

  const handleDeleteUserCard = (cardId: string) => {
    const updated = userCards.filter((c) => c.id !== cardId);
    setUserCards(updated);
    saveUserCards(updated);
  };

  const handleAddReward = (rewardData: Omit<PointReward, 'id' | 'redeemCount' | 'createdAt'>) => {
    const newReward: PointReward = {
      id: `reward-${Date.now()}`,
      ...rewardData,
      tier: rewardData.tier || inferTierByCost(rewardData.cost),
      redeemCount: 0,
      createdAt: new Date().toISOString(),
    };
    const updated = [newReward, ...rewards];
    setRewards(updated);
    saveRewards(updated);
    saveRewardToRemote(newReward, cfConfig.workerUrl);
  };

  const handleDeleteReward = (rewardId: string) => {
    const updated = rewards.filter((r) => r.id !== rewardId);
    setRewards(updated);
    saveRewards(updated);

    // 立即执行远端持久化单条删除
    deleteRewardFromRemote(rewardId, cfConfig.workerUrl);
  };

  const handleLogout = () => {
    logoutUser();
    setIsAuthenticated(false);
  };

  const handleSaveProfile = (newProfile: UserProfile) => {
    setUserProfile(newProfile);
    saveUserProfile(newProfile);
    saveUserProfileToRemote(newProfile, cfConfig.workerUrl);
    showToast('个人资料已保存并同步', 'success');
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold tracking-wider">验证 Cookie 访问凭证中...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginPage
        onLoginSuccess={() => setIsAuthenticated(true)}
        workerUrl={cfConfig.workerUrl}
        apiToken={cfConfig.apiToken}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        isDark={isDark}
        systemIsDark={systemIsDark}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f5f0] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 font-sans flex flex-col transition-colors duration-200 relative">
      {/* Global Page Background Wallpaper Layer */}
      {bgConfig.enabled && bgConfig.url && (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden transition-all duration-300">
          <div
            className="w-full h-full"
            style={{
              backgroundImage: `url(${bgConfig.url})`,
              backgroundPosition: `${bgConfig.positionX ?? 50}% ${bgConfig.positionY ?? 50}%`,
              backgroundSize:
                bgConfig.fitMode === 'contain'
                  ? 'contain'
                  : bgConfig.fitMode === 'fill'
                  ? '100% 100%'
                  : bgConfig.fitMode === 'tile'
                  ? 'auto'
                  : `${bgConfig.scale ?? 100}%`,
              backgroundRepeat: bgConfig.fitMode === 'tile' ? 'repeat' : 'no-repeat',
              opacity: bgConfig.opacity,
              filter: bgConfig.blur > 0 ? `blur(${bgConfig.blur}px)` : undefined,
            }}
          />
          {/* Optional Overlay Mask */}
          {bgConfig.overlayColor === 'dark' && (
            <div className="absolute inset-0 bg-slate-900/60 pointer-events-none" />
          )}
          {bgConfig.overlayColor === 'light' && (
            <div className="absolute inset-0 bg-white/60 pointer-events-none" />
          )}
          {bgConfig.overlayColor === 'gradient' && (
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900/40 via-slate-900/20 to-slate-900/60 pointer-events-none" />
          )}
        </div>
      )}
      {/* 1. Navigation Sidebar */}
      <AppSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        totalPoints={totalPoints}
        earnedPoints={earnedPoints}
        growthStage={growthStage}
        todayCompletedCount={todayCheckedInHabits.length}
        totalHabitsCount={scheduledTodayHabits.length}
        activeChallengesCount={activeChallenges.length}
        unusedCardsCount={unusedCardsCount}
        userProfile={userProfile}
        onOpenNewHabitModal={() => {
          setEditingHabit(null);
          setIsHabitModalOpen(true);
        }}
        onOpenEditProfile={() => setIsEditProfileModalOpen(true)}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onLogout={handleLogout}
        onChangePassword={() => setIsChangePasswordModalOpen(true)}
      />

      {/* 2. Main Executive Studio Canvas */}
      <div className="md:pl-64 flex-1 flex flex-col min-w-0">
        
        {/* Top App Bar matching reference design */}
        <header className="px-5 sm:px-8 lg:px-10 py-4 border-b border-[#eee8df] dark:border-slate-800 bg-[#fcfbf7]/90 dark:bg-[#151c2c]/90 backdrop-blur-md sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-4 min-w-0">
            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Page Title & Subtitle */}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-tight">
                {activeTab === 'today' && '今日工作台'}
                {activeTab === 'overview' && '习惯追踪'}
                {activeTab === 'challenges' && '极限挑战'}
                {activeTab === 'reminders' && '提醒中心'}
                {activeTab === 'points' && '卡牌集市'}
              </h1>
              <div className="text-xs text-slate-400 font-medium">
                {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
              </div>
            </div>
          </div>

          {/* Right Controls: Theme Mode, Points */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Theme Mode Switcher */}
            <ThemeToggle
              themeMode={themeMode}
              isDark={isDark}
              systemIsDark={systemIsDark}
              setThemeMode={setThemeMode}
            />

            {/* Points pill */}
            <button
              onClick={() => setActiveTab('points')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eeedfd] hover:bg-[#e2e0fb] dark:bg-indigo-950/60 dark:hover:bg-indigo-900/80 transition-colors text-xs font-bold text-[#5c67f2] dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 cursor-pointer shadow-2xs"
              title="点击查看卡牌商城与卡包"
            >
              <Coins className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{totalPoints} 能量</span>
            </button>
          </div>
        </header>

        {/* Dynamic Main Workspace Content */}
        <main className="max-w-7xl w-full mx-auto px-3.5 sm:px-8 lg:px-10 py-5 sm:py-9 flex-1">
          {activeTab === 'today' && (
            <TodayHabits
              habits={habits}
              checkins={checkins}
              leaves={leaves}
              challenges={challenges}
              todayDateStr={todayDateStr}
              categories={categories}
              searchKeyword=""
              onCheckIn={handleCheckIn}
              onUncheckIn={handleUncheckIn}
              onCheckInChallenge={handleCheckInChallenge}
              onEditHabit={(habit) => {
                setEditingHabit(habit);
                setIsHabitModalOpen(true);
              }}
              onDeleteHabit={handleDeleteHabit}
              onOpenNewHabitModal={() => {
                setEditingHabit(null);
                setIsHabitModalOpen(true);
              }}
              onNavigateToRewards={() => setActiveTab('points')}
              onNavigateToChallenges={() => setActiveTab('challenges')}
              onSaveReflection={handleSaveReflection}
              onDeleteReflection={handleDeleteReflection}
              onOpenLeaveModal={handleOpenLeaveModal}
              onCancelLeave={handleCancelLeave}
              onReorderHabits={handleReorderHabits}
              streakConfig={streakConfig}
            />
          )}

          {activeTab === 'overview' && (
            <HabitsOverview
              habits={habits}
              checkins={checkins}
              leaves={leaves}
              todayDateStr={todayDateStr}
              categories={categories}
              onEditHabit={(habit) => {
                setEditingHabit(habit);
                setIsHabitModalOpen(true);
              }}
              onDeleteHabit={handleDeleteHabit}
              onOpenNewHabitModal={() => {
                setEditingHabit(null);
                setIsHabitModalOpen(true);
              }}
              onCultivateHabit={handleCultivateHabit}
              onUnarchiveHabit={handleUnarchiveHabit}
              onSaveReflection={handleSaveReflection}
              onDeleteReflection={handleDeleteReflection}
              onOpenLeaveModal={handleOpenLeaveModal}
              streakConfig={streakConfig}
            />
          )}

          {activeTab === 'challenges' && (
            <ChallengesView
              challenges={challenges}
              checkins={checkins}
              todayDateStr={todayDateStr}
              categories={categories}
              onOpenNewChallengeModal={() => {
                setEditingChallenge(null);
                setIsChallengeModalOpen(true);
              }}
              onEditChallenge={(challenge) => {
                setEditingChallenge(challenge);
                setIsChallengeModalOpen(true);
              }}
              onCheckInChallenge={handleCheckInChallenge}
              onForfeitChallenge={handleForfeitChallenge}
              onDeleteChallenge={handleDeleteChallenge}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              reminders={reminders}
              onSaveReminder={handleSaveReminder}
              onDeleteReminder={handleDeleteReminder}
              onToggleReminder={handleToggleReminder}
              habits={habits}
              challenges={challenges}
              onCheckinHabit={(habitId) => {
                const target = habits.find((h) => h.id === habitId);
                if (target) {
                  setGlobalReflectionHabit(target);
                }
              }}
            />
          )}

          {activeTab === 'points' && (
            <PointsShop
              totalPoints={totalPoints}
              earnedPoints={earnedPoints}
              growthStage={growthStage}
              rewards={rewards}
              userCards={userCards}
              transactions={transactions}
              onRedeemReward={handleRedeemReward}
              onUseCard={handleUseCard}
              onAddReward={handleAddReward}
              onUpdateReward={handleUpdateReward}
              onDeleteReward={handleDeleteReward}
              onDeleteUserCard={handleDeleteUserCard}
            />
          )}
        </main>
      </div>

      {/* Habit Create / Edit Modal */}
      <HabitModal
        isOpen={isHabitModalOpen}
        onClose={() => {
          setIsHabitModalOpen(false);
          setEditingHabit(null);
        }}
        onSave={handleSaveHabit}
        initialHabit={editingHabit}
        categories={categories}
        habits={habits}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
        onUpdateCategory={handleUpdateCategory}
        onResetCategories={handleResetCategories}
        onDelete={handleDeleteHabit}
        isR2Available={isR2Available}
        workerUrl={cfConfig.workerUrl}
      />

      {/* Challenge Create / Edit Modal */}
      <ChallengeModal
        isOpen={isChallengeModalOpen}
        onClose={() => {
          setIsChallengeModalOpen(false);
          setEditingChallenge(null);
        }}
        onSave={handleSaveChallenge}
        initialChallenge={editingChallenge}
        categories={categories}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
        onUpdateCategory={handleUpdateCategory}
        onResetCategories={handleResetCategories}
      />

      {/* Leave Modal (请假 / 缓一天) */}
      <HabitLeaveModal
        isOpen={isLeaveModalOpen}
        habit={leaveTargetHabit}
        allHabits={activeHabits}
        leaves={leaves}
        initialDate={leaveTargetDate}
        onClose={() => {
          setIsLeaveModalOpen(false);
          setLeaveTargetHabit(null);
          setLeaveTargetDate(undefined);
        }}
        onSaveLeave={handleSaveLeave}
        onCancelLeave={handleCancelLeave}
      />

      {/* Global Habit Reflection Modal (e.g. opened from Journal Wall) */}
      {globalReflectionHabit && (
        <HabitReflectionModal
          habit={globalReflectionHabit}
          isOpen={!!globalReflectionHabit}
          checkins={checkins}
          todayDateStr={todayDateStr}
          onClose={() => setGlobalReflectionHabit(null)}
          onSaveReflection={handleSaveReflection}
          onDeleteReflection={handleDeleteReflection}
        />
      )}

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
        workerUrl={cfConfig.workerUrl}
        apiToken={cfConfig.apiToken}
      />

      {/* Edit Profile Modal (Custom Avatar & Name) */}
      <EditProfileModal
        isOpen={isEditProfileModalOpen}
        profile={userProfile}
        onClose={() => setIsEditProfileModalOpen(false)}
        onSave={handleSaveProfile}
      />

      {/* Global Toast Container */}
      <ToastContainer />
    </div>
  );
}
