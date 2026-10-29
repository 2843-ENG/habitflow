import React, { useState, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  Gift,
  Sparkles,
  Plus,
  Check,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  Coffee,
  BookMarked,
  Trees,
  CloudSun,
  Trash2,
  Award,
  CreditCard,
  ShoppingBag,
  Layers,
  CheckCircle2,
  PartyPopper,
  Clock,
  Film,
  Utensils,
  Plane,
  HeartHandshake,
  Flame,
  Filter,
  Compass,
  Lock,
  Gem,
  Crown,
  Zap,
  Star,
  Mountain,
  Smile,
  Tag,
  Maximize2,
  ShieldAlert,
  Hourglass,
  Edit3,
  AlertTriangle,
  Calendar,
  Search,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { PointReward, PointTransaction, GrowthStage, CardTier, UserCardItem, PurchaseLimitType } from '../types';
import { GROWTH_STAGES } from '../data/initialData';
import { CARD_TIER_CONFIG, inferTierByCost, getRewardPurchaseLimitInfo, getCardEffectiveStatus, formatCardValidity } from '../storage';
import { CustomSelect, SelectOption } from './CustomSelect';
import { GrowthStageIcon } from './GrowthStageIcon';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll';
import {
  ModalShell,
  Field,
  formClass,
  bodyClass,
  footerClass,
  labelClass,
  inputClass,
  monoInputClass,
  sectionBoxClass,
  hintTextClass,
  primaryBtnClass,
  ghostBtnClass,
  softBtnClass,
  badgeClass,
} from './FormKit';

export const PRESET_REWARD_COVERS = [
  { id: 'cov-coffee', name: '精品咖啡', url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-dessert', name: '精致甜点', url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-book', name: '好书开卷', url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-picnic', name: '公园野餐', url: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-movie', name: '电影大片', url: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-dining', name: '饕餮大餐', url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-vacation', name: '海岛度假', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80' },
  { id: 'cov-music', name: '音乐数码', url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80' },
];

interface PointsShopProps {
  totalPoints: number;
  earnedPoints: number;
  growthStage: GrowthStage;
  rewards: PointReward[];
  userCards: UserCardItem[];
  transactions: PointTransaction[];
  onRedeemReward: (reward: PointReward) => boolean;
  onUseCard: (cardId: string, note?: string) => void;
  onAddReward: (reward: Omit<PointReward, 'id' | 'redeemCount' | 'createdAt'>) => void;
  onUpdateReward?: (reward: PointReward) => void;
  onDeleteReward: (rewardId: string) => void;
  onDeleteUserCard?: (cardId: string) => void;
}

export interface GroupedUserCard {
  key: string;
  representativeCard: UserCardItem;
  cards: UserCardItem[];
  count: number;
  unusedCount: number;
  usedCount: number;
  expiredCount: number;
  status: 'unused' | 'used' | 'expired';
}

export const PointsShop: React.FC<PointsShopProps> = ({
  totalPoints,
  earnedPoints,
  growthStage,
  rewards,
  userCards = [],
  transactions,
  onRedeemReward,
  onUseCard,
  onAddReward,
  onUpdateReward,
  onDeleteReward,
  onDeleteUserCard,
}) => {
  // Navigation Tab: 'shop' (卡牌集市) vs 'bag' (我的卡包) vs 'ledger' (积分明细)
  const [activeTab, setActiveTab] = useState<'shop' | 'bag' | 'ledger'>('shop');
  const tabsScrollRef = useHorizontalScroll<HTMLDivElement>();
  const tierScrollRef = useHorizontalScroll<HTMLDivElement>();
  
  // Tier Filter in Shop
  const [shopTierFilter, setShopTierFilter] = useState<'all' | CardTier>('all');
  
  // Status Filter in Card Bag
  const [bagStatusFilter, setBagStatusFilter] = useState<'all' | 'unused' | 'used' | 'expired'>('all');
  const [bagTierFilter, setBagTierFilter] = useState<'all' | CardTier>('all');
  const [mergeIdenticalCards, setMergeIdenticalCards] = useState<boolean>(true);

  // Ledger States (高性能分页与筛选)
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'earn' | 'redeem'>('all');
  const [ledgerSearch, setLedgerSearch] = useState<string>('');
  const [ledgerPage, setLedgerPage] = useState<number>(1);
  const LEDGER_PAGE_SIZE = 15;

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<PointReward | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCost, setNewCost] = useState<number | ''>(60);
  const [newTier, setNewTier] = useState<CardTier>('bronze');
  const [newIcon, setNewIcon] = useState('Gift');
  const [newLimitType, setNewLimitType] = useState<PurchaseLimitType>('none');
  const [newLimitCount, setNewLimitCount] = useState<number | ''>(1);
  const [newValidityDays, setNewValidityDays] = useState<number | ''>(0);
  const [newCoverImage, setNewCoverImage] = useState<string>('');
  const [newCustomCoverInput, setNewCustomCoverInput] = useState<string>('');

  // Use Card Modal State
  const [cardToUse, setCardToUse] = useState<{ card: UserCardItem; count: number } | null>(null);
  const [useNoteInput, setUseNoteInput] = useState('');
  
  // Notice alert
  const [redeemSuccessMsg, setRedeemSuccessMsg] = useState<{ text: string; tier: CardTier } | null>(null);

  // Cover Image File Upload Handler
  const handleCoverFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('选择的图片文件需小于 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setNewCoverImage(result);
        setNewCustomCoverInput(result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Growth level progress calculation
  const nextStage = GROWTH_STAGES.find((s) => s.level === growthStage.level + 1);
  const currentStageMin = growthStage.minPoints;
  const currentStageMax = nextStage ? nextStage.minPoints : growthStage.maxPoints;
  const levelProgress = nextStage
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((earnedPoints - currentStageMin) / (currentStageMax - currentStageMin)) * 100
          )
        )
      )
    : 100;

  const unusedCardsCount = userCards.filter((c) => getCardEffectiveStatus(c) === 'unused').length;
  const usedCardsCount = userCards.filter((c) => getCardEffectiveStatus(c) === 'used').length;
  const expiredCardsCount = userCards.filter((c) => getCardEffectiveStatus(c) === 'expired').length;

  const handleOpenAddModal = () => {
    setEditingReward(null);
    setNewTitle('');
    setNewDesc('');
    setNewCost(60);
    setNewTier('bronze');
    setNewIcon('Gift');
    setNewLimitType('none');
    setNewLimitCount(1);
    setNewValidityDays(0);
    setNewCoverImage('');
    setNewCustomCoverInput('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (reward: PointReward) => {
    setEditingReward(reward);
    setNewTitle(reward.title);
    setNewDesc(reward.description || '');
    setNewCost(reward.cost);
    setNewTier(reward.tier || inferTierByCost(reward.cost));
    setNewIcon(reward.icon || 'Gift');
    setNewLimitType(reward.limitType || 'none');
    setNewLimitCount(reward.limitCount || 1);
    setNewValidityDays(reward.validityDays || 0);
    setNewCoverImage(reward.coverImage || '');
    setNewCustomCoverInput(reward.coverImage || '');
    setIsAddModalOpen(true);
  };

  const handleRedeem = (reward: PointReward) => {
    if (totalPoints < reward.cost) {
      alert(`能量积分不足！兑换「${reward.title}」需要 ${reward.cost} 能量，当前可用积分仅 ${totalPoints} 分，还差 ${reward.cost - totalPoints} 分。继续坚持打卡积累吧！`);
      return;
    }

    const limitInfo = getRewardPurchaseLimitInfo(reward, userCards);
    if (limitInfo.isReached) {
      alert(`无法兑换：${limitInfo.reason}`);
      return;
    }

    const success = onRedeemReward(reward);
    if (success) {
      confetti({
        particleCount: 70,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#5c67f2', '#38bdf8', '#34d399', '#f43f5e', '#fbbf24'],
      });
      const validText = reward.validityDays && reward.validityDays > 0 ? `（兑换后 ${reward.validityDays} 天内有效）` : '（永久有效）';
      setRedeemSuccessMsg({
        text: `已成功兑换「${CARD_TIER_CONFIG[reward.tier || 'bronze'].name} · ${reward.title}」${validText}！已自动存入你的自律卡包。`,
        tier: reward.tier || 'bronze',
      });
      setTimeout(() => setRedeemSuccessMsg(null), 5000);
    }
  };

  const handleOpenUseModal = (card: UserCardItem, totalCount = 1) => {
    setCardToUse({ card, count: totalCount });
    setUseNoteInput('');
  };

  const handleConfirmUseCard = () => {
    if (!cardToUse) return;
    onUseCard(cardToUse.card.id, useNoteInput.trim() || undefined);
    
    confetti({
      particleCount: 80,
      spread: 90,
      origin: { y: 0.5 },
      colors: ['#5c67f2', '#38bdf8', '#34d399', '#fbbf24', '#f43f5e'],
    });

    setCardToUse(null);
  };

  const handleSaveReward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (editingReward && onUpdateReward) {
      onUpdateReward({
        ...editingReward,
        title: newTitle.trim(),
        description: newDesc.trim() || '自律坚持的美好犒劳',
        cost: Math.max(1, Number(newCost) || 1),
        tier: newTier,
        icon: newIcon || 'Gift',
        limitType: newLimitType,
        limitCount: Math.max(1, Number(newLimitCount) || 1),
        validityDays: Math.max(0, Number(newValidityDays) || 0),
        coverImage: newCoverImage.trim() || undefined,
      });
    } else {
      onAddReward({
        title: newTitle.trim(),
        description: newDesc.trim() || '自律坚持的美好犒劳',
        cost: Math.max(1, Number(newCost) || 1),
        tier: newTier,
        icon: newIcon || 'Gift',
        limitType: newLimitType,
        limitCount: Math.max(1, Number(newLimitCount) || 1),
        validityDays: Math.max(0, Number(newValidityDays) || 0),
        coverImage: newCoverImage.trim() || undefined,
      });
    }

    setEditingReward(null);
    setIsAddModalOpen(false);
  };

  const getRewardIcon = (iconName: string, className = 'w-5 h-5') => {
    switch (iconName) {
      case 'Coffee':
        return <Coffee className={className} />;
      case 'BookMarked':
        return <BookMarked className={className} />;
      case 'Trees':
        return <Trees className={className} />;
      case 'CloudSun':
        return <CloudSun className={className} />;
      case 'Film':
        return <Film className={className} />;
      case 'Utensils':
        return <Utensils className={className} />;
      case 'Plane':
        return <Plane className={className} />;
      case 'Mountain':
        return <Mountain className={className} />;
      case 'Smile':
        return <Smile className={className} />;
      default:
        return <Gift className={className} />;
    }
  };

  // Filter rewards in Shop
  const filteredRewards = rewards.filter((r) => {
    const tier = r.tier || inferTierByCost(r.cost);
    if (shopTierFilter === 'all') return true;
    return tier === shopTierFilter;
  });

  // Filter & Group cards in Bag (Merge identical cards into 1 with quantity badge)
  const processedUserCards: GroupedUserCard[] = useMemo(() => {
    const now = Date.now();
    const filtered = userCards.filter((card) => {
      const effectiveStatus = getCardEffectiveStatus(card, now);
      const matchesStatus =
        bagStatusFilter === 'all'
          ? true
          : bagStatusFilter === effectiveStatus;
      const matchesTier = bagTierFilter === 'all' || card.tier === bagTierFilter;
      return matchesStatus && matchesTier;
    });

    if (!mergeIdenticalCards) {
      return filtered.map((card) => {
        const effStatus = getCardEffectiveStatus(card, now);
        return {
          key: card.id,
          representativeCard: card,
          cards: [card],
          count: 1,
          unusedCount: effStatus === 'unused' ? 1 : 0,
          usedCount: effStatus === 'used' ? 1 : 0,
          expiredCount: effStatus === 'expired' ? 1 : 0,
          status: effStatus,
        };
      });
    }

    // Merge identical cards by rewardId / signature & effectiveStatus
    const groupMap = new Map<string, GroupedUserCard>();

    filtered.forEach((card) => {
      const effStatus = getCardEffectiveStatus(card, now);
      const rewardIdentifier = card.rewardId || `${card.title}_${card.tier}_${card.cost}_${card.icon}`;
      const groupKey = `${rewardIdentifier}_${effStatus}`;

      const existing = groupMap.get(groupKey);
      if (existing) {
        existing.cards.push(card);
        existing.count += 1;
        if (effStatus === 'unused') existing.unusedCount += 1;
        if (effStatus === 'used') existing.usedCount += 1;
        if (effStatus === 'expired') existing.expiredCount += 1;
        if (card.obtainedAt > existing.representativeCard.obtainedAt) {
          existing.representativeCard = card;
        }
      } else {
        groupMap.set(groupKey, {
          key: groupKey,
          representativeCard: card,
          cards: [card],
          count: 1,
          unusedCount: effStatus === 'unused' ? 1 : 0,
          usedCount: effStatus === 'used' ? 1 : 0,
          expiredCount: effStatus === 'expired' ? 1 : 0,
          status: effStatus,
        });
      }
    });

    return Array.from(groupMap.values());
  }, [userCards, bagStatusFilter, bagTierFilter, mergeIdenticalCards]);

  return (
    <div className="space-y-6">
      
      {/* 1. Harmonious Master Banner: HabitFlow Executive Studio Aesthetic */}
      <div className="dashboard-card relative overflow-hidden p-6 sm:p-7 border border-[#eaedf6] dark:border-slate-800 bg-gradient-to-br from-[#eeedfd]/70 via-indigo-50/20 to-white dark:from-[#151c2c] dark:via-[#182235] dark:to-[#151c2c] shadow-2xs">
        {/* Ambient subtle light glow */}
        <div className="absolute right-0 top-0 w-80 h-80 rounded-full bg-[#5c67f2]/10 dark:bg-indigo-500/10 blur-3xl pointer-events-none" />
        <div className="absolute right-1/3 bottom-0 w-52 h-52 rounded-full bg-amber-400/10 dark:bg-amber-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          
          {/* Left: Points Balance & Concept */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#5c67f2] dark:text-indigo-300 bg-white/80 dark:bg-indigo-950/70 px-3 py-1 rounded-xl w-fit border border-indigo-200/60 dark:border-indigo-800/60 shadow-2xs">
              <Coins className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>自律能量金库 · 实时可用</span>
            </div>
            
            <div className="text-4xl sm:text-5xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-baseline gap-2.5">
              <span className="font-mono tabular-nums">{totalPoints}</span>
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500">可用能量积分</span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
              自律打卡注入能量，累积兑换专属心愿卡牌。卡牌随身入包，现实享受随时使用，构建充沛的习惯正反馈闭环。
            </p>
          </div>

          {/* Right: Level & Growth stage progress */}
          <div className="bg-[#fcfbf7] dark:bg-slate-800/90 backdrop-blur-md border border-[#eee8df] dark:border-slate-700/80 rounded-2xl p-4 sm:min-w-[320px] shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center text-[#5c67f2] dark:text-indigo-400">
                  <GrowthStageIcon level={growthStage.level} size="md" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {growthStage.title}
                  </div>
                  <div className="text-[11px] text-[#5c67f2] dark:text-indigo-300 font-medium">
                    累计斩获 <span className="font-mono font-bold">{earnedPoints}</span> 积分
                  </div>
                </div>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-xl bg-[#eeedfd] dark:bg-indigo-950 text-[#5c67f2] dark:text-indigo-300 font-bold border border-indigo-200/70 dark:border-indigo-800/60 shadow-2xs">
                Lv.{growthStage.level}
              </span>
            </div>

            {/* Next Level progress */}
            <div className="mt-3.5">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1 font-medium">
                <span>下阶段成长</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{levelProgress}%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-700/80 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#5c67f2] h-full rounded-full transition-all duration-500 shadow-2xs"
                  style={{ width: `${levelProgress}%` }}
                />
              </div>
              {nextStage && (
                <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1.5 flex items-center justify-between">
                  <span>晋级「{nextStage.title}」</span>
                  <span>还需 <span className="font-mono font-semibold text-[#5c67f2] dark:text-indigo-400">{Math.max(0, nextStage.minPoints - earnedPoints)}</span> 积分</span>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Success Notification Alert */}
      {redeemSuccessMsg && (
        <div className="dashboard-card bg-indigo-50/90 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80 text-indigo-950 dark:text-indigo-200 text-xs font-semibold rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#5c67f2] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
            <span>{redeemSuccessMsg.text}</span>
          </div>
          <button
            onClick={() => setActiveTab('bag')}
            className="px-3.5 py-1.5 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-bold text-xs shrink-0 cursor-pointer transition-colors shadow-2xs"
          >
            打开卡包查看
          </button>
        </div>
      )}

      {/* 2. Top Navigation Tabs: Shop vs Card Bag vs Ledger */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-2 border-b border-[#eaedf6] dark:border-slate-800">
        
        {/* Tab Switchers matching TodayHabits & HabitsOverview */}
        <div
          ref={tabsScrollRef}
          className="flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 w-full md:flex-1 select-none border border-slate-200/50 dark:border-slate-800"
        >
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap font-semibold ${
              activeTab === 'shop'
                ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <ShoppingBag className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'shop' ? 'text-[#5c67f2]' : 'text-slate-400'}`} />
            <span>心愿集市</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bag')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap font-semibold ${
              activeTab === 'bag'
                ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Layers className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'bag' ? 'text-[#5c67f2]' : 'text-slate-400'}`} />
            <span>自律卡包</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ledger')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap font-semibold ${
              activeTab === 'ledger'
                ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                : 'hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 shrink-0 ${activeTab === 'ledger' ? 'text-amber-500' : 'text-slate-400'}`} />
            <span>能量流水</span>
          </button>
        </div>

        {/* Action Button: Add Custom Card Reward */}
        {activeTab === 'shop' && (
          <button
            onClick={handleOpenAddModal}
            className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-98 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>定制心愿卡牌</span>
          </button>
        )}
      </div>

      {/* 3. VIEW 1: CARD SHOP (心愿卡牌集市) */}
      {activeTab === 'shop' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          
          {/* Card Tier Category Filters matching TodayHabits tabs */}
          <div
            ref={tierScrollRef}
            className="flex items-center justify-between gap-3 overflow-x-auto pb-1 no-scrollbar touch-pan-x cursor-grab active:cursor-grabbing select-none"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
              <button
                type="button"
                onClick={() => setShopTierFilter('all')}
                className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap font-semibold ${
                  shopTierFilter === 'all'
                    ? 'bg-[#5c67f2] text-white shadow-xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                全部卡牌
              </button>

              {(['bronze', 'silver', 'gold', 'diamond'] as CardTier[]).map((tierKey) => {
                const cfg = CARD_TIER_CONFIG[tierKey];
                const isSelected = shopTierFilter === tierKey;
                return (
                  <button
                    type="button"
                    key={tierKey}
                    onClick={() => setShopTierFilter(tierKey)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 font-semibold ${
                      isSelected
                        ? 'bg-[#5c67f2] text-white shadow-xs'
                        : 'hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700 font-mono shrink-0">
                      {cfg.grade}
                    </span>
                    <span>{cfg.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-400 dark:text-slate-500 hidden sm:block shrink-0">
              共 {filteredRewards.length} 款心愿卡牌
            </div>
          </div>

          {/* Cards Grid: Clean, Modern, Elegant Card Showcase */}
          {filteredRewards.length === 0 ? (
            <div className="dashboard-card p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center mx-auto">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                暂无该档位的自律心愿卡牌
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
                点击右上角「+ 添加自定义心愿卡牌」随时定制你的专属犒劳卡牌。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4.5">
              {filteredRewards.map((reward, idx) => {
                const tierKey = reward.tier || inferTierByCost(reward.cost);
                const tierCfg = CARD_TIER_CONFIG[tierKey];
                const canAfford = totalPoints >= reward.cost;
                const pointsNeeded = Math.max(0, reward.cost - totalPoints);
                const isDiamond = tierKey === 'diamond';
                const isGold = tierKey === 'gold';
                const serialNumber = `№ ${(idx + 1).toString().padStart(3, '0')}`;
                const limitInfo = getRewardPurchaseLimitInfo(reward, userCards);
                const isLimitReached = limitInfo.isReached;

                return (
                  <div
                    key={reward.id}
                    className={`dashboard-card relative p-4 flex flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${
                      isDiamond
                        ? 'border-indigo-200 dark:border-indigo-800/80 hover:border-[#5c67f2]'
                        : isGold
                        ? 'border-amber-200/90 dark:border-amber-900/60 hover:border-amber-400'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-[#5c67f2]'
                    }`}
                  >
                    <div className="flex flex-col flex-1">
                      {/* Top Bar: Rarity Tag, Serial Number & Action Buttons */}
                      <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-black px-1.5 py-0.5 rounded font-mono ${
                            isDiamond
                              ? 'bg-indigo-100 dark:bg-indigo-950 text-[#5c67f2] dark:text-indigo-300'
                              : isGold
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}>
                            {tierCfg.grade}
                          </span>
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            {tierCfg.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mr-1">
                            {serialNumber}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditModal(reward);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="编辑卡牌规则"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`确定删除心愿卡牌「${reward.title}」吗？`)) {
                                onDeleteReward(reward.id);
                              }
                            }}
                            className="p-1 rounded-lg text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="删除此心愿卡牌"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Centerpiece Emblem Art or Hero Cover Image Frame */}
                      {reward.coverImage ? (
                        <div className="my-3 h-32 sm:h-36 rounded-2xl overflow-hidden relative border border-slate-200/80 dark:border-slate-800 shadow-2xs group">
                          <img
                            src={reward.coverImage}
                            alt={reward.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent p-2.5 flex items-end justify-between">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center backdrop-blur-md shadow-sm ${
                              isDiamond
                                ? 'bg-[#eeedfd]/90 text-[#5c67f2]'
                                : isGold
                                ? 'bg-amber-100/90 text-amber-800'
                                : 'bg-white/90 text-slate-800 dark:bg-slate-900/90 dark:text-slate-100'
                            }`}>
                              {getRewardIcon(reward.icon, 'w-4 h-4')}
                            </div>
                            <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/20 text-xs font-bold text-white shadow-sm">
                              <Coins className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                              <span className="font-mono">{reward.cost}</span>
                              <span className="text-[10px] text-slate-300 font-normal">能量</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="my-3 py-4 px-2 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center">
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xs transition-transform duration-200 group-hover:scale-105 ${
                            isDiamond
                              ? 'bg-[#eeedfd] dark:bg-indigo-950/80 text-[#5c67f2] dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60'
                              : isGold
                              ? 'bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/60'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700'
                          }`}>
                            {getRewardIcon(reward.icon, 'w-7 h-7')}
                          </div>

                          {/* Energy Cost Pill */}
                          <div className="mt-2.5 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-2xs text-xs font-bold text-slate-800 dark:text-slate-100">
                            <Coins className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span className="font-mono">{reward.cost}</span>
                            <span className="text-[10px] text-slate-400 font-normal">能量</span>
                          </div>
                        </div>
                      )}

                      {/* Title & Description */}
                      <div className="space-y-1 mb-2.5">
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {reward.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-2 leading-relaxed min-h-[32px]">
                          {reward.description || '自律坚持的美好犒劳'}
                        </p>
                      </div>

                      {/* Micro Metadata: Purchase Limits & Validity */}
                      <div className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {/* Limit Badge */}
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                            <ShieldAlert className="w-3 h-3" />
                            <span>限购规则:</span>
                          </span>
                          <span className={`font-medium ${isLimitReached ? 'text-rose-500 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                            {limitInfo.limitType !== 'none' ? `${limitInfo.label} (${limitInfo.remainingCount}次)` : '不限购'}
                          </span>
                        </div>

                        {/* Validity Badge */}
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                            <Hourglass className="w-3 h-3" />
                            <span>有效期限:</span>
                          </span>
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            {reward.validityDays && reward.validityDays > 0 ? `${reward.validityDays} 天` : '永久有效'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer: CTA */}
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>累计兑换</span>
                        <span>{reward.redeemCount} 次</span>
                      </div>

                      {isLimitReached ? (
                        <button
                          disabled
                          title={limitInfo.reason}
                          className="w-full py-2 rounded-xl text-xs bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-900/80 font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span className="truncate">已达限额 · {limitInfo.resetText || '请先使用'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRedeem(reward)}
                          disabled={!canAfford}
                          className={`w-full py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 ${
                            canAfford
                              ? 'bg-[#5c67f2] hover:bg-[#4f5bd5] text-white shadow-2xs'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {canAfford ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>立即兑换入包</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>还需 {pointsNeeded} 能量</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. VIEW 2: MY CARD BAG (我的自律卡包) */}
      {activeTab === 'bag' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          
          {/* Card Bag Controls & Sub-Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300">
                <button
                  type="button"
                  onClick={() => setBagStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer font-semibold ${
                    bagStatusFilter === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  全部卡牌
                </button>
                <button
                  type="button"
                  onClick={() => setBagStatusFilter('unused')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 font-semibold ${
                    bagStatusFilter === 'unused'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>待使用</span>
                  {unusedCardsCount > 0 && (
                    <span className="w-2 h-2 rounded-full bg-[#5c67f2]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setBagStatusFilter('used')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer font-semibold ${
                    bagStatusFilter === 'used'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  已使用纪念
                </button>
                <button
                  type="button"
                  onClick={() => setBagStatusFilter('expired')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 font-semibold ${
                    bagStatusFilter === 'expired'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>已过期</span>
                </button>
              </div>

              {/* Tier Filter in Bag */}
              <div className="w-36">
                <CustomSelect
                  value={bagTierFilter}
                  onChange={(val) => setBagTierFilter(val as any)}
                  size="sm"
                  options={[
                    { value: 'all', label: '所有稀有度' },
                    { value: 'bronze', label: '铜卡 (N)' },
                    { value: 'silver', label: '银卡 (R)' },
                    { value: 'gold', label: '金卡 (SR)' },
                    { value: 'diamond', label: '钻卡 (SSR)' },
                  ]}
                />
              </div>

              {/* Merge / Stack Toggle Button */}
              <button
                type="button"
                onClick={() => setMergeIdenticalCards(!mergeIdenticalCards)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  mergeIdenticalCards
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-[#5c67f2] dark:text-indigo-300 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                }`}
                title="开启后，背包中相同的卡牌将合并为一张并显示持有张数"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{mergeIdenticalCards ? '同款卡牌已合并' : '平铺展示全部'}</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 dark:text-slate-500">
              在现实中享受完心愿后，点击卡片「立即使用」写入纪念复盘
            </p>
          </div>

          {/* User Cards Grid */}
          {processedUserCards.length === 0 ? (
            <div className="dashboard-card p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                卡包空空如也
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
                去「心愿卡牌集市」用自律赚取的能量积分兑换心仪的奖赏卡牌吧！
              </p>
              <button
                onClick={() => setActiveTab('shop')}
                className="mt-2 px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-semibold text-xs inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>前往卡牌集市</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4.5">
              {processedUserCards.map((group, idx) => {
                const card = group.representativeCard;
                const tierCfg = CARD_TIER_CONFIG[card.tier || 'bronze'];
                const isUnused = group.status === 'unused';
                const isExpired = group.status === 'expired';
                const isStacked = group.count > 1;
                const validity = formatCardValidity(card);
                const serialNumber = `№ ${(idx + 1).toString().padStart(3, '0')}`;
                const obtainedDateStr = new Date(card.obtainedAt).toLocaleDateString('zh-CN', {
                  year: 'numeric',
                  month: 'numeric',
                  day: 'numeric',
                });
                const usedDateStr = card.usedAt
                  ? new Date(card.usedAt).toLocaleDateString('zh-CN', {
                      year: 'numeric',
                      month: 'numeric',
                      day: 'numeric',
                    })
                  : '';

                const targetCardToUse = group.cards.find((c) => c.status === 'unused') || card;

                return (
                  <div
                    key={group.key}
                    className={`dashboard-card relative p-4 flex flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${
                      !isUnused
                        ? 'opacity-80 bg-slate-50/70 dark:bg-slate-800/40'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-[#5c67f2]'
                    }`}
                  >
                    <div className="flex flex-col flex-1">
                      {/* Top Bar: Rarity Badge + Count */}
                      <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {tierCfg.grade}
                          </span>
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            {tierCfg.name}
                          </span>
                          {isStacked && (
                            <span className="px-1.5 py-0.2 rounded-md bg-[#eeedfd] dark:bg-indigo-950 text-[#5c67f2] dark:text-indigo-300 font-bold text-[10px]">
                              ×{group.count}
                            </span>
                          )}
                        </div>

                        <div>
                          {isUnused ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5c67f2] dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-md">
                              待使用
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/80 px-2 py-0.5 rounded-md">
                              已过期
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                              已使用
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Centerpiece Emblem Art or Cover Image Frame */}
                      {card.coverImage ? (
                        <div className="my-3 h-32 sm:h-36 rounded-2xl overflow-hidden relative border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                          <img
                            src={card.coverImage}
                            alt={card.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent p-2.5 flex items-end justify-between">
                            <div className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-center text-slate-800 dark:text-slate-100 shadow-sm">
                              {getRewardIcon(card.icon, 'w-4 h-4')}
                            </div>
                            <span className="text-[10px] font-mono text-white/90 bg-slate-950/75 backdrop-blur-md px-2 py-0.5 rounded-md border border-white/20">
                              面额: {card.cost} 能量
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="my-3 py-4 px-2 rounded-2xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center">
                          <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shadow-2xs">
                            {getRewardIcon(card.icon, 'w-7 h-7')}
                          </div>

                          <div className="mt-2 text-[10px] text-slate-400 font-mono">
                            面额: <b className="text-amber-500">{card.cost} 能量</b>
                          </div>
                        </div>
                      )}

                      {/* Title & Description */}
                      <div className="space-y-1 mb-2.5">
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {card.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-2 leading-relaxed">
                          {card.description}
                        </p>

                        {/* Validity Notice */}
                        {isUnused && card.expiresAt && (
                          <div className={`mt-2 p-1.5 rounded-lg text-[10px] flex items-center justify-between ${
                            validity.isExpiringSoon
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300 font-bold'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}>
                            <span className="flex items-center gap-1 truncate">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span className="truncate">{validity.text}</span>
                            </span>
                          </div>
                        )}

                        {/* Reflection Record */}
                        {!isUnused && !isExpired && card.useNote && (
                          <div className="mt-2 p-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 italic">
                            “{card.useNote}”
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Footer: Action */}
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>兑换日期</span>
                        <span>{obtainedDateStr}</span>
                      </div>

                      {isUnused ? (
                        <button
                          onClick={() => handleOpenUseModal(targetCardToUse, group.count)}
                          className="w-full py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-98"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>立即使用 {isStacked ? `(余 ${group.count} 张)` : ''}</span>
                        </button>
                      ) : isExpired ? (
                        <div className="py-1.5 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                          已过有效期
                        </div>
                      ) : (
                        <div className="py-1.5 text-center text-xs text-[#5c67f2] dark:text-indigo-300 font-medium flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已圆满使用</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. VIEW 3: TRANSACTION HISTORY LEDGER */}
      {activeTab === 'ledger' && (() => {
        // High-performance single-pass calculations
        let calcEarned = 0;
        let calcRedeemed = 0;
        const filteredList = transactions.filter((tx) => {
          const isEarn = tx.type === 'earn' || tx.type === 'bonus';
          if (isEarn) calcEarned += tx.amount;
          else calcRedeemed += Math.abs(tx.amount);

          if (ledgerFilter === 'earn' && !isEarn) return false;
          if (ledgerFilter === 'redeem' && isEarn) return false;
          if (ledgerSearch && !tx.description.toLowerCase().includes(ledgerSearch.toLowerCase())) return false;
          return true;
        });

        const totalPages = Math.max(1, Math.ceil(filteredList.length / LEDGER_PAGE_SIZE));
        const currentPage = Math.min(ledgerPage, totalPages);
        const startIndex = (currentPage - 1) * LEDGER_PAGE_SIZE;
        const pageItems = filteredList.slice(startIndex, startIndex + LEDGER_PAGE_SIZE);

        return (
          <div className="dashboard-card p-5 sm:p-6 space-y-4.5 animate-in fade-in duration-150">
            {/* Header & Stats Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  能量收支明细台账
                </h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  记录每一次习惯打卡激励、极限挑战攻坚奖励与卡牌兑换流水
                </p>
              </div>

              {/* Aggregated Stats Pills */}
              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40 text-center">
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">累计获得</div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 font-mono">+{calcEarned}</div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40 text-center">
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">累计消耗</div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300 font-mono">-{calcRedeemed}</div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 text-center">
                  <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium">当前结余</div>
                  <div className="text-xs font-bold text-[#5c67f2] dark:text-indigo-300 font-mono">{totalPoints}</div>
                </div>
              </div>
            </div>

            {/* Filter Controls & Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => { setLedgerFilter('all'); setLedgerPage(1); }}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    ledgerFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  全部流水 ({transactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setLedgerFilter('earn'); setLedgerPage(1); }}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    ledgerFilter === 'earn'
                      ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  收入
                </button>
                <button
                  type="button"
                  onClick={() => { setLedgerFilter('redeem'); setLedgerPage(1); }}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    ledgerFilter === 'redeem'
                      ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                  }`}
                >
                  支出
                </button>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="搜索流水说明..."
                  value={ledgerSearch}
                  onChange={(e) => { setLedgerSearch(e.target.value); setLedgerPage(1); }}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-[#5c67f2]"
                />
              </div>
            </div>

            {/* Paginated Ledger List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 min-h-[220px]">
              {pageItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500">
                  {ledgerSearch ? '未搜索到匹配的流水记录' : '暂无积分变动流水记录'}
                </div>
              ) : (
                pageItems.map((tx) => {
                  const isEarn = tx.type === 'earn' || tx.type === 'bonus';
                  const dateStr = new Date(tx.timestamp).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/50 dark:hover:bg-slate-800/30 px-2 rounded-xl transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isEarn
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isEarn ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {tx.description}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 font-mono">
                            {dateStr}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`font-bold font-mono text-sm shrink-0 ${
                          isEarn
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {isEarn ? `+${tx.amount}` : `-${Math.abs(tx.amount)}`}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <div>
                  第 <span className="font-bold text-slate-700 dark:text-slate-300">{currentPage}</span> / {totalPages} 页 (共 {filteredList.length} 条)
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs font-semibold"
                  >
                    上一页
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage >= totalPages}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer text-xs font-semibold"
                  >
                    下一页
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* MODAL 1: Use Card Confirmation & Reflection Note */}
      {cardToUse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="dashboard-card max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center">
                  <PartyPopper className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  使用专属卡牌
                </h3>
              </div>
              <button
                onClick={() => setCardToUse(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Card Preview in Modal */}
            <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shadow-2xs shrink-0">
                {getRewardIcon(cardToUse.card.icon, 'w-6 h-6')}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {cardToUse.card.title}
                  </span>
                  {cardToUse.count > 1 && (
                    <span className="px-1.5 py-0.2 rounded-md bg-[#eeedfd] dark:bg-indigo-950 text-[#5c67f2] dark:text-indigo-300 font-bold text-[10px]">
                      余 {cardToUse.count} 张
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 line-clamp-1 mt-0.5">
                  {cardToUse.card.description}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                记录犒赏心得 / 纪念此刻 (可选)
              </label>
              <textarea
                rows={3}
                placeholder="例如：今天完成了一周目标，享用了最爱的咖啡，整个人元气满满！"
                value={useNoteInput}
                onChange={(e) => setUseNoteInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-[#5c67f2]/20 focus:border-[#5c67f2]"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCardToUse(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                稍后再用
              </button>
              <button
                type="button"
                onClick={handleConfirmUseCard}
                className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold cursor-pointer active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>确认使用</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Add / Edit Custom Reward Card Modal */}
      {isAddModalOpen && (
        <ModalShell
          icon={Sparkles}
          title={editingReward ? '编辑心愿卡牌与规则' : '定制专属心愿卡牌'}
          subtitle="设置卡牌等级、兑换成本与限购时效"
          onClose={() => setIsAddModalOpen(false)}
        >
          <form onSubmit={handleSaveReward} className={formClass}>
            <div className={bodyClass}>

              {/* Card Tier Selection */}
              <Field label="选择卡牌等级">
                <CustomSelect
                  value={newTier}
                  onChange={(val) => {
                    const tierKey = val as CardTier;
                    setNewTier(tierKey);
                  }}
                  options={[
                    { value: 'bronze', label: '铜卡 (N) · 基础小确幸', badge: 'N', icon: Sparkles, iconColor: 'text-amber-600' },
                    { value: 'silver', label: '银卡 (R) · 稀有进阶', badge: 'R', icon: Sparkles, iconColor: 'text-slate-500' },
                    { value: 'gold', label: '金卡 (SR) · 史诗高光', badge: 'SR', icon: Sparkles, iconColor: 'text-amber-500' },
                    { value: 'diamond', label: '钻卡 (SSR) · 传说终极', badge: 'SSR', icon: Sparkles, iconColor: 'text-indigo-500' },
                  ]}
                  placeholder="选择卡牌等级"
                />
              </Field>

              {/* Title */}
              <Field label="卡牌心愿名称" required>
                <input
                  type="text"
                  required
                  placeholder="例如：周末精品咖啡、看一场电影、升级降噪耳机"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={inputClass}
                />
              </Field>

              {/* Description */}
              <Field label="心愿详细描述" action={<span className={hintTextClass}>可选</span>}>
                <input
                  type="text"
                  placeholder="简要描述这个犒赏带给你的治愈与快乐"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className={inputClass}
                />
              </Field>

              {/* Icon Selection */}
              <Field label="卡牌图标">
                <CustomSelect
                  value={newIcon}
                  onChange={(val) => setNewIcon(val)}
                  options={[
                    { value: 'Gift', label: '精美礼物 (Gift)', icon: Gift },
                    { value: 'Coffee', label: '精品咖啡 (Coffee)', icon: Coffee },
                    { value: 'BookMarked', label: '好书开卷 (BookMarked)', icon: BookMarked },
                    { value: 'Trees', label: '公园野餐 (Trees)', icon: Trees },
                    { value: 'Mountain', label: '户外高山 (Mountain)', icon: Mountain },
                    { value: 'Film', label: '电影大片 (Film)', icon: Film },
                    { value: 'Utensils', label: '饕餮大餐 (Utensils)', icon: Utensils },
                    { value: 'Plane', label: '海岛度假 (Plane)', icon: Plane },
                    { value: 'Smile', label: '治愈心情 (Smile)', icon: Smile },
                    { value: 'Crown', label: '奢享体验 (Crown)', icon: Crown },
                    { value: 'Zap', label: '能量犒劳 (Zap)', icon: Zap },
                    { value: 'Award', label: '成就犒赏 (Award)', icon: Award },
                  ]}
                  placeholder="选择卡牌图标"
                />
              </Field>

              {/* Cover Image Selection (Upload & URL only - preset images removed) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2 min-h-[18px]">
                  <label className={labelClass}>
                    卡牌封面背景图
                    <span className="ml-1 text-slate-400 font-normal">(可选)</span>
                  </label>
                  {newCoverImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewCoverImage('');
                        setNewCustomCoverInput('');
                      }}
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>清除封面</span>
                    </button>
                  )}
                </div>

                {/* Active Cover Preview */}
                {newCoverImage && (
                  <div className="mb-2.5 relative rounded-[12px] overflow-hidden h-28 border border-slate-200 dark:border-slate-700 group">
                    <img
                      src={newCoverImage}
                      alt="Card Cover Preview"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-between p-3 opacity-90">
                      <span className="text-white text-[12px] font-bold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>卡牌封面效果预览</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNewCoverImage('');
                          setNewCustomCoverInput('');
                        }}
                        className="h-7 px-2.5 rounded-[7px] bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        移除
                      </button>
                    </div>
                  </div>
                )}

                {/* File Upload / Custom URL */}
                <div className="rounded-[12px] border border-dashed border-slate-200 dark:border-slate-700 bg-[#fbfbfd] dark:bg-slate-800/30 px-2.5 py-2.5 flex items-center gap-2">
                  <label className={`${softBtnClass} shrink-0 border-transparent bg-white dark:bg-slate-800`}>
                    <Upload className="w-3.5 h-3.5 text-[#5c67f2]" />
                    <span>上传本地图片</span>
                    <input type="file" accept="image/*" onChange={handleCoverFileUpload} className="hidden" />
                  </label>

                  <input
                    type="url"
                    placeholder="或粘贴网络图片 URL"
                    value={newCustomCoverInput}
                    onChange={(e) => setNewCustomCoverInput(e.target.value)}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[12.5px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-colors focus:border-[#5c67f2]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCustomCoverInput.trim()) setNewCoverImage(newCustomCoverInput.trim());
                    }}
                    className="h-8 px-3.5 rounded-[8px] bg-[#5c67f2] hover:bg-[#4c56e0] text-white text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
                  >
                    应用
                  </button>
                </div>
              </div>

              {/* Cost in points */}
              <Field label="兑换所需能量积分">
                <input
                  type="number"
                  min="1"
                  max="100000"
                  step="any"
                  value={newCost}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      setNewCost('');
                    } else {
                      const num = parseInt(val, 10);
                      setNewCost(isNaN(num) ? '' : num);
                      if (!isNaN(num) && num > 0) {
                        setNewTier(inferTierByCost(num));
                      }
                    }
                  }}
                  onBlur={() => {
                    if (newCost === '' || Number(newCost) < 1) {
                      setNewCost(60);
                      setNewTier(inferTierByCost(60));
                    }
                  }}
                  className={monoInputClass}
                />
              </Field>

              {/* Feature 1: 自律防放纵限购机制 (Purchase Limit) */}
              <div className={`${sectionBoxClass} space-y-2.5`}>
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#5c67f2]" />
                    <span>自律限购机制 (防报复性放纵)</span>
                  </label>
                  <span className={`${badgeClass} bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400`}>
                    健康守护
                  </span>
                </div>

                <p className={hintTextClass}>
                  比如想吃甜点或大餐，不能攒很多积分频繁兑换。设置周期限购，克制暴饮暴食。
                </p>

                <CustomSelect
                  value={newLimitType}
                  onChange={(val) => setNewLimitType(val as PurchaseLimitType)}
                  options={[
                    { value: 'none', label: '不限购 (自由兑换)', description: '无任何购买限制' },
                    { value: 'daily', label: '每日限购 (控制每日频率)', description: '每天至多兑换指定次数' },
                    { value: 'weekly', label: '每周限购 (控制每周频率)', description: '每周至多兑换指定次数' },
                    { value: 'monthly', label: '每月限购 (控制每月频率)', description: '每月至多兑换指定次数' },
                    { value: 'holding', label: '背包上限 (用完才可再兑)', description: '限制背包持有张数' },
                  ]}
                  placeholder="选择限购类型"
                />

                {newLimitType !== 'none' && (
                  <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-800/60 px-3 py-2 rounded-[10px] border border-slate-200 dark:border-slate-700">
                    <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
                      {newLimitType === 'daily'
                        ? '每日限购次数'
                        : newLimitType === 'weekly'
                        ? '每周限购次数'
                        : newLimitType === 'monthly'
                        ? '每月限购次数'
                        : '背包最大持有未使用张数'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="50"
                        step="any"
                        value={newLimitCount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewLimitCount(val === '' ? '' : parseInt(val, 10));
                        }}
                        onBlur={() => {
                          if (newLimitCount === '' || Number(newLimitCount) < 1) {
                            setNewLimitCount(1);
                          }
                        }}
                        className="w-14 h-7 px-2 text-center rounded-[7px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-mono font-bold text-[12px] outline-none focus:border-[#5c67f2]"
                      />
                      <span className="text-slate-400 text-[11px]">
                        {newLimitType === 'holding' ? '张' : '次'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Feature 2: 兑换后有效期限 (Validity Days) */}
              <div className={`${sectionBoxClass} space-y-2.5`}>
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Hourglass className="w-4 h-4 text-[#5c67f2]" />
                    <span>兑换后有效天数</span>
                  </label>
                  <span className={`${badgeClass} bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400`}>
                    时效机制
                  </span>
                </div>

                <p className={hintTextClass}>
                  设定有效天数促使自己在有效期内及时去现实享受奖赏，拒绝无限囤积。
                </p>

                <CustomSelect
                  value={
                    typeof newValidityDays === 'number' && [0, 1, 3, 7, 14, 30].includes(newValidityDays)
                      ? String(newValidityDays)
                      : 'custom'
                  }
                  onChange={(val) => {
                    if (val === 'custom') {
                      if (newValidityDays === 0 || newValidityDays === '') setNewValidityDays(10);
                    } else {
                      setNewValidityDays(Number(val));
                    }
                  }}
                  options={[
                    { value: '0', label: '永久有效 (0 天)', description: '无到期失效限制' },
                    { value: '1', label: '1 天 (今日有效)', description: '适合即时体验与当天犒赏' },
                    { value: '3', label: '3 天 (尝鲜期)', description: '适合短期体验' },
                    { value: '7', label: '7 天 (1 周内有效)', description: '适合一周内兑现' },
                    { value: '14', label: '14 天 (2 周内有效)', description: '适合半月内兑现' },
                    { value: '30', label: '30 天 (1 个月内有效)', description: '适合一个月内兑现' },
                    { value: 'custom', label: '自定义有效天数...', description: '手动输入具体有效天数' },
                  ]}
                  placeholder="选择有效期限"
                />

                {/* Custom days input if non-standard */}
                {(newValidityDays === '' || ![0, 1, 3, 7, 14, 30].includes(newValidityDays)) && (
                  <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-800/60 px-3 py-2 rounded-[10px] border border-slate-200 dark:border-slate-700">
                    <span className="text-[12px] font-medium text-slate-600 dark:text-slate-300">
                      自定义有效天数
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="365"
                        step="any"
                        value={newValidityDays}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewValidityDays(val === '' ? '' : parseInt(val, 10));
                        }}
                        onBlur={() => {
                          if (newValidityDays === '' || Number(newValidityDays) < 1) {
                            setNewValidityDays(10);
                          }
                        }}
                        className="w-14 h-7 px-2 text-center rounded-[7px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-mono font-bold text-[12px] outline-none focus:border-[#5c67f2]"
                      />
                      <span className="text-slate-400 text-[11px]">天</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={footerClass}>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className={ghostBtnClass}
              >
                取消
              </button>
              <button type="submit" className={primaryBtnClass}>
                {editingReward ? '保存修改' : '确认铸造卡牌'}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

    </div>
  );
};
