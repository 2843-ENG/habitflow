// Cloudflare Pages Functions - Catch-all API Route for Cloudflare D1
// Path: /functions/api/[[route]].ts
// Automatically mounted by Cloudflare Pages to handle all /api/* requests

interface Env {
  [key: string]: any;
}

interface Context {
  request: Request;
  env: Env;
  params: { route?: string[] };
}

// Automatically resolve D1 database regardless of binding variable name
function getD1(env: Env): any {
  if (!env) return null;
  if (env.DB && typeof env.DB.prepare === 'function') return env.DB;
  if (env.habits_d1 && typeof env.habits_d1.prepare === 'function') return env.habits_d1;
  if (env.DATABASE && typeof env.DATABASE.prepare === 'function') return env.DATABASE;
  for (const key of Object.keys(env)) {
    if (env[key] && typeof env[key].prepare === 'function') {
      return env[key];
    }
  }
  return null;
}

// Automatically resolve R2 bucket regardless of binding variable name
function getR2(env: Env): any {
  if (!env) return null;
  if (env.R2 && typeof env.R2.put === 'function') return env.R2;
  if (env.BUCKET && typeof env.BUCKET.put === 'function') return env.BUCKET;
  if (env.IMAGES && typeof env.IMAGES.put === 'function') return env.IMAGES;
  if (env.habits_r2 && typeof env.habits_r2.put === 'function') return env.habits_r2;
  if (env.HABIT_IMAGES && typeof env.HABIT_IMAGES.put === 'function') return env.HABIT_IMAGES;
  for (const key of Object.keys(env)) {
    if (env[key] && typeof env[key].put === 'function' && typeof env[key].get === 'function') {
      return env[key];
    }
  }
  return null;
}

// ==========================================
// PBKDF2-HMAC-SHA256 安全加密模块 (Web Crypto API)
// ==========================================
const PBKDF2_ITERATIONS = 100000;
const PBKDF2_KEY_LEN = 32;
const DEFAULT_ADMIN_HASH =
  'pbkdf2:sha256:100000:0102030405060708090a0b0c0d0e0f10:c8c17b1c61732cde577461e36b682deab2dda5cd72797d2517526dfcbc39d6b3';

function bufferToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBuffer(hex: string): Uint8Array {
  const cleanHex = hex.trim();
  const len = cleanHex.length;
  const bytes = new Uint8Array(len / 2);
  for (let i = 0; i < len; i += 2) {
    bytes[i / 2] = parseInt(cleanHex.substring(i, i + 2), 16);
  }
  return bytes;
}

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    PBKDF2_KEY_LEN * 8
  );
  return `pbkdf2:sha256:${PBKDF2_ITERATIONS}:${bufferToHex(salt)}:${bufferToHex(new Uint8Array(derivedBits))}`;
}

async function verifyPassword(inputPassword: string, storedValue: string): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!storedValue || typeof storedValue !== 'string') return { valid: false, needsRehash: false };
  const trimmed = storedValue.trim();
  // 兼容旧纯明文密码
  if (!trimmed.startsWith('pbkdf2:sha256:')) {
    const isMatch = inputPassword === trimmed;
    return { valid: isMatch, needsRehash: isMatch };
  }
  const parts = trimmed.split(':');
  if (parts.length !== 5) return { valid: false, needsRehash: false };
  const iterations = parseInt(parts[2], 10) || PBKDF2_ITERATIONS;
  const salt = hexToBuffer(parts[3]);
  const expectedHash = parts[4].toLowerCase();

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(inputPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    PBKDF2_KEY_LEN * 8
  );
  const derivedHex = bufferToHex(new Uint8Array(derivedBits)).toLowerCase();
  if (derivedHex.length !== expectedHash.length) return { valid: false, needsRehash: false };
  let diff = 0;
  for (let i = 0; i < derivedHex.length; i++) {
    diff |= derivedHex.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  const valid = diff === 0;
  return { valid, needsRehash: valid && iterations < PBKDF2_ITERATIONS };
}

async function signWithPasswordHash(data: string, passwordHash: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(passwordHash),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', keyMaterial, enc.encode(data));
  return bufferToHex(new Uint8Array(signature));
}

async function createSessionToken(passwordHash: string, issuedAt: number = Date.now()): Promise<string> {
  const nonceBytes = new Uint8Array(8);
  crypto.getRandomValues(nonceBytes);
  const nonce = bufferToHex(nonceBytes);
  const payload = `${issuedAt}.${nonce}`;
  const sig = await signWithPasswordHash(payload, passwordHash);
  const compactSig = sig.slice(0, 32);
  return `sess.${issuedAt}.${nonce}.${compactSig}`;
}

async function verifySessionToken(
  token: string | null | undefined,
  currentPasswordHash: string,
  passwordUpdatedAt: number = 0,
  maxAgeMs: number = 30 * 24 * 60 * 60 * 1000
): Promise<{ valid: boolean; reason?: string }> {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'TOKEN_EMPTY' };
  }

  const cleanToken = token.trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 4 || parts[0] !== 'sess') {
    return { valid: false, reason: 'TOKEN_FORMAT_INVALID' };
  }

  const issuedAt = parseInt(parts[1], 10);
  const nonce = parts[2];
  const providedSig = parts[3].toLowerCase();

  if (isNaN(issuedAt) || !nonce || !providedSig) {
    return { valid: false, reason: 'TOKEN_MALFORMED' };
  }

  const now = Date.now();
  if (now - issuedAt > maxAgeMs) {
    return { valid: false, reason: 'TOKEN_EXPIRED' };
  }

  // 密码变更时效阻断：在修改密码前签发的旧 Token 彻底失效
  if (passwordUpdatedAt > 0 && issuedAt < passwordUpdatedAt - 3000) {
    return { valid: false, reason: 'TOKEN_REVOKED_PASSWORD_CHANGED' };
  }

  try {
    const payload = `${issuedAt}.${nonce}`;
    const fullSig = await signWithPasswordHash(payload, currentPasswordHash);
    const expectedSig = fullSig.slice(0, 32).toLowerCase();

    if (expectedSig.length !== providedSig.length) {
      return { valid: false, reason: 'TOKEN_SIGNATURE_MISMATCH' };
    }

    let diff = 0;
    for (let i = 0; i < expectedSig.length; i++) {
      diff |= expectedSig.charCodeAt(i) ^ providedSig.charCodeAt(i);
    }

    if (diff !== 0) {
      return { valid: false, reason: 'TOKEN_SIGNATURE_MISMATCH' };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: 'TOKEN_VERIFICATION_ERROR' };
  }
}

async function getStoredPasswordData(db: any): Promise<{ password: string; updatedAt: number }> {
  let storedPassword = DEFAULT_ADMIN_HASH;
  let updatedAt = 0;
  if (db) {
    await ensureTables(db);
    try {
      const row = await db.prepare("SELECT value, updated_at FROM user_meta WHERE key = 'app_password'").first();
      if (row && row.value) {
        storedPassword = row.value;
        updatedAt = Number(row.updated_at) || 0;
      }
    } catch {}
  }
  return { password: storedPassword, updatedAt };
}

// Auto-initialize D1 tables if they do not exist
async function ensureTables(db: any): Promise<void> {
  const initSql = `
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
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS checkins (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      count INTEGER DEFAULT 1,
      notes TEXT,
      mood TEXT,
      points_earned INTEGER DEFAULT 10
    );
    CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);
    CREATE INDEX IF NOT EXISTS idx_checkins_habit ON checkins(habit_id);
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
    CREATE TABLE IF NOT EXISTS point_transactions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      description TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      related_habit_id TEXT,
      related_reward_id TEXT,
      related_challenge_id TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_tx_timestamp ON point_transactions(timestamp);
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
    CREATE TABLE IF NOT EXISTS user_cards (
      id TEXT PRIMARY KEY,
      reward_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      icon TEXT DEFAULT 'Gift',
      tier TEXT DEFAULT 'bronze',
      cost INTEGER NOT NULL,
      obtained_at INTEGER NOT NULL,
      status TEXT DEFAULT 'unused',
      used_at INTEGER,
      use_note TEXT,
      cover_image TEXT,
      validity_days INTEGER DEFAULT 0,
      expires_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_user_cards_status ON user_cards(status);
    CREATE TABLE IF NOT EXISTS leaves (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      reason TEXT NOT NULL,
      tag TEXT,
      created_at TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_leaves_date ON leaves(date);
    CREATE INDEX IF NOT EXISTS idx_leaves_habit ON leaves(habit_id);
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT DEFAULT 'indigo',
      is_preset INTEGER DEFAULT 0
    );
    INSERT OR IGNORE INTO categories (id, name, color, is_preset) VALUES
      ('wellness', '健康运动', 'emerald', 1),
      ('mind', '阅读学习', 'blue', 1),
      ('focus', '深度专注', 'indigo', 1),
      ('nature', '户外漫游', 'teal', 1),
      ('life', '日常生活', 'amber', 1);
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
    CREATE TABLE IF NOT EXISTS user_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO user_meta (key, value, updated_at) VALUES ('app_password', '${DEFAULT_ADMIN_HASH}', 0);
  `;
  try {
    if (typeof db.exec === 'function') {
      await db.exec(initSql);
    } else {
      const stmts = initSql.split(';').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
      for (const s of stmts) {
        await db.prepare(s).run();
      }
    }

    // Auto-migrate newly added columns if table already existed in user's D1
    const migrations = [
      'ALTER TABLE habits ADD COLUMN start_date TEXT;',
      'ALTER TABLE habits ADD COLUMN urgency TEXT DEFAULT "medium";',
      'ALTER TABLE habits ADD COLUMN weekly_days TEXT;',
      'ALTER TABLE habits ADD COLUMN monthly_days TEXT;',
      'ALTER TABLE habits ADD COLUMN interval_active_days INTEGER DEFAULT 3;',
      'ALTER TABLE habits ADD COLUMN interval_rest_days INTEGER DEFAULT 1;',
      'ALTER TABLE habits ADD COLUMN cultivated INTEGER DEFAULT 0;',
      'ALTER TABLE habits ADD COLUMN cultivated_at TEXT;',
      'ALTER TABLE habits ADD COLUMN archived_at TEXT;',
      'ALTER TABLE habits ADD COLUMN sort_order INTEGER DEFAULT 0;',
      'ALTER TABLE habits ADD COLUMN milestones TEXT;',
      'ALTER TABLE habits ADD COLUMN background_image TEXT;',
      'ALTER TABLE checkins ADD COLUMN mood TEXT;',
      'ALTER TABLE rewards ADD COLUMN tier TEXT DEFAULT "bronze";',
      'ALTER TABLE rewards ADD COLUMN cover_image TEXT;',
      'ALTER TABLE rewards ADD COLUMN limit_type TEXT DEFAULT "none";',
      'ALTER TABLE rewards ADD COLUMN limit_count INTEGER DEFAULT 1;',
      'ALTER TABLE rewards ADD COLUMN validity_days INTEGER DEFAULT 0;',
      'ALTER TABLE point_transactions ADD COLUMN related_challenge_id TEXT;',
      'ALTER TABLE challenges ADD COLUMN background_image TEXT;',
      'ALTER TABLE habits ADD COLUMN bg_position_x INTEGER DEFAULT 50;',
      'ALTER TABLE habits ADD COLUMN bg_position_y INTEGER DEFAULT 50;',
      'ALTER TABLE habits ADD COLUMN bg_fit TEXT DEFAULT "cover";',
      'ALTER TABLE challenges ADD COLUMN bg_position_x INTEGER DEFAULT 50;',
      'ALTER TABLE challenges ADD COLUMN bg_position_y INTEGER DEFAULT 50;',
      'ALTER TABLE challenges ADD COLUMN bg_fit TEXT DEFAULT "cover";',
      'ALTER TABLE reminders ADD COLUMN enabled INTEGER DEFAULT 1;',
      'ALTER TABLE reminders ADD COLUMN repeat_type TEXT DEFAULT "daily";',
      'ALTER TABLE reminders ADD COLUMN repeat_days TEXT;',
      'ALTER TABLE reminders ADD COLUMN monthly_days TEXT;',
      'ALTER TABLE reminders ADD COLUMN associated_habit_id TEXT;',
      'ALTER TABLE reminders ADD COLUMN associated_habit_title TEXT;',
      'ALTER TABLE reminders ADD COLUMN category TEXT DEFAULT "general";',
      'ALTER TABLE reminders ADD COLUMN notes TEXT;',
      'ALTER TABLE reminders ADD COLUMN skip_on_leave INTEGER DEFAULT 1;',
      'ALTER TABLE reminders ADD COLUMN skip_on_rest INTEGER DEFAULT 1;',
      'ALTER TABLE reminders ADD COLUMN sound_enabled INTEGER DEFAULT 1;',
      'ALTER TABLE reminders ADD COLUMN last_triggered_at TEXT;',
      'ALTER TABLE challenges ADD COLUMN last_checkin_date TEXT;',
    ];
    for (const mig of migrations) {
      try {
        await db.prepare(mig).run();
      } catch {}
    }
  } catch (err) {
    console.error('ensureTables error:', err);
  }
}

// 每次对 D1 数据库执行任何增删改数据操作时，立刻更新 last_data_version 版本戳
async function bumpDataVersion(db: any): Promise<string> {
  const newVer = String(Date.now());
  if (!db) return newVer;
  try {
    await db.prepare(`
      INSERT INTO user_meta (key, value, updated_at)
      VALUES ('last_data_version', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
    `).bind(newVer, Date.now()).run();
  } catch (err) {
    console.warn('bumpDataVersion error:', err);
  }
  return newVer;
}

export async function onRequest(context: Context): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/^\/api/, '');
  const method = request.method;

  const origin = request.headers.get('Origin') || '*';
  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': origin === 'null' ? '*' : origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, If-None-Match, X-Requested-With',
    'Access-Control-Allow-Credentials': 'true',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // =========================================================================
  // 安全拦截中间件 (Security Auth Gateway)
  // 除公开服务状态与登录验证接口外，拦截所有未鉴权爬虫与外部非授权请求
  // =========================================================================
  const isPublicRoute =
    pathname === '/status' ||
    pathname === '' ||
    pathname === '/' ||
    pathname === '/auth/info' ||
    pathname === '/auth/login' ||
    pathname === '/auth/verify' ||
    (pathname.startsWith('/r2/') && method === 'GET');

  const db = getD1(env);

  if (!isPublicRoute) {
    const authHeader = request.headers.get('Authorization') || '';
    const cookieHeader = request.headers.get('Cookie') || '';
    let token = '';

    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.replace(/^Bearer\s+/, '').trim();
    } else if (cookieHeader.includes('app_auth_session=')) {
      const match = cookieHeader.match(/(?:^|; )app_auth_session=([^;]*)/);
      if (match) token = decodeURIComponent(match[1]).trim();
    }

    if (!token) {
      return Response.json(
        {
          success: false,
          code: 'UNAUTHORIZED',
          message: '401 未授权访问：请先登录自律流应用以访问数据接口。',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    // 严格安全鉴权：强绑定密码哈希并校验更新时间戳（修改密码后旧 Cookie 彻底失效）
    const { password: storedPassword, updatedAt } = await getStoredPasswordData(db);
    const tokenCheck = await verifySessionToken(token, storedPassword, updatedAt);
    if (!tokenCheck.valid) {
      return Response.json(
        {
          success: false,
          code: 'SESSION_EXPIRED',
          reason: tokenCheck.reason,
          message: '401 会话已失效：访问密码已更新或会话过期，请使用新密码重新登录。',
        },
        {
          status: 401,
          headers: {
            ...corsHeaders,
            'Set-Cookie': 'app_auth_session=; Path=/; Max-Age=0; SameSite=Lax',
          },
        }
      );
    }
  }

  try {
    // 1. Status & D1 / R2 connectivity check
    if (pathname === '/status' || pathname === '' || pathname === '/') {
      const r2 = getR2(env);
      return Response.json(
        {
          success: true,
          d1Available: !!db,
          r2Available: !!r2,
          message: db
            ? `Cloudflare D1 数据库已成功绑定并就绪${r2 ? '，已检测到 Cloudflare R2 存储桶' : ''}`
            : '未检测到 D1 绑定，请检查 Pages Settings -> D1 Bindings',
        },
        { headers: corsHeaders }
      );
    }

    // 1.01 R2 Upload Route: POST /api/r2/upload
    if (pathname === '/r2/upload' && method === 'POST') {
      const r2 = getR2(env);
      if (!r2) {
        return Response.json(
          { success: false, message: '未绑定 Cloudflare R2 存储桶，请在 Pages 项目后台绑定 R2 存储桶' },
          { status: 400, headers: corsHeaders }
        );
      }

      let fileData: ArrayBuffer | null = null;
      let contentType = 'image/jpeg';
      let filename = 'habit.jpg';
      let habitId = '';

      const contentTypeHeader = request.headers.get('content-type') || '';
      if (contentTypeHeader.includes('multipart/form-data')) {
        const formData = await request.formData();
        const file = formData.get('file') as File | null;
        if (!file) {
          return Response.json({ success: false, message: '未接收到有效文件' }, { status: 400, headers: corsHeaders });
        }
        fileData = await file.arrayBuffer();
        contentType = file.type || 'image/jpeg';
        filename = file.name || 'habit.jpg';
        habitId = (formData.get('habitId') as string) || '';
      } else if (contentTypeHeader.includes('application/json')) {
        const body = await request.json() as any;
        habitId = body.habitId || '';
        filename = body.filename || 'habit.jpg';
        contentType = body.contentType || 'image/jpeg';
        if (body.data) {
          const base64Data = body.data.replace(/^data:image\/[a-z]+;base64,/, '');
          const binary = atob(base64Data);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          fileData = bytes.buffer;
        }
      } else {
        fileData = await request.arrayBuffer();
        contentType = contentTypeHeader || 'image/jpeg';
      }

      if (!fileData || fileData.byteLength === 0) {
        return Response.json({ success: false, message: '上传数据为空' }, { status: 400, headers: corsHeaders });
      }

      if (fileData.byteLength > 10 * 1024 * 1024) {
        return Response.json({ success: false, message: '上传图片大小不能超过 10MB' }, { status: 400, headers: corsHeaders });
      }

      const extMatch = filename.match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
      const cleanHabitId = habitId ? habitId.replace(/[^a-zA-Z0-9_-]/g, '') : 'habit';
      const r2Key = `habits/${cleanHabitId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

      await r2.put(r2Key, fileData, {
        httpMetadata: {
          contentType: contentType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
        customMetadata: {
          habitId: habitId || '',
          uploadedAt: new Date().toISOString(),
        },
      });

      const publicBase = env.R2_PUBLIC_URL ? env.R2_PUBLIC_URL.replace(/\/$/, '') : '';
      const url = publicBase ? `${publicBase}/${r2Key}` : `/api/r2/${r2Key}`;

      return Response.json(
        {
          success: true,
          key: r2Key,
          url: url,
          message: '图片已成功存储到 Cloudflare R2 存储桶',
        },
        { headers: corsHeaders }
      );
    }

    // 1.02 R2 Image Retrieval: GET /api/r2/*
    if (pathname.startsWith('/r2/') && method === 'GET') {
      const r2 = getR2(env);
      if (!r2) {
        return new Response('R2 bucket not bound', { status: 404, headers: corsHeaders });
      }
      const rawKey = pathname.replace(/^\/r2\//, '');
      const key = decodeURIComponent(rawKey);

      const object = await r2.get(key);
      if (!object) {
        return new Response('Image Not Found in R2', { status: 404, headers: corsHeaders });
      }

      const headers = new Headers(corsHeaders);
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(object.body, { headers });
    }

    // 1.03 R2 Delete Image: POST /api/r2/delete or DELETE /api/r2/*
    if ((pathname === '/r2/delete' && method === 'POST') || (pathname.startsWith('/r2/') && method === 'DELETE')) {
      const r2 = getR2(env);
      let key = '';
      if (method === 'DELETE') {
        key = decodeURIComponent(pathname.replace(/^\/r2\//, ''));
      } else {
        const body = await request.json().catch(() => ({})) as any;
        const raw = body?.key || body?.url || '';
        if (raw.includes('/api/r2/')) {
          key = decodeURIComponent(raw.split('/api/r2/')[1]);
        } else if (raw.includes('/r2/')) {
          key = decodeURIComponent(raw.split('/r2/')[1]);
        } else {
          key = raw;
        }
      }

      if (r2 && key) {
        try {
          await r2.delete(key);
        } catch (err) {
          console.warn('R2 delete error:', err);
        }
      }
      return Response.json({ success: true, message: '图片已从 R2 存储桶删除' }, { headers: corsHeaders });
    }

    // 1.1 Auth: Password Status Info
    if (pathname === '/auth/info') {
      let storedPassword = DEFAULT_ADMIN_HASH;
      let hasCustomPassword = false;

      if (db) {
        await ensureTables(db);
        const row = await db.prepare("SELECT value FROM user_meta WHERE key = 'app_password'").first();
        if (row && row.value) {
          storedPassword = row.value;
        }
      }

      const checkAdmin = await verifyPassword('admin', storedPassword);
      hasCustomPassword = !checkAdmin.valid;
      return Response.json(
        { success: true, hasCustomPassword, isDefault: !hasCustomPassword },
        { headers: corsHeaders }
      );
    }

    // 2. Auth: Login (PBKDF2 校验与平滑升级)
    if (pathname === '/auth/login' && method === 'POST') {
      const { password, rememberMe } = await request.json() as any;
      let { password: storedPassword, updatedAt } = await getStoredPasswordData(db);

      const { valid, needsRehash } = await verifyPassword(password, storedPassword);

      if (valid) {
        // 如果旧密码是明文存储或迭代次数落后，登录成功时自动平滑升级为 PBKDF2 盐值哈希！
        if (db && needsRehash) {
          try {
            const newHash = await hashPassword(password);
            updatedAt = Date.now();
            await db.prepare(`
              INSERT INTO user_meta (key, value, updated_at)
              VALUES ('app_password', ?, ?)
              ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
            `).bind(newHash, updatedAt).run();
            storedPassword = newHash;
          } catch (upgradeErr) {
            console.warn('Password rehash upgrade error:', upgradeErr);
          }
        }

        const now = Date.now();
        const token = await createSessionToken(storedPassword, now);
        const maxAge = rememberMe === false ? 86400 : 2592000;
        return Response.json(
          { success: true, token, message: '登录成功' },
          {
            headers: {
              ...corsHeaders,
              'Set-Cookie': `app_auth_session=${token}; Path=/; Max-Age=${maxAge}; SameSite=Lax`,
            },
          }
        );
      } else {
        return Response.json(
          { success: false, message: '密码错误，请重新输入' },
          { status: 401, headers: corsHeaders }
        );
      }
    }

    // 3. Auth: Verify (校验签名与密码版本时效，阻断旧 Cookie)
    if (pathname === '/auth/verify') {
      const cookieHeader = request.headers.get('Cookie') || '';
      const authHeader = request.headers.get('Authorization') || '';
      let token = '';
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.replace(/^Bearer\s+/, '').trim();
      } else if (cookieHeader.includes('app_auth_session=')) {
        const match = cookieHeader.match(/(?:^|; )app_auth_session=([^;]*)/);
        if (match) token = decodeURIComponent(match[1]).trim();
      }

      if (!token) {
        return Response.json({ authenticated: false, message: '未找到会话凭据' }, { headers: corsHeaders });
      }

      const { password: storedPassword, updatedAt } = await getStoredPasswordData(db);
      const tokenCheck = await verifySessionToken(token, storedPassword, updatedAt);
      return Response.json(
        {
          authenticated: tokenCheck.valid,
          reason: tokenCheck.reason,
          message: tokenCheck.valid ? '已认证' : '会话已失效（密码已修改或凭证过期）',
        },
        {
          headers: {
            ...corsHeaders,
            ...(!tokenCheck.valid ? { 'Set-Cookie': 'app_auth_session=; Path=/; Max-Age=0; SameSite=Lax' } : {}),
          },
        }
      );
    }

    // 4. Auth: Set Password (PBKDF2 盐值加密持久化，废弃所有旧 Cookie)
    if (pathname === '/auth/set-password' && method === 'POST') {
      const { password } = await request.json() as any;
      if (!password || typeof password !== 'string' || password.length < 3) {
        return Response.json({ success: false, message: '密码格式无效（至少3个字符）' }, { status: 400, headers: corsHeaders });
      }

      const hashedPassword = await hashPassword(password.trim());
      const now = Date.now();
      if (db) {
        await ensureTables(db);
        await db.prepare(`
          INSERT INTO user_meta (key, value, updated_at)
          VALUES ('app_password', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
        `).bind(hashedPassword, now).run();
      }

      const token = await createSessionToken(hashedPassword, now);
      return Response.json(
        { success: true, token, message: '密码已安全加密保存至 D1 数据库，所有历史会话已全部失效' },
        {
          headers: {
            ...corsHeaders,
            'Set-Cookie': `app_auth_session=${token}; Path=/; Max-Age=2592000; SameSite=Lax`,
          },
        }
      );
    }

    // 4.1 Auth: Change Password (PBKDF2 校验旧密码，签发新 Token 并彻底废弃所有旧 Cookie)
    if (pathname === '/auth/change-password' && method === 'POST') {
      const { oldPassword, newPassword } = await request.json() as any;
      if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 3) {
        return Response.json({ success: false, message: '新密码长度至少需要 3 位字符' }, { status: 400, headers: corsHeaders });
      }

      const { password: storedPassword } = await getStoredPasswordData(db);
      const trimmedOld = (oldPassword || '').trim();
      let isOldCorrect = false;

      // 如果当前仍是默认密码，允许旧密码输入 admin 或留空
      const checkAdmin = await verifyPassword('admin', storedPassword);
      if (checkAdmin.valid && (trimmedOld === '' || trimmedOld === 'admin')) {
        isOldCorrect = true;
      } else {
        const checkOld = await verifyPassword(trimmedOld, storedPassword);
        isOldCorrect = checkOld.valid;
      }

      if (!isOldCorrect) {
        return Response.json({ success: false, message: '旧密码不正确，默认初始密码为 admin（若数据库未设定新密码可留空或输入 admin）' }, { status: 401, headers: corsHeaders });
      }

      const cleanNewPassword = newPassword.trim();
      const newHashed = await hashPassword(cleanNewPassword);
      const now = Date.now();
      if (db) {
        await db.prepare(`
          INSERT INTO user_meta (key, value, updated_at)
          VALUES ('app_password', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
        `).bind(newHashed, now).run();
      }

      const token = await createSessionToken(newHashed, now);
      return Response.json(
        {
          success: true,
          token,
          message: '密码修改成功，所有历史旧 Cookie 和其他设备会话已全部安全失效',
        },
        {
          headers: {
            ...corsHeaders,
            'Set-Cookie': `app_auth_session=${token}; Path=/; Max-Age=2592000; SameSite=Lax`,
          },
        }
      );
    }

    // 5. Auth: Logout
    if (pathname === '/auth/logout') {
      return Response.json(
        { success: true },
        {
          headers: {
            ...corsHeaders,
            'Set-Cookie': 'app_auth_session=; Path=/; Max-Age=0; SameSite=Lax',
          },
        }
      );
    }

    // 5.1 Delete Habit: DELETE /api/habits/:id or POST /api/habits/delete
    if ((pathname.startsWith('/habits/') && method === 'DELETE') || (pathname === '/habits/delete' && method === 'POST')) {
      let habitId = '';
      if (method === 'DELETE') {
        habitId = pathname.replace('/habits/', '');
      } else {
        const body = await request.json() as any;
        habitId = body?.id;
      }

      if (habitId && db) {
        const r2 = getR2(env);
        // Query habit background image before deleting from DB
        try {
          const habitRow = await db.prepare('SELECT background_image FROM habits WHERE id = ?').bind(habitId).first();
          const bgImg = habitRow?.background_image as string;
          if (bgImg && r2) {
            let r2Key = '';
            if (bgImg.includes('/api/r2/')) {
              r2Key = decodeURIComponent(bgImg.split('/api/r2/')[1]);
            } else if (bgImg.startsWith('habits/')) {
              r2Key = bgImg;
            }
            if (r2Key) {
              await r2.delete(r2Key).catch(() => {});
            }
          }
        } catch (err) {
          console.warn('R2 deletion query error:', err);
        }

        // Also clean up any objects with prefix habits/${habitId}_ in R2
        if (r2 && typeof r2.list === 'function') {
          try {
            const list = await r2.list({ prefix: `habits/${habitId}_` });
            if (list && list.objects) {
              for (const obj of list.objects) {
                await r2.delete(obj.key).catch(() => {});
              }
            }
          } catch (err) {
            console.warn('R2 list delete error:', err);
          }
        }

        await db.prepare('DELETE FROM habits WHERE id = ?').bind(habitId).run();
        await db.prepare('DELETE FROM checkins WHERE habit_id = ?').bind(habitId).run();
        try {
          await db.prepare('DELETE FROM leaves WHERE habit_id = ?').bind(habitId).run();
        } catch {}
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '习惯及关联的 R2 存储桶图片已彻底删除' }, { headers: corsHeaders });
    }

    // 5.2 Delete Reward: DELETE /api/rewards/:id or POST /api/rewards/delete
    if ((pathname.startsWith('/rewards/') && method === 'DELETE') || (pathname === '/rewards/delete' && method === 'POST')) {
      let rewardId = '';
      if (method === 'DELETE') {
        rewardId = pathname.replace('/rewards/', '');
      } else {
        const body = await request.json() as any;
        rewardId = body?.id;
      }

      if (rewardId && db) {
        await db.prepare('DELETE FROM rewards WHERE id = ?').bind(rewardId).run();
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '心愿卡牌已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.3 Delete Checkin: DELETE /api/checkins/:id or POST /api/checkins/delete or DELETE /api/checkins
    if ((pathname.startsWith('/checkins/') && method === 'DELETE') || (pathname === '/checkins/delete' && method === 'POST') || (pathname === '/checkins' && method === 'DELETE')) {
      let checkinId = '';
      let habitId = '';
      let date = '';
      if (method === 'DELETE' && pathname.startsWith('/checkins/')) {
        checkinId = pathname.replace('/checkins/', '');
      } else {
        const body = await request.json().catch(() => ({})) as any;
        checkinId = body?.id;
        habitId = body?.habitId;
        date = body?.date;
      }

      if (db) {
        // 先查出要删除的打卡对应的积分
        let deductedPoints = 0;
        try {
          let checkinRow: any = null;
          if (checkinId) {
            checkinRow = await db.prepare('SELECT points_earned FROM checkins WHERE id = ?').bind(checkinId).first();
          } else if (habitId && date) {
            checkinRow = await db.prepare('SELECT points_earned FROM checkins WHERE (habit_id = ? OR habit_id = ?) AND date = ?').bind(habitId, habitId, date).first();
          }
          if (checkinRow && checkinRow.points_earned) {
            deductedPoints = Number(checkinRow.points_earned);
          }
        } catch {}

        if (checkinId) {
          await db.prepare('DELETE FROM checkins WHERE id = ?').bind(checkinId).run();
          await db.prepare('DELETE FROM point_transactions WHERE id = ? OR id = ?').bind(`tx-${checkinId}`, checkinId).run();
        }
        if (habitId && date) {
          await db.prepare('DELETE FROM checkins WHERE (habit_id = ? OR habit_id = ?) AND date = ?').bind(habitId, habitId, date).run();
          await db.prepare(`
            DELETE FROM point_transactions 
            WHERE (related_habit_id = ? OR related_challenge_id = ?) 
              AND (
                id = ? 
                OR id = ? 
                OR id = ? 
                OR id = ?
                OR id = ?
                OR id LIKE ?
                OR (
                  id LIKE ? 
                  AND (type = 'earn' OR type = 'bonus' OR id LIKE 'tx-checkin-%' OR id LIKE 'tx-challenge-%' OR id LIKE 'tx-streak-%')
                )
              )
          `).bind(
            habitId,
            habitId,
            `tx-${checkinId}`,
            `tx-checkin-${date}-${habitId}`,
            `tx-challenge-${date}-${habitId}`,
            `tx-streak-${date}-${habitId}`,
            `tx-streak-pct-${date}-${habitId}`,
            `tx-streak-%-${habitId}`,
            `%${date}%`
          ).run();
        }
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '打卡记录已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.4 Delete Challenge: DELETE /api/challenges/:id or POST /api/challenges/delete
    if ((pathname.startsWith('/challenges/') && method === 'DELETE') || (pathname === '/challenges/delete' && method === 'POST')) {
      let challengeId = '';
      if (method === 'DELETE') {
        challengeId = pathname.replace('/challenges/', '');
      } else {
        const body = await request.json().catch(() => ({})) as any;
        challengeId = body?.id;
      }

      if (challengeId && db) {
        try {
          await db.prepare('DELETE FROM challenges WHERE id = ?').bind(challengeId).run();
          await db.prepare('DELETE FROM checkins WHERE habit_id = ?').bind(challengeId).run();
        } catch {}
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '极限挑战已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.5 Delete UserCard: DELETE /api/user-cards/:id or POST /api/user-cards/delete
    if ((pathname.startsWith('/user-cards/') && method === 'DELETE') || (pathname === '/user-cards/delete' && method === 'POST')) {
      let cardId = '';
      if (method === 'DELETE') {
        cardId = pathname.replace('/user-cards/', '');
      } else {
        const body = await request.json().catch(() => ({})) as any;
        cardId = body?.id;
      }

      if (cardId && db) {
        try {
          await db.prepare('DELETE FROM user_cards WHERE id = ?').bind(cardId).run();
        } catch {}
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '卡包卡牌已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.6 Delete Category: DELETE /api/categories/:id or POST /api/categories/delete
    if ((pathname.startsWith('/categories/') && method === 'DELETE') || (pathname === '/categories/delete' && method === 'POST')) {
      let categoryId = '';
      if (method === 'DELETE') {
        categoryId = pathname.replace('/categories/', '');
      } else {
        const body = await request.json().catch(() => ({})) as any;
        categoryId = body?.id;
      }

      if (categoryId && db) {
        try {
          await db.prepare('DELETE FROM categories WHERE id = ?').bind(categoryId).run();
        } catch {}
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '分类已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.6.1 Save / Update Category: POST /api/categories
    if (pathname === '/categories' && method === 'POST') {
      const cat = await request.json().catch(() => ({})) as any;
      if (!cat || !cat.id || !cat.name) {
        return Response.json({ success: false, message: '分类数据无效' }, { status: 400, headers: corsHeaders });
      }

      let version = '';
      if (db) {
        await ensureTables(db);
        try {
          await db.prepare(`
            INSERT INTO categories (id, name, color, is_preset)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, color=excluded.color, is_preset=excluded.is_preset
          `).bind(cat.id, cat.name, cat.color || 'indigo', cat.isPreset ? 1 : 0).run();
          version = await bumpDataVersion(db);
        } catch (catErr) {
          console.warn('POST /categories error:', catErr);
        }
      }
      return Response.json({ success: true, version, message: '分类已持久化保存至 D1 数据库' }, { headers: corsHeaders });
    }

    // 5.6.2 Get Categories: GET /api/categories
    if (pathname === '/categories' && method === 'GET') {
      if (db) {
        try {
          const { results } = await db.prepare('SELECT * FROM categories').all();
          if (Array.isArray(results)) {
            const list = results.map((r: any) => ({
              id: r.id,
              name: r.name,
              color: r.color,
              isPreset: Boolean(r.is_preset),
            }));
            return Response.json(list, { headers: corsHeaders });
          }
        } catch {}
      }
      return Response.json([], { headers: corsHeaders });
    }

    // 5.7 Delete Reminder: DELETE /api/reminders/:id or POST /api/reminders/delete
    if ((pathname.startsWith('/reminders/') && method === 'DELETE') || (pathname === '/reminders/delete' && method === 'POST')) {
      let reminderId = '';
      if (method === 'DELETE') {
        reminderId = pathname.replace('/reminders/', '');
      } else {
        const body = await request.json().catch(() => ({})) as any;
        reminderId = body?.id;
      }

      if (reminderId && db) {
        try {
          await db.prepare('DELETE FROM reminders WHERE id = ?').bind(reminderId).run();
        } catch {}
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '提醒项已从 D1 数据库彻底删除' }, { headers: corsHeaders });
    }

    // 5.8 Save / Update Reminder: POST /api/reminders
    if (pathname === '/reminders' && method === 'POST') {
      const rem = await request.json().catch(() => ({})) as any;
      if (!rem || !rem.id || !rem.title) {
        return Response.json({ success: false, message: '提醒数据无效' }, { status: 400, headers: corsHeaders });
      }

      if (db) {
        await ensureTables(db);
        const repeatDaysStr = rem.repeatDays ? JSON.stringify(rem.repeatDays) : null;
        const monthlyDaysStr = rem.monthlyDays ? JSON.stringify(rem.monthlyDays) : null;
        try {
          await db.prepare(`
            INSERT INTO reminders (id, title, time, enabled, repeat_type, repeat_days, monthly_days, associated_habit_id, associated_habit_title, category, notes, skip_on_leave, skip_on_rest, sound_enabled, last_triggered_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title,
              time=excluded.time,
              enabled=excluded.enabled,
              repeat_type=excluded.repeat_type,
              repeat_days=excluded.repeat_days,
              monthly_days=excluded.monthly_days,
              associated_habit_id=excluded.associated_habit_id,
              associated_habit_title=excluded.associated_habit_title,
              category=excluded.category,
              notes=excluded.notes,
              skip_on_leave=excluded.skip_on_leave,
              skip_on_rest=excluded.skip_on_rest,
              sound_enabled=excluded.sound_enabled,
              last_triggered_at=excluded.last_triggered_at
          `).bind(
            rem.id, rem.title, rem.time, rem.enabled ? 1 : 0,
            rem.repeatType || 'daily', repeatDaysStr, monthlyDaysStr,
            rem.associatedHabitId || null, rem.associatedHabitTitle || null,
            rem.category || 'general', rem.notes || null,
            rem.skipOnLeave !== false ? 1 : 0, rem.skipOnRest !== false ? 1 : 0,
            rem.soundEnabled !== false ? 1 : 0, rem.lastTriggeredAt || null,
            rem.createdAt || new Date().toISOString()
          ).run();
        } catch (err) {
          console.warn('Direct reminder table save error:', err);
        }
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '提醒已成功持久化保存至 D1 数据库' }, { headers: corsHeaders });
    }

    // 5.9 Get Reminders: GET /api/reminders
    if (pathname === '/reminders' && method === 'GET') {
      if (db) {
        try {
          const { results: remResults } = await db.prepare('SELECT * FROM reminders ORDER BY created_at DESC').all();
          if (Array.isArray(remResults) && remResults.length > 0) {
            const list = remResults.map((r: any) => ({
              id: r.id,
              title: r.title,
              time: r.time,
              enabled: Boolean(r.enabled),
              repeatType: r.repeat_type || 'daily',
              repeatDays: r.repeat_days ? (typeof r.repeat_days === 'string' ? JSON.parse(r.repeat_days) : r.repeat_days) : undefined,
              monthlyDays: r.monthly_days ? (typeof r.monthly_days === 'string' ? JSON.parse(r.monthly_days) : r.monthly_days) : undefined,
              associatedHabitId: r.associated_habit_id || undefined,
              associatedHabitTitle: r.associated_habit_title || undefined,
              category: r.category || 'general',
              notes: r.notes || undefined,
              skipOnLeave: r.skip_on_leave !== undefined ? Boolean(r.skip_on_leave) : true,
              skipOnRest: r.skip_on_rest !== undefined ? Boolean(r.skip_on_rest) : true,
              soundEnabled: r.sound_enabled !== undefined ? Boolean(r.sound_enabled) : true,
              lastTriggeredAt: r.last_triggered_at || undefined,
              createdAt: r.created_at,
            }));
            return Response.json(list, { headers: corsHeaders });
          }
        } catch {}
      }
      return Response.json([], { headers: corsHeaders });
    }

    // 5.10 Save / Update Challenge: POST /api/challenges
    if (pathname === '/challenges' && method === 'POST') {
      const c = await request.json().catch(() => ({})) as any;
      if (!c || !c.id || !c.title) {
        return Response.json({ success: false, message: '极限挑战数据无效' }, { status: 400, headers: corsHeaders });
      }

      if (db) {
        await ensureTables(db);
        try {
          await db.prepare(`
            INSERT INTO challenges (id, title, description, category, icon, duration_days, start_date, end_date, target_count, unit, reward_points, daily_points, status, current_streak, completed_days, last_checkin_date, created_at, archived_at, failed_date, failed_reason, background_image, bg_position_x, bg_position_y, bg_fit)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title,
              description=excluded.description,
              category=excluded.category,
              icon=excluded.icon,
              duration_days=excluded.duration_days,
              start_date=excluded.start_date,
              end_date=excluded.end_date,
              target_count=excluded.target_count,
              unit=excluded.unit,
              reward_points=excluded.reward_points,
              daily_points=excluded.daily_points,
              status=excluded.status,
              current_streak=excluded.current_streak,
              completed_days=excluded.completed_days,
              last_checkin_date=excluded.last_checkin_date,
              archived_at=excluded.archived_at,
              failed_date=excluded.failed_date,
              failed_reason=excluded.failed_reason,
              background_image=excluded.background_image,
              bg_position_x=excluded.bg_position_x,
              bg_position_y=excluded.bg_position_y,
              bg_fit=excluded.bg_fit
          `).bind(
            c.id, c.title, c.description || '', c.category || 'wellness', c.icon || 'Crosshair',
            c.durationDays || 7, c.startDate, c.endDate, c.targetCount || 1, c.unit || '次',
            c.rewardPoints || 500, c.dailyPoints || 20, c.status || 'in_progress',
            c.currentStreak || 0, c.completedDays || 0, c.lastCheckinDate || null, c.createdAt || new Date().toISOString(),
            c.archivedAt || null, c.failedDate || null, c.failedReason || null, c.backgroundImage || null,
            c.bgPositionX ?? 50, c.bgPositionY ?? 50, c.bgFit || 'cover'
          ).run();
        } catch (err) {
          console.warn('Direct challenge table save error:', err);
        }
      }

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version, message: '极限挑战已成功持久化保存至 D1 数据库' }, { headers: corsHeaders });
    }

    // 5.11 Get Challenges: GET /api/challenges
    if (pathname === '/challenges' && method === 'GET') {
      if (db) {
        try {
          const { results: chResults } = await db.prepare('SELECT * FROM challenges ORDER BY created_at DESC').all();
          if (Array.isArray(chResults) && chResults.length > 0) {
            const list = chResults.map((r: any) => ({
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
              bgPositionX: r.bg_position_x ?? 50,
              bgPositionY: r.bg_position_y ?? 50,
              bgFit: r.bg_fit || 'cover',
            }));
            return Response.json(list, { headers: corsHeaders });
          }
        } catch {}
      }
      return Response.json([], { headers: corsHeaders });
    }

    // 5.12 O(1) 预聚合余额账本模式: GET /api/points/summary
    if (pathname === '/points/summary' && method === 'GET') {
      if (db) {
        try {
          // 1. 读取预聚合用户积分账本
          const metaRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'user_points_summary'").first();
          let summary: any = null;
          if (metaRow && (metaRow as any).value) {
            try {
              summary = JSON.parse((metaRow as any).value);
            } catch {}
          }

          // 如果预聚合缓存存在（不论是否为0），直接以 user_meta 表中的 user_points_summary 为准返回
          if (summary && typeof summary === 'object' && summary.earned !== undefined) {
            return Response.json({
              success: true,
              earned: Number(summary.earned || 0),
              redeemed: Number(summary.redeemed || 0),
              total: Number(summary.total ?? (Number(summary.earned || 0) - Number(summary.redeemed || 0))),
              source: 'user_meta',
            }, { headers: corsHeaders });
          }

          // 2. 自愈重算：仅当 user_meta 表中完全不存在 user_points_summary 记录时，才从 point_transactions 流水全量求和自愈回写
          const row = await db.prepare(`
            SELECT
              COALESCE(SUM(CASE WHEN type IN ('earn', 'bonus') THEN amount ELSE 0 END), 0) as earned,
              COALESCE(SUM(CASE WHEN type = 'redeem' THEN ABS(amount) ELSE 0 END), 0) as redeemed
            FROM point_transactions
          `).first();
          const earned = Number((row as any)?.earned || 0);
          const redeemed = Number((row as any)?.redeemed || 0);
          const total = earned - redeemed;

          // 固化回写入 user_meta
          try {
            await db.prepare(`
              INSERT INTO user_meta (key, value, updated_at)
              VALUES ('user_points_summary', ?, ?)
              ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
            `).bind(JSON.stringify({ earned, redeemed, total }), Date.now()).run();
          } catch {}

          return Response.json({ success: true, earned, redeemed, total, source: 'computed' }, { headers: corsHeaders });
        } catch {}
      }
      return Response.json({ success: true, earned: 0, redeemed: 0, total: 0 }, { headers: corsHeaders });
    }

    // 5.12.1 实时更新用户积分账本: POST /api/points/summary
    if (pathname === '/points/summary' && method === 'POST') {
      const body = await request.json().catch(() => ({})) as any;
      let version = '';
      if (db) {
        try {
          let earned = Number(body.earned || 0);
          let redeemed = Number(body.redeemed || 0);
          let total = Number(body.total ?? (earned - redeemed));

          if (body.deltaEarned !== undefined || body.deltaRedeemed !== undefined) {
            const metaRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'user_points_summary'").first();
            let cur = { earned: 0, redeemed: 0, total: 0 };
            if (metaRow && (metaRow as any).value) {
              try { cur = JSON.parse((metaRow as any).value); } catch {}
            }
            earned = Math.max(0, Number(cur.earned || 0) + Number(body.deltaEarned || 0));
            redeemed = Math.max(0, Number(cur.redeemed || 0) + Number(body.deltaRedeemed || 0));
            total = Math.max(0, earned - redeemed);
          }

          await db.prepare(`
            INSERT INTO user_meta (key, value, updated_at)
            VALUES ('user_points_summary', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
          `).bind(JSON.stringify({ earned, redeemed, total }), Date.now()).run();

          version = await bumpDataVersion(db);
          return Response.json({ success: true, earned, redeemed, total, version }, { headers: corsHeaders });
        } catch (err: any) {
          console.warn('POST /points/summary error:', err);
        }
      }
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    // 5.13 Paginated Transactions (懒加载分页流水): GET /api/transactions
    if (pathname === '/transactions' && method === 'GET') {
      if (db) {
        try {
          const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10));
          const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10)));
          const type = url.searchParams.get('type') || '';
          const offset = (page - 1) * limit;

          let sql = 'SELECT * FROM point_transactions';
          let countSql = 'SELECT COUNT(*) as total FROM point_transactions';
          const params: any[] = [];
          const countParams: any[] = [];

          if (type === 'earn') {
            sql += " WHERE type IN ('earn', 'bonus')";
            countSql += " WHERE type IN ('earn', 'bonus')";
          } else if (type === 'redeem') {
            sql += " WHERE type = 'redeem'";
            countSql += " WHERE type = 'redeem'";
          }

          sql += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
          params.push(limit, offset);

          const { results: items } = await db.prepare(sql).bind(...params).all();
          const countRow = await db.prepare(countSql).bind(...countParams).first();
          const total = Number((countRow as any)?.total || 0);

          return Response.json({
            success: true,
            data: (items || []).map((t: any) => ({
              id: t.id,
              type: t.type,
              amount: t.amount,
              description: t.description,
              timestamp: t.timestamp,
              relatedHabitId: t.related_habit_id || undefined,
              relatedRewardId: t.related_reward_id || undefined,
              relatedChallengeId: t.related_challenge_id || undefined,
            })),
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          }, { headers: corsHeaders });
        } catch (tErr) {
          console.warn('GET /transactions error:', tErr);
        }
      }
      return Response.json({ success: true, data: [], page: 1, limit: 20, total: 0, totalPages: 0 }, { headers: corsHeaders });
    }

    // 5.14 Atomic Transaction Insert (单条流水写入)
    if (pathname === '/transactions' && method === 'POST') {
      const tx = await request.json().catch(() => ({})) as any;
      if (!tx || !tx.id || tx.amount === undefined) {
        return Response.json({ success: false, message: '流水数据无效' }, { status: 400, headers: corsHeaders });
      }
      let version = '';
      if (db) {
        try {
          await db.prepare(`
            INSERT INTO point_transactions (id, type, amount, description, timestamp, related_habit_id, related_reward_id, related_challenge_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET amount=excluded.amount, description=excluded.description
          `).bind(
            tx.id, tx.type || 'earn', tx.amount, tx.description || '', tx.timestamp || Date.now(),
            tx.relatedHabitId || null, tx.relatedRewardId || null, tx.relatedChallengeId || null
          ).run();

          version = await bumpDataVersion(db);
        } catch (txErr) {
          console.warn('POST /transactions insert error:', txErr);
        }
      }
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    // 5.15 Atomic Reward Save (单条增量写入): POST /api/rewards
    if (pathname === '/rewards' && method === 'POST') {
      const r = await request.json().catch(() => ({})) as any;
      if (!r || !r.id || !r.title) {
        return Response.json({ success: false, message: '奖励数据无效' }, { status: 400, headers: corsHeaders });
      }
      let version = '';
      if (db) {
        try {
          await db.prepare(`
            INSERT INTO rewards (id, title, description, cost, icon, tier, redeem_count, cover_image, limit_type, limit_count, validity_days, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title, description=excluded.description, cost=excluded.cost,
              icon=excluded.icon, tier=excluded.tier, redeem_count=excluded.redeem_count,
              cover_image=excluded.cover_image, limit_type=excluded.limit_type,
              limit_count=excluded.limit_count, validity_days=excluded.validity_days
          `).bind(
            r.id, r.title, r.description || '', r.cost || 60, r.icon || 'Gift', r.tier || 'bronze',
            r.redeemCount || 0, r.coverImage || null, r.limitType || 'none', r.limitCount || 1,
            r.validityDays || 0, r.createdAt || new Date().toISOString()
          ).run();
          version = await bumpDataVersion(db);
        } catch (rErr) {
          console.warn('POST /rewards error:', rErr);
        }
      }
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    // 5.16 Atomic Card Save (单条增量写入): POST /api/cards
    if (pathname === '/cards' && method === 'POST') {
      const c = await request.json().catch(() => ({})) as any;
      if (!c || !c.id || !c.rewardId) {
        return Response.json({ success: false, message: '卡包数据无效' }, { status: 400, headers: corsHeaders });
      }
      let version = '';
      if (db) {
        try {
          await db.prepare(`
            INSERT INTO user_cards (id, reward_id, title, description, icon, tier, cost, obtained_at, status, used_at, use_note, cover_image, validity_days, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status=excluded.status, used_at=excluded.used_at, use_note=excluded.use_note
          `).bind(
            c.id, c.rewardId, c.title, c.description || '', c.icon || 'Gift', c.tier || 'bronze',
            c.cost || 0, c.obtainedAt || Date.now(), c.status || 'unused', c.usedAt || null,
            c.useNote || null, c.coverImage || null, c.validityDays || 0, c.expiresAt || null
          ).run();
          version = await bumpDataVersion(db);
        } catch (cErr) {
          console.warn('POST /cards error:', cErr);
        }
      }
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    // 5.17 User Profile Management: POST /api/user/profile & GET /api/user/profile
    if (pathname === '/user/profile' && method === 'POST') {
      const profile = await request.json().catch(() => ({})) as any;
      let version = '';
      if (db && profile) {
        await ensureTables(db);
        try {
          const now = Date.now();
          await db.prepare(`
            INSERT INTO user_meta (key, value, updated_at)
            VALUES ('user_profile', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
          `).bind(JSON.stringify(profile), now).run();
          version = await bumpDataVersion(db);
        } catch (pErr) {
          console.warn('POST /user/profile error:', pErr);
        }
      }
      return Response.json({ success: true, version, message: '个人资料已更新' }, { headers: corsHeaders });
    }

    if (pathname === '/user/profile' && method === 'GET') {
      let profile = null;
      if (db) {
        try {
          const row = await db.prepare("SELECT value FROM user_meta WHERE key = 'user_profile'").first();
          if (row && (row as any).value) {
            profile = JSON.parse((row as any).value);
          }
        } catch {}
      }
      return Response.json({ success: true, profile }, { headers: corsHeaders });
    }

    // If D1 is not bound, return error with clear instruction
    if (!db) {
      return Response.json(
        {
          success: false,
          error: 'Cloudflare D1 database binding not found. Please bind your D1 database in Cloudflare Pages -> Settings -> Functions -> D1 Database Bindings with variable name "DB".',
          d1Available: false,
        },
        { status: 503, headers: corsHeaders }
      );
    }

    await ensureTables(db);

    // 6. Full/Windowed Data Pull with ETag / Version 304 Negotiation: GET /api/data
    if (pathname === '/data' && method === 'GET') {
      const isFull = url.searchParams.get('full') === 'true';
      const clientVersion = request.headers.get('if-none-match') || url.searchParams.get('version') || '';

      // 1. 快速版本协商：优先只读版本号 (只消耗 1 行 D1 读取额度)
      let currentVersion = '1';
      try {
        const verRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'last_data_version'").first();
        if (verRow && (verRow as any).value) {
          currentVersion = String((verRow as any).value);
        }
      } catch {}

      // 如果数据未变动且非全量抓取，直接返回 304 Not Modified，0 冗余读库，极度省额度！
      if (clientVersion && clientVersion === currentVersion && !isFull) {
        return Response.json(
          { success: true, notModified: true, version: currentVersion },
          {
            status: 200,
            headers: {
              ...corsHeaders,
              'ETag': currentVersion,
              'Cache-Control': 'private, no-cache',
            },
          }
        );
      }

      // 2. 纯关系型数据库并行读取，完全免去 user_meta 全表扫描
      const checkinLimit = isFull ? 5000 : 300;
      const txLimit = isFull ? 5000 : 50;

      const [
        habitsRes, rawCheckinsRes, rewardsRes, txRes,
        challengesRes, cardsRes, leavesRes, catRes, remRes, profileRow, summaryRow
      ] = await Promise.all([
        db.prepare('SELECT * FROM habits ORDER BY created_at DESC').all().catch(() => ({ results: [] })),
        db.prepare(`SELECT * FROM checkins ORDER BY timestamp DESC LIMIT ${checkinLimit}`).all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM rewards ORDER BY created_at DESC').all().catch(() => ({ results: [] })),
        db.prepare(`SELECT * FROM point_transactions ORDER BY timestamp DESC LIMIT ${txLimit}`).all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM challenges ORDER BY created_at DESC').all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM user_cards ORDER BY obtained_at DESC').all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM leaves ORDER BY timestamp DESC LIMIT 500').all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM categories').all().catch(() => ({ results: [] })),
        db.prepare('SELECT * FROM reminders ORDER BY created_at DESC').all().catch(() => ({ results: [] })),
        db.prepare("SELECT value FROM user_meta WHERE key = 'user_profile'").first().catch(() => null),
        db.prepare("SELECT value FROM user_meta WHERE key = 'user_points_summary'").first().catch(() => null),
      ]);

      const habits = habitsRes?.results || [];
      const checkinsList = (rawCheckinsRes?.results || []).map((c: any) => ({
        id: c.id,
        habitId: c.habit_id || c.habitId,
        date: c.date,
        timestamp: c.timestamp,
        count: c.count,
        notes: c.notes || undefined,
        mood: c.mood || undefined,
        pointsEarned: c.points_earned ?? c.pointsEarned ?? 10,
      }));
      const rewards = rewardsRes?.results || [];
      const transactions = (txRes?.results || []).map((t: any) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        description: t.description,
        timestamp: t.timestamp,
        relatedHabitId: t.related_habit_id || undefined,
        relatedRewardId: t.related_reward_id || undefined,
        relatedChallengeId: t.related_challenge_id || undefined,
      }));
      const challenges = (challengesRes?.results || []).map((r: any) => ({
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
      }));
      const userCards = (cardsRes?.results || []).map((r: any) => ({
        id: r.id,
        rewardId: r.reward_id,
        title: r.title,
        description: r.description || '',
        icon: r.icon,
        tier: r.tier,
        cost: r.cost,
        obtainedAt: r.obtained_at,
        status: r.status,
        usedAt: r.used_at || undefined,
        useNote: r.use_note || undefined,
        coverImage: r.cover_image || undefined,
        validityDays: r.validity_days || undefined,
        expiresAt: r.expires_at || undefined,
      }));
      const leaves = (leavesRes?.results || []).map((r: any) => ({
        id: r.id,
        habitId: r.habit_id,
        date: r.date,
        reason: r.reason,
        tag: r.tag || undefined,
        createdAt: r.created_at,
        timestamp: r.timestamp,
      }));
      const categories = (catRes?.results || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        isPreset: Boolean(r.is_preset),
      }));
      const reminders = (remRes?.results || []).map((r: any) => ({
        id: r.id,
        title: r.title,
        time: r.time,
        enabled: Boolean(r.enabled),
        repeatType: r.repeat_type || 'daily',
        repeatDays: r.repeat_days ? (typeof r.repeat_days === 'string' ? JSON.parse(r.repeat_days) : r.repeat_days) : undefined,
        monthlyDays: r.monthly_days ? (typeof r.monthly_days === 'string' ? JSON.parse(r.monthly_days) : r.monthly_days) : undefined,
        associatedHabitId: r.associated_habit_id || undefined,
        associatedHabitTitle: r.associated_habit_title || undefined,
        category: r.category || 'general',
        notes: r.notes || undefined,
        skipOnLeave: r.skip_on_leave !== undefined ? Boolean(r.skip_on_leave) : true,
        skipOnRest: r.skip_on_rest !== undefined ? Boolean(r.skip_on_rest) : true,
        soundEnabled: r.sound_enabled !== undefined ? Boolean(r.sound_enabled) : true,
        lastTriggeredAt: r.last_triggered_at || undefined,
        createdAt: r.created_at,
      }));

      let userProfile = null;
      if (profileRow && (profileRow as any).value) {
        try { userProfile = JSON.parse((profileRow as any).value); } catch {}
      }

      let userPointsSummary: any = null;
      if (summaryRow && (summaryRow as any).value) {
        try {
          userPointsSummary = JSON.parse((summaryRow as any).value);
        } catch {}
      }

      // 仅当 user_meta 表中没有 user_points_summary 时，才从 point_transactions 兜底自愈计算并固化回写
      if (!userPointsSummary) {
        try {
          const sumRow = await db.prepare(`
            SELECT
              COALESCE(SUM(CASE WHEN type IN ('earn', 'bonus') THEN amount ELSE 0 END), 0) as earned,
              COALESCE(SUM(CASE WHEN type = 'redeem' THEN ABS(amount) ELSE 0 END), 0) as redeemed
            FROM point_transactions
          `).first();
          const earned = Number((sumRow as any)?.earned || 0);
          const redeemed = Number((sumRow as any)?.redeemed || 0);
          if (earned > 0 || redeemed > 0) {
            userPointsSummary = { earned, redeemed, total: earned - redeemed };
            try {
              await db.prepare(`
                INSERT INTO user_meta (key, value, updated_at)
                VALUES ('user_points_summary', ?, ?)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
              `).bind(JSON.stringify(userPointsSummary), Date.now()).run();
            } catch {}
          }
        } catch {}
      }

      return Response.json(
        {
          success: true,
          version: currentVersion,
          isPartial: !isFull,
          habits,
          checkins: checkinsList,
          rewards,
          transactions,
          leaves,
          challenges,
          userCards,
          categories,
          reminders,
          userProfile,
          userPointsSummary: userPointsSummary || undefined,
        },
        {
          headers: {
            ...corsHeaders,
            'ETag': currentVersion,
            'Cache-Control': 'private, no-cache',
          },
        }
      );
    }

    // 7. Full Data Sync: POST /api/data/sync or POST /api/sync/push
    if ((pathname === '/data/sync' || pathname === '/sync/push') && method === 'POST') {
      const payload = await request.json() as any;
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

      // Sync Habits
      if (Array.isArray(habits)) {
        const habitIds = habits.map((h: any) => h.id);
        if (habitIds.length > 0) {
          const ph = habitIds.map(() => '?').join(',');
          await db.prepare(`DELETE FROM habits WHERE id NOT IN (${ph})`).bind(...habitIds).run();
        } else {
          await db.prepare('DELETE FROM habits').run();
        }

        for (const h of habits) {
          const weeklyDaysStr = h.weeklyDays ? JSON.stringify(h.weeklyDays) : null;
          const monthlyDaysStr = h.monthlyDays ? JSON.stringify(h.monthlyDays) : null;
          const startDate = h.startDate || (h.createdAt ? h.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
          const milestonesStr = h.milestones ? JSON.stringify(h.milestones) : null;

          await db.prepare(`
            INSERT INTO habits (id, title, description, category, icon, urgency, frequency, weekly_days, monthly_days, interval_active_days, interval_rest_days, target_count, unit, reward_points, current_streak, best_streak, color_tone, archived, start_date, cultivated, cultivated_at, archived_at, sort_order, milestones, background_image, bg_position_x, bg_position_y, bg_fit, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title,
              description=excluded.description,
              category=excluded.category,
              icon=excluded.icon,
              urgency=excluded.urgency,
              frequency=excluded.frequency,
              weekly_days=excluded.weekly_days,
              monthly_days=excluded.monthly_days,
              interval_active_days=excluded.interval_active_days,
              interval_rest_days=excluded.interval_rest_days,
              target_count=excluded.target_count,
              unit=excluded.unit,
              reward_points=excluded.reward_points,
              current_streak=excluded.current_streak,
              best_streak=excluded.best_streak,
              color_tone=excluded.color_tone,
              archived=excluded.archived,
              start_date=excluded.start_date,
              cultivated=excluded.cultivated,
              cultivated_at=excluded.cultivated_at,
              archived_at=excluded.archived_at,
              sort_order=excluded.sort_order,
              milestones=excluded.milestones,
              background_image=excluded.background_image,
              bg_position_x=excluded.bg_position_x,
              bg_position_y=excluded.bg_position_y,
              bg_fit=excluded.bg_fit
          `).bind(
            h.id, h.title, h.description || '', h.category, h.icon || 'Sparkles',
            h.urgency || 'medium', h.frequency || 'daily', weeklyDaysStr, monthlyDaysStr,
            h.intervalActiveDays ?? 3, h.intervalRestDays ?? 1,
            h.targetCount || 1, h.unit || '次', h.rewardPoints || 10,
            h.currentStreak || 0, h.bestStreak || 0, h.colorTone || 'sage',
            h.archived ? 1 : 0, startDate, h.cultivated ? 1 : 0,
            h.cultivatedAt || null, h.archivedAt || null, h.order ?? 0,
            milestonesStr, h.backgroundImage || null,
            h.bgPositionX ?? 50, h.bgPositionY ?? 50, h.bgFit || 'cover',
            h.createdAt || new Date().toISOString()
          ).run();
        }
      }

      // Sync Challenges to dedicated table (Non-destructive UPSERT)
      if (Array.isArray(challenges)) {
        try {
          for (const c of challenges) {
            await db.prepare(`
              INSERT INTO challenges (id, title, description, category, icon, duration_days, start_date, end_date, target_count, unit, reward_points, daily_points, status, current_streak, completed_days, last_checkin_date, created_at, archived_at, failed_date, failed_reason, background_image, bg_position_x, bg_position_y, bg_fit)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                title=excluded.title,
                description=excluded.description,
                category=excluded.category,
                icon=excluded.icon,
                duration_days=excluded.duration_days,
                start_date=excluded.start_date,
                end_date=excluded.end_date,
                target_count=excluded.target_count,
                unit=excluded.unit,
                reward_points=excluded.reward_points,
                daily_points=excluded.daily_points,
                status=excluded.status,
                current_streak=excluded.current_streak,
                completed_days=excluded.completed_days,
                last_checkin_date=excluded.last_checkin_date,
                archived_at=excluded.archived_at,
                failed_date=excluded.failed_date,
                failed_reason=excluded.failed_reason,
                background_image=excluded.background_image,
                bg_position_x=excluded.bg_position_x,
                bg_position_y=excluded.bg_position_y,
                bg_fit=excluded.bg_fit
            `).bind(
              c.id, c.title, c.description || '', c.category || 'wellness', c.icon || 'Crosshair',
              c.durationDays || 7, c.startDate, c.endDate, c.targetCount || 1, c.unit || '次',
              c.rewardPoints || 500, c.dailyPoints || 20, c.status || 'in_progress',
              c.currentStreak || 0, c.completedDays || 0, c.lastCheckinDate || null, c.createdAt || new Date().toISOString(),
              c.archivedAt || null, c.failedDate || null, c.failedReason || null, c.backgroundImage || null,
              c.bgPositionX ?? 50, c.bgPositionY ?? 50, c.bgFit || 'cover'
            ).run();
          }
        } catch (err) {
          console.warn('Challenges table sync error:', err);
        }
      }

      // Sync Checkins (Non-destructive UPSERT)
      if (Array.isArray(checkins)) {
        for (const c of checkins) {
          try {
            const hId = c.habitId || c.habit_id;
            const pts = c.pointsEarned ?? c.points_earned ?? 10;
            const existingRow = await db.prepare(
              'SELECT id FROM checkins WHERE id = ? OR (habit_id = ? AND date = ?) LIMIT 1'
            ).bind(c.id, hId, c.date).first();

            if (existingRow && (existingRow as any).id) {
              await db.prepare(`
                UPDATE checkins
                SET habit_id = ?, date = ?, timestamp = ?, count = ?, notes = ?, mood = ?, points_earned = ?
                WHERE id = ?
              `).bind(hId, c.date, c.timestamp, c.count || 1, c.notes !== undefined ? c.notes : null, c.mood || null, pts, (existingRow as any).id).run();
            } else {
              await db.prepare(`
                INSERT INTO checkins (id, habit_id, date, timestamp, count, notes, mood, points_earned)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              `).bind(c.id, hId, c.date, c.timestamp, c.count || 1, c.notes !== undefined ? c.notes : null, c.mood || null, pts).run();
            }
          } catch (cErr) {
            console.warn('Checkin sync item error:', cErr);
          }
        }
      }

      // Sync Rewards (Non-destructive UPSERT)
      if (Array.isArray(rewards)) {
        for (const r of rewards) {
          await db.prepare(`
            INSERT INTO rewards (id, title, description, cost, icon, tier, redeem_count, cover_image, limit_type, limit_count, validity_days, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title=excluded.title,
              description=excluded.description,
              cost=excluded.cost,
              icon=excluded.icon,
              tier=excluded.tier,
              redeem_count=excluded.redeem_count,
              cover_image=excluded.cover_image,
              limit_type=excluded.limit_type,
              limit_count=excluded.limit_count,
              validity_days=excluded.validity_days
          `).bind(
            r.id, r.title, r.description || '', r.cost, r.icon || 'Gift',
            r.tier || 'bronze', r.redeemCount || 0, r.coverImage || null,
            r.limitType || 'none', r.limitCount || 1, r.validityDays || 0,
            r.createdAt || new Date().toISOString()
          ).run();
        }
      }

      // Sync Transactions (Non-destructive UPSERT)
      if (Array.isArray(transactions)) {
        for (const t of transactions) {
          await db.prepare(`
            INSERT INTO point_transactions (id, type, amount, description, timestamp, related_habit_id, related_reward_id, related_challenge_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              amount=excluded.amount,
              description=excluded.description,
              related_challenge_id=excluded.related_challenge_id
          `).bind(t.id, t.type, t.amount, t.description, t.timestamp, t.relatedHabitId || null, t.relatedRewardId || null, t.relatedChallengeId || null).run();
        }
      }

      // Sync User Cards to dedicated table (Non-destructive UPSERT)
      if (Array.isArray(userCards)) {
        try {
          for (const uc of userCards) {
            await db.prepare(`
              INSERT INTO user_cards (id, reward_id, title, description, icon, tier, cost, obtained_at, status, used_at, use_note, cover_image, validity_days, expires_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                status=excluded.status,
                used_at=excluded.used_at,
                use_note=excluded.use_note
            `).bind(
              uc.id, uc.rewardId, uc.title, uc.description || '', uc.icon || 'Gift',
              uc.tier || 'bronze', uc.cost || 50, uc.obtainedAt || Date.now(),
              uc.status || 'unused', uc.usedAt || null, uc.useNote || null,
              uc.coverImage || null, uc.validityDays || 0, uc.expiresAt || null
            ).run();
          }
        } catch (err) {
          console.warn('UserCards table sync error:', err);
        }
      }

      // Sync Leaves to dedicated table (Non-destructive UPSERT)
      if (Array.isArray(leaves)) {
        try {
          for (const l of leaves) {
            await db.prepare(`
              INSERT INTO leaves (id, habit_id, date, reason, tag, created_at, timestamp)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET reason=excluded.reason, tag=excluded.tag
            `).bind(
              l.id, l.habitId, l.date, l.reason || '', l.tag || null,
              l.createdAt || new Date().toISOString(), l.timestamp || Date.now()
            ).run();
          }
        } catch (err) {
          console.warn('Leaves table sync error:', err);
        }
      }

      // Sync Categories to dedicated table (Non-destructive UPSERT)
      if (Array.isArray(categories)) {
        try {
          for (const cat of categories) {
            await db.prepare(`
              INSERT INTO categories (id, name, color, is_preset)
              VALUES (?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET name=excluded.name, color=excluded.color
            `).bind(cat.id, cat.name, cat.color || 'indigo', cat.isPreset ? 1 : 0).run();
          }
        } catch (err) {
          console.warn('Categories table sync error:', err);
        }
      }

      // Sync Reminders to dedicated table (Non-destructive UPSERT)
      if (Array.isArray(reminders)) {
        try {
          for (const rem of reminders) {
            const repeatDaysStr = rem.repeatDays ? JSON.stringify(rem.repeatDays) : null;
            const monthlyDaysStr = rem.monthlyDays ? JSON.stringify(rem.monthlyDays) : null;
            await db.prepare(`
              INSERT INTO reminders (id, title, time, enabled, repeat_type, repeat_days, monthly_days, associated_habit_id, associated_habit_title, category, notes, skip_on_leave, skip_on_rest, sound_enabled, last_triggered_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                title=excluded.title,
                time=excluded.time,
                enabled=excluded.enabled,
                repeat_type=excluded.repeat_type,
                repeat_days=excluded.repeat_days,
                monthly_days=excluded.monthly_days,
                associated_habit_id=excluded.associated_habit_id,
                associated_habit_title=excluded.associated_habit_title,
                category=excluded.category,
                notes=excluded.notes,
                skip_on_leave=excluded.skip_on_leave,
                skip_on_rest=excluded.skip_on_rest,
                sound_enabled=excluded.sound_enabled,
                last_triggered_at=excluded.last_triggered_at
            `).bind(
              rem.id, rem.title, rem.time, rem.enabled ? 1 : 0,
              rem.repeatType || 'daily', repeatDaysStr, monthlyDaysStr,
              rem.associatedHabitId || null, rem.associatedHabitTitle || null,
              rem.category || 'general', rem.notes || null,
              rem.skipOnLeave !== false ? 1 : 0, rem.skipOnRest !== false ? 1 : 0,
              rem.soundEnabled !== false ? 1 : 0, rem.lastTriggeredAt || null,
              rem.createdAt || new Date().toISOString()
            ).run();
          }
        } catch (err) {
          console.warn('Reminders table sync error:', err);
        }
      }

      // Save essential metadata to user_meta table (only pre-aggregated balance summary, version, and user profile)
      const now = Date.now();
      let syncEarned = 0;
      let syncRedeemed = 0;
      let syncTotal = 0;

      // 1. 优先采用客户端明确传递的 userPointsSummary
      if (payload.userPointsSummary && (Number(payload.userPointsSummary.earned || 0) > 0 || Number(payload.userPointsSummary.redeemed || 0) > 0 || Number(payload.userPointsSummary.total || 0) > 0)) {
        syncEarned = Number(payload.userPointsSummary.earned || 0);
        syncRedeemed = Number(payload.userPointsSummary.redeemed || 0);
        syncTotal = Number(payload.userPointsSummary.total ?? (syncEarned - syncRedeemed));
      } else if (Array.isArray(transactions) && transactions.length > 0) {
        // 2. 备用：从全量 transactions 聚合
        for (const t of transactions) {
          if (t.type === 'earn' || t.type === 'bonus') syncEarned += Number(t.amount || 0);
          else syncRedeemed += Math.abs(Number(t.amount || 0));
        }
        syncTotal = syncEarned - syncRedeemed;
      } else {
        // 3. 兜底保护：若全量同步的数据中未包含非零流水，切勿清零数据库现有的 user_points_summary
        try {
          const existRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'user_points_summary'").first();
          if (existRow && (existRow as any).value) {
            const ex = JSON.parse((existRow as any).value);
            syncEarned = Number(ex.earned || 0);
            syncRedeemed = Number(ex.redeemed || 0);
            syncTotal = Number(ex.total ?? (syncEarned - syncRedeemed));
          }
        } catch {}
      }

      // Update pre-aggregated points summary & last_data_version in user_meta (O(1) balance cache)
      try {
        await db.prepare(`
          INSERT INTO user_meta (key, value, updated_at)
          VALUES ('user_points_summary', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
        `).bind(JSON.stringify({ earned: syncEarned, redeemed: syncRedeemed, total: syncTotal }), now).run();

        await db.prepare(`
          INSERT INTO user_meta (key, value, updated_at)
          VALUES ('last_data_version', ?, ?)
          ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
        `).bind(String(now), now).run();

        if (userProfile) {
          await db.prepare(`
            INSERT INTO user_meta (key, value, updated_at)
            VALUES ('user_profile', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
          `).bind(JSON.stringify(userProfile), now).run();
        }
      } catch (mErr) {
        console.warn('Essential user_meta sync error:', mErr);
      }

      return Response.json({ success: true, message: '全量数据已成功保存至 Cloudflare D1' }, { headers: corsHeaders });
    }

    // 8. Individual Habit Operations
    if (pathname === '/habits' && method === 'GET') {
      const { results } = await db.prepare('SELECT * FROM habits ORDER BY created_at DESC').all();
      return Response.json(results || [], { headers: corsHeaders });
    }

    if (pathname === '/habits' && method === 'POST') {
      const h = await request.json() as any;
      const weeklyDaysStr = h.weeklyDays ? JSON.stringify(h.weeklyDays) : null;
      const monthlyDaysStr = h.monthlyDays ? JSON.stringify(h.monthlyDays) : null;
      const startDate = h.startDate || (h.createdAt ? h.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
      const milestonesStr = h.milestones ? JSON.stringify(h.milestones) : null;
      const isArchived = (h.archived === true || h.archived === 1 || h.archived === '1' || h.archived === 'true') ? 1 : 0;
      const isCultivated = (h.cultivated === true || h.cultivated === 1 || h.cultivated === '1' || h.cultivated === 'true') ? 1 : 0;

      await db.prepare(`
        INSERT INTO habits (id, title, description, category, icon, urgency, frequency, weekly_days, monthly_days, interval_active_days, interval_rest_days, target_count, unit, reward_points, current_streak, best_streak, color_tone, archived, start_date, cultivated, cultivated_at, archived_at, sort_order, milestones, background_image, bg_position_x, bg_position_y, bg_fit, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title=excluded.title, description=excluded.description, category=excluded.category,
          icon=excluded.icon, urgency=excluded.urgency, frequency=excluded.frequency,
          weekly_days=excluded.weekly_days, monthly_days=excluded.monthly_days,
          interval_active_days=excluded.interval_active_days, interval_rest_days=excluded.interval_rest_days,
          target_count=excluded.target_count, unit=excluded.unit, reward_points=excluded.reward_points,
          current_streak=excluded.current_streak, best_streak=excluded.best_streak,
          color_tone=excluded.color_tone, archived=excluded.archived, start_date=excluded.start_date,
          cultivated=excluded.cultivated, cultivated_at=excluded.cultivated_at, archived_at=excluded.archived_at,
          sort_order=excluded.sort_order, milestones=excluded.milestones, background_image=excluded.background_image,
          bg_position_x=excluded.bg_position_x, bg_position_y=excluded.bg_position_y, bg_fit=excluded.bg_fit
      `).bind(
        h.id, h.title, h.description || '', h.category, h.icon || 'Sparkles',
        h.urgency || 'medium', h.frequency || 'daily', weeklyDaysStr, monthlyDaysStr,
        h.intervalActiveDays ?? 3, h.intervalRestDays ?? 1,
        h.targetCount || 1, h.unit || '次', h.rewardPoints || 10,
        h.currentStreak || 0, h.bestStreak || 0, h.colorTone || 'sage',
        isArchived, startDate, isCultivated,
        h.cultivatedAt || null, h.archivedAt || null, h.order ?? 0,
        milestonesStr, h.backgroundImage || null,
        h.bgPositionX ?? 50, h.bgPositionY ?? 50, h.bgFit || 'cover',
        h.createdAt || new Date().toISOString()
      ).run();

      const version = await bumpDataVersion(db);
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    // 9. Individual Checkin Operations
    if (pathname === '/checkins' && method === 'GET') {
      const { results } = await db.prepare('SELECT * FROM checkins ORDER BY timestamp DESC LIMIT 500').all();
      return Response.json(results || [], { headers: corsHeaders });
    }

    if (pathname === '/checkins' && method === 'POST') {
      const c = await request.json() as any;
      let version = '';
      if (db) {
        await ensureTables(db);
        try {
          const habitId = c.habitId || c.habit_id;
          const count = c.count !== undefined ? c.count : 1;
          const notes = c.notes !== undefined ? c.notes : null;
          const mood = c.mood || null;
          const pointsEarned = c.pointsEarned ?? c.points_earned ?? 10;
          const timestamp = c.timestamp || Date.now();

          const existing = await db.prepare(
            'SELECT id FROM checkins WHERE id = ? OR (habit_id = ? AND date = ?) LIMIT 1'
          ).bind(c.id, habitId, c.date).first();

          if (existing && (existing as any).id) {
            await db.prepare(`
              UPDATE checkins
              SET habit_id = ?, date = ?, timestamp = ?, count = ?, notes = ?, mood = ?, points_earned = ?
              WHERE id = ?
            `).bind(habitId, c.date, timestamp, count, notes, mood, pointsEarned, (existing as any).id).run();
          } else {
            await db.prepare(`
              INSERT INTO checkins (id, habit_id, date, timestamp, count, notes, mood, points_earned)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).bind(c.id, habitId, c.date, timestamp, count, notes, mood, pointsEarned).run();
          }
          version = await bumpDataVersion(db);
        } catch (cErr) {
          console.warn('POST /checkins insert error:', cErr);
        }
      }
      return Response.json({ success: true, version }, { headers: corsHeaders });
    }

    return Response.json({ error: `Route not found: ${pathname}` }, { status: 404, headers: corsHeaders });
  } catch (err: any) {
    console.error('API execution error:', err);
    return Response.json({ success: false, error: err.message || 'Internal Server Error' }, { status: 500, headers: corsHeaders });
  }
}
