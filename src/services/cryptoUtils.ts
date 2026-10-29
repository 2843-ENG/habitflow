/**
 * 安全加密工具模块 (PBKDF2-HMAC-SHA256)
 * 同构兼容浏览器端、Cloudflare Workers / Pages Functions 和 Node.js 环境 (Web Crypto API)
 */

export const PBKDF2_ITERATIONS = 100000;
export const PBKDF2_KEY_LEN = 32; // 256 bits

// 初始默认密码 'admin' 的 PBKDF2 哈希值，用于数据库初始建表预填充
export const DEFAULT_ADMIN_HASH =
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

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('Web Crypto API (crypto.subtle) is not available in the current environment.');
}

function getRandomValues(array: Uint8Array): Uint8Array {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(array as any) as unknown as Uint8Array;
  }
  throw new Error('crypto.getRandomValues is not available.');
}

/**
 * 使用 PBKDF2-HMAC-SHA256 对密码加盐哈希
 * 输出格式: pbkdf2:sha256:<iterations>:<salt_hex>:<hash_hex>
 */
export async function hashPassword(password: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const salt = new Uint8Array(16);
  getRandomValues(salt);

  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_KEY_LEN * 8
  );

  const saltHex = bufferToHex(salt);
  const hashHex = bufferToHex(new Uint8Array(derivedBits));

  return `pbkdf2:sha256:${PBKDF2_ITERATIONS}:${saltHex}:${hashHex}`;
}

/**
 * 校验输入密码与数据库中存储的凭据
 * 智能支持自动识别旧格式明文并标记需要重哈希 (needsRehash: true)
 */
export async function verifyPassword(
  inputPassword: string,
  storedValue: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!storedValue || typeof storedValue !== 'string') {
    return { valid: false, needsRehash: false };
  }

  const trimmedStored = storedValue.trim();

  // 1. 兼容旧历史数据中的明文密码（例如 'admin' 或旧纯明文密码）
  if (!trimmedStored.startsWith('pbkdf2:sha256:')) {
    const isMatch = inputPassword === trimmedStored;
    // 只要匹配成功，立刻标记需要升级哈希
    return { valid: isMatch, needsRehash: isMatch };
  }

  // 2. 解析标准 PBKDF2 哈希串
  const parts = trimmedStored.split(':');
  if (parts.length !== 5) {
    return { valid: false, needsRehash: false };
  }

  const iterations = parseInt(parts[2], 10) || PBKDF2_ITERATIONS;
  const salt = hexToBuffer(parts[3]);
  const expectedHashHex = parts[4].toLowerCase();

  const subtle = getSubtleCrypto();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(inputPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_KEY_LEN * 8
  );

  const derivedHex = bufferToHex(new Uint8Array(derivedBits)).toLowerCase();

  // 3. 常数时间比较 (Timing-safe comparison)
  if (derivedHex.length !== expectedHashHex.length) {
    return { valid: false, needsRehash: false };
  }

  let diff = 0;
  for (let i = 0; i < derivedHex.length; i++) {
    diff |= derivedHex.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }

  const isValid = diff === 0;
  // 如果迭代次数不是当前的最新值，也提示升级
  const needsRehash = isValid && iterations < PBKDF2_ITERATIONS;

  return { valid: isValid, needsRehash };
}

/**
 * 基于当前密码哈希计算 HMAC-SHA256 签名
 */
export async function signWithPasswordHash(data: string, passwordHash: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(passwordHash),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await subtle.sign('HMAC', keyMaterial, enc.encode(data));
  return bufferToHex(new Uint8Array(signature));
}

/**
 * 生成与当前密码强绑定的安全会话 Token
 * 格式: sess.<issuedAt>.<nonce>.<compactHmac>
 */
export async function createSessionToken(passwordHash: string, issuedAt: number = Date.now()): Promise<string> {
  const nonceBytes = new Uint8Array(8);
  getRandomValues(nonceBytes);
  const nonce = bufferToHex(nonceBytes);
  const payload = `${issuedAt}.${nonce}`;
  const sig = await signWithPasswordHash(payload, passwordHash);
  const compactSig = sig.slice(0, 32);
  return `sess.${issuedAt}.${nonce}.${compactSig}`;
}

/**
 * 校验会话 Token 的有效性
 * 关键安全规则:
 * 1. 结构完整 (sess.<issuedAt>.<nonce>.<sig>)
 * 2. 未超出会话最大存活时间 (默认 30 天)
 * 3. 签发时间 (issuedAt) 不得早于密码最后变更时间 (passwordUpdatedAt)
 * 4. 签名必须由当前密码哈希成功验证 (密码一旦修改，旧哈希签名立刻失效)
 */
export async function verifySessionToken(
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
  // 1. 检查是否过期
  if (now - issuedAt > maxAgeMs) {
    return { valid: false, reason: 'TOKEN_EXPIRED' };
  }

  // 2. 检查密码修改时间：如果在修改密码前签发，直接失效 (允许 3 秒时钟偏移容限)
  if (passwordUpdatedAt > 0 && issuedAt < passwordUpdatedAt - 3000) {
    return { valid: false, reason: 'TOKEN_REVOKED_PASSWORD_CHANGED' };
  }

  // 3. 校验 HMAC 签名：验证是否由当前密码哈希签署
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

