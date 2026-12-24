import dotenv from 'dotenv';
dotenv.config({ quiet: true } as any);

import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import pg from 'pg';
import {
  hashPassword,
  verifyPassword,
  DEFAULT_ADMIN_HASH,
  createSessionToken,
  verifySessionToken,
} from './src/services/cryptoUtils';

// ==========================================
// PostgreSQL 连接池配置
// ==========================================
const DATABASE_URL = process.env.DATABASE_URL || '';

if (!DATABASE_URL) {
  console.error('[HabitFlow] 缺少环境变量 DATABASE_URL，请在 .env 中配置 PostgreSQL 连接地址。');
  process.exit(1);
}

// int8 (BIGINT) 在 node-postgres 中默认返回字符串，这里统一转成 Number
pg.types.setTypeParser(20, (val: string) => Number(val));

function buildPoolConfig(rawUrl: string): pg.PoolConfig {
  let connectionString = rawUrl;
  let ssl: false | { rejectUnauthorized: boolean } = false;

  try {
    const u = new URL(rawUrl);
    const sslMode = (u.searchParams.get('sslmode') || '').toLowerCase();

    if (sslMode === 'disable') {
      ssl = false;
    } else if (sslMode) {
      // 托管数据库普遍使用自签证书：require/prefer 放宽证书校验，verify-* 才严格校验
      ssl = { rejectUnauthorized: sslMode === 'verify-full' || sslMode === 'verify-ca' };
    }

    // 移除 sslmode，避免 pg 将其按 verify-full 处理而拒绝自签证书（同时消除告警）
    u.searchParams.delete('sslmode');
    u.searchParams.delete('uselibpqcompat');
    connectionString = u.toString();
  } catch {
    // 非法 URL 时原样交给 pg 报错
  }

  return {
    connectionString,
    ssl,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
  };
}

const pool = new pg.Pool(buildPoolConfig(DATABASE_URL));

pool.on('error', (err) => {
  console.error('[HabitFlow] PostgreSQL 空闲连接异常:', err.message);
});

type Db = pg.Pool | pg.PoolClient;

async function q(text: string, params: any[] = [], db: Db = pool): Promise<pg.QueryResult<any>> {
  return db.query(text, params);
}

async function q1(text: string, params: any[] = [], db: Db = pool): Promise<any | null> {
  const r = await db.query(text, params);
  return r.rows[0] || null;
}

async function initDatabase(): Promise<void> {
  const schemaPath = path.join(process.cwd(), 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  await pool.query(schemaSql);
  console.log('[HabitFlow] PostgreSQL 表结构检查/初始化完成');
}

// ==========================================
// user_meta 与数据版本
// 说明：数据库为远程实例，单次往返约 0.5s，因此写操作统一合并为「单条 SQL 语句」
// ==========================================
async function getMeta(key: string): Promise<string | null> {
  try {
    const row = await q1('SELECT value FROM user_meta WHERE key = $1', [key]);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

async function upsertMeta(key: string, value: string, db: Db = pool, updatedAt: number = Date.now()): Promise<void> {
  await q(
    `INSERT INTO user_meta (key, value, updated_at) VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
    [key, value, updatedAt],
    db
  );
}

/**
 * 在一条 SQL 语句内执行若干数据修改 CTE，同时更新 last_data_version 版本戳
 * ctes 中参数占位符从 $1 开始，版本号与时间戳参数会自动追加在其后
 */
async function execWithVersion(ctes: string[], params: any[], db: Db = pool): Promise<string> {
  const newVer = String(Date.now());
  const verParamIndex = params.length + 1;
  const timeParamIndex = params.length + 2;
  const sql = `WITH ${ctes.join(',\n')},
    __ver AS (
      INSERT INTO user_meta (key, value, updated_at) VALUES ('last_data_version', $${verParamIndex}, $${timeParamIndex})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    )
    SELECT 1 AS ok`;
  await q(sql, [...params, newVer, Date.now()], db);
  return newVer;
}

function upsertSql(table: string, columns: string[], updateColumns: string[], conflictColumn: string = 'id', suffix = ''): string {
  const placeholders = columns.map((_, i) => `$${i + 1}`);
  const updates = updateColumns.map((c) => `${c} = EXCLUDED.${c}`).join(', ');
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')}) ON CONFLICT (${conflictColumn}) DO UPDATE SET ${updates}${suffix}`;
}

async function upsertRowAndBump(
  table: string,
  columns: string[],
  values: any[],
  updateColumns: string[],
  conflictColumn: string = 'id'
): Promise<string> {
  return execWithVersion([`__w AS (${upsertSql(table, columns, updateColumns, conflictColumn)})`], values);
}

// ==========================================
// 密码哈希（内存缓存，写操作时同步失效）
// ==========================================
let passwordCache: { password: string; updatedAt: number; fetchedAt: number } | null = null;
const PASSWORD_CACHE_TTL = 60 * 1000;

function setPasswordCache(password: string, updatedAt: number) {
  passwordCache = { password, updatedAt, fetchedAt: Date.now() };
}

async function getStoredPasswordData(): Promise<{ password: string; updatedAt: number }> {
  if (passwordCache && Date.now() - passwordCache.fetchedAt < PASSWORD_CACHE_TTL) {
    return { password: passwordCache.password, updatedAt: passwordCache.updatedAt };
  }
  try {
    const row = await q1("SELECT value, updated_at FROM user_meta WHERE key = 'app_password'");
    if (row?.value) {
      const updatedAt = Number(row.updated_at) || 0;
      setPasswordCache(row.value, updatedAt);
      return { password: row.value, updatedAt };
    }
    await q(
      `INSERT INTO user_meta (key, value, updated_at) VALUES ('app_password', $1, 0) ON CONFLICT (key) DO NOTHING`,
      [DEFAULT_ADMIN_HASH]
    );
  } catch (err: any) {
    console.warn('[HabitFlow] 读取密码哈希失败:', err?.message || err);
  }
  return { password: DEFAULT_ADMIN_HASH, updatedAt: 0 };
}

// ==========================================
// 批量 UPSERT 工具（用于同步接口）
// ==========================================
async function bulkUpsert(
  db: Db,
  table: string,
  columns: string[],
  rows: any[][],
  conflictColumn: string,
  updateColumns: string[]
): Promise<void> {
  if (!rows.length) return;
  const CHUNK_SIZE = 100;
  const updates = updateColumns.map((col) => `${col} = EXCLUDED.${col}`).join(', ');
  const conflictAction = updates ? `DO UPDATE SET ${updates}` : 'DO NOTHING';

  for (let offset = 0; offset < rows.length; offset += CHUNK_SIZE) {
    const chunk = rows.slice(offset, offset + CHUNK_SIZE);
    const values: any[] = [];
    const tuples: string[] = [];
    for (const row of chunk) {
      const placeholders = row.map((_, i) => `$${values.length + i + 1}`);
      values.push(...row);
      tuples.push(`(${placeholders.join(', ')})`);
    }
    await db.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${tuples.join(', ')} ON CONFLICT (${conflictColumn}) ${conflictAction}`,
      values
    );
  }
}

const INTEGER_COLUMNS = new Set([
  'interval_active_days', 'interval_rest_days', 'target_count', 'reward_points', 'current_streak', 'best_streak',
  'archived', 'cultivated', 'sort_order', 'bg_position_x', 'bg_position_y', 'duration_days', 'daily_points',
  'completed_days', 'count', 'points_earned', 'cost', 'redeem_count', 'limit_count', 'validity_days', 'is_preset',
  'enabled', 'skip_on_leave', 'skip_on_rest', 'sound_enabled', 'amount',
]);
const BIGINT_COLUMNS = new Set(['timestamp', 'obtained_at', 'used_at', 'expires_at']);

function columnPgType(col: string): string {
  if (BIGINT_COLUMNS.has(col)) return 'bigint';
  if (INTEGER_COLUMNS.has(col)) return 'integer';
  return 'text';
}

function addBulkUpsertCte(
  cteName: string,
  table: string,
  columns: string[],
  rows: any[][],
  updateColumns: string[],
  ctes: string[],
  params: any[]
): void {
  if (!rows.length) return;
  const selects: string[] = [];
  columns.forEach((col, idx) => {
    params.push(rows.map((r) => r[idx]));
    selects.push(`$${params.length}::${columnPgType(col)}[]`);
  });
  const updates = updateColumns.map((c) => `${c} = EXCLUDED.${c}`).join(', ');
  ctes.push(`${cteName} AS (
    INSERT INTO ${table} (${columns.join(', ')})
    SELECT * FROM unnest(${selects.join(', ')})
    ON CONFLICT (id) DO UPDATE SET ${updates}
  )`);
}

// ==========================================
// 行 -> 列值映射
// ==========================================
const HABIT_COLUMNS = [
  'id', 'title', 'description', 'category', 'icon', 'urgency', 'frequency', 'weekly_days', 'monthly_days',
  'interval_active_days', 'interval_rest_days', 'target_count', 'unit', 'reward_points', 'current_streak',
  'best_streak', 'color_tone', 'archived', 'start_date', 'cultivated', 'cultivated_at', 'archived_at',
  'sort_order', 'milestones', 'background_image', 'bg_position_x', 'bg_position_y', 'bg_fit', 'created_at',
];

function toBit(v: any): number {
  return v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0;
}

function habitValues(h: any): any[] {
  const weeklyDaysStr = h.weeklyDays ? JSON.stringify(h.weeklyDays) : null;
  const monthlyDaysStr = h.monthlyDays ? JSON.stringify(h.monthlyDays) : null;
  const milestonesStr = h.milestones ? JSON.stringify(h.milestones) : null;
  const startDate = h.startDate || (h.createdAt ? String(h.createdAt).slice(0, 10) : new Date().toISOString().slice(0, 10));
  return [
    String(h.id), h.title || '未命名习惯', h.description || '', h.category || 'wellness', h.icon || 'Sparkles',
    h.urgency || 'medium', h.frequency || 'daily', weeklyDaysStr, monthlyDaysStr,
    h.intervalActiveDays ?? 3, h.intervalRestDays ?? 1, h.targetCount || 1, h.unit || '次',
    h.rewardPoints || 10, h.currentStreak || 0, h.bestStreak || 0, h.colorTone || 'sage',
    toBit(h.archived), startDate, toBit(h.cultivated), h.cultivatedAt || null, h.archivedAt || null,
    h.order ?? 0, milestonesStr, h.backgroundImage || null,
    h.bgPositionX ?? 50, h.bgPositionY ?? 50, h.bgFit || 'cover',
    h.createdAt || new Date().toISOString(),
  ];
}

const CHALLENGE_COLUMNS = [
  'id', 'title', 'description', 'category', 'icon', 'duration_days', 'start_date', 'end_date',
  'target_count', 'unit', 'reward_points', 'daily_points', 'status', 'current_streak', 'completed_days',
  'last_checkin_date', 'created_at', 'archived_at', 'failed_date', 'failed_reason', 'background_image',
  'bg_position_x', 'bg_position_y', 'bg_fit',
];

function challengeValues(c: any): any[] {
  return [
    String(c.id), c.title || '极限挑战', c.description || '', c.category || 'wellness', c.icon || 'Crosshair',
    c.durationDays || 7, c.startDate || new Date().toISOString().slice(0, 10), c.endDate || c.startDate || new Date().toISOString().slice(0, 10),
    c.targetCount || 1, c.unit || '次', c.rewardPoints || 500, c.dailyPoints || 20, c.status || 'in_progress',
    c.currentStreak || 0, c.completedDays || 0, c.lastCheckinDate || null, c.createdAt || new Date().toISOString(),
    c.archivedAt || null, c.failedDate || null, c.failedReason || null, c.backgroundImage || null,
    c.bgPositionX ?? 50, c.bgPositionY ?? 50, c.bgFit || 'cover',
  ];
}

const REWARD_COLUMNS = [
  'id', 'title', 'description', 'cost', 'icon', 'tier', 'redeem_count', 'cover_image', 'limit_type',
  'limit_count', 'validity_days', 'created_at',
];

function rewardValues(r: any): any[] {
  return [
    String(r.id), r.title || '心愿卡牌', r.description || '', r.cost || 60, r.icon || 'Gift', r.tier || 'bronze',
    r.redeemCount || 0, r.coverImage || null, r.limitType || 'none', r.limitCount || 1, r.validityDays || 0,
    r.createdAt || new Date().toISOString(),
  ];
}

const CHECKIN_COLUMNS = ['id', 'habit_id', 'date', 'timestamp', 'count', 'notes', 'mood', 'points_earned'];

function checkinValues(c: any): any[] {
  return [
    String(c.id),
    String(c.habitId || c.habit_id || ''),
    c.date,
    c.timestamp || Date.now(),
    c.count !== undefined ? c.count : 1,
    c.notes !== undefined ? c.notes : null,
    c.mood || null,
    c.pointsEarned ?? c.points_earned ?? 10,
  ];
}

const TX_COLUMNS = [
  'id', 'type', 'amount', 'description', 'timestamp', 'related_habit_id', 'related_reward_id', 'related_challenge_id',
];

function txValues(t: any): any[] {
  return [
    String(t.id), t.type || 'earn', t.amount ?? 0, t.description || '', t.timestamp || Date.now(),
    t.relatedHabitId || t.related_habit_id || null,
    t.relatedRewardId || t.related_reward_id || null,
    t.relatedChallengeId || t.related_challenge_id || null,
  ];
}

const USER_CARD_COLUMNS = [
  'id', 'reward_id', 'title', 'description', 'icon', 'tier', 'cost', 'obtained_at', 'status',
  'used_at', 'use_note', 'cover_image', 'validity_days', 'expires_at',
];

function userCardValues(uc: any): any[] {
  return [
    String(uc.id), uc.rewardId || uc.reward_id, uc.title || '心愿卡牌', uc.description || '', uc.icon || 'Gift',
    uc.tier || 'bronze', uc.cost ?? 0, uc.obtainedAt || uc.obtained_at || Date.now(), uc.status || 'unused',
    uc.usedAt || uc.used_at || null, uc.useNote || uc.use_note || null, uc.coverImage || uc.cover_image || null,
    uc.validityDays ?? uc.validity_days ?? 0, uc.expiresAt || uc.expires_at || null,
  ];
}

const LEAVE_COLUMNS = ['id', 'habit_id', 'date', 'reason', 'tag', 'created_at', 'timestamp'];

function leaveValues(l: any): any[] {
  return [
    String(l.id), l.habitId || l.habit_id, l.date, l.reason || '', l.tag || null,
    l.createdAt || l.created_at || new Date().toISOString(), l.timestamp || Date.now(),
  ];
}

const CATEGORY_COLUMNS = ['id', 'name', 'color', 'is_preset'];

function categoryValues(cat: any): any[] {
  return [String(cat.id), cat.name || '未命名分类', cat.color || 'indigo', cat.isPreset ? 1 : 0];
}

const REMINDER_COLUMNS = [
  'id', 'title', 'time', 'enabled', 'repeat_type', 'repeat_days', 'monthly_days', 'associated_habit_id',
  'associated_habit_title', 'category', 'notes', 'skip_on_leave', 'skip_on_rest', 'sound_enabled',
  'last_triggered_at', 'created_at',
];

function reminderValues(rem: any): any[] {
  return [
    String(rem.id), rem.title || '自律提醒', rem.time || '08:00',
    rem.enabled === false || rem.enabled === 0 ? 0 : 1,
    rem.repeatType || 'daily',
    rem.repeatDays ? JSON.stringify(rem.repeatDays) : null,
    rem.monthlyDays ? JSON.stringify(rem.monthlyDays) : null,
    rem.associatedHabitId || null, rem.associatedHabitTitle || null, rem.category || 'general',
    rem.notes || null, rem.skipOnLeave !== false ? 1 : 0, rem.skipOnRest !== false ? 1 : 0,
    rem.soundEnabled !== false ? 1 : 0, rem.lastTriggeredAt || null,
    rem.createdAt || new Date().toISOString(),
  ];
}

function withoutColumn(columns: string[], skip: string): string[] {
  return columns.filter((c) => c !== skip);
}

// ==========================================
// 行 -> API 返回格式映射（与前端 normalize 逻辑保持兼容）
// ==========================================
function mapCheckin(c: any) {
  return {
    id: c.id,
    habitId: c.habit_id || c.habitId,
    date: c.date,
    timestamp: Number(c.timestamp),
    count: c.count,
    notes: c.notes || undefined,
    mood: c.mood || undefined,
    pointsEarned: Number(c.points_earned ?? c.pointsEarned ?? 10),
  };
}

function mapTransaction(t: any) {
  return {
    id: t.id,
    type: t.type,
    amount: t.amount,
    description: t.description,
    timestamp: Number(t.timestamp),
    relatedHabitId: t.related_habit_id || undefined,
    relatedRewardId: t.related_reward_id || undefined,
    relatedChallengeId: t.related_challenge_id || undefined,
  };
}

function mapChallenge(r: any) {
  return {
    id: r.id,
    title: r.title,
    description: r.description || '',
    category: r.category,
    icon: r.icon,
    durationDays: r.duration_days,
    startDate: r.start_date,
    endDate: r.end_date,
    targetCount: r.target_count,
    unit: r.unit,
    rewardPoints: r.reward_points,
    dailyPoints: r.daily_points,
    status: r.status,
    currentStreak: r.current_streak,
    completedDays: r.completed_days,
    lastCheckinDate: r.last_checkin_date || undefined,
    createdAt: r.created_at,
    archivedAt: r.archived_at || undefined,
    failedDate: r.failed_date || undefined,
    failedReason: r.failed_reason || undefined,
    backgroundImage: r.background_image || undefined,
    bgPositionX: r.bg_position_x !== undefined && r.bg_position_x !== null ? Number(r.bg_position_x) : 50,
    bgPositionY: r.bg_position_y !== undefined && r.bg_position_y !== null ? Number(r.bg_position_y) : 50,
    bgFit: r.bg_fit || 'cover',
  };
}

function mapUserCard(r: any) {
  return {
    id: r.id,
    rewardId: r.reward_id,
    title: r.title,
    description: r.description || '',
    icon: r.icon,
    tier: r.tier,
    cost: r.cost,
    obtainedAt: Number(r.obtained_at),
    status: r.status,
    usedAt: r.used_at ? Number(r.used_at) : undefined,
    useNote: r.use_note || undefined,
    coverImage: r.cover_image || undefined,
    validityDays: r.validity_days || undefined,
    expiresAt: r.expires_at ? Number(r.expires_at) : undefined,
  };
}

function mapLeave(r: any) {
  return {
    id: r.id,
    habitId: r.habit_id,
    date: r.date,
    reason: r.reason,
    tag: r.tag || undefined,
    createdAt: r.created_at,
    timestamp: Number(r.timestamp),
  };
}

function mapCategory(r: any) {
  return { id: r.id, name: r.name, color: r.color, isPreset: Boolean(r.is_preset) };
}

function mapReminder(r: any) {
  let repeatDays: any;
  let monthlyDays: any;
  try {
    repeatDays = r.repeat_days ? (typeof r.repeat_days === 'string' ? JSON.parse(r.repeat_days) : r.repeat_days) : undefined;
  } catch {
    repeatDays = undefined;
  }
  try {
    monthlyDays = r.monthly_days ? (typeof r.monthly_days === 'string' ? JSON.parse(r.monthly_days) : r.monthly_days) : undefined;
  } catch {
    monthlyDays = undefined;
  }
  return {
    id: r.id,
    title: r.title,
    time: r.time,
    enabled: Boolean(r.enabled),
    repeatType: r.repeat_type || 'daily',
    repeatDays,
    monthlyDays,
    associatedHabitId: r.associated_habit_id || undefined,
    associatedHabitTitle: r.associated_habit_title || undefined,
    category: r.category || 'general',
    notes: r.notes || undefined,
    skipOnLeave: r.skip_on_leave !== undefined && r.skip_on_leave !== null ? Boolean(r.skip_on_leave) : true,
    skipOnRest: r.skip_on_rest !== undefined && r.skip_on_rest !== null ? Boolean(r.skip_on_rest) : true,
    soundEnabled: r.sound_enabled !== undefined && r.sound_enabled !== null ? Boolean(r.sound_enabled) : true,
    lastTriggeredAt: r.last_triggered_at || undefined,
    createdAt: r.created_at,
  };
}

// ==========================================
// Express 应用初始化
// ==========================================
const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

// CORS（兼容前端配置独立 workerUrl 跨域访问）
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, If-None-Match, X-Requested-With');
  res.setHeader('Access-Control-Expose-Headers', 'ETag');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

type AsyncHandler = (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<any>;
function asyncRoute(fn: AsyncHandler) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// 本地 R2 存储模拟目录（图片落盘到 .data/r2_storage）
const DATA_DIR = path.join(process.cwd(), '.data');
const R2_STORAGE_DIR = path.join(DATA_DIR, 'r2_storage');

function ensureR2Dir() {
  if (!fs.existsSync(R2_STORAGE_DIR)) {
    fs.mkdirSync(R2_STORAGE_DIR, { recursive: true });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

// ==========================================
// API 鉴权中间件（Session 与密码哈希强绑定）
// ==========================================
app.use('/api', async (req, res, next) => {
  if (req.method === 'OPTIONS') return next();

  const publicPaths = ['/status', '/auth/info', '/auth/login', '/auth/verify', '/auth/logout', '/health'];
  if (publicPaths.includes(req.path) || (req.path.startsWith('/r2/') && req.method === 'GET')) {
    return next();
  }

  try {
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

    const { password: storedPassword, updatedAt } = await getStoredPasswordData();
    const tokenCheck = await verifySessionToken(token, storedPassword, updatedAt);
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
  } catch (err) {
    next(err);
  }
});

// ==========================================
// 服务状态
// ==========================================
app.get(
  '/api/status',
  asyncRoute(async (_req, res) => {
    let dbOk = false;
    try {
      await pool.query('SELECT 1');
      dbOk = true;
    } catch {
      dbOk = false;
    }
    const r2Available = process.env.R2_ENABLED !== 'false';
    res.json({
      success: true,
      d1Available: dbOk,
      dbAvailable: dbOk,
      r2Available,
      database: 'postgresql',
      message: dbOk
        ? `PostgreSQL 数据库已连接并就绪${r2Available ? '，本地图片存储可用' : ''}`
        : 'PostgreSQL 连接异常，请检查 DATABASE_URL 配置',
    });
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ success: true, database: 'postgresql' });
});

// ==========================================
// 本地图片存储（R2 模拟）
// ==========================================
app.post('/api/r2/upload', upload.single('file') as any, (req: any, res: any) => {
  ensureR2Dir();
  const file = req.file;
  const habitId = req.body?.habitId || '';
  const cleanHabitId = habitId ? String(habitId).replace(/[^a-zA-Z0-9_-]/g, '') : 'habit';

  if (file) {
    const ext = path.extname(file.originalname).slice(1).toLowerCase() || 'jpg';
    const fileName = `${cleanHabitId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(R2_STORAGE_DIR, fileName), file.buffer);
    const key = `habits/${fileName}`;
    return res.json({ success: true, key, url: `/api/r2/${key}`, message: '图片已成功存储' });
  }

  if (req.body?.data) {
    const rawData = String(req.body.data).replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');
    const buffer = Buffer.from(rawData, 'base64');
    if (!buffer.length) {
      return res.status(400).json({ success: false, message: '上传数据为空' });
    }
    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ success: false, message: '上传图片大小不能超过 10MB' });
    }
    const ext = String(req.body.filename || 'habit.jpg').split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `${cleanHabitId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(R2_STORAGE_DIR, fileName), buffer);
    const key = `habits/${fileName}`;
    return res.json({ success: true, key, url: `/api/r2/${key}`, message: '图片已成功存储' });
  }

  return res.status(400).json({ success: false, message: '缺少上传文件' });
});

app.get('/api/r2/*', (req, res) => {
  ensureR2Dir();
  const rawKey = (req.params as any)[0] || '';
  const baseName = path.basename(decodeURIComponent(rawKey));
  const filePath = path.join(R2_STORAGE_DIR, baseName);
  if (fs.existsSync(filePath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(filePath);
  }
  return res.status(404).send('Image Not Found');
});

function deleteR2ByKeyOrUrl(raw: string) {
  if (!raw) return;
  let key = String(raw);
  if (key.includes('/api/r2/')) key = key.split('/api/r2/')[1];
  const baseName = path.basename(decodeURIComponent(key));
  if (!baseName) return;
  const filePath = path.join(R2_STORAGE_DIR, baseName);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      console.warn('[HabitFlow] 删除本地图片失败:', err);
    }
  }
}

app.post('/api/r2/delete', (req, res) => {
  ensureR2Dir();
  deleteR2ByKeyOrUrl(req.body?.key || req.body?.url || '');
  return res.json({ success: true, message: '图片已从存储中删除' });
});

app.delete('/api/r2/*', (req, res) => {
  ensureR2Dir();
  const rawKey = decodeURIComponent((req.params as any)[0] || '');
  deleteR2ByKeyOrUrl(rawKey);
  return res.json({ success: true, message: '图片已从存储中删除' });
});

// ==========================================
// 认证路由
// ==========================================
app.get(
  '/api/auth/info',
  asyncRoute(async (_req, res) => {
    const { password: storedPassword } = await getStoredPasswordData();
    const checkAdmin = await verifyPassword('admin', storedPassword);
    const hasCustomPassword = !checkAdmin.valid;
    res.json({ success: true, hasCustomPassword, isDefault: !hasCustomPassword });
  })
);

app.post(
  '/api/auth/login',
  asyncRoute(async (req, res) => {
    const { password, rememberMe } = req.body || {};
    let { password: storedPassword } = await getStoredPasswordData();

    const { valid, needsRehash } = await verifyPassword(String(password ?? ''), storedPassword);
    if (!valid) {
      return res.status(401).json({ success: false, message: '密码错误，请重新输入' });
    }

    // 旧明文密码或迭代次数落后时，登录成功自动平滑升级为 PBKDF2 哈希
    if (needsRehash) {
      try {
        const newHash = await hashPassword(String(password));
        const updatedAt = Date.now();
        await upsertMeta('app_password', newHash, pool, updatedAt);
        setPasswordCache(newHash, updatedAt);
        storedPassword = newHash;
      } catch (err) {
        console.warn('[HabitFlow] 密码哈希升级失败:', err);
      }
    }

    const token = await createSessionToken(storedPassword, Date.now());
    const maxAgeMs = (rememberMe === false ? 1 : 30) * 24 * 60 * 60 * 1000;
    res.cookie('app_auth_session', token, {
      httpOnly: false,
      maxAge: maxAgeMs,
      sameSite: 'lax',
      path: '/',
    });
    return res.json({ success: true, token, message: '登录成功' });
  })
);

function extractSessionToken(req: express.Request): string {
  const cookieHeader = req.headers.cookie || '';
  let token = '';
  if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.replace(/^Bearer\s+/, '').trim();
  } else if (cookieHeader.includes('app_auth_session=')) {
    const match = cookieHeader.match(/(?:^|; )app_auth_session=([^;]*)/);
    if (match) token = decodeURIComponent(match[1]).trim();
  } else if (req.cookies?.app_auth_session) {
    token = String(req.cookies.app_auth_session).trim();
  }
  return token || String(req.body?.sessionToken || '').trim();
}

app.all(
  '/api/auth/verify',
  asyncRoute(async (req, res) => {
    const token = extractSessionToken(req);
    if (!token) {
      return res.json({ authenticated: false, message: '未找到会话凭据' });
    }

    const { password: storedPassword, updatedAt } = await getStoredPasswordData();
    const tokenCheck = await verifySessionToken(token, storedPassword, updatedAt);
    if (!tokenCheck.valid) {
      res.clearCookie('app_auth_session', { path: '/' });
    }
    return res.json({
      authenticated: tokenCheck.valid,
      reason: tokenCheck.reason,
      message: tokenCheck.valid ? '已认证' : '会话已失效（密码已修改或凭证过期）',
    });
  })
);

app.post(
  '/api/auth/set-password',
  asyncRoute(async (req, res) => {
    const { password } = req.body || {};
    if (!password || typeof password !== 'string' || password.trim().length < 3) {
      return res.status(400).json({ success: false, message: '密码格式无效（至少3个字符）' });
    }

    const hashedPassword = await hashPassword(password.trim());
    const now = Date.now();
    await upsertMeta('app_password', hashedPassword, pool, now);
    setPasswordCache(hashedPassword, now);

    const token = await createSessionToken(hashedPassword, now);
    res.cookie('app_auth_session', token, { httpOnly: false, maxAge: 30 * 24 * 60 * 60 * 1000, sameSite: 'lax', path: '/' });
    return res.json({ success: true, token, message: '密码已安全加密保存至 PostgreSQL 数据库，所有历史会话已全部失效' });
  })
);

app.post(
  '/api/auth/change-password',
  asyncRoute(async (req, res) => {
    const { oldPassword, newPassword } = req.body || {};
    if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 3) {
      return res.status(400).json({ success: false, message: '新密码长度至少需要 3 位字符' });
    }

    const { password: storedPassword } = await getStoredPasswordData();
    const trimmedOld = String(oldPassword || '').trim();

    let isOldCorrect = false;
    const checkAdmin = await verifyPassword('admin', storedPassword);
    if (checkAdmin.valid && (trimmedOld === '' || trimmedOld === 'admin')) {
      isOldCorrect = true;
    } else {
      const checkOld = await verifyPassword(trimmedOld, storedPassword);
      isOldCorrect = checkOld.valid;
    }

    if (!isOldCorrect) {
      return res.status(401).json({
        success: false,
        message: '旧密码不正确，默认初始密码为 admin（若数据库未设定新密码可留空或输入 admin）',
      });
    }

    const cleanNewPassword = newPassword.trim();
    const newHashed = await hashPassword(cleanNewPassword);
    const now = Date.now();
    await upsertMeta('app_password', newHashed, pool, now);
    setPasswordCache(newHashed, now);

    const token = await createSessionToken(newHashed, now);
    res.cookie('app_auth_session', token, { httpOnly: false, maxAge: 30 * 24 * 60 * 60 * 1000, sameSite: 'lax', path: '/' });
    return res.json({ success: true, token, message: '密码修改成功，所有历史旧 Cookie 和其他设备会话已全部安全失效' });
  })
);

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('app_auth_session', { path: '/' });
  res.json({ success: true });
});

// ==========================================
// 全量数据拉取：GET /api/data（单条 SQL 一次取回，支持 ETag / 304 协商）
// ==========================================
const DATA_QUERY = `
  SELECT
    (SELECT value FROM user_meta WHERE key = 'last_data_version') AS version,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM habits ORDER BY created_at DESC) t) AS habits,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM checkins ORDER BY timestamp DESC LIMIT $1) t) AS checkins,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM rewards ORDER BY created_at DESC) t) AS rewards,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM point_transactions ORDER BY timestamp DESC LIMIT $2) t) AS transactions,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM challenges ORDER BY created_at DESC) t) AS challenges,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM user_cards ORDER BY obtained_at DESC) t) AS user_cards,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM leaves ORDER BY timestamp DESC LIMIT 500) t) AS leaves,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM categories) t) AS categories,
    (SELECT COALESCE(json_agg(t), '[]'::json) FROM (SELECT * FROM reminders ORDER BY created_at DESC) t) AS reminders,
    (SELECT value FROM user_meta WHERE key = 'user_profile') AS user_profile,
    (SELECT value FROM user_meta WHERE key = 'user_points_summary') AS user_points_summary,
    (SELECT COALESCE(SUM(CASE WHEN type IN ('earn', 'bonus') THEN amount ELSE 0 END), 0) FROM point_transactions) AS sum_earned,
    (SELECT COALESCE(SUM(CASE WHEN type = 'redeem' THEN ABS(amount) ELSE 0 END), 0) FROM point_transactions) AS sum_redeemed
`;

app.get(
  '/api/data',
  asyncRoute(async (req, res) => {
    const isFull = req.query.full === 'true';
    const clientVersion = String(req.headers['if-none-match'] || req.query.version || '');

    const checkinLimit = isFull ? 5000 : 300;
    const txLimit = isFull ? 5000 : 50;

    const row = await q1(DATA_QUERY, [checkinLimit, txLimit]);
    const currentVersion = row?.version ? String(row.version) : '1';

    // 数据未变动且非全量抓取：返回 notModified，客户端复用本地数据
    if (clientVersion && clientVersion === currentVersion && !isFull) {
      res.setHeader('ETag', currentVersion);
      res.setHeader('Cache-Control', 'private, no-cache');
      return res.json({ success: true, notModified: true, version: currentVersion });
    }

    let userProfile: any = null;
    if (row?.user_profile) {
      try {
        userProfile = JSON.parse(row.user_profile);
      } catch {}
    }

    let userPointsSummary: any = null;
    if (row?.user_points_summary) {
      try {
        userPointsSummary = JSON.parse(row.user_points_summary);
      } catch {}
    }

    // 仅当 user_points_summary 不存在时，从流水兜底自愈计算并回写
    if (!userPointsSummary) {
      const earned = Number(row?.sum_earned || 0);
      const redeemed = Number(row?.sum_redeemed || 0);
      if (earned > 0 || redeemed > 0) {
        userPointsSummary = { earned, redeemed, total: earned - redeemed };
        upsertMeta('user_points_summary', JSON.stringify(userPointsSummary)).catch(() => {});
      }
    }

    res.setHeader('ETag', currentVersion);
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.json({
      success: true,
      version: currentVersion,
      isPartial: !isFull,
      habits: row?.habits || [],
      checkins: (row?.checkins || []).map(mapCheckin),
      rewards: row?.rewards || [],
      transactions: (row?.transactions || []).map(mapTransaction),
      leaves: (row?.leaves || []).map(mapLeave),
      challenges: (row?.challenges || []).map(mapChallenge),
      userCards: (row?.user_cards || []).map(mapUserCard),
      categories: (row?.categories || []).map(mapCategory),
      reminders: (row?.reminders || []).map(mapReminder),
      userProfile,
      userPointsSummary: userPointsSummary || undefined,
    });
  })
);

// ==========================================
// 全量同步：POST /api/data/sync | /api/sync/push
// 所有表的数据修改合并进一条 SQL 语句（单个事务、单次网络往返）
// ==========================================
app.post(
  ['/api/data/sync', '/api/sync/push'],
  asyncRoute(async (req, res) => {
    const payload = req.body || {};
    const {
      habits = [],
      checkins = [],
      rewards = [],
      transactions = [],
      leaves = [],
      challenges = [],
      userCards = [],
      categories = [],
      reminders = [],
      userProfile = null,
    } = payload;

    const ctes: string[] = [];
    const params: any[] = [];

    // 1. 习惯（集合式同步：删除已不存在的，其余批量 UPSERT）
    if (Array.isArray(habits)) {
      const habitIds = habits.map((h: any) => String(h?.id || '')).filter(Boolean);
      if (habitIds.length > 0) {
        params.push(habitIds);
        ctes.push(`__del_habits AS (DELETE FROM habits WHERE NOT (id = ANY($${params.length}::text[])))`);
      } else {
        ctes.push(`__del_habits AS (DELETE FROM habits)`);
      }
      const rows = habits.filter((h: any) => h && h.id).map(habitValues);
      addBulkUpsertCte('__ins_habits', 'habits', HABIT_COLUMNS, rows, withoutColumn(HABIT_COLUMNS, 'id'), ctes, params);
    }

    // 2. 极限挑战（非破坏性 UPSERT）
    if (Array.isArray(challenges) && challenges.length) {
      const rows = challenges.filter((c: any) => c && c.id).map(challengeValues);
      addBulkUpsertCte('__ins_challenges', 'challenges', CHALLENGE_COLUMNS, rows, withoutColumn(CHALLENGE_COLUMNS, 'id'), ctes, params);
    }

    // 3. 打卡记录（先清理同日不同 id 的旧记录，再批量 UPSERT）
    if (Array.isArray(checkins) && checkins.length) {
      const validCheckins = checkins.filter((c: any) => c && c.id && c.date && (c.habitId || c.habit_id));
      if (validCheckins.length) {
        const checkinHabitIds = validCheckins.map((c: any) => String(c.habitId || c.habit_id));
        const checkinDates = validCheckins.map((c: any) => String(c.date));
        const checkinIds = validCheckins.map((c: any) => String(c.id));

        params.push(checkinHabitIds, checkinDates, checkinIds);
        const pIds = params.length - 2;
        ctes.push(`__del_checkins AS (
          DELETE FROM checkins c
          USING (SELECT * FROM unnest($${pIds}::text[], $${pIds + 1}::text[]) AS t(hid, dt)) x
          WHERE c.habit_id = x.hid AND c.date = x.dt AND NOT (c.id = ANY($${pIds + 2}::text[]))
        )`);

        const rows = validCheckins.map(checkinValues);
        addBulkUpsertCte(
          '__ins_checkins',
          'checkins',
          CHECKIN_COLUMNS,
          rows,
          CHECKIN_COLUMNS.filter((c) => c !== 'id'),
          ctes,
          params
        );
      }
    }

    // 4. 心愿奖励
    if (Array.isArray(rewards) && rewards.length) {
      const rows = rewards.filter((r: any) => r && r.id).map(rewardValues);
      addBulkUpsertCte('__ins_rewards', 'rewards', REWARD_COLUMNS, rows, withoutColumn(REWARD_COLUMNS, 'id'), ctes, params);
    }

    // 5. 积分流水
    if (Array.isArray(transactions) && transactions.length) {
      const rows = transactions.filter((t: any) => t && t.id).map(txValues);
      addBulkUpsertCte('__ins_tx', 'point_transactions', TX_COLUMNS, rows, withoutColumn(TX_COLUMNS, 'id'), ctes, params);
    }

    // 6. 卡包卡牌
    if (Array.isArray(userCards) && userCards.length) {
      const rows = userCards.filter((uc: any) => uc && uc.id).map(userCardValues);
      addBulkUpsertCte('__ins_cards', 'user_cards', USER_CARD_COLUMNS, rows, withoutColumn(USER_CARD_COLUMNS, 'id'), ctes, params);
    }

    // 7. 请假记录
    if (Array.isArray(leaves) && leaves.length) {
      const rows = leaves.filter((l: any) => l && l.id).map(leaveValues);
      addBulkUpsertCte('__ins_leaves', 'leaves', LEAVE_COLUMNS, rows, withoutColumn(LEAVE_COLUMNS, 'id'), ctes, params);
    }

    // 8. 自定义分类
    if (Array.isArray(categories) && categories.length) {
      const rows = categories.filter((c: any) => c && c.id).map(categoryValues);
      addBulkUpsertCte('__ins_categories', 'categories', CATEGORY_COLUMNS, rows, ['name', 'color', 'is_preset'], ctes, params);
    }

    // 9. 智能提醒
    if (Array.isArray(reminders) && reminders.length) {
      const rows = reminders.filter((r: any) => r && r.id).map(reminderValues);
      addBulkUpsertCte('__ins_reminders', 'reminders', REMINDER_COLUMNS, rows, withoutColumn(REMINDER_COLUMNS, 'id'), ctes, params);
    }

    // 10. 积分账本汇总（user_points_summary）
    const now = Date.now();
    let syncEarned = 0;
    let syncRedeemed = 0;
    let syncTotal = 0;

    const payloadSummary = payload.userPointsSummary;
    if (
      payloadSummary &&
      (Number(payloadSummary.earned || 0) > 0 ||
        Number(payloadSummary.redeemed || 0) > 0 ||
        Number(payloadSummary.total || 0) > 0)
    ) {
      syncEarned = Number(payloadSummary.earned || 0);
      syncRedeemed = Number(payloadSummary.redeemed || 0);
      syncTotal = Number(payloadSummary.total ?? syncEarned - syncRedeemed);
    } else if (Array.isArray(transactions) && transactions.length > 0) {
      for (const t of transactions) {
        if (t.type === 'earn' || t.type === 'bonus') syncEarned += Number(t.amount || 0);
        else syncRedeemed += Math.abs(Number(t.amount || 0));
      }
      syncTotal = syncEarned - syncRedeemed;
    } else {
      // 兜底：全量同步未携带非零流水时，不清零已有余额
      const existRow = await q1("SELECT value FROM user_meta WHERE key = 'user_points_summary'");
      if (existRow?.value) {
        try {
          const ex = JSON.parse(existRow.value);
          syncEarned = Number(ex.earned || 0);
          syncRedeemed = Number(ex.redeemed || 0);
          syncTotal = Number(ex.total ?? syncEarned - syncRedeemed);
        } catch {}
      }
    }

    params.push(JSON.stringify({ earned: syncEarned, redeemed: syncRedeemed, total: syncTotal }), now);
    ctes.push(`__meta_summary AS (
      INSERT INTO user_meta (key, value, updated_at) VALUES ('user_points_summary', $${params.length - 1}, $${params.length})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    )`);

    if (userProfile) {
      params.push(JSON.stringify(userProfile), now);
      ctes.push(`__meta_profile AS (
        INSERT INTO user_meta (key, value, updated_at) VALUES ('user_profile', $${params.length - 1}, $${params.length})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
      )`);
    }

    const version = await execWithVersion(ctes, params);
    return res.json({ success: true, version, message: '全量数据已成功保存至 PostgreSQL' });
  })
);

// ==========================================
// 积分账本
// ==========================================
app.get(
  '/api/points/summary',
  asyncRoute(async (_req, res) => {
    const metaValue = await getMeta('user_points_summary');
    if (metaValue) {
      try {
        const summary = JSON.parse(metaValue);
        if (summary && typeof summary === 'object' && summary.earned !== undefined) {
          const earned = Number(summary.earned || 0);
          const redeemed = Number(summary.redeemed || 0);
          return res.json({
            success: true,
            earned,
            redeemed,
            total: Number(summary.total ?? earned - redeemed),
            source: 'user_meta',
          });
        }
      } catch {}
    }

    // 自愈重算并回写
    const row = await q1(`
      SELECT
        COALESCE(SUM(CASE WHEN type IN ('earn', 'bonus') THEN amount ELSE 0 END), 0) AS earned,
        COALESCE(SUM(CASE WHEN type = 'redeem' THEN ABS(amount) ELSE 0 END), 0) AS redeemed
      FROM point_transactions
    `);
    const earned = Number(row?.earned || 0);
    const redeemed = Number(row?.redeemed || 0);
    const total = earned - redeemed;
    upsertMeta('user_points_summary', JSON.stringify({ earned, redeemed, total })).catch(() => {});
    return res.json({ success: true, earned, redeemed, total, source: 'computed' });
  })
);

app.post(
  '/api/points/summary',
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    let earned = Number(body.earned || 0);
    let redeemed = Number(body.redeemed || 0);
    let total = Number(body.total ?? earned - redeemed);

    if (body.deltaEarned !== undefined || body.deltaRedeemed !== undefined) {
      let cur = { earned: 0, redeemed: 0, total: 0 };
      const metaValue = await getMeta('user_points_summary');
      if (metaValue) {
        try {
          cur = JSON.parse(metaValue);
        } catch {}
      }
      earned = Math.max(0, Number(cur.earned || 0) + Number(body.deltaEarned || 0));
      redeemed = Math.max(0, Number(cur.redeemed || 0) + Number(body.deltaRedeemed || 0));
      total = Math.max(0, earned - redeemed);
    }

    const version = String(Date.now());
    await q(
      `INSERT INTO user_meta (key, value, updated_at) VALUES
         ('user_points_summary', $1, $3),
         ('last_data_version', $2, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [JSON.stringify({ earned, redeemed, total }), version, Date.now()]
    );
    return res.json({ success: true, earned, redeemed, total, version });
  })
);

// ==========================================
// 积分流水
// ==========================================
app.get(
  '/api/transactions',
  asyncRoute(async (req, res) => {
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '20'), 10) || 20));
    const type = String(req.query.type || '');
    const offset = (page - 1) * limit;

    let where = '';
    if (type === 'earn') where = "WHERE type IN ('earn', 'bonus')";
    else if (type === 'redeem') where = "WHERE type = 'redeem'";

    // 分页数据 + 总数一次取回
    const row = await q1(
      `SELECT
         (SELECT COALESCE(json_agg(t), '[]'::json) FROM (
            SELECT * FROM point_transactions ${where} ORDER BY timestamp DESC LIMIT $1 OFFSET $2
          ) t) AS items,
         (SELECT COUNT(*) FROM point_transactions ${where}) AS total`,
      [limit, offset]
    );
    const total = Number(row?.total || 0);

    return res.json({
      success: true,
      data: (row?.items || []).map(mapTransaction),
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  })
);

app.post(
  '/api/transactions',
  asyncRoute(async (req, res) => {
    const tx = req.body || {};
    if (!tx.id || tx.amount === undefined) {
      return res.status(400).json({ success: false, message: '流水数据无效' });
    }
    const version = await upsertRowAndBump(
      'point_transactions',
      TX_COLUMNS,
      txValues(tx),
      withoutColumn(TX_COLUMNS, 'id')
    );
    return res.json({ success: true, version });
  })
);

// ==========================================
// 习惯
// ==========================================
app.get(
  '/api/habits',
  asyncRoute(async (_req, res) => {
    const r = await q('SELECT * FROM habits ORDER BY created_at DESC');
    res.json(r.rows);
  })
);

app.post(
  '/api/habits',
  asyncRoute(async (req, res) => {
    const h = req.body || {};
    if (!h.id || !h.title) {
      return res.status(400).json({ success: false, message: '习惯数据无效' });
    }
    const version = await upsertRowAndBump(
      'habits',
      HABIT_COLUMNS,
      habitValues(h),
      withoutColumn(HABIT_COLUMNS, 'id')
    );
    res.json({ success: true, version, message: '习惯已成功持久化保存至 PostgreSQL' });
  })
);

async function deleteHabitHandler(req: express.Request, res: express.Response) {
  const habitId = String(req.params.id || req.body?.id || '').trim();
  if (!habitId) {
    return res.status(400).json({ success: false, message: '缺少 habit id' });
  }

  const newVer = String(Date.now());
  const sql = `
    WITH d_habit AS (DELETE FROM habits WHERE id = $1 RETURNING background_image),
    d_checkins AS (DELETE FROM checkins WHERE habit_id = $1),
    d_leaves AS (DELETE FROM leaves WHERE habit_id = $1),
    __ver AS (
      INSERT INTO user_meta (key, value, updated_at) VALUES ('last_data_version', $2, $3)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    )
    SELECT background_image FROM d_habit
  `;
  const row = await q1(sql, [habitId, newVer, Date.now()]);

  // 清理本地存储中该习惯的所有图片
  ensureR2Dir();
  if (row?.background_image) {
    deleteR2ByKeyOrUrl(row.background_image);
  }
  try {
    for (const f of fs.readdirSync(R2_STORAGE_DIR)) {
      if (f.startsWith(`${habitId}_`)) {
        try {
          fs.unlinkSync(path.join(R2_STORAGE_DIR, f));
        } catch {}
      }
    }
  } catch {}

  return res.json({ success: true, version: newVer, message: '习惯及关联图片已彻底删除' });
}

app.post('/api/habits/delete', asyncRoute(deleteHabitHandler));
app.delete('/api/habits/:id', asyncRoute(deleteHabitHandler));

// ==========================================
// 打卡记录
// ==========================================
app.get(
  '/api/checkins',
  asyncRoute(async (_req, res) => {
    const r = await q('SELECT * FROM checkins ORDER BY timestamp DESC LIMIT 500');
    res.json(r.rows.map(mapCheckin));
  })
);

app.post(
  '/api/checkins',
  asyncRoute(async (req, res) => {
    const c = req.body || {};
    if (!c.id) {
      return res.status(400).json({ success: false, message: '缺少打卡数据' });
    }

    const habitId = String(c.habitId || c.habit_id || '');
    const count = c.count !== undefined ? c.count : 1;
    const notes = c.notes !== undefined ? c.notes : null;
    const mood = c.mood || null;
    const pointsEarned = c.pointsEarned ?? c.points_earned ?? 10;
    const timestamp = c.timestamp || Date.now();

    // 单条 CTE 语句完成：命中（同 id 或同习惯同日）则更新，否则插入；同时刷新数据版本
    const newVer = String(Date.now());
    const sql = `
      WITH existing AS (
        SELECT id FROM checkins WHERE id = $1 OR (habit_id = $2 AND date = $3) LIMIT 1
      ),
      upd AS (
        UPDATE checkins
        SET habit_id = $2, date = $3, timestamp = $4, count = $5, notes = $6, mood = $7, points_earned = $8
        WHERE id = (SELECT id FROM existing)
        RETURNING id
      ),
      ins AS (
        INSERT INTO checkins (id, habit_id, date, timestamp, count, notes, mood, points_earned)
        SELECT $1, $2, $3, $4, $5, $6, $7, $8
        WHERE NOT EXISTS (SELECT 1 FROM existing)
        ON CONFLICT (id) DO UPDATE SET
          habit_id = EXCLUDED.habit_id, date = EXCLUDED.date, timestamp = EXCLUDED.timestamp,
          count = EXCLUDED.count, notes = EXCLUDED.notes, mood = EXCLUDED.mood, points_earned = EXCLUDED.points_earned
        RETURNING id
      ),
      __ver AS (
        INSERT INTO user_meta (key, value, updated_at) VALUES ('last_data_version', $9, $10)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
      )
      SELECT 1 AS ok
    `;
    await q(sql, [String(c.id), habitId, c.date, timestamp, count, notes, mood, pointsEarned, newVer, Date.now()]);

    res.json({ success: true, version: newVer, message: '打卡记录已成功持久化保存至 PostgreSQL' });
  })
);

async function deleteCheckinHandler(req: express.Request, res: express.Response) {
  const checkinId = String(req.params.id || req.body?.id || '').trim();
  const habitId = String(req.body?.habitId || req.body?.habit_id || '').trim();
  const date = String(req.body?.date || '').trim();

  if (!checkinId && !(habitId && date)) {
    return res.status(400).json({ success: false, message: '缺少打卡删除参数' });
  }

  const newVer = String(Date.now());
  const sql = `
    WITH d_checkins AS (
      DELETE FROM checkins
      WHERE ($1 <> '' AND id = $1) OR ($2 <> '' AND $3 <> '' AND habit_id = $2 AND date = $3)
    ),
    d_tx AS (
      DELETE FROM point_transactions
      WHERE ($1 <> '' AND (id = $4 OR id = $5))
         OR (
           $2 <> '' AND $3 <> '' AND (related_habit_id = $2 OR related_challenge_id = $2)
           AND (
             id = $4 OR id = $6 OR id = $7 OR id = $8 OR id = $9 OR id LIKE $10
             OR (
               id LIKE $11
               AND (type IN ('earn', 'bonus') OR id LIKE 'tx-checkin-%' OR id LIKE 'tx-challenge-%' OR id LIKE 'tx-streak-%')
             )
           )
         )
    ),
    __ver AS (
      INSERT INTO user_meta (key, value, updated_at) VALUES ('last_data_version', $12, $13)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at
    )
    SELECT 1 AS ok
  `;
  await q(sql, [
    checkinId,
    habitId,
    date,
    `tx-${checkinId}`,
    checkinId,
    `tx-checkin-${date}-${habitId}`,
    `tx-challenge-${date}-${habitId}`,
    `tx-streak-${date}-${habitId}`,
    `tx-streak-pct-${date}-${habitId}`,
    `tx-streak-%-${habitId}`,
    `%${date}%`,
    newVer,
    Date.now(),
  ]);

  return res.json({ success: true, version: newVer, message: '打卡记录已彻底删除' });
}

app.post('/api/checkins/delete', asyncRoute(deleteCheckinHandler));
app.delete('/api/checkins/:id', asyncRoute(deleteCheckinHandler));
app.delete('/api/checkins', asyncRoute(deleteCheckinHandler));

// ==========================================
// 心愿奖励
// ==========================================
app.post(
  '/api/rewards',
  asyncRoute(async (req, res) => {
    const r = req.body || {};
    if (!r.id || !r.title) {
      return res.status(400).json({ success: false, message: '奖励数据无效' });
    }
    const version = await upsertRowAndBump(
      'rewards',
      REWARD_COLUMNS,
      rewardValues(r),
      withoutColumn(REWARD_COLUMNS, 'id')
    );
    res.json({ success: true, version });
  })
);

async function deleteRewardHandler(req: express.Request, res: express.Response) {
  const rewardId = String(req.params.id || req.body?.id || '').trim();
  if (!rewardId) {
    return res.status(400).json({ success: false, message: '缺少 reward id' });
  }
  const version = await execWithVersion([`__d AS (DELETE FROM rewards WHERE id = $1)`], [rewardId]);
  return res.json({ success: true, version, message: '心愿卡牌已彻底删除' });
}

app.post('/api/rewards/delete', asyncRoute(deleteRewardHandler));
app.delete('/api/rewards/:id', asyncRoute(deleteRewardHandler));

// ==========================================
// 卡包卡牌
// ==========================================
app.post(
  '/api/cards',
  asyncRoute(async (req, res) => {
    const c = req.body || {};
    if (!c.id || !c.rewardId) {
      return res.status(400).json({ success: false, message: '卡包数据无效' });
    }
    const version = await upsertRowAndBump(
      'user_cards',
      USER_CARD_COLUMNS,
      userCardValues(c),
      withoutColumn(USER_CARD_COLUMNS, 'id')
    );
    res.json({ success: true, version });
  })
);

async function deleteUserCardHandler(req: express.Request, res: express.Response) {
  const cardId = String(req.params.id || req.body?.id || '').trim();
  if (!cardId) {
    return res.status(400).json({ success: false, message: '缺少 card id' });
  }
  const version = await execWithVersion([`__d AS (DELETE FROM user_cards WHERE id = $1)`], [cardId]);
  return res.json({ success: true, version, message: '卡包卡牌已彻底删除' });
}

app.post('/api/user-cards/delete', asyncRoute(deleteUserCardHandler));
app.delete('/api/user-cards/:id', asyncRoute(deleteUserCardHandler));

// ==========================================
// 分类
// ==========================================
app.get(
  '/api/categories',
  asyncRoute(async (_req, res) => {
    const r = await q('SELECT * FROM categories ORDER BY is_preset DESC, name ASC');
    res.json(r.rows.map(mapCategory));
  })
);

app.post(
  '/api/categories',
  asyncRoute(async (req, res) => {
    const cat = req.body || {};
    if (!cat.id || !cat.name) {
      return res.status(400).json({ success: false, message: '分类数据无效' });
    }
    const version = await upsertRowAndBump(
      'categories',
      CATEGORY_COLUMNS,
      categoryValues(cat),
      ['name', 'color', 'is_preset']
    );
    res.json({ success: true, version, message: '分类已持久化保存至 PostgreSQL' });
  })
);

async function deleteCategoryHandler(req: express.Request, res: express.Response) {
  const categoryId = String(req.params.id || req.body?.id || '').trim();
  if (!categoryId) {
    return res.status(400).json({ success: false, message: '缺少 category id' });
  }
  const version = await execWithVersion([`__d AS (DELETE FROM categories WHERE id = $1)`], [categoryId]);
  return res.json({ success: true, version, message: '分类已彻底删除' });
}

app.post('/api/categories/delete', asyncRoute(deleteCategoryHandler));
app.delete('/api/categories/:id', asyncRoute(deleteCategoryHandler));

// ==========================================
// 极限挑战
// ==========================================
app.get(
  '/api/challenges',
  asyncRoute(async (_req, res) => {
    const r = await q('SELECT * FROM challenges ORDER BY created_at DESC');
    res.json(r.rows.map(mapChallenge));
  })
);

app.post(
  '/api/challenges',
  asyncRoute(async (req, res) => {
    const c = req.body || {};
    if (!c.id || !c.title) {
      return res.status(400).json({ success: false, message: '极限挑战数据无效' });
    }
    const version = await upsertRowAndBump(
      'challenges',
      CHALLENGE_COLUMNS,
      challengeValues(c),
      withoutColumn(CHALLENGE_COLUMNS, 'id')
    );
    res.json({ success: true, version, message: '极限挑战已成功持久化保存至 PostgreSQL' });
  })
);

async function deleteChallengeHandler(req: express.Request, res: express.Response) {
  const challengeId = String(req.params.id || req.body?.id || '').trim();
  if (!challengeId) {
    return res.status(400).json({ success: false, message: '缺少 challenge id' });
  }
  const version = await execWithVersion(
    [
      `__d_ch AS (DELETE FROM challenges WHERE id = $1)`,
      `__d_ck AS (DELETE FROM checkins WHERE habit_id = $1)`,
    ],
    [challengeId]
  );
  return res.json({ success: true, version, message: '极限挑战已彻底删除' });
}

app.post('/api/challenges/delete', asyncRoute(deleteChallengeHandler));
app.delete('/api/challenges/:id', asyncRoute(deleteChallengeHandler));

// ==========================================
// 智能提醒
// ==========================================
app.get(
  '/api/reminders',
  asyncRoute(async (_req, res) => {
    const r = await q('SELECT * FROM reminders ORDER BY created_at DESC');
    res.json(r.rows.map(mapReminder));
  })
);

app.post(
  '/api/reminders',
  asyncRoute(async (req, res) => {
    const rem = req.body || {};
    if (!rem.id || !rem.title) {
      return res.status(400).json({ success: false, message: '提醒数据无效' });
    }
    const version = await upsertRowAndBump(
      'reminders',
      REMINDER_COLUMNS,
      reminderValues(rem),
      withoutColumn(REMINDER_COLUMNS, 'id')
    );
    res.json({ success: true, version, message: '提醒已成功持久化保存至 PostgreSQL' });
  })
);

async function deleteReminderHandler(req: express.Request, res: express.Response) {
  const reminderId = String(req.params.id || req.body?.id || '').trim();
  if (!reminderId) {
    return res.status(400).json({ success: false, message: '缺少 reminder id' });
  }
  const version = await execWithVersion([`__d AS (DELETE FROM reminders WHERE id = $1)`], [reminderId]);
  return res.json({ success: true, version, message: '提醒项已彻底删除' });
}

app.post('/api/reminders/delete', asyncRoute(deleteReminderHandler));
app.delete('/api/reminders/:id', asyncRoute(deleteReminderHandler));

// ==========================================
// 用户资料
// ==========================================
app.post(
  '/api/user/profile',
  asyncRoute(async (req, res) => {
    const profile = req.body || {};
    const version = String(Date.now());
    await q(
      `INSERT INTO user_meta (key, value, updated_at) VALUES
         ('user_profile', $1, $3),
         ('last_data_version', $2, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      [JSON.stringify(profile), version, Date.now()]
    );
    res.json({ success: true, version, message: '个人资料已更新' });
  })
);

app.get(
  '/api/user/profile',
  asyncRoute(async (_req, res) => {
    const metaValue = await getMeta('user_profile');
    let profile: any = null;
    if (metaValue) {
      try {
        profile = JSON.parse(metaValue);
      } catch {}
    }
    res.json({ success: true, profile });
  })
);

// 未匹配的 /api 路由
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, error: 'API route not found' });
});

// 统一错误处理
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[HabitFlow] API error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ success: false, error: err?.message || 'Internal Server Error' });
});

// ==========================================
// 启动：初始化数据库 -> 挂载前端 -> 监听端口
// ==========================================
async function startServer() {
  await initDatabase();

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(process.cwd(), 'dist')));
    app.get('*', (_req, res) => {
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
    console.log(`[HabitFlow] Node.js 后端已启动: http://localhost:${PORT}`);
    console.log('[HabitFlow] 数据存储: PostgreSQL');
  });
}

startServer().catch((err) => {
  console.error('[HabitFlow] 服务启动失败（请检查 DATABASE_URL 与数据库连通性）:', err?.message || err);
  process.exit(1);
});

// 优雅退出
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    try {
      await pool.end();
    } catch {}
    process.exit(0);
  });
}
