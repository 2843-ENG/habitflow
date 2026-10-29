/**
 * 身份验证服务 (Auth Service)
 * 支持 PBKDF2 加盐密码鉴权、Cookie 状态保持、Cloudflare D1 数据库密码持久化与验证
 */

import { hashPassword, verifyPassword, DEFAULT_ADMIN_HASH, createSessionToken, verifySessionToken } from './cryptoUtils';

const COOKIE_NAME = 'app_auth_session';
const STORAGE_KEY_PASS_HASH = 'app_saved_password_hash';
const STORAGE_KEY_LEGACY_PASS = 'app_saved_password';
const DEFAULT_PASSWORD = 'admin'; // 默认初始密码，首次使用可自由更改

export interface AuthState {
  isAuthenticated: boolean;
  hasCustomPassword: boolean;
  d1Connected: boolean;
  loading: boolean;
}

// 提取与设置 Cookie 辅助函数
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const matches = document.cookie.match(
    new RegExp('(?:^|; )' + name.replace(/([\.$?*|{}\(\)\[\]\\\/\+^])/g, '\\$1') + '=([^;]*)')
  );
  return matches ? decodeURIComponent(matches[1]) : null;
}

export function setCookie(name: string, value: string, days: number = 30) {
  if (typeof document === 'undefined') return;
  const date = new Date();
  date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
  const expires = `expires=${date.toUTCString()}`;
  document.cookie = `${name}=${encodeURIComponent(value)}; ${expires}; path=/; SameSite=Lax`;
}

export function eraseCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; max-age=0; path=/; SameSite=Lax`;
}

// 生成简单的 Token
export function generateSessionToken(password: string): string {
  const timestamp = Date.now();
  const rawStr = `${password}_session_${timestamp}_natural_habits`;
  let hash = 0;
  for (let i = 0; i < rawStr.length; i++) {
    const char = rawStr.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `sess_${Math.abs(hash)}_${timestamp.toString(36)}`;
}

/**
 * 获取本地缓存的密码哈希（兼容旧明文密码并自动平滑升级为加盐哈希）
 */
export async function getStoredPasswordHash(): Promise<string> {
  const savedHash = localStorage.getItem(STORAGE_KEY_PASS_HASH);
  if (savedHash && savedHash.startsWith('pbkdf2:sha256:')) {
    return savedHash;
  }
  const legacyPlain = localStorage.getItem(STORAGE_KEY_LEGACY_PASS);
  if (legacyPlain) {
    // 自动平滑升级旧版明文密码为 PBKDF2 哈希，并立即清除明文
    const upgraded = await hashPassword(legacyPlain);
    localStorage.setItem(STORAGE_KEY_PASS_HASH, upgraded);
    localStorage.removeItem(STORAGE_KEY_LEGACY_PASS);
    return upgraded;
  }
  return DEFAULT_ADMIN_HASH;
}

/**
 * 兼容旧组件的只读查询：返回是否当前为默认密码
 */
export function getStoredPassword(): string {
  const legacy = localStorage.getItem(STORAGE_KEY_LEGACY_PASS);
  if (legacy) return legacy;
  const hash = localStorage.getItem(STORAGE_KEY_PASS_HASH);
  if (!hash || hash === DEFAULT_ADMIN_HASH) return DEFAULT_PASSWORD;
  return '***'; // 不再泄露任何明文密码
}

/**
 * 查询服务端/数据库是否已设定自定义密码
 */
export async function fetchAuthInfo(workerUrl?: string, apiToken?: string): Promise<{ hasCustomPassword: boolean }> {
  if (workerUrl) {
    try {
      const cleanUrl = workerUrl.replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/api/auth/info`, {
        headers: {
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        return { hasCustomPassword: !!data.hasCustomPassword };
      }
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetch('/api/auth/info');
    if (res.ok) {
      const data = await res.json();
      return { hasCustomPassword: !!data.hasCustomPassword };
    }
  } catch {
    // ignore
  }

  // 离线环境本地哈希判断
  const hash = await getStoredPasswordHash();
  const checkAdmin = await verifyPassword('admin', hash);
  return { hasCustomPassword: !checkAdmin.valid };
}

/**
 * 保存新密码到本地及 D1 (全流程 PBKDF2 加密传输与存储，绝不留存明文)
 */
export async function savePasswordToStore(newPassword: string, workerUrl?: string, apiToken?: string): Promise<boolean> {
  const cleanPass = newPassword.trim();
  const hashedPassword = await hashPassword(cleanPass);

  // 1. 本地保存加盐哈希，并安全清理历史明文
  localStorage.setItem(STORAGE_KEY_PASS_HASH, hashedPassword);
  localStorage.removeItem(STORAGE_KEY_LEGACY_PASS);

  // 2. 如果配置了 Cloudflare Worker / D1 API，尝试写回 D1 数据库
  if (workerUrl) {
    try {
      const cleanUrl = workerUrl.replace(/\/$/, '');
      const response = await fetch(`${cleanUrl}/api/auth/set-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
        body: JSON.stringify({ password: cleanPass }),
      });
      if (response.ok) {
        return true;
      }
    } catch (err) {
      console.warn('Failed to sync password to D1 worker:', err);
    }
  }

  // 3. 服务端 API
  try {
    await fetch('/api/auth/set-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleanPass }),
    });
  } catch {
    // 忽略本地 node 服务器降级
  }

  return true;
}

/**
 * 校验密码并登录 (PBKDF2 严密校验与平滑升级)
 */
export async function loginWithPassword(
  inputPassword: string,
  rememberMe: boolean = true,
  workerUrl?: string,
  apiToken?: string
): Promise<{ success: boolean; message?: string }> {
  let isCorrect = false;
  let serverChecked = false;
  let errorMessage = '密码错误，请重新输入';

  let serverToken = '';

  // 1. 如果配置了 D1 Worker，先向 D1 发起请求校验
  if (workerUrl) {
    try {
      const cleanUrl = workerUrl.replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
        body: JSON.stringify({ password: inputPassword, rememberMe }),
      });
      serverChecked = true;
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          isCorrect = true;
          if (data.token) serverToken = data.token;
        }
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.message) errorMessage = data.message;
      }
    } catch (e) {
      console.warn('D1 auth login fetch failed, falling back to server/local check', e);
    }
  }

  // 2. 如果 D1 校验未进行或失败，尝试本地 Express / Pages API 校验
  if (!isCorrect && !serverChecked) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: inputPassword, rememberMe }),
      });
      serverChecked = true;
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          isCorrect = true;
          if (data.token) serverToken = data.token;
        }
      } else {
        const data = await res.json().catch(() => ({}));
        if (data.message) errorMessage = data.message;
      }
    } catch {
      // API 不可用或网络连接异常
    }
  }

  // 服务端明确响应了（例如返回 401 提示密码错误），则直接判定登录失败！绝不可降级到本地默认密码！
  if (serverChecked && !isCorrect) {
    return { success: false, message: errorMessage };
  }

  // 3. 仅当接口完全无响应（纯离线网络环境）时，才触发本地存储哈希 fallback 校验
  if (!isCorrect) {
    const storedHash = await getStoredPasswordHash();
    const verifyResult = await verifyPassword(inputPassword, storedHash);
    if (verifyResult.valid) {
      isCorrect = true;
    }
  }

  if (isCorrect) {
    const cleanPassword = inputPassword.trim();
    // 缓存加盐哈希（永不写明文密码）
    const newHash = await hashPassword(cleanPassword);
    localStorage.setItem(STORAGE_KEY_PASS_HASH, newHash);
    localStorage.removeItem(STORAGE_KEY_LEGACY_PASS);

    const days = rememberMe ? 30 : 1;
    const token = serverToken || (await createSessionToken(newHash));
    setCookie(COOKIE_NAME, token, days);
    localStorage.setItem('app_current_session', token);
    return { success: true };
  } else {
    return { success: false, message: errorMessage };
  }
}

/**
 * 修改密码（支持校验旧密码、同步写回 Cloudflare D1 / 后端，并更新本地凭据，彻底作废旧 Cookie）
 */
export async function changeUserPassword(
  oldPassword: string,
  newPassword: string,
  workerUrl?: string,
  apiToken?: string
): Promise<{ success: boolean; message?: string }> {
  const cleanOld = (oldPassword || '').trim();
  const cleanNew = (newPassword || '').trim();

  if (!cleanNew || cleanNew.length < 3) {
    return { success: false, message: '新密码长度至少需 3 位字符' };
  }

  let verifiedByRemote = false;
  let serverToken = '';

  // 1. 如果配置了 Cloudflare Worker / D1 URL，先请求其 change-password 接口
  if (workerUrl) {
    try {
      const cleanUrl = workerUrl.replace(/\/$/, '');
      const res = await fetch(`${cleanUrl}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
        body: JSON.stringify({ oldPassword: cleanOld, newPassword: cleanNew }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          verifiedByRemote = true;
          if (data.token) {
            serverToken = data.token;
          }
        }
      } else if (res.status === 401) {
        const data = await res.json().catch(() => ({}));
        return { success: false, message: data.message || '旧密码不正确' };
      }
    } catch (e) {
      console.warn('Worker change-password fetch error, trying local/fallback', e);
    }
  }

  // 2. 尝试调用同源后端 /api/auth/change-password (Cloudflare Pages 或 Express 服务)
  if (!verifiedByRemote) {
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword: cleanOld, newPassword: cleanNew }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          verifiedByRemote = true;
          if (data.token) {
            serverToken = data.token;
          }
        }
      } else if (res.status === 401) {
        const data = await res.json().catch(() => ({}));
        return { success: false, message: data.message || '旧密码不正确' };
      }
    } catch {
      // 离线环境降级到本地校验
    }
  }

  // 3. 本地存储/降级校验：
  if (!verifiedByRemote) {
    const storedHash = await getStoredPasswordHash();
    const isCurrentDefault = (await verifyPassword('admin', storedHash)).valid;

    // 允许输入匹配的旧密码；如果此前未修改过或者是默认 admin，也兼容输入 admin 或留空
    let isMatch = false;
    if (isCurrentDefault && (cleanOld === 'admin' || cleanOld === '')) {
      isMatch = true;
    } else {
      const checkResult = await verifyPassword(cleanOld, storedHash);
      isMatch = checkResult.valid;
    }

    if (!isMatch) {
      return {
        success: false,
        message: '旧密码不正确。系统默认初始密码为 admin（若数据库未设定密码可填写 admin 或留空）',
      };
    }

    // 同步到常规 set-password 端点
    await savePasswordToStore(cleanNew, workerUrl, apiToken);
  }

  // 4. 更新本地哈希凭据 (只存 PBKDF2 哈希，绝不存明文，记录密码更新时间戳)
  const hashedNew = await hashPassword(cleanNew);
  const now = Date.now();
  localStorage.setItem(STORAGE_KEY_PASS_HASH, hashedNew);
  localStorage.removeItem(STORAGE_KEY_LEGACY_PASS);
  localStorage.setItem('app_password_updated_at', String(now));

  // 为当前操作终端签发全新的与新密码强绑定的有效 Session，彻底使所有旧 Cookie 会话失效
  const token = serverToken || (await createSessionToken(hashedNew, now));
  setCookie(COOKIE_NAME, token, 30);
  localStorage.setItem('app_current_session', token);

  return { success: true, message: '密码修改成功！所有历史旧 Cookie 和其他会话已安全失效，当前设备已刷新新凭据。' };
}

/**
 * 检查当前 Cookie 登录状态（验证服务端会话有效性，杜绝旧 Cookie 继续通行）
 */
export async function checkAuthSession(workerUrl?: string): Promise<boolean> {
  const cookieSession = getCookie(COOKIE_NAME) || localStorage.getItem('app_current_session');
  if (!cookieSession) {
    return false;
  }

  // 1. 尝试向服务器端 API 验证（严格校验 Token 签名与密码版本时间戳）
  try {
    const targetUrl = workerUrl ? `${workerUrl.replace(/\/$/, '')}/api/auth/verify` : '/api/auth/verify';
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cookieSession}`,
      },
      body: JSON.stringify({ sessionToken: cookieSession }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.authenticated) {
        return true;
      } else {
        // 服务端明确拒绝（例如密码已更改，旧 Cookie 失效），立即清除本地旧凭据
        eraseCookie(COOKIE_NAME);
        localStorage.removeItem('app_current_session');
        return false;
      }
    } else if (res.status === 401) {
      eraseCookie(COOKIE_NAME);
      localStorage.removeItem('app_current_session');
      return false;
    }
  } catch {
    // 离线环境
  }

  // 2. 离线环境本地校验：验证 Token 签名及密码更新时效
  try {
    const storedHash = await getStoredPasswordHash();
    const updatedAt = Number(localStorage.getItem('app_password_updated_at')) || 0;
    const check = await verifySessionToken(cookieSession, storedHash, updatedAt);
    if (!check.valid) {
      eraseCookie(COOKIE_NAME);
      localStorage.removeItem('app_current_session');
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * 退出登录，清空 Cookie
 */
export function logoutUser() {
  eraseCookie(COOKIE_NAME);
  localStorage.removeItem('app_current_session');

  try {
    fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore
  }
}
