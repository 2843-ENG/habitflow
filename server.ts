import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { hashPassword, verifyPassword, DEFAULT_ADMIN_HASH, createSessionToken, verifySessionToken } from './src/services/cryptoUtils';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

// Server-side storage path (for persistent local dev state)
const DATA_DIR = path.join(process.cwd(), '.data');
const PASSWORD_FILE = path.join(DATA_DIR, 'app_password.json');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const R2_STORAGE_DIR = path.join(DATA_DIR, 'r2_storage');

const DEFAULT_PRESET_CATEGORIES = [
  { id: 'wellness', name: '健康运动', color: 'emerald', isPreset: true },
  { id: 'mind', name: '阅读学习', color: 'blue', isPreset: true },
  { id: 'focus', name: '深度专注', color: 'indigo', isPreset: true },
  { id: 'nature', name: '户外漫游', color: 'teal', isPreset: true },
  { id: 'life', name: '日常生活', color: 'amber', isPreset: true },
];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureR2Dir() {
  ensureDataDir();
  if (!fs.existsSync(R2_STORAGE_DIR)) {
    fs.mkdirSync(R2_STORAGE_DIR, { recursive: true });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function getSavedPasswordData(): { password: string; updatedAt: number } {
  try {
    ensureDataDir();
    if (fs.existsSync(PASSWORD_FILE)) {
      const data = JSON.parse(fs.readFileSync(PASSWORD_FILE, 'utf-8'));
      return {
        password: data.password || DEFAULT_ADMIN_HASH,
        updatedAt: Number(data.updatedAt) || 0,
      };
    } else {
      // 默认初始化 admin 密码文件 (PBKDF2 安全加盐哈希)
      savePassword(DEFAULT_ADMIN_HASH, 0);
      return { password: DEFAULT_ADMIN_HASH, updatedAt: 0 };
    }
  } catch (err) {
    console.error('Failed to read saved password file', err);
  }
  return { password: DEFAULT_ADMIN_HASH, updatedAt: 0 };
}

function getSavedPassword(): string {
  return getSavedPasswordData().password;
}

function savePassword(newPassword: string, updatedAt: number = Date.now()) {
  try {
    ensureDataDir();
    fs.writeFileSync(PASSWORD_FILE, JSON.stringify({ password: newPassword, updatedAt }));
  } catch (err) {
    console.error('Failed to save password file', err);
  }
}

function getLocalDB(): any {
  try {
    ensureDataDir();
    if (fs.existsSync(DB_FILE)) {
      const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      // 保证首次启动或分类为空时，自动幂等补全预设分类
      if (!Array.isArray(data.categories) || data.categories.length === 0) {
        data.categories = [...DEFAULT_PRESET_CATEGORIES];
        saveLocalDB(data);
      }
      return data;
    } else {
      // 首次部署：自动注入预设分类标签
      const initialDb = {
        habits: [],
        checkins: [],
        rewards: [],
        transactions: [],
        leaves: [],
        challenges: [],
        userCards: [],
        categories: [...DEFAULT_PRESET_CATEGORIES],
        reminders: [],
        userProfile: null,
      };
      saveLocalDB(initialDb);
      return initialDb;
    }
  } catch (err) {
    console.error('Failed to read local DB file', err);
  }
  return null;
}

function saveLocalDB(data: any) {
  try {
    ensureDataDir();
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Failed to write local DB file', err);
  }
}

// ==========================================
// API Security & Auth Middleware (爬虫防御与鉴权拦截网关)
// ==========================================
app.use('/api', async (req, res, next) => {
  if (req.method === 'OPTIONS') return next();

  // 白名单路由：免鉴权
  const publicPaths = ['/status', '/auth/info', '/auth/login', '/auth/verify'];
  if (publicPaths.includes(req.path) || (req.path.startsWith('/r2/') && req.method === 'GET')) {
    return next();
  }

  const authHeader = req.headers.authorization || '';
  const cookieHeader = req.headers.cookie || '';
  let token = '';

  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.replace(/^Bearer\s+/, '').trim();
  } else if (cookieHeader.includes('app_auth_session=')) {
    const match = cookieHeader.match(/(?:^|; )app_auth_session=([^;]*)/);
    if (match) token = decodeURIComponent(match[1]).trim();
  } else if (req.cookies?.app_auth_session) {
    token = String(req.cookies.app_auth_session).trim();
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED',
      message: '401 未授权访问：请先登录自律流应用以访问数据接口。',
    });
  }

  // 严格安全鉴权：强绑定密码哈希并校验更新时间戳（修改密码后旧 Cookie 彻底失效）
  const { password, updatedAt } = getSavedPasswordData();
  const tokenCheck = await verifySessionToken(token, password, updatedAt);
  if (!tokenCheck.valid) {
    res.clearCookie('app_auth_session', { path: '/' });
    return res.status(401).json({
      success: false,
      code: 'SESSION_EXPIRED',
      reason: tokenCheck.reason,
      message: '401 会话已失效：访问密码已更新或会话过期，请使用新密码重新登录。',
    });
  }

  next();
});

// ==========================================
// API Status Route
// ==========================================
app.get('/api/status', (req, res) => {
  const r2Available = process.env.R2_ENABLED !== 'false';
  res.json({
    success: true,
    d1Available: true,
    r2Available,
    message: '本地开发服务 / Cloudflare D1 与 R2 存储桶接口就绪',
  });
});

// ==========================================
// Cloudflare R2 Storage Simulation Routes
// ==========================================
app.post('/api/r2/upload', upload.single('file') as any, (req: any, res: any) => {
  ensureR2Dir();
  const file = req.file;
  let habitId = req.body?.habitId || '';

  if (!file && req.body?.data) {
    const rawData = req.body.data.replace(/^data:image\/[a-z]+;base64,/, '');
    const buffer = Buffer.from(rawData, 'base64');
    const ext = req.body.filename?.split('.').pop() || 'jpg';
    const cleanHabitId = habitId ? habitId.replace(/[^a-zA-Z0-9_-]/g, '') : 'habit';
    const fileName = `${cleanHabitId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const filePath = path.join(R2_STORAGE_DIR, fileName);
    fs.writeFileSync(filePath, buffer);
    const key = `habits/${fileName}`;
    return res.json({
      success: true,
      key,
      url: `/api/r2/${key}`,
      message: '图片已成功存储到 R2 存储桶',
    });
  }

  if (!file) {
    return res.status(400).json({ success: false, message: '缺少上传文件' });
  }

  const ext = path.extname(file.originalname).slice(1) || 'jpg';
  const cleanHabitId = habitId ? habitId.replace(/[^a-zA-Z0-9_-]/g, '') : 'habit';
  const fileName = `${cleanHabitId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = path.join(R2_STORAGE_DIR, fileName);
  fs.writeFileSync(filePath, file.buffer);

  const key = `habits/${fileName}`;
  return res.json({
    success: true,
    key,
    url: `/api/r2/${key}`,
    message: '图片已成功存储到 R2 存储桶',
  });
});

app.get('/api/r2/*', (req, res) => {
  ensureR2Dir();
  const rawKey = (req.params as any)[0] || '';
  const key = decodeURIComponent(rawKey);
  const baseName = path.basename(key);
  const filePath = path.join(R2_STORAGE_DIR, baseName);

  if (fs.existsSync(filePath)) {
    return res.sendFile(filePath);
  }
  return res.status(404).send('Image Not Found in R2 Storage');
});

app.all(['/api/r2/delete', '/api/r2/*'], (req, res, next) => {
  if (req.method === 'GET' || (req.method === 'POST' && req.path === '/api/r2/upload')) {
    return next();
  }
  ensureR2Dir();
  let raw = req.body?.key || req.body?.url || (req.params as any)[0] || '';
  if (raw.includes('/api/r2/')) {
    raw = raw.split('/api/r2/')[1];
  }
  const baseName = path.basename(decodeURIComponent(raw));
  if (baseName) {
    const filePath = path.join(R2_STORAGE_DIR, baseName);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.warn('Failed to delete file from r2_storage:', err);
      }
    }
  }
  return res.json({ success: true, message: '图片已从 R2 存储桶删除' });
});

// ==========================================
// API Data Routes (Sync & Pull)
// ==========================================
let serverDataVersion = String(Date.now());

app.get('/api/data', (req, res) => {
  const db = getLocalDB();
  if (!db) {
    return res.json({ success: true, empty: true });
  }

  const clientVersion = (req.headers['if-none-match'] as string) || (req.query.version as string) || '';
  const isFull = req.query.full === 'true';

  if (clientVersion && clientVersion === serverDataVersion && !isFull) {
    res.setHeader('ETag', serverDataVersion);
    return res.json({ success: true, notModified: true, version: serverDataVersion });
  }

  let userPointsSummary = db.user_meta?.user_points_summary
    ? (typeof db.user_meta.user_points_summary === 'string' ? JSON.parse(db.user_meta.user_points_summary) : db.user_meta.user_points_summary)
    : db.userPointsSummary;
  if (!userPointsSummary) {
    let e = 0;
    let r = 0;
    for (const t of (db.transactions || [])) {
      if (t.type === 'earn' || t.type === 'bonus') e += Number(t.amount || 0);
      else if (t.type === 'redeem') r += Math.abs(Number(t.amount || 0));
    }
    userPointsSummary = { earned: e, redeemed: r, total: e - r };
    db.userPointsSummary = userPointsSummary;
    db.user_meta = db.user_meta || {};
    db.user_meta.user_points_summary = JSON.stringify(userPointsSummary);
    saveLocalDB(db);
  }

  res.setHeader('ETag', serverDataVersion);
  return res.json({
    success: true,
    version: serverDataVersion,
    isPartial: !isFull,
    habits: db.habits || [],
    checkins: isFull ? (db.checkins || []) : (db.checkins || []).slice(0, 300),
    rewards: db.rewards || [],
    transactions: isFull ? (db.transactions || []) : (db.transactions || []).slice(0, 50),
    leaves: db.leaves || [],
    challenges: db.challenges || [],
    userCards: db.userCards || [],
    categories: db.categories || [],
    reminders: db.reminders || [],
    userProfile: db.userProfile || null,
    userPointsSummary: userPointsSummary || null,
  });
});

app.get('/api/points/summary', (req, res) => {
  const db = getLocalDB() || {};
  let summary = db.user_meta?.user_points_summary
    ? (typeof db.user_meta.user_points_summary === 'string' ? JSON.parse(db.user_meta.user_points_summary) : db.user_meta.user_points_summary)
    : db.userPointsSummary;
  if (!summary) {
    let e = 0;
    let r = 0;
    for (const t of (db.transactions || [])) {
      if (t.type === 'earn' || t.type === 'bonus') e += Number(t.amount || 0);
      else if (t.type === 'redeem') r += Math.abs(Number(t.amount || 0));
    }
    summary = { earned: e, redeemed: r, total: e - r };
    db.userPointsSummary = summary;
    db.user_meta = db.user_meta || {};
    db.user_meta.user_points_summary = JSON.stringify(summary);
    saveLocalDB(db);
  }
  return res.json({
    success: true,
    earned: Number(summary.earned || 0),
    redeemed: Number(summary.redeemed || 0),
    total: Number(summary.total ?? (Number(summary.earned || 0) - Number(summary.redeemed || 0))),
    source: 'user_meta',
  });
});

app.post('/api/points/summary', (req, res) => {
  const body = req.body || {};
  const db = getLocalDB() || {};
  let earned = Number(body.earned || 0);
  let redeemed = Number(body.redeemed || 0);
  let total = Number(body.total ?? (earned - redeemed));

  if (body.deltaEarned !== undefined || body.deltaRedeemed !== undefined) {
    const cur = db.user_meta?.user_points_summary
      ? (typeof db.user_meta.user_points_summary === 'string' ? JSON.parse(db.user_meta.user_points_summary) : db.user_meta.user_points_summary)
      : (db.userPointsSummary || { earned: 0, redeemed: 0, total: 0 });
    earned = Math.max(0, Number(cur.earned || 0) + Number(body.deltaEarned || 0));
    redeemed = Math.max(0, Number(cur.redeemed || 0) + Number(body.deltaRedeemed || 0));
    total = Math.max(0, earned - redeemed);
  }

  const summary = { earned, redeemed, total };
  db.userPointsSummary = summary;
  db.user_meta = db.user_meta || {};
  db.user_meta.user_points_summary = JSON.stringify(summary);
  saveLocalDB(db);
  return res.json({ success: true, earned, redeemed, total });
});

app.get('/api/transactions', (req, res) => {
  const db = getLocalDB() || {};
  const allTx = db.transactions || [];
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10)));
  const type = String(req.query.type || 'all');

  const filtered = allTx.filter((t: any) => {
    if (type === 'earn') return t.type === 'earn' || t.type === 'bonus';
    if (type === 'redeem') return t.type === 'redeem';
    return true;
  });

  const total = filtered.length;
  const offset = (page - 1) * limit;
  const data = filtered.slice(offset, offset + limit);

  return res.json({
    success: true,
    data,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

app.post('/api/transactions', (req, res) => {
  const tx = req.body;
  if (!tx || !tx.id || tx.amount === undefined) {
    return res.status(400).json({ success: false, message: '流水数据无效' });
  }
  const db = getLocalDB() || {};
  if (!db.transactions) db.transactions = [];
  const idx = db.transactions.findIndex((t: any) => t.id === tx.id);
  if (idx >= 0) {
    db.transactions[idx] = { ...db.transactions[idx], ...tx };
  } else {
    db.transactions.unshift(tx);
  }

  saveLocalDB(db);
  serverDataVersion = String(Date.now());
  return res.json({ success: true, version: serverDataVersion });
});

app.post('/api/rewards', (req, res) => {
  const r = req.body;
  if (!r || !r.id || !r.title) {
    return res.status(400).json({ success: false, message: '奖励数据无效' });
  }
  const db = getLocalDB() || {};
  if (!db.rewards) db.rewards = [];
  const idx = db.rewards.findIndex((x: any) => x.id === r.id);
  if (idx >= 0) {
    db.rewards[idx] = { ...db.rewards[idx], ...r };
  } else {
    db.rewards.unshift(r);
  }
  saveLocalDB(db);
  return res.json({ success: true });
});

app.post('/api/cards', (req, res) => {
  const c = req.body;
  if (!c || !c.id || !c.rewardId) {
    return res.status(400).json({ success: false, message: '卡包数据无效' });
  }
  const db = getLocalDB() || {};
  if (!db.userCards) db.userCards = [];
  const idx = db.userCards.findIndex((x: any) => x.id === c.id);
  if (idx >= 0) {
    db.userCards[idx] = { ...db.userCards[idx], ...c };
  } else {
    db.userCards.unshift(c);
  }
  saveLocalDB(db);
  return res.json({ success: true });
});

app.post(['/api/data/sync', '/api/sync/push'], (req, res) => {
  const payload = req.body || {};
  const db = getLocalDB() || {};
  Object.assign(db, payload);
  if (payload.userPointsSummary && (payload.userPointsSummary.earned > 0 || payload.userPointsSummary.redeemed > 0 || payload.userPointsSummary.total > 0)) {
    db.userPointsSummary = payload.userPointsSummary;
  }
  saveLocalDB(db);
  return res.json({ success: true, message: '数据已持久化保存' });
});

// Save / Update Reminder Endpoint (Supports POST /api/reminders)
app.post('/api/reminders', (req, res) => {
  const rem = req.body;
  if (!rem || !rem.id || !rem.title) {
    return res.status(400).json({ success: false, message: '提醒数据无效' });
  }
  const db = getLocalDB() || {};
  db.reminders = db.reminders || [];
  const idx = db.reminders.findIndex((r: any) => r.id === rem.id);
  if (idx >= 0) {
    db.reminders[idx] = rem;
  } else {
    db.reminders.unshift(rem);
  }
  saveLocalDB(db);
  return res.json({ success: true, message: '提醒已成功持久化保存至数据库' });
});

// Delete Reminder Endpoint (Supports both POST /api/reminders/delete and DELETE /api/reminders/:id)
app.all(['/api/reminders/delete', '/api/reminders/:id'], (req, res) => {
  const reminderId = req.params.id || req.body?.id;
  if (!reminderId) {
    return res.status(400).json({ success: false, message: '缺少 reminder id' });
  }
  const db = getLocalDB() || {};
  db.reminders = (db.reminders || []).filter((r: any) => r.id !== reminderId);
  saveLocalDB(db);
  return res.json({ success: true, message: '提醒项已彻底删除' });
});

// Get Reminders Endpoint
app.get('/api/reminders', (req, res) => {
  const db = getLocalDB() || {};
  return res.json(db.reminders || []);
});

// Delete Habit Endpoint (Supports both POST /api/habits/delete and DELETE /api/habits/:id)
app.all(['/api/habits/delete', '/api/habits/:id'], (req, res) => {
  const habitId = req.params.id || req.body?.id;
  if (!habitId) {
    return res.status(400).json({ success: false, message: '缺少 habit id' });
  }
  const db = getLocalDB() || {};

  // Check if habit has R2 background image, delete it together!
  const targetHabit = (db.habits || []).find((h: any) => h.id === habitId);
  ensureR2Dir();
  if (targetHabit?.backgroundImage && targetHabit.backgroundImage.includes('/api/r2/')) {
    const raw = targetHabit.backgroundImage.split('/api/r2/')[1];
    const baseName = path.basename(decodeURIComponent(raw));
    const filePath = path.join(R2_STORAGE_DIR, baseName);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {}
    }
  }
  try {
    const files = fs.readdirSync(R2_STORAGE_DIR);
    for (const f of files) {
      if (f.startsWith(`${habitId}_`)) {
        try {
          fs.unlinkSync(path.join(R2_STORAGE_DIR, f));
        } catch {}
      }
    }
  } catch {}

  db.habits = (db.habits || []).filter((h: any) => h.id !== habitId);
  db.checkins = (db.checkins || []).filter((c: any) => c.habitId !== habitId && c.habit_id !== habitId);
  db.leaves = (db.leaves || []).filter((l: any) => l.habitId !== habitId && l.habit_id !== habitId);
  saveLocalDB(db);
  return res.json({ success: true, message: '习惯及关联的 R2 存储桶图片已彻底删除' });
});

// Delete Reward Endpoint (Supports both POST /api/rewards/delete and DELETE /api/rewards/:id)
app.all(['/api/rewards/delete', '/api/rewards/:id'], (req, res) => {
  const rewardId = req.params.id || req.body?.id;
  if (!rewardId) {
    return res.status(400).json({ success: false, message: '缺少 reward id' });
  }
  const db = getLocalDB() || {};
  db.rewards = (db.rewards || []).filter((r: any) => r.id !== rewardId);
  saveLocalDB(db);
  return res.json({ success: true, message: '心愿卡牌已彻底删除' });
});

// Delete Checkin Endpoint (Supports POST /api/checkins/delete, DELETE /api/checkins/:id, DELETE /api/checkins)
app.all(['/api/checkins/delete', '/api/checkins/:id', '/api/checkins'], (req, res, next) => {
  if (req.method === 'GET' || (req.method === 'POST' && req.path === '/api/checkins')) {
    return next();
  }
  const checkinId = req.params.id || req.body?.id;
  const habitId = req.body?.habitId;
  const date = req.body?.date;

  const db = getLocalDB() || {};
  let deductedPoints = 0;
  const targetCheckin = (db.checkins || []).find((c: any) =>
    (checkinId && c.id === checkinId) ||
    (habitId && date && (c.habitId === habitId || c.habit_id === habitId) && c.date === date)
  );
  if (targetCheckin) {
    deductedPoints = Number(targetCheckin.pointsEarned || targetCheckin.points_earned || 0);
  }

  let txDeducted = 0;
  if (checkinId) {
    db.checkins = (db.checkins || []).filter((c: any) => c.id !== checkinId);
    db.transactions = (db.transactions || []).filter((t: any) => {
      if (t.id === `tx-${checkinId}` || t.id === checkinId) {
        txDeducted += Number(t.amount || 0);
        return false;
      }
      return true;
    });
  }
  if (habitId && date) {
    db.checkins = (db.checkins || []).filter((c: any) => !((c.habitId === habitId || c.habit_id === habitId) && c.date === date));
    db.transactions = (db.transactions || []).filter((t: any) => {
      const isTarget = t.relatedHabitId === habitId || t.relatedChallengeId === habitId || t.related_habit_id === habitId || t.related_challenge_id === habitId;
      if (isTarget) {
        const isExactMatch =
          t.id === `tx-${checkinId}` ||
          t.id === checkinId ||
          t.id === `tx-checkin-${date}-${habitId}` ||
          t.id === `tx-challenge-${date}-${habitId}` ||
          t.id === `tx-streak-${date}-${habitId}` ||
          t.id === `tx-streak-pct-${date}-${habitId}`;
        const isThisDateEarnTx = String(t.id).includes(date) && (t.type === 'earn' || String(t.id).startsWith('tx-checkin-') || String(t.id).startsWith('tx-challenge-'));
        const isThisDateStreakTx = (String(t.id).startsWith('tx-streak-') || String(t.description || '').includes('连续签到') || String(t.description || '').includes('加成')) &&
          (String(t.id).includes(date) || (t.timestamp && new Date(t.timestamp).toISOString().slice(0, 10) === date));

        if (isExactMatch || isThisDateEarnTx || isThisDateStreakTx) {
          txDeducted += Number(t.amount || 0);
          return false;
        }
      }
      return true;
    });
  }

  const finalDeducted = Math.max(deductedPoints, txDeducted);
  if (finalDeducted > 0) {
    const summary = db.user_meta?.user_points_summary
      ? (typeof db.user_meta.user_points_summary === 'string' ? JSON.parse(db.user_meta.user_points_summary) : db.user_meta.user_points_summary)
      : (db.userPointsSummary || { earned: 0, redeemed: 0, total: 0 });
    summary.earned = Math.max(0, Number(summary.earned || 0) - finalDeducted);
    summary.total = Math.max(0, Number(summary.total || 0) - finalDeducted);
    db.userPointsSummary = summary;
    db.user_meta = db.user_meta || {};
    db.user_meta.user_points_summary = JSON.stringify(summary);
  }

  saveLocalDB(db);
  return res.json({ success: true, message: '打卡记录已彻底删除' });
});

// Save / Update Challenge Endpoint
app.post('/api/challenges', (req, res) => {
  const challenge = req.body;
  if (!challenge || !challenge.id || !challenge.title) {
    return res.status(400).json({ success: false, message: '极限挑战数据无效' });
  }
  const db = getLocalDB() || {};
  db.challenges = db.challenges || [];
  const idx = db.challenges.findIndex((c: any) => c.id === challenge.id);
  if (idx >= 0) {
    db.challenges[idx] = challenge;
  } else {
    db.challenges.unshift(challenge);
  }
  saveLocalDB(db);
  return res.json({ success: true, message: '极限挑战已成功持久化保存至数据库' });
});

// Get Challenges Endpoint
app.get('/api/challenges', (req, res) => {
  const db = getLocalDB() || {};
  return res.json(db.challenges || []);
});

// Delete Challenge Endpoint
app.all(['/api/challenges/delete', '/api/challenges/:id'], (req, res) => {
  const challengeId = req.params.id || req.body?.id;
  if (!challengeId) {
    return res.status(400).json({ success: false, message: '缺少 challenge id' });
  }
  const db = getLocalDB() || {};
  db.challenges = (db.challenges || []).filter((c: any) => c.id !== challengeId);
  db.checkins = (db.checkins || []).filter((c: any) => c.habitId !== challengeId);
  saveLocalDB(db);
  return res.json({ success: true, message: '极限挑战已彻底删除' });
});

// Delete UserCard Endpoint
app.all(['/api/user-cards/delete', '/api/user-cards/:id'], (req, res) => {
  const cardId = req.params.id || req.body?.id;
  if (!cardId) {
    return res.status(400).json({ success: false, message: '缺少 card id' });
  }
  const db = getLocalDB() || {};
  db.userCards = (db.userCards || []).filter((c: any) => c.id !== cardId);
  saveLocalDB(db);
  return res.json({ success: true, message: '卡包卡牌已彻底删除' });
});

// Save / Update Habit Endpoint
app.post('/api/habits', (req, res) => {
  const habit = req.body;
  if (!habit || !habit.id || !habit.title) {
    return res.status(400).json({ success: false, message: '习惯数据无效' });
  }
  const db = getLocalDB() || {};
  db.habits = db.habits || [];
  const idx = db.habits.findIndex((h: any) => h.id === habit.id);
  if (idx >= 0) {
    db.habits[idx] = habit;
  } else {
    db.habits.unshift(habit);
  }
  saveLocalDB(db);
  serverDataVersion = String(Date.now());
  return res.json({ success: true, version: serverDataVersion, message: '习惯已成功持久化保存至数据库' });
});

// Get Habits Endpoint
app.get('/api/habits', (req, res) => {
  const db = getLocalDB() || {};
  return res.json(db.habits || []);
});

// Save / Update Category Endpoint
app.post('/api/categories', (req, res) => {
  const category = req.body;
  if (!category || !category.id || !category.name) {
    return res.status(400).json({ success: false, message: '分类数据无效' });
  }
  const db = getLocalDB() || {};
  db.categories = db.categories || [];
  const idx = db.categories.findIndex((c: any) => c.id === category.id);
  if (idx >= 0) {
    db.categories[idx] = category;
  } else {
    db.categories.push(category);
  }
  saveLocalDB(db);
  serverDataVersion = String(Date.now());
  return res.json({ success: true, version: serverDataVersion, message: '分类已成功持久化保存至数据库' });
});

// Get Categories Endpoint
app.get('/api/categories', (req, res) => {
  const db = getLocalDB() || {};
  return res.json(db.categories || []);
});

// Delete Category Endpoint
app.all(['/api/categories/delete', '/api/categories/:id'], (req, res) => {
  const categoryId = req.params.id || req.body?.id;
  if (!categoryId) {
    return res.status(400).json({ success: false, message: '缺少 category id' });
  }
  const db = getLocalDB() || {};
  db.categories = (db.categories || []).filter((c: any) => c.id !== categoryId);
  saveLocalDB(db);
  return res.json({ success: true, message: '分类已彻底删除' });
});

app.get('/api/checkins', (req, res) => {
  const db = getLocalDB() || {};
  return res.json(db.checkins || []);
});

app.post('/api/checkins', (req, res) => {
  const c = req.body;
  if (!c || !c.id) {
    return res.status(400).json({ success: false, message: '缺少打卡数据' });
  }
  const db = getLocalDB() || {};
  if (!db.checkins) db.checkins = [];
  const cHabitId = c.habitId || c.habit_id;
  const existingIdx = db.checkins.findIndex(
    (x: any) => x.id === c.id || ((x.habitId === cHabitId || x.habit_id === cHabitId) && x.date === c.date)
  );
  if (existingIdx >= 0) {
    db.checkins[existingIdx] = {
      ...db.checkins[existingIdx],
      ...c,
      habitId: cHabitId,
      notes: c.notes !== undefined ? c.notes : db.checkins[existingIdx].notes,
      mood: c.mood !== undefined ? c.mood : db.checkins[existingIdx].mood,
    };
  } else {
    db.checkins.unshift(c);
  }
  saveLocalDB(db);
  serverDataVersion = String(Date.now());
  return res.json({ success: true, version: serverDataVersion, message: '打卡及心得记录已成功持久化保存至数据库' });
});

// ==========================================
// API Auth Routes
// ==========================================

// 0. Password Info Endpoint
app.get('/api/auth/info', async (req, res) => {
  const currentPassword = getSavedPassword();
  const checkAdmin = await verifyPassword('admin', currentPassword);
  const hasCustomPassword = !checkAdmin.valid;
  return res.json({ success: true, hasCustomPassword, isDefault: !hasCustomPassword });
});

// 1. Login Endpoint (PBKDF2 校验与平滑升级)
app.post('/api/auth/login', async (req, res) => {
  const { password, rememberMe } = req.body;
  let { password: currentPassword, updatedAt } = getSavedPasswordData();

  const { valid, needsRehash } = await verifyPassword(password, currentPassword);

  if (valid) {
    if (needsRehash) {
      const newHash = await hashPassword(password);
      updatedAt = Date.now();
      savePassword(newHash, updatedAt);
      currentPassword = newHash;
    }

    const now = Date.now();
    const token = await createSessionToken(currentPassword, now);
    const maxAgeDays = rememberMe === false ? 1 : 30;
    const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000;

    res.cookie('app_auth_session', token, {
      httpOnly: false, // allow client-side cookie reading
      maxAge: maxAgeMs,
      sameSite: 'lax',
      path: '/',
    });

    return res.json({ success: true, token, message: '登录成功' });
  } else {
    return res.status(401).json({ success: false, message: '密码错误，请重新输入' });
  }
});

// 2. Verify Session Endpoint (校验签名与密码版本时效，阻断旧 Cookie)
app.post('/api/auth/verify', async (req, res) => {
  let sessionCookie = req.cookies?.app_auth_session || req.body?.sessionToken;
  if (!sessionCookie && req.headers.authorization?.startsWith('Bearer ')) {
    sessionCookie = req.headers.authorization.replace(/^Bearer\s+/, '').trim();
  }
  if (!sessionCookie) {
    return res.json({ authenticated: false, message: '未找到会话凭证' });
  }

  const { password, updatedAt } = getSavedPasswordData();
  const check = await verifySessionToken(sessionCookie, password, updatedAt);
  if (!check.valid) {
    res.clearCookie('app_auth_session', { path: '/' });
    return res.json({
      authenticated: false,
      reason: check.reason,
      message: '会话已失效（密码已修改或凭据过期），请重新登录',
    });
  }
  return res.json({ authenticated: true });
});

// 3. Set New Password Endpoint (PBKDF2 盐值加密，废弃旧 Cookie)
app.post('/api/auth/set-password', async (req, res) => {
  const { password } = req.body;
  if (!password || typeof password !== 'string' || password.length < 3) {
    return res.status(400).json({ success: false, message: '密码格式无效' });
  }
  const clean = password.trim();
  const hashed = await hashPassword(clean);
  const now = Date.now();
  savePassword(hashed, now);

  const token = await createSessionToken(hashed, now);
  res.cookie('app_auth_session', token, {
    httpOnly: false,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    path: '/',
  });
  return res.json({ success: true, token, message: '密码已安全加密保存，所有历史会话已全部失效' });
});

// 3.1 Change Password Endpoint (PBKDF2 校验与加密，签发新 Token 并彻底废弃所有旧 Cookie)
app.post('/api/auth/change-password', async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 3) {
    return res.status(400).json({ success: false, message: '新密码长度至少需 3 位字符' });
  }

  const { password: currentPassword } = getSavedPasswordData();
  const trimmedOld = (oldPassword || '').trim();
  let isOldCorrect = false;

  const checkAdmin = await verifyPassword('admin', currentPassword);
  if (checkAdmin.valid && (trimmedOld === '' || trimmedOld === 'admin')) {
    isOldCorrect = true;
  } else {
    const checkOld = await verifyPassword(trimmedOld, currentPassword);
    isOldCorrect = checkOld.valid;
  }

  if (!isOldCorrect) {
    return res.status(401).json({ success: false, message: '旧密码不正确，默认初始密码为 admin（若未设密码可输入 admin 或留空）' });
  }

  const cleanNew = newPassword.trim();
  const hashed = await hashPassword(cleanNew);
  const now = Date.now();
  savePassword(hashed, now);

  const token = await createSessionToken(hashed, now);
  res.cookie('app_auth_session', token, {
    httpOnly: false,
    maxAge: 30 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    path: '/',
  });

  return res.json({
    success: true,
    token,
    message: '密码修改成功，所有历史旧 Cookie 和其他会话已全部安全失效',
  });
});

// 4. User Profile Endpoints
app.post('/api/user/profile', (req, res) => {
  const profile = req.body;
  const db = getLocalDB() || {};
  db.userProfile = profile;
  db.user_meta = db.user_meta || {};
  db.user_meta.user_profile = JSON.stringify(profile);
  saveLocalDB(db);
  serverDataVersion = String(Date.now());
  return res.json({ success: true, version: serverDataVersion, message: '个人资料已更新' });
});

app.get('/api/user/profile', (req, res) => {
  const db = getLocalDB() || {};
  return res.json({ success: true, profile: db.userProfile || null });
});

// 5. Logout Endpoint
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('app_auth_session', { path: '/' });
  return res.json({ success: true });
});

// Create Vite dev server or serve static assets
async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(process.cwd(), 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
