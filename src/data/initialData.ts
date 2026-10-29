import { Habit, CheckInRecord, PointReward, PointTransaction, GrowthStage, UserCardItem, HabitLeaveRecord, Challenge } from '../types';

export const GROWTH_STAGES: GrowthStage[] = [
  { level: 1, title: '初醒嫩芽', minPoints: 0, maxPoints: 100, icon: '🌱', description: '自律种子破土而出，迎接微风与初露' },
  { level: 2, title: '舒展幼苗', minPoints: 100, maxPoints: 300, icon: '🌿', description: '枝叶舒展，每天在自然的滋润中稳步成长' },
  { level: 3, title: '生机灌木', minPoints: 300, maxPoints: 600, icon: '🪴', description: '根系深固，好习惯逐渐成为不可或缺的生活节律' },
  { level: 4, title: '秀木成荫', minPoints: 600, maxPoints: 1000, icon: '🌳', description: '亭亭玉立，风雨中依然挺拔从容' },
  { level: 5, title: '万木林野', minPoints: 1000, maxPoints: 2000, icon: '🌲', description: '形成心流生态，自律已融入呼吸与日常' },
  { level: 6, title: '恒久绿境', minPoints: 2000, maxPoints: 999999, icon: '🍃', description: '天人合一，顺应自性，生生不息' }
];

export const INITIAL_HABITS: Habit[] = [
  {
    id: 'habit-smoke-free',
    title: '清肺戒烟与呼吸觉察',
    description: '抵御烟瘾诱惑，用薄荷糖、深呼吸与漫步替代，记录身心复苏与意志觉醒',
    category: 'wellness',
    icon: 'ShieldAlert',
    urgency: 'critical',
    frequency: 'daily',
    targetCount: 1,
    unit: '天',
    rewardPoints: 30,
    currentStreak: 12,
    bestStreak: 21,
    createdAt: '2026-08-01',
    startDate: '2026-08-01',
    colorTone: 'sage',
    milestones: [
      {
        id: 'ms-smoke-1',
        habitId: 'habit-smoke-free',
        title: '破冰微光 · 连续3天',
        targetType: 'streak_days',
        targetValue: 3,
        unit: '天',
        rewardPoints: 50,
        isCompleted: true,
        completedAt: '2026-08-04',
        rewardClaimed: true,
        notes: '渡过尼古丁戒断反应最剧烈的前72小时，意志稳固！',
      },
      {
        id: 'ms-smoke-2',
        habitId: 'habit-smoke-free',
        title: '身心复苏 · 连续7天',
        targetType: 'streak_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 120,
        isCompleted: true,
        completedAt: '2026-08-08',
        rewardClaimed: true,
        notes: '肺部纤毛开始苏醒，嗅觉与味觉明显恢复明晰',
      },
      {
        id: 'ms-smoke-3',
        habitId: 'habit-smoke-free',
        title: '意志重塑 · 连续21天',
        targetType: 'streak_days',
        targetValue: 21,
        unit: '天',
        rewardPoints: 300,
        isCompleted: false,
        notes: '神经递质受体趋向正常，彻底告别依赖性条件反射',
      },
      {
        id: 'ms-smoke-4',
        habitId: 'habit-smoke-free',
        title: '百日自由 · 累计100天',
        targetType: 'total_days',
        targetValue: 100,
        unit: '天',
        rewardPoints: 1000,
        isCompleted: false,
        notes: '百日蜕变，呼吸自由清新，重获充沛生命元气！',
      },
    ],
  },
  {
    id: 'habit-1',
    title: '晨起温水与深呼吸',
    description: '早晨唤醒身体循环，进行5次缓和平静的深呼吸',
    category: 'wellness',
    icon: 'Droplets',
    urgency: 'medium',
    frequency: 'daily',
    targetCount: 1,
    unit: '杯',
    rewardPoints: 10,
    currentStreak: 8,
    bestStreak: 21,
    createdAt: '2026-08-01',
    startDate: '2026-08-01',
    colorTone: 'sage',
    milestones: [
      {
        id: 'ms-h1-1',
        habitId: 'habit-1',
        title: '晨露唤醒 · 连续7天',
        targetType: 'streak_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 50,
        isCompleted: true,
        completedAt: '2026-08-07',
        rewardClaimed: true,
        notes: '身体自发渴望早晨第一杯温水的浸润',
      },
      {
        id: 'ms-h1-2',
        habitId: 'habit-1',
        title: '润物无声 · 连续14天',
        targetType: 'streak_days',
        targetValue: 14,
        unit: '天',
        rewardPoints: 100,
        isCompleted: false,
        notes: '两周连击，晨起呼吸愈发深沉轻快',
      },
      {
        id: 'ms-h1-3',
        habitId: 'habit-1',
        title: '长效滋养 · 累计50天',
        targetType: 'total_days',
        targetValue: 50,
        unit: '天',
        rewardPoints: 300,
        isCompleted: false,
        notes: '累计滋润五十朝，形成终生受益的清晨仪式',
      },
    ],
  },
  {
    id: 'habit-2',
    title: '午后林荫自然漫步',
    description: '远离屏幕，感受微风与阳光，徒步20分钟',
    category: 'nature',
    icon: 'Footprints',
    urgency: 'low',
    frequency: 'weekly_days',
    weeklyDays: [1, 3, 5, 7],
    targetCount: 20,
    unit: '分钟',
    rewardPoints: 15,
    currentStreak: 5,
    bestStreak: 14,
    createdAt: '2026-08-05',
    startDate: '2026-08-05',
    colorTone: 'amber',
    milestones: [
      {
        id: 'ms-h2-1',
        habitId: 'habit-2',
        title: '足履微风 · 累计10次',
        targetType: 'total_days',
        targetValue: 10,
        unit: '次',
        rewardPoints: 60,
        isCompleted: false,
        notes: '用双脚测量季节流转，感受泥土与林风芬芳',
      },
      {
        id: 'ms-h2-2',
        habitId: 'habit-2',
        title: '步履不停 · 累计30次',
        targetType: 'total_days',
        targetValue: 30,
        unit: '次',
        rewardPoints: 180,
        isCompleted: false,
        notes: '自然是最好的精力解药，彻底告别午后昏沉',
      },
      {
        id: 'ms-h2-3',
        habitId: 'habit-2',
        title: '荒野漫游者 · 累计100次',
        targetType: 'total_days',
        targetValue: 100,
        unit: '次',
        rewardPoints: 600,
        isCompleted: false,
        notes: '走过百个午后，融入大自然的节律与宽广',
      },
    ],
  },
  {
    id: 'habit-3',
    title: '不插电纸质阅读',
    description: '静心阅读非虚构经典或自然文学，不碰手机',
    category: 'mind',
    icon: 'BookOpen',
    urgency: 'high',
    frequency: 'daily',
    targetCount: 30,
    unit: '分钟',
    rewardPoints: 20,
    currentStreak: 12,
    bestStreak: 18,
    createdAt: '2026-08-10',
    startDate: '2026-08-10',
    colorTone: 'stone',
    backgroundImage: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=1200&q=80',
    milestones: [
      {
        id: 'ms-h3-1',
        habitId: 'habit-3',
        title: '墨韵入心 · 连续7天',
        targetType: 'streak_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 60,
        isCompleted: true,
        completedAt: '2026-08-17',
        rewardClaimed: true,
        notes: '找回长文阅读的深度耐性与沉浸感',
      },
      {
        id: 'ms-h3-2',
        habitId: 'habit-3',
        title: '博览通幽 · 累计500分钟',
        targetType: 'total_count',
        targetValue: 500,
        unit: '分钟',
        rewardPoints: 200,
        isCompleted: false,
        notes: '在纸页与墨香中漫游，思想眼界不断拓宽',
      },
      {
        id: 'ms-h3-3',
        habitId: 'habit-3',
        title: '学富万卷 · 累计1500分钟',
        targetType: 'total_count',
        targetValue: 1500,
        unit: '分钟',
        rewardPoints: 500,
        isCompleted: false,
        notes: '沉淀25小时深度阅读，精神自此拥有丰盛锚点',
      },
    ],
  },
  {
    id: 'habit-4',
    title: '番茄心流深度专注',
    description: '完成2组单线程沉浸工作，记录产出与灵感',
    category: 'focus',
    icon: 'Compass',
    urgency: 'critical',
    frequency: 'weekly_days',
    weeklyDays: [1, 2, 3, 4, 5],
    targetCount: 2,
    unit: '番茄钟',
    rewardPoints: 25,
    currentStreak: 4,
    bestStreak: 10,
    createdAt: '2026-08-15',
    startDate: '2026-08-15',
    colorTone: 'terracotta',
    milestones: [
      {
        id: 'ms-h4-1',
        habitId: 'habit-4',
        title: '心流初涉 · 累计10番茄钟',
        targetType: 'total_count',
        targetValue: 10,
        unit: '番茄钟',
        rewardPoints: 80,
        isCompleted: false,
        notes: '克服初期分心，体会专注带来的掌控感',
      },
      {
        id: 'ms-h4-2',
        habitId: 'habit-4',
        title: '深度工匠 · 累计50番茄钟',
        targetType: 'total_count',
        targetValue: 50,
        unit: '番茄钟',
        rewardPoints: 250,
        isCompleted: false,
        notes: '高强度脑力输出的高效节律已然确立',
      },
      {
        id: 'ms-h4-3',
        habitId: 'habit-4',
        title: '专注宗师 · 累计150番茄钟',
        targetType: 'total_count',
        targetValue: 150,
        unit: '番茄钟',
        rewardPoints: 800,
        isCompleted: false,
        notes: '单线程深度工作能力登峰造极，创造力喷涌',
      },
    ],
  },
  {
    id: 'habit-5',
    title: '睡前感恩与身心复盘',
    description: '写下今天3件感到温暖的小事，安抚一天思绪',
    category: 'life',
    icon: 'Moon',
    urgency: 'low',
    frequency: 'daily',
    targetCount: 1,
    unit: '篇',
    rewardPoints: 10,
    currentStreak: 15,
    bestStreak: 21,
    createdAt: '2026-08-01',
    startDate: '2026-08-01',
    colorTone: 'sage',
    milestones: [
      {
        id: 'ms-h5-1',
        habitId: 'habit-5',
        title: '感知微光 · 连续7天',
        targetType: 'streak_days',
        targetValue: 7,
        unit: '天',
        rewardPoints: 40,
        isCompleted: true,
        completedAt: '2026-08-07',
        rewardClaimed: true,
        notes: '睡前思绪从焦虑转向平静，入眠更加踏实',
      },
      {
        id: 'ms-h5-2',
        habitId: 'habit-5',
        title: '心田充盈 · 连续21天',
        targetType: 'streak_days',
        targetValue: 21,
        unit: '天',
        rewardPoints: 120,
        isCompleted: false,
        notes: '生活中不再缺少发现美的眼睛，内心常怀温润',
      },
      {
        id: 'ms-h5-3',
        habitId: 'habit-5',
        title: '百日暖阳 · 累计100篇',
        targetType: 'total_count',
        targetValue: 100,
        unit: '篇',
        rewardPoints: 500,
        isCompleted: false,
        notes: '写满百篇感恩手记，人生充满丰饶底气',
      },
    ],
  }
];

export const INITIAL_REWARDS: PointReward[] = [
  {
    id: 'reward-cake',
    title: '周末精品蛋糕甜点一份',
    description: '享用一块精致蛋糕作为自律奖赏，每周限购1次，购买后3天内有效，享受甜美同时守护身体健康',
    cost: 80,
    icon: 'Utensils',
    tier: 'bronze',
    redeemCount: 1,
    createdAt: '2026-08-01',
    coverImage: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1200&q=80',
    limitType: 'weekly',
    limitCount: 1,
    validityDays: 3,
  },
  {
    id: 'reward-1',
    title: '手冲特调咖啡一杯',
    description: '用一杯高品质的耶加雪菲犒赏专注的早晨，每日限购1杯，7天内有效',
    cost: 50,
    icon: 'Coffee',
    tier: 'bronze',
    redeemCount: 3,
    createdAt: '2026-08-01',
    coverImage: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80',
    limitType: 'daily',
    limitCount: 1,
    validityDays: 7,
  },
  {
    id: 'reward-2',
    title: '公园无干扰野餐下午',
    description: '带上一块垫子、一盒水果，在树荫下静度2小时，每周限购1次，14天内有效',
    cost: 100,
    icon: 'Trees',
    tier: 'bronze',
    redeemCount: 1,
    createdAt: '2026-08-01',
    coverImage: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=80',
    limitType: 'weekly',
    limitCount: 1,
    validityDays: 14,
  },
  {
    id: 'reward-3',
    title: '心仪纸质书一本',
    description: '选购一本渴望已久的自然哲学或深度思考书籍（每月限购2本，30天内有效）',
    cost: 150,
    icon: 'BookMarked',
    tier: 'silver',
    redeemCount: 2,
    createdAt: '2026-08-01',
    coverImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80',
    limitType: 'monthly',
    limitCount: 2,
    validityDays: 30,
  },
  {
    id: 'reward-4',
    title: '周末自然短途徒步',
    description: '探索近郊山野步道，感受泥土与溪流的气息（背包限存1张待出行）',
    cost: 300,
    icon: 'Mountain',
    tier: 'gold',
    redeemCount: 0,
    createdAt: '2026-08-01',
    limitType: 'holding',
    limitCount: 1,
    validityDays: 30,
  },
  {
    id: 'reward-5',
    title: '终极自律心愿：数码全套升级',
    description: '达成千点能量，实现心中的高阶装备与旅行心愿（背包限存1张）',
    cost: 800,
    icon: 'Sparkles',
    tier: 'diamond',
    redeemCount: 0,
    createdAt: '2026-08-01',
    limitType: 'holding',
    limitCount: 1,
    validityDays: 90,
  }
];

// Initial user unlocked cards in card bag
export const INITIAL_USER_CARDS: UserCardItem[] = [
  {
    id: 'card-init-1',
    rewardId: 'reward-1',
    title: '手冲特调咖啡一杯',
    description: '用一杯高品质的耶加雪菲犒赏专注的早晨，每日限购1杯，7天内有效',
    icon: 'Coffee',
    tier: 'bronze',
    cost: 50,
    obtainedAt: Date.now() - 86400000 * 2,
    status: 'unused',
    validityDays: 7,
    expiresAt: Date.now() + 86400000 * 5,
  },
  {
    id: 'card-init-cake',
    rewardId: 'reward-cake',
    title: '周末精品蛋糕甜点一份',
    description: '享用一块精致蛋糕作为自律奖赏，每周限购1次，购买后3天内有效，享受甜美同时守护身体健康',
    icon: 'Utensils',
    tier: 'bronze',
    cost: 80,
    obtainedAt: Date.now() - 86400000 * 1,
    status: 'unused',
    validityDays: 3,
    expiresAt: Date.now() + 86400000 * 2,
  },
  {
    id: 'card-init-2',
    rewardId: 'reward-3',
    title: '心仪纸质书一本',
    description: '选购一本渴望已久的自然哲学或深度思考书籍',
    icon: 'BookMarked',
    tier: 'silver',
    cost: 150,
    obtainedAt: Date.now() - 86400000 * 6,
    status: 'used',
    usedAt: Date.now() - 86400000 * 1,
    useNote: '已在独立书店购买《瓦尔登湖》精装版！',
  },
  {
    id: 'card-init-3',
    rewardId: 'reward-2',
    title: '公园无干扰野餐下午',
    description: '带上一块垫子、一盒水果，在树荫下静度2小时',
    icon: 'Trees',
    tier: 'bronze',
    cost: 100,
    obtainedAt: Date.now() - 86400000 * 4,
    status: 'unused',
    validityDays: 14,
    expiresAt: Date.now() + 86400000 * 10,
  },
  {
    id: 'card-init-expired-sample',
    rewardId: 'reward-cake-sample',
    title: '早期甜品兑换卡（已过期示例）',
    description: '兑换后3天内有效，未及时使用已过期失效，提醒自律即时兑现，克制囤积',
    icon: 'Utensils',
    tier: 'bronze',
    cost: 50,
    obtainedAt: Date.now() - 86400000 * 10,
    status: 'expired',
    validityDays: 3,
    expiresAt: Date.now() - 86400000 * 7,
  }
];

// Generate past 21 days realistic check-in data
export function generatePastCheckins(): { checkins: CheckInRecord[]; transactions: PointTransaction[] } {
  const checkins: CheckInRecord[] = [];
  const transactions: PointTransaction[] = [];
  const now = new Date();

  const habitIds = ['habit-smoke-free', 'habit-1', 'habit-2', 'habit-3', 'habit-4', 'habit-5'];
  const habitPoints = [30, 10, 15, 20, 25, 10];
  const habitNames = [
    '清肺戒烟与呼吸觉察',
    '晨起温水与深呼吸',
    '午后林荫自然漫步',
    '不插电纸质阅读',
    '番茄心流深度专注',
    '睡前感恩与身心复盘'
  ];

  const sampleNotes = [
    '今天闻到别人抽烟时有点想吸，立刻喝了口冰水深呼吸，胸口非常轻松畅快！意志力又胜利了一天。',
    '清晨阳光透过窗帘，喝下一大杯温水，神清气爽，整个人都充满生机。',
    '在湖边散步20分钟，看到几只野鸭在水面嬉戏，心情彻底平静下来。',
    '读完《瓦尔登湖》第二章，体会到极简与静谧的力量，手机放在另一个房间毫无干扰。',
    '完成了两个番茄钟的系统架构重构，没有看一次微信，效率惊人！',
    '写下了对同事协助的感谢，以及今晚美味的番茄浓汤，感恩生活的小美好。',
    '第7天没抽烟，肺部感觉通透很多，早晨起床不再咳嗽，身体真的在感谢我！',
    '傍晚散步时吹着凉爽晚风，身心彻底从一天的繁重编码中解放出来。',
    '阅读时记录了三处绝妙的比喻，纸质书的触感是电子屏幕无法替代的。',
    '专注状态极其顺畅，进入深度心流，提前1小时完成了当天的核心模块。'
  ];

  const moods = ['insight', 'triumph', 'insight', 'calm', 'proud', 'breakthrough', 'struggle', 'insight'];

  for (let d = 20; d >= 0; d--) {
    const dateObj = new Date(now);
    dateObj.setDate(now.getDate() - d);
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${day}`;

    // For each habit, simulate realistic consistency
    habitIds.forEach((hId, idx) => {
      // 85% chance to check in
      const shouldCheckIn = (d + idx) % 7 !== 2;
      if (shouldCheckIn) {
        const id = `checkin-${dateStr}-${hId}`;
        const pts = habitPoints[idx];
        const hasNote = (d + idx) % 3 === 0;
        const note = hasNote ? sampleNotes[(d + idx) % sampleNotes.length] : undefined;
        const mood = hasNote ? moods[(d + idx) % moods.length] : undefined;

        checkins.push({
          id,
          habitId: hId,
          date: dateStr,
          timestamp: dateObj.getTime() + 8 * 3600000 + idx * 3600000,
          count: 1,
          notes: note,
          mood,
          pointsEarned: pts
        });

        // Add transaction for last 10 days
        if (d <= 10) {
          transactions.push({
            id: `tx-${id}`,
            type: 'earn',
            amount: pts,
            description: `完成习惯「${habitNames[idx]}」打卡`,
            timestamp: dateObj.getTime() + 8 * 3600000 + idx * 3600000,
            relatedHabitId: hId
          });
        }
      }
    });
  }

  // Add sample redemption transactions
  transactions.unshift({
    id: 'tx-redeem-1',
    type: 'redeem',
    amount: 50,
    description: '兑换「铜卡 · 醇香自制手冲咖啡」',
    timestamp: Date.now() - 86400000 * 3,
    relatedRewardId: 'reward-1'
  });

  transactions.unshift({
    id: 'tx-redeem-2',
    type: 'redeem',
    amount: 150,
    description: '兑换「银卡 · 采购心仪已久的纸质好书」',
    timestamp: Date.now() - 86400000 * 7,
    relatedRewardId: 'reward-3'
  });

  return { checkins, transactions };
}

// Generate sample initial leave records for realistic simulation
export const INITIAL_LEAVES: HabitLeaveRecord[] = (() => {
  const today = new Date();
  
  // 5 days ago - Overtime
  const d5 = new Date(today);
  d5.setDate(today.getDate() - 5);
  const d5Str = `${d5.getFullYear()}-${String(d5.getMonth() + 1).padStart(2, '0')}-${String(d5.getDate()).padStart(2, '0')}`;

  // 12 days ago - Friend's Wedding
  const d12 = new Date(today);
  d12.setDate(today.getDate() - 12);
  const d12Str = `${d12.getFullYear()}-${String(d12.getMonth() + 1).padStart(2, '0')}-${String(d12.getDate()).padStart(2, '0')}`;

  return [
    {
      id: 'leave-sample-1',
      habitId: 'habit-3', // 不插电纸质阅读
      date: d5Str,
      tag: '加班',
      reason: '突发紧急项目上线加班至深夜，申请请假豁免阅读，连击受保护',
      createdAt: d5.toISOString(),
      timestamp: d5.getTime() + 20 * 3600000,
    },
    {
      id: 'leave-sample-2',
      habitId: 'habit-2', // 午后林荫自然漫步
      date: d12Str,
      tag: '婚礼',
      reason: '参加大学挚友婚礼喜宴，全天在宴席现场，申请请假豁免',
      createdAt: d12.toISOString(),
      timestamp: d12.getTime() + 14 * 3600000,
    }
  ];
})();

// ==========================================
// 初始极限挑战数据 (Initial Challenges)
// 包含进行中、挑战成功归档、挑战失败归档三种典型范例
// ==========================================
export const INITIAL_CHALLENGES: Challenge[] = (() => {
  const today = new Date();
  
  // 1. In-progress 21-day challenge (started 6 days ago, current Day 7/21)
  const c1Start = new Date(today);
  c1Start.setDate(today.getDate() - 6);
  const c1End = new Date(c1Start);
  c1End.setDate(c1Start.getDate() + 20);

  const c1StartStr = `${c1Start.getFullYear()}-${String(c1Start.getMonth() + 1).padStart(2, '0')}-${String(c1Start.getDate()).padStart(2, '0')}`;
  const c1EndStr = `${c1End.getFullYear()}-${String(c1End.getMonth() + 1).padStart(2, '0')}-${String(c1End.getDate()).padStart(2, '0')}`;

  // 2. Archived Success 14-day challenge (started 30 days ago, completed 16 days ago)
  const c2Start = new Date(today);
  c2Start.setDate(today.getDate() - 30);
  const c2End = new Date(c2Start);
  c2End.setDate(c2Start.getDate() + 13);
  const c2StartStr = `${c2Start.getFullYear()}-${String(c2Start.getMonth() + 1).padStart(2, '0')}-${String(c2Start.getDate()).padStart(2, '0')}`;
  const c2EndStr = `${c2End.getFullYear()}-${String(c2End.getMonth() + 1).padStart(2, '0')}-${String(c2End.getDate()).padStart(2, '0')}`;

  // 3. Archived Failed 7-day challenge (started 40 days ago, failed on day 4)
  const c3Start = new Date(today);
  c3Start.setDate(today.getDate() - 40);
  const c3End = new Date(c3Start);
  c3End.setDate(c3Start.getDate() + 6);
  const c3Fail = new Date(c3Start);
  c3Fail.setDate(c3Start.getDate() + 3);
  const c3StartStr = `${c3Start.getFullYear()}-${String(c3Start.getMonth() + 1).padStart(2, '0')}-${String(c3Start.getDate()).padStart(2, '0')}`;
  const c3EndStr = `${c3End.getFullYear()}-${String(c3End.getMonth() + 1).padStart(2, '0')}-${String(c3End.getDate()).padStart(2, '0')}`;
  const c3FailStr = `${c3Fail.getFullYear()}-${String(c3Fail.getMonth() + 1).padStart(2, '0')}-${String(c3Fail.getDate()).padStart(2, '0')}`;

  return [
    {
      id: 'challenge-sunrise-run',
      title: '21天晨光唤醒与户外晨跑',
      description: '每天早上7:00前完成3公里晨跑或快走，呼吸清晨第一缕清新空气，重塑意志力！',
      category: 'wellness',
      icon: 'Flame',
      durationDays: 21,
      startDate: c1StartStr,
      endDate: c1EndStr,
      targetCount: 3,
      unit: '公里',
      rewardPoints: 200, // Grand completion bonus
      dailyPoints: 15,
      status: 'in_progress',
      currentStreak: 6,
      completedDays: 6,
      createdAt: c1Start.toISOString(),
      backgroundImage: 'https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: 'challenge-sugar-free',
      title: '14天远离奶茶夜宵·深度控糖',
      description: '连续两周拒绝任何奶茶、含糖饮料与油腻夜宵，恢复代谢活力与清爽味觉。',
      category: 'wellness',
      icon: 'ShieldAlert',
      durationDays: 14,
      startDate: c2StartStr,
      endDate: c2EndStr,
      targetCount: 1,
      unit: '天',
      rewardPoints: 150,
      dailyPoints: 10,
      status: 'success',
      currentStreak: 14,
      completedDays: 14,
      createdAt: c2Start.toISOString(),
      archivedAt: c2End.toISOString(),
    },
    {
      id: 'challenge-deep-code',
      title: '7天极客深度心流代码冲刺',
      description: '每天完成连续2小时不中断代码重构，绝不打开即时通讯软件。',
      category: 'focus',
      icon: 'Compass',
      durationDays: 7,
      startDate: c3StartStr,
      endDate: c3EndStr,
      targetCount: 2,
      unit: '小时',
      rewardPoints: 100,
      dailyPoints: 10,
      status: 'failed',
      currentStreak: 3,
      completedDays: 3,
      failedDate: c3FailStr,
      failedReason: '在第4天未能在午夜前完成打卡，因挑战严禁请假并实行断签即败规则，已自动判定失败并归档。',
      createdAt: c3Start.toISOString(),
      archivedAt: c3Fail.toISOString(),
    }
  ];
})();
