/**
 * Cloudflare Worker: 统一智能提醒与自律清单推送调度器 (ntfy) —— 优化版
 *
 * 核心架构原则：
 * 1. 【通知中心全量对齐】：所有提醒完全由 D1 数据库的 reminders 表驱动，彻底去除硬编码定时与冗余配置。
 * 2. 【三类标准提醒模型】：
 *    - 类型 1：汇总提醒 (associated_habit_id === 'all_unfinished' 或 category === 'digest')
 *      扫描当日需完成的任务，全完成则智能静音免打扰；未完成则推送「设置的提醒寄语 + 剩余任务列表」。
 *    - 类型 2：特定任务单独提醒 (associated_habit_id 绑定具体习惯/挑战)
 *      与该任务深度联动，智能过滤已提前完成、请假、轮休，触发时推送「设置的提醒寄语」。
 *    - 类型 3：独立通知 (未关联习惯)
 *      纯定时提醒，触发时推送「设置的提醒寄语」。
 * 3. 【极简与高可靠】：兼顾 Cron Triggers (每分钟执行) 与 HTTP 在线测试/连通性诊断。
 *
 * 优化要点（详见同目录 review 说明）：
 *   - 建表 DDL 由「每次调用都跑」改为 isolate 级缓存，cron 不再每分钟执行 7 条 SQL
 *   - 关联数据由 4 次串行查询改为 db.batch() 单次往返
 *   - 推送由串行 await 改为并发 Promise.allSettled，落库合并为一次 batch
 *   - 修复 challenges 表存在但为空时仍多查一次 user_meta 的无效开销
 *   - 修复 ping 接口缺失 CORS 头导致浏览器请求失败
 *   - 新增可选鉴权 ADMIN_TOKEN，避免 ?force=true 被公网任意触发
 *   - 修复时区兜底分支日期与时分不自洽
 *   - 修复 report.success 在推送全部失败时仍返回 true
 *   - 消除汇总清单构建中的重复代码与编号错乱
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
};

const DEFAULT_TIMEZONE = 'Asia/Shanghai';
const NTFY_TIMEOUT_MS = 10000;

/** 建表只在 isolate 生命周期内执行一次，避免每分钟重复 DDL */
let schemaInitPromise = null;

export default {
  async scheduled(controller, env, ctx) {
    console.log(`[Cron Trigger] 定时任务触发: ${new Date().toISOString()}`);
    const task = scanAndNotify(env, { isCron: true }).catch((err) => {
      console.error('[Cron Trigger Error] 执行失败:', err);
    });
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(task);
    } else {
      await task;
    }
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/favicon.ico' || url.pathname === '/robots.txt') {
      return new Response(null, { status: 204 });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    // 调试与测试参数:
    // ?test=1 / ?ping=true -> 连通性测试     ?id=xxx -> 触发指定提醒
    // ?force=true          -> 强制触发全部   ?token=xxx -> 鉴权（配置 ADMIN_TOKEN 后必填）
    const params = url.searchParams;
    const isPing = params.get('test') === '1' || params.get('ping') === 'true';
    const testId = params.get('id');
    const forceAll = params.get('force') === 'true' || params.get('all') === 'true';

    const needsAuth = isPing || Boolean(testId) || forceAll || request.method === 'POST';
    if (needsAuth && !checkAdmin(request, url, env)) {
      return jsonResponse(
        { success: false, error: '未授权：请在 Worker 变量中配置 ADMIN_TOKEN，并在请求中携带 ?token=<ADMIN_TOKEN> 或 X-Admin-Token 请求头' },
        401
      );
    }

    if (isPing) {
      return handlePing(env);
    }

    const result = await scanAndNotify(env, { targetId: testId, forceAll, isCron: false });
    return jsonResponse(result, result.success ? 200 : 500);
  },
};

function checkAdmin(request, url, env) {
  const expected = env.ADMIN_TOKEN;
  if (!expected) return true; // 未配置时不启用鉴权，保持向后兼容
  const provided = url.searchParams.get('token') || request.headers.get('x-admin-token') || '';
  return safeEqual(provided, expected);
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function handlePing(env) {
  const topic = env.NTFY_TOPIC;
  if (!topic) {
    return jsonResponse({
      success: false,
      error: '未配置环境变量 NTFY_TOPIC，请在 Worker 的 Settings -> Variables 中添加 NTFY_TOPIC',
    }, 400);
  }

  const server = normalizeServer(env.NTFY_SERVER);
  const timezone = env.TIMEZONE || DEFAULT_TIMEZONE;
  const pushRes = await pushToNtfy(
    { server, topic, token: env.NTFY_TOKEN },
    'ntfy 连通性测试成功',
    `Cloudflare Worker 已成功连通 ntfy 服务器。\n当前服务器时间: ${new Date().toLocaleString('zh-CN', { timeZone: timezone })}`,
    { priority: '4' }
  );

  return jsonResponse({
    success: pushRes.ok,
    ntfyServer: server,
    ntfyTopic: topic,
    responseStatus: pushRes.status,
    error: pushRes.error || null,
    message: pushRes.ok ? '测试推送已成功发出！请检查手机 ntfy App' : '测试推送发送失败，请检查 NTFY_TOPIC 或网络连接',
  });
}

/**
 * 核心调度入口：扫描提醒 -> 判定 -> 并发推送 -> 批量落库
 */
async function scanAndNotify(env, options = {}) {
  const db = getD1(env);
  if (!db) {
    const error = '未检测到 D1 数据库绑定！请在 Worker 的 Settings -> Bindings 中绑定数据库，变量名设置为 "DB"';
    console.error(`[Scan Error] ${error}`);
    return { success: false, error };
  }

  const topic = env.NTFY_TOPIC;
  if (!topic) {
    const error = '未配置环境变量 NTFY_TOPIC！请在 Worker 的 Settings -> Variables 中添加变量 NTFY_TOPIC';
    console.error(`[Scan Error] ${error}`);
    return { success: false, error };
  }

  await ensureWorkerTables(db);

  const cfg = { server: normalizeServer(env.NTFY_SERVER), topic, token: env.NTFY_TOKEN };
  const timezone = env.TIMEZONE || DEFAULT_TIMEZONE;
  const nowInfo = getCurrentTimeInfo(timezone);

  console.log(`[Scan Start] 时区: ${timezone}, 日期: ${nowInfo.dateStr}, 时刻: ${nowInfo.timeStr}, 周${nowInfo.dayOfWeek}`);

  const report = {
    success: true,
    timestamp: new Date().toISOString(),
    serverTime: nowInfo.fullStr,
    timezone,
    today: nowInfo.dateStr,
    currentTime: nowInfo.timeStr,
    remindersProcessed: [],
  };

  try {
    // 1. 取提醒项
    let reminders = [];
    try {
      const { results } = options.targetId
        ? await db.prepare('SELECT * FROM reminders WHERE id = ?').bind(options.targetId).all()
        : await db.prepare('SELECT * FROM reminders WHERE enabled = 1').all();
      reminders = results || [];
    } catch (err) {
      console.warn('[DB Query Error] 读取 reminders 失败:', err.message);
      return { success: false, error: err.message };
    }

    if (reminders.length === 0) {
      console.log('[Reminders] 当前无匹配的提醒项');
      return report;
    }

    // 2. 一次性加载关联数据（单次 batch 往返；失败则降级为逐个容错加载）
    const { habitsMap, challengesMap, todayCheckinsMap, todayLeavesHabitIds } =
      await loadContextData(db, nowInfo.dateStr);

    // 3. 判定阶段：只做判断与文案拼装，不做 IO
    const pending = [];
    let digestCache = null;

    for (const rem of reminders) {
      const remId = rem.id;
      const title = rem.title || '自律提醒';
      const remTime = normalizeTime(rem.time || '08:00');
      const repeatType = rem.repeat_type || rem.repeatType || 'daily';
      const repeatDays = safeParseJson(rem.repeat_days || rem.repeatDays, [1, 2, 3, 4, 5, 6, 7]);
      const monthlyDays = safeParseJson(rem.monthly_days || rem.monthlyDays, []);
      const notes = (rem.notes || '').trim();
      const associatedHabitId = rem.associated_habit_id;
      const isDebugRun = Boolean(options.targetId) || Boolean(options.forceAll);

      // --- A. 时间匹配 ---
      if (!isDebugRun) {
        if (remTime !== nowInfo.timeStr) continue;

        // 同分钟防重：严格相等比较，避免子串误判
        if (rem.last_triggered_at === `${nowInfo.dateStr} ${nowInfo.timeStr}`) {
          console.log(`[Reminders] 提醒「${title}」本分钟已推送过，跳过防重`);
          continue;
        }
      }

      // --- B. 重复频次规则 ---
      if (!isDebugRun) {
        const skipReason = getRepeatSkipReason(repeatType, repeatDays, monthlyDays, nowInfo);
        if (skipReason) {
          report.remindersProcessed.push({ id: remId, title, status: 'skipped', reason: skipReason });
          continue;
        }
      }

      // --- C. 按类型生成推送任务 ---
      // 类型 1: 汇总提醒
      if (associatedHabitId === 'all_unfinished' || rem.category === 'digest') {
        if (!digestCache) {
          digestCache = {
            habits: getTodayUnfinishedHabits(habitsMap, todayCheckinsMap, todayLeavesHabitIds, nowInfo.dateObj),
            challenges: getTodayUnfinishedChallenges(challengesMap, todayCheckinsMap, nowInfo.dateStr),
          };
        }
        const { habits: unfinishedHabits, challenges: unfinishedChallenges } = digestCache;
        const totalUnfinished = unfinishedHabits.length + unfinishedChallenges.length;

        if (totalUnfinished === 0) {
          report.remindersProcessed.push({
            id: remId,
            title,
            type: 'summary',
            status: 'skipped',
            reason: '今日所有计划习惯打卡与极限挑战已全部完成，免打扰！',
          });
          continue;
        }

        const listText = buildDigestList(unfinishedHabits, unfinishedChallenges);
        const message = notes
          ? `${notes}\n\n今日待完成清单：\n${listText}`
          : `今日待完成清单：\n${listText}`;

        pending.push({
          remId,
          title,
          type: 'summary',
          priority: '3',
          pushTitle: `${title} (${totalUnfinished}项待完成)`,
          message,
          extra: {
            unfinishedCount: totalUnfinished,
            unfinishedHabitsCount: unfinishedHabits.length,
            unfinishedChallengesCount: unfinishedChallenges.length,
          },
        });
        continue;
      }

      // 类型 2a: 关联具体习惯
      const habitKey = associatedHabitId != null ? String(associatedHabitId) : null;
      if (habitKey && habitsMap.has(habitKey)) {
        const linkedHabit = habitsMap.get(habitKey);

        if (linkedHabit.archived) {
          pushSkip(report, remId, title, 'habit_linked', `关联习惯「${linkedHabit.title}」已归档`);
          continue;
        }

        // 已提前打卡（部分完成也算已响应，避免重复打扰）
        if (todayCheckinsMap.has(habitKey)) {
          pushSkip(report, remId, title, 'habit_linked', `关联习惯「${linkedHabit.title}」今日已打卡，智能静音`);
          continue;
        }

        if ((rem.skip_on_leave ?? 1) !== 0 && todayLeavesHabitIds.has(habitKey)) {
          pushSkip(report, remId, title, 'habit_linked', `关联习惯「${linkedHabit.title}」今日已请假，智能免打扰`);
          continue;
        }

        if ((rem.skip_on_rest ?? 1) !== 0 && !isHabitScheduledForDate(linkedHabit, nowInfo.dateObj)) {
          pushSkip(report, remId, title, 'habit_linked', `关联习惯「${linkedHabit.title}」今日处于轮休日/非执行日，智能静音`);
          continue;
        }

        pending.push({
          remId,
          title,
          type: 'habit_linked',
          priority: '4',
          pushTitle: title,
          message: notes || `时间到：${remTime}，该开始「${linkedHabit.title}」了，专注达成每日目标！`,
        });
        continue;
      }

      // 类型 2b: 关联极限挑战
      if (habitKey && challengesMap.has(habitKey)) {
        const linkedChallenge = challengesMap.get(habitKey);

        if (linkedChallenge.status !== 'in_progress') {
          pushSkip(report, remId, title, 'challenge_linked', `关联极限挑战「${linkedChallenge.title}」已结束`);
          continue;
        }

        if (linkedChallenge.startDate && linkedChallenge.startDate > nowInfo.dateStr) {
          pushSkip(report, remId, title, 'challenge_linked', `关联极限挑战「${linkedChallenge.title}」尚未开始`);
          continue;
        }

        if (linkedChallenge.lastCheckinDate === nowInfo.dateStr || todayCheckinsMap.has(habitKey)) {
          pushSkip(report, remId, title, 'challenge_linked', `关联极限挑战「${linkedChallenge.title}」今日已攻坚打卡完成，智能静音`);
          continue;
        }

        pending.push({
          remId,
          title,
          type: 'challenge_linked',
          priority: '4',
          pushTitle: title,
          message: notes || `时间到：${remTime}，该开始极限挑战「${linkedChallenge.title}」了，不轻言放弃，拿下今日攻坚！`,
        });
        continue;
      }

      // 类型 3: 独立通知
      pending.push({
        remId,
        title,
        type: 'standalone',
        priority: '4',
        pushTitle: title,
        message: notes || `时间到：${remTime}，保持专注与心流自律！`,
      });
    }

    if (pending.length === 0) {
      console.log(`[Scan Finish] 无待推送项，跳过 ${report.remindersProcessed.length} 项`);
      return report;
    }

    // 4. 并发推送
    const settled = await Promise.allSettled(
      pending.map((job) => pushToNtfy(cfg, job.pushTitle, job.message, { priority: job.priority }))
    );

    // 5. 汇总结果 + 批量落库
    const updates = [];
    let failed = 0;

    settled.forEach((res, idx) => {
      const job = pending[idx];
      const pushResult = res.status === 'fulfilled'
        ? res.value
        : { ok: false, status: 500, error: res.reason?.message || String(res.reason) };

      if (pushResult.ok) {
        updates.push(
          db
            .prepare(
              `UPDATE reminders
               SET last_triggered_at = ?,
                   enabled = CASE WHEN repeat_type = 'once' THEN 0 ELSE enabled END
               WHERE id = ?`
            )
            .bind(`${nowInfo.dateStr} ${nowInfo.timeStr}`, job.remId)
        );
        report.remindersProcessed.push({ id: job.remId, title: job.title, type: job.type, status: 'sent', message: job.message, ...job.extra });
      } else {
        failed++;
        report.remindersProcessed.push({
          id: job.remId,
          title: job.title,
          type: job.type,
          status: 'failed',
          error: pushResult.error || `HTTP ${pushResult.status}`,
        });
      }
    });

    if (updates.length > 0) {
      try {
        await db.batch(updates);
      } catch (err) {
        console.warn('[DB] 批量更新 last_triggered_at 失败:', err.message);
        // 降级为逐条更新，避免防重标记丢失导致重复推送
        for (const stmt of updates) {
          await stmt.run().catch((e) => console.warn('[DB] 单条更新失败:', e.message));
        }
      }
    }

    if (failed > 0) report.success = false;

    console.log(`[Scan Finish] 扫描完成，处理 ${report.remindersProcessed.length} 项，推送成功 ${updates.length} 项，失败 ${failed} 项`);
    return report;
  } catch (err) {
    console.error('[Scan Exception] 异常:', err);
    return { success: false, error: err.message || String(err) };
  }
}

function pushSkip(report, id, title, type, reason) {
  report.remindersProcessed.push({ id, title, type, status: 'skipped', reason });
}

function getRepeatSkipReason(repeatType, repeatDays, monthlyDays, nowInfo) {
  if (repeatType === 'weekdays') {
    if (nowInfo.dayOfWeek < 1 || nowInfo.dayOfWeek > 5) return '仅在工作日提醒 (周一至周五)';
  } else if (repeatType === 'weekly') {
    if (Array.isArray(repeatDays) && !repeatDays.includes(nowInfo.dayOfWeek)) {
      return `今日(周${nowInfo.dayOfWeek})不在指定提醒星期列表中`;
    }
  } else if (repeatType === 'monthly') {
    const dayOfMonth = nowInfo.dateObj.getDate();
    if (Array.isArray(monthlyDays) && monthlyDays.length > 0 && !monthlyDays.includes(dayOfMonth)) {
      return `今日(${dayOfMonth}号)不在每月指定提醒日期列表中`;
    }
  }
  return null;
}

/**
 * 一次性加载习惯/挑战/打卡/请假：优先 db.batch() 单往返，失败降级为逐表容错
 */
async function loadContextData(db, dateStr) {
  const HABIT_COLS = `id, title, frequency, weekly_days, monthly_days, interval_active_days,
    interval_rest_days, start_date, target_count, unit, archived, cultivated, created_at`;
  const CHALLENGE_COLS = `id, title, start_date, end_date, target_count, unit,
    last_checkin_date, completed_days, duration_days, status`;

  try {
    const [habitsRes, challengesRes, checkinsRes, leavesRes] = await db.batch([
      db.prepare(`SELECT ${HABIT_COLS} FROM habits WHERE archived = 0`),
      db.prepare(`SELECT ${CHALLENGE_COLS} FROM challenges WHERE status = 'in_progress'`),
      db.prepare('SELECT habit_id, count FROM checkins WHERE date = ?').bind(dateStr),
      db.prepare('SELECT habit_id FROM leaves WHERE date = ?').bind(dateStr),
    ]);

    return {
      habitsMap: buildHabitsMap(habitsRes?.results || []),
      challengesMap: buildChallengesMap(challengesRes?.results || []),
      todayCheckinsMap: buildCheckinsMap(checkinsRes?.results || []),
      todayLeavesHabitIds: buildLeavesSet(leavesRes?.results || []),
    };
  } catch (err) {
    console.warn('[DB] batch 加载失败，降级为逐表容错加载:', err.message);
    const [habitsMap, challengesMap, todayCheckinsMap, todayLeavesHabitIds] = await Promise.all([
      loadHabitsMap(db),
      loadChallengesMap(db),
      loadTodayCheckins(db, dateStr),
      loadTodayLeaves(db, dateStr),
    ]);
    return { habitsMap, challengesMap, todayCheckinsMap, todayLeavesHabitIds };
  }
}

/** 统一用字符串 key，避免 D1 返回的 id 类型不一致导致 Map 命中失败 */
function buildHabitsMap(rows) {
  const map = new Map();
  for (const h of rows) {
    map.set(String(h.id), {
      ...h,
      id: String(h.id),
      weeklyDays: safeParseJson(h.weekly_days, []),
      monthlyDays: safeParseJson(h.monthly_days, []),
      intervalActiveDays: h.interval_active_days || 3,
      intervalRestDays: h.interval_rest_days || 1,
      startDate: h.start_date,
      targetCount: h.target_count || 1,
      unit: h.unit || '次',
      cultivated: Number(h.cultivated) === 1,
      archived: Number(h.archived) === 1,
    });
  }
  return map;
}

function buildChallengesMap(rows) {
  const map = new Map();
  for (const c of rows) {
    map.set(String(c.id), {
      id: String(c.id),
      title: c.title,
      startDate: c.start_date,
      endDate: c.end_date,
      targetCount: c.target_count || 1,
      unit: c.unit || '次',
      lastCheckinDate: c.last_checkin_date,
      completedDays: c.completed_days || 0,
      durationDays: c.duration_days || 7,
      status: c.status || 'in_progress',
    });
  }
  return map;
}

function buildCheckinsMap(rows) {
  const map = new Map();
  for (const c of rows) {
    const key = String(c.habit_id);
    map.set(key, (map.get(key) || 0) + (c.count || 0));
  }
  return map;
}

function buildLeavesSet(rows) {
  const set = new Set();
  for (const l of rows) set.add(String(l.habit_id));
  return set;
}

/** 构建汇总清单正文，编号统一连续 */
function buildDigestList(unfinishedHabits, unfinishedChallenges) {
  const sections = [];

  if (unfinishedChallenges.length > 0) {
    const lines = unfinishedChallenges.map((item, idx) => {
      const dayInfo = `第${(item.completedDays || 0) + 1}/${item.durationDays || 7}天`;
      const prog = item.targetCount > 1 ? ` · 目标: ${item.targetCount}${item.unit}` : '';
      return `${idx + 1}. 🥊 [挑战] ${item.title} (${dayInfo}${prog})`;
    });
    sections.push(`⚡ 待攻坚挑战 (${unfinishedChallenges.length}项):\n${lines.join('\n')}`);
  }

  if (unfinishedHabits.length > 0) {
    const lines = unfinishedHabits.map((item, idx) => {
      const prog = item.target > 1 ? ` (目标: ${item.target}${item.unit})` : '';
      return `${idx + 1}. 🌱 [习惯] ${item.title}${prog}`;
    });
    sections.push(`🌱 待完成习惯 (${unfinishedHabits.length}项):\n${lines.join('\n')}`);
  }

  return sections.join('\n\n');
}

function getTodayUnfinishedHabits(habitsMap, checkinsMap, leavesHabitIds, dateObj) {
  const list = [];
  for (const habit of habitsMap.values()) {
    if (habit.archived || habit.cultivated) continue;
    if (!isHabitScheduledForDate(habit, dateObj)) continue;
    if (leavesHabitIds.has(habit.id)) continue;
    // 只要今日存在打卡记录即视为已响应，不再列入待完成清单
    if (checkinsMap.has(habit.id)) continue;

    list.push({ id: habit.id, title: habit.title, current: 0, target: habit.targetCount, unit: habit.unit });
  }
  return list;
}

function getTodayUnfinishedChallenges(challengesMap, checkinsMap, dateStr) {
  const list = [];
  for (const challenge of challengesMap.values()) {
    if (challenge.status !== 'in_progress') continue;
    if (challenge.startDate && challenge.startDate > dateStr) continue;
    if (challenge.endDate && challenge.endDate < dateStr) continue;
    if (challenge.lastCheckinDate === dateStr) continue;
    if (checkinsMap.has(challenge.id)) continue;

    list.push({
      id: challenge.id,
      title: challenge.title,
      targetCount: challenge.targetCount,
      unit: challenge.unit,
      completedDays: challenge.completedDays,
      durationDays: challenge.durationDays,
    });
  }
  return list;
}

async function loadHabitsMap(db) {
  try {
    const { results } = await db.prepare('SELECT * FROM habits WHERE archived = 0').all();
    return buildHabitsMap(results || []);
  } catch (err) {
    console.warn('[DB] loadHabitsMap notice:', err.message);
    return new Map();
  }
}

/**
 * 加载进行中的挑战。注意：仅在表查询报错（表不存在）时才回退 user_meta，
 * 表存在但为空属于正常业务状态，不再做无谓的兜底查询。
 */
async function loadChallengesMap(db) {
  try {
    const { results } = await db
      .prepare(`SELECT id, title, start_date, end_date, target_count, unit,
        last_checkin_date, completed_days, duration_days, status
        FROM challenges WHERE status = 'in_progress'`)
      .all();
    return buildChallengesMap(results || []);
  } catch (err) {
    console.warn('[DB] challenges 表不可用，回退 user_meta:', err.message);
  }

  try {
    const metaRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'challenges'").first();
    const parsed = safeParseJson(metaRow?.value, []);
    return buildChallengesMap(
      parsed.filter((c) => c.status === 'in_progress').map((c) => ({
        id: c.id,
        title: c.title,
        start_date: c.startDate || c.start_date,
        end_date: c.endDate || c.end_date,
        target_count: c.targetCount || c.target_count || 1,
        unit: c.unit || '次',
        last_checkin_date: c.lastCheckinDate || c.last_checkin_date,
        completed_days: c.completedDays || c.completed_days || 0,
        duration_days: c.durationDays || c.duration_days || 7,
        status: c.status,
      }))
    );
  } catch (_) {
    return new Map();
  }
}

async function loadTodayCheckins(db, dateStr) {
  try {
    const { results } = await db.prepare('SELECT habit_id, count FROM checkins WHERE date = ?').bind(dateStr).all();
    return buildCheckinsMap(results || []);
  } catch (err) {
    console.warn('[DB] loadTodayCheckins notice:', err.message);
    return new Map();
  }
}

async function loadTodayLeaves(db, dateStr) {
  try {
    const { results } = await db.prepare('SELECT habit_id FROM leaves WHERE date = ?').bind(dateStr).all();
    return buildLeavesSet(results || []);
  } catch (_) {
    try {
      const metaRow = await db.prepare("SELECT value FROM user_meta WHERE key = 'leaves'").first();
      const parsed = safeParseJson(metaRow?.value, []);
      const set = new Set();
      for (const l of parsed) {
        if (l.date === dateStr) set.add(String(l.habitId || l.habit_id));
      }
      return set;
    } catch (_) {
      return new Set();
    }
  }
}

async function pushToNtfy(cfg, title, message, options = {}) {
  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    Title: title,
    Priority: options.priority || '4',
  };
  if (options.tags) headers.Tags = options.tags;
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;

  try {
    const res = await fetch(`${cfg.server}/${encodeURIComponent(cfg.topic)}`, {
      method: 'POST',
      headers,
      body: message,
      signal: AbortSignal.timeout(NTFY_TIMEOUT_MS),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, status: 500, error: err.message };
  }
}

function isHabitScheduledForDate(habit, date) {
  if (habit.archived) return false;

  const checkD = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

  if (habit.startDate) {
    const start = new Date(`${habit.startDate}T00:00:00`);
    start.setHours(0, 0, 0, 0);
    if (checkD.getTime() < start.getTime()) return false;
  }

  const freq = habit.frequency || 'daily';
  if (freq === 'daily') return true;

  if (freq === 'weekdays') {
    const day = checkD.getDay();
    return day >= 1 && day <= 5;
  }

  if (freq === 'weekly_days') {
    if (!habit.weeklyDays || !habit.weeklyDays.length) return true;
    const jsDay = checkD.getDay();
    return habit.weeklyDays.includes(jsDay === 0 ? 7 : jsDay);
  }

  if (freq === 'monthly_days') {
    if (!habit.monthlyDays || !habit.monthlyDays.length) return true;
    return habit.monthlyDays.includes(checkD.getDate());
  }

  if (freq === 'interval_cycle') {
    const active = Math.max(1, habit.intervalActiveDays || 3);
    const rest = Math.max(1, habit.intervalRestDays || 1);
    const cycle = active + rest;

    const startStr = habit.startDate || (habit.created_at ? String(habit.created_at).slice(0, 10) : '2026-01-01');
    const [y, m, d] = startStr.split('-').map(Number);
    const start = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);

    const diff = checkD.getTime() - start.getTime();
    if (diff < 0) return false;
    return Math.floor(diff / 86400000) % cycle < active;
  }

  return true;
}

function normalizeServer(server) {
  return (server || 'https://ntfy.sh').replace(/\/+$/, '');
}

function normalizeTime(timeStr) {
  if (!timeStr) return '08:00';
  const clean = String(timeStr).trim();
  const parts = clean.split(':');
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
  }
  return clean;
}

function getCurrentTimeInfo(timezone = DEFAULT_TIMEZONE) {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('zh-CN', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const map = {};
    for (const p of parts) map[p.type] = p.value;

    const dateStr = `${map.year}-${map.month}-${map.day}`;
    const timeStr = `${String(map.hour).padStart(2, '0')}:${String(map.minute).padStart(2, '0')}`;
    const dateObj = new Date(Number(map.year), Number(map.month) - 1, Number(map.day), 12, 0, 0);
    const jsDay = dateObj.getDay();

    return { dateStr, timeStr, dateObj, dayOfWeek: jsDay === 0 ? 7 : jsDay, fullStr: `${dateStr} ${timeStr}` };
  } catch (err) {
    // 兜底：按 UTC+8 整体偏移，日期与时分保持自洽
    const shifted = new Date(now.getTime() + 8 * 3600 * 1000);
    const dateStr = shifted.toISOString().slice(0, 10);
    const timeStr = shifted.toISOString().slice(11, 16);
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d, 12, 0, 0);
    const jsDay = dateObj.getDay();
    return { dateStr, timeStr, dateObj, dayOfWeek: jsDay === 0 ? 7 : jsDay, fullStr: `${dateStr} ${timeStr}` };
  }
}

function ensureWorkerTables(db) {
  if (!schemaInitPromise) {
    schemaInitPromise = doEnsureWorkerTables(db).catch((err) => {
      schemaInitPromise = null;
      console.warn('[DB Check] ensureWorkerTables:', err.message);
    });
  }
  return schemaInitPromise;
}

async function doEnsureWorkerTables(db) {
  await db.exec(`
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
    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      frequency TEXT DEFAULT 'daily',
      weekly_days TEXT,
      monthly_days TEXT,
      interval_active_days INTEGER DEFAULT 3,
      interval_rest_days INTEGER DEFAULT 1,
      target_count INTEGER DEFAULT 1,
      unit TEXT DEFAULT '次',
      reward_points INTEGER DEFAULT 10,
      archived INTEGER DEFAULT 0,
      start_date TEXT,
      cultivated INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS checkins (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      count INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS leaves (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL,
      date TEXT NOT NULL,
      reason TEXT,
      tag TEXT,
      created_at TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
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
      created_at TEXT NOT NULL
    );
  `);

  // 历史库补字段：先探测，避免每次调用都执行一条必失败的 ALTER
  try {
    const { results } = await db.prepare('PRAGMA table_info(reminders)').all();
    const cols = new Set((results || []).map((r) => r.name));
    if (!cols.has('monthly_days')) {
      await db.exec('ALTER TABLE reminders ADD COLUMN monthly_days TEXT;');
    }
  } catch (_) {
    try {
      await db.exec('ALTER TABLE reminders ADD COLUMN monthly_days TEXT;');
    } catch (__) {}
  }
}

function getD1(env) {
  if (!env) return null;
  for (const key of ['DB', 'habits_d1', 'DATABASE']) {
    if (env[key] && typeof env[key].prepare === 'function') return env[key];
  }
  for (const k of Object.keys(env)) {
    if (env[k] && typeof env[k].prepare === 'function') return env[k];
  }
  return null;
}

function safeParseJson(val, fallback = null) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}
