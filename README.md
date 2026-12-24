# 自律流 (HabitFlow / Natural Habits) 🌿

> 一款融入自然主义美学、心流复盘、正向激励与 Cloudflare D1 边缘云同步的现代化全栈个人自律与习惯养成应用。配合 **ntfy 智能提醒中心与后台 Worker 定时调度**，实现手机、手表、电脑多端全自动准时推送。

---

## 📑 目录

- [📖 项目简介](#-项目简介)
- [✨ 核心功能亮点](#-核心功能亮点)
- [🏗️ 系统架构图解](#️-系统架构图解)
- [🚀 极速上手：本地运行](#-极速上手本地运行)
- [📚 生产部署实战全教程（重磅）](#-生产部署实战全教程重磅)
  - [步骤 1：创建与初始化 Cloudflare D1 数据库](#步骤-1创建与初始化-cloudflare-d1-数据库)
  - [步骤 2：部署 Cloudflare Pages 前端与 API](#步骤-2部署-cloudflare-pages-前端与-api)
  - [步骤 3：配置 ntfy 接收端（手机/电脑/平板）](#步骤-3配置-ntfy-接收端手机电脑平板)
  - [步骤 4：部署与配置 `ntfy-worker.js` 定时推送调度器](#步骤-4部署与配置-ntfy-workerjs-定时推送调度器)
- [⏰ 智能提醒中心与习惯联动指南](#-智能提醒中心与习惯联动指南)
- [⚙️ 环境变量与参数字典](#️-环境变量与参数字典)
- [🔒 安全口令与多端访问](#-安全口令与多端访问)
- [🛠️ 技术栈与目录架构](#️-技术栈与目录架构)

---

## 📖 项目简介

**自律流 (HabitFlow)** 旨在帮助用户告别传统打卡工具的枯燥、机械与焦虑感，以**生机自然、专注心流、智能提醒与正向能量激励**为核心。

- **多端秒级同步**：基于 Cloudflare 边缘分布式架构，兼具 LocalStorage 离线极速体验与 Cloudflare D1 数据库多端实时同步。
- **智能提醒守护**：告别遗忘！通过 Cloudflare Worker + ntfy 实现手机息屏推送，支持**已打卡自动静音**、**请假/轮休跳过**及**每日未打卡清单自动汇总**。
- **心流正向回馈**：打卡积攒能量积分，在心愿集市兑换奖励卡牌，经历从「🌱 初醒嫩芽」到「🍃 恒久绿境」的自律境界成长。

---

## ✨ 核心功能亮点

### 1. 🌿 自然主义美学与多主题
* **自然调色盘**：鼠尾草绿 (Sage)、琥珀暖黄 (Amber)、岩石冷灰 (Stone)、陶土赤红 (Terracotta) 4 种主色调。
* **深浅模式自适应**：支持浅色、深色模式与跟随系统，内置微交互动效与五彩纸屑庆祝。

### 2. 📋 今日打卡与弹性周期
* **丰富周期设定**：每日执行、工作日 (周一至周五)、每周指定星期几、每月指定号数、间隔轮休循环（如做3休1）。
* **贴心请假与缓一天机制**：生病、加班或出差时可申请请假，**保全连续打卡天数 (Streak)**，告别断签焦虑。
* **自定义卡片背景**：支持为习惯设置专属图片封面与位置微调。

### 3. 🔔 智能提醒中心 (Reminder Hub)
* **精确时间推送**：支持设置多组自定义定时提醒（如 `07:30 晨读`、`12:00 喝水`、`21:00 待办汇总`）。
* **智能联动静音**：
  * **已完成打卡静音**：今日若已提前完成该习惯，到达提醒时刻自动免打扰跳过。
  * **请假/轮休日静音**：处于请假或非执行日状态时，自动静音跳过。
* **全量未完成待办清单汇总**：支持一键生成并推送今日剩余未打卡习惯列表。

### 4. ⚡ 极限攻坚挑战
* 专为高难度习惯设立的挑战专区，提供 7 天、21 天、30 天、100 天阶梯目标，通关获得高额自律积分大奖。

### 5. 🎁 能量集市与心愿卡包
* 打卡赚取能量积分，兑换自定义奖励卡牌（青铜、白银、黄金、钻石卡），存入个人卡包并随时核销兑现。

---

## 🏗️ 系统架构图解

```text
┌────────────────────────────────────────────────────────┐
│             用户终端 (Web / PWA / 移动端)                │
│    React 19 + Tailwind CSS + Lucide Icons + Vite 6     │
└──────────────────────────┬─────────────────────────────┘
                           │ 
             HTTP REST API │ (Pages Functions / Express)
                           ▼
┌────────────────────────────────────────────────────────┐
│           Cloudflare D1 边缘数据库 (SQLite)             │
│   habits / checkins / reminders / challenges / leaves  │
└──────────────────────────┬─────────────────────────────┘
                           │ 
             每分钟定时读取 │ (Cron: * * * * *)
                           ▼
┌────────────────────────────────────────────────────────┐
│            Cloudflare Worker (ntfy-worker.js)          │
│   1. 比对当前时间与提醒规则 (HH:mm)                       │
│   2. 智能检查：已打卡？请假？轮休？(命中则智能跳过)       │
│   3. 扫描今日未打卡待办清单 (按需汇总)                   │
└──────────────────────────┬─────────────────────────────┘
                           │ 
                 Webhook / │ Push Notification
                           ▼
┌────────────────────────────────────────────────────────┐
│            ntfy 推送服务器 (ntfy.sh / 自建)             │
│      🔔 手机 App / 桌面通知 / 手表震动实时接收            │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 极速上手：本地运行

### 1. 克隆并安装依赖
```bash
git clone <repository-url>
cd habitflow
npm install
```

### 2. 启动（Node.js 后端 + PostgreSQL）
```bash
npm run dev
```
启动后在浏览器打开 `http://localhost:3000` 即可使用。

> **数据存储**：`server.ts` 已改写为 **Node.js (Express) + PostgreSQL** 后端，不再依赖 Cloudflare D1。
> - 数据库连接在 `.env` 的 `DATABASE_URL` 中配置（支持 `sslmode=require` 自签证书场景），监听端口由 `PORT` 控制（默认 `3000`）。
> - 启动时会自动执行 `db/schema.sql`（幂等建表 + 注入预设分类与默认密码 `admin`），无需手动初始化。
> - 接口路径、鉴权方式（PBKDF2 密码哈希 + HMAC 会话 Token + Cookie/Bearer）与 Cloudflare Pages Functions 版本完全一致，前端代码无需任何改动。
> - 习惯背景图等上传文件落盘到 `.data/r2_storage/`（原 R2 的本地模拟），通过 `/api/r2/:key` 访问。
> - 云端冗余：远程 PostgreSQL 单次查询往返约 0.5s，后端已将高频读写合并为单条 SQL（CTE 写入 + 版本号合并、`/api/data` 单查询聚合），尽量降低交互延迟。
> - `functions/` 与 `ntfy-worker.js` 保留，仍可用于 Cloudflare D1/Worker 部署方案。

---

## 📚 生产部署实战全教程（重磅）

本章节将手把手带你完成 **Cloudflare D1 数据库创建**、**Pages 前端部署**、**ntfy 推送配置** 以及 **ntfy-worker 定时任务** 的全套上线流程。

---

### 步骤 1：创建与初始化 Cloudflare D1 数据库

Cloudflare D1 是部署在边缘的高性能 SQL 数据库，具备免费额度且全球低延迟。

#### 1.1 登录 Cloudflare CLI 并创建数据库
在本地终端执行：
```bash
# 登录 Cloudflare 账号（按提示在浏览器完成授权）
npx wrangler login

# 创建名为 habitflow-db 的 D1 数据库
npx wrangler d1 create habitflow-db
```
执行后控制台会输出类似如下信息：
```text
[[d1_databases]]
binding = "DB"
database_name = "habitflow-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

#### 1.2 导入数据库初始化表结构
使用项目内置的 `public/schema.sql` 对远端 D1 进行建表与初始化：
```bash
npx wrangler d1 execute habitflow-db --remote --file=./public/schema.sql
```
> 💡 **提示**：控制台输出 `Executing on remote database... Success!` 即表示习惯表、打卡表、提醒表等全部 10 张核心数据表初始化完毕。

---

### 步骤 2：部署 Cloudflare Pages 前端与 API

#### 2.1 将代码推送到 GitHub 仓库
```bash
git add .
git commit -m "feat: complete habitflow app"
git push origin main
```

#### 2.2 在 Cloudflare 控制台创建 Pages 项目
1. 打开 [Cloudflare Dashboard](https://dash.cloudflare.com/)，进入 **Workers & Pages** -> **Create application** -> **Pages** -> **Connect to Git**。
2. 选择你的 GitHub 仓库并进入构建配置页：
   * **Framework preset（框架预设）**：选择 `Vite`
   * **Build command（构建命令）**：`npm run build`
   * **Build output directory（输出目录）**：`dist`
   * **Node.js Version**：在 Environment variables 中可添加 `NODE_VERSION` = `20`
3. 点击 **Save and Deploy** 开始初次构建。

#### 2.3 绑定 D1 数据库到 Pages
构建完成后，让 Pages Functions 能够读写 D1 数据库：
1. 进入该 Pages 项目的 **Settings** -> **Functions**。
2. 找到 **D1 Database Bindings（D1 数据库绑定）**，点击 **Add binding**：
   * **Variable name（变量名）**：必须填 `DB`（全大写）
   * **D1 database**：选择在步骤 1 中创建的 `habitflow-db`
3. 点击 **Save**，然后进入 **Deployments** 重新部署（Retry deployment）使绑定生效。

---

### 步骤 3：配置 ntfy 接收端（手机/电脑/平板）

ntfy 是一款开源、极简、免注册的多端推送服务，支持 Android、iOS、Web 及桌面端。

1. **下载安装客户端**：
   * **Android**：可在 Google Play 或 F-Droid 搜索 `ntfy` 安装（支持常驻后台即时震动）。
   * **iOS**：在 App Store 搜索 `ntfy` 安装。
   * **Web/电脑端**：直接在浏览器访问 [https://ntfy.sh](https://ntfy.sh) 或 [https://ntfy.tedomum.fr](https://ntfy.tedomum.fr)。
2. **订阅属于你的专属 Topic（主题名）**：
   * 在 App 内点击「+」添加订阅。
   * 设定一个独一无二的主题名称（建议包含随机字符防止被他人猜到），例如：`my-habit-flow-789a`。
   * 点击 **Subscribe (订阅)**。

---

### 步骤 4：部署与配置 `ntfy-worker.js` 定时推送调度器

为了让系统能在设定的时间（如 08:00）自动触发推送，我们需要将根目录下的 `ntfy-worker.js` 部署为一个 Cloudflare Worker，并开启 Cron 每分钟定时触发。

#### 4.1 在 Cloudflare Dashboard 创建 Worker
1. 进入 **Workers & Pages** -> **Create application** -> **Create Worker**。
2. 命名为 `habitflow-ntfy-worker`，点击 **Deploy**。
3. 点击 **Edit code**，将本项目根目录下的 **`ntfy-worker.js` 中的全部代码**复制粘贴进去，覆盖原有内容，然后点击 **Save and deploy**。

#### 4.2 绑定 D1 数据库到 Worker
1. 返回该 Worker 的管理页面，进入 **Settings** -> **Bindings**（或 **Variables & Secrets** 旁边的 Bindings）。
2. 点击 **Add** -> 选择 **D1 Database**：
   * **Variable name**：填 `DB`（必须与代码一致，大写）
   * **D1 Database**：选择 `habitflow-db`
3. 点击 **Save** 保存。

#### 4.3 配置环境变量 (Environment Variables)
在 Worker 的 **Settings** -> **Variables and Secrets** 中添加以下环境变量：

| 变量名 | 必填 | 示例值 | 作用说明 |
| :--- | :---: | :--- | :--- |
| `NTFY_TOPIC` | **是** | `my-habit-flow-789a` | 你在 ntfy App 中订阅的主题名 |
| `NTFY_SERVER` | 否 | `https://ntfy.sh` 或 `https://ntfy.tedomum.fr` | ntfy 服务地址（默认使用 ntfy.sh） |
| `NTFY_TOKEN` | 否 | `tk_xxxxxx` | 若使用私有或带密码的 ntfy 服务器时配置 |
| `TIMEZONE` | 否 | `Asia/Shanghai` | 时区设置，默认东八区北京时间 |

> 💡 **无需单独配置推送时间**：所有提醒（包括「汇总提醒」、「任务联动提醒」、「独立通知」）完全在前端的「🔔 提醒中心」可视化创建与管理，Worker 自动根据 D1 中的设定准时触发。

#### 4.4 配置 Cron Triggers (每分钟定时触发)
1. 在 Worker 页面进入 **Settings** -> **Triggers**（触发器）。
2. 在 **Cron Triggers** 区域点击 **Add Cron Trigger**。
3. 填入 Cron 表达式：
   ```cron
   * * * * *
   ```
   （表示每分钟执行一次，精确比对当前时刻与提醒表中的时间）。
4. 点击 **Add Trigger**。

#### 4.5 测试与诊断
部署完成后，你可以在浏览器中直接访问该 Worker 的域名或调用测试接口：
* **测试 ntfy 连通性**：在浏览器打开 `https://<你的worker域名>.workers.dev/?test=1`
* **强制触发并输出执行诊断**：打开 `https://<你的worker域名>.workers.dev/?force=true`
* 控制台将返回详细的 JSON 执行报告，手机端也将立即收到测试通知！

---

## ⏰ 智能提醒中心与习惯联动指南

进入应用的「🔔 提醒中心」看板，即可可视化管理所有定时提醒与推送寄语：

```text
[ 新建提醒弹窗 ]
├── 提醒名称：例如「早起温水与深呼吸」
├── 触发时间：选择或手动输入 07:30
├── 重复频次：每天 / 工作日 / 每周指定日 / 仅一次
├── 关联已有习惯（智能联动）：
│   ├── [独立提醒]：仅按时间提醒，不联动习惯
│   ├── [指定具体习惯]：
│   │   ├── 开启「习惯已打卡静音」：若早上已提前打卡，07:30 不再打扰
│   │   ├── 开启「习惯请假时静音」：当天请假则自动跳过
│   │   └── 开启「习惯轮休时静音」：处于间隔休息日自动跳过
│   └── [📋 今日未完成习惯与待办汇总]：
│       └── 在指定时间扫描并汇总剩余待办清单，全部完成则自动免打扰
└── 提醒寄语：自定义通知栏正文（如「喝一杯温水，唤醒身体机能！」）
```

---

## ⚙️ 环境变量与参数字典

### Cloudflare Pages / Functions 端
| 环境变量名 | 类型 | 说明 |
| :--- | :--- | :--- |
| `DB` | D1 Binding | 绑定的 Cloudflare D1 数据库实例 |
| `NODE_VERSION` | Plaintext | 建议设为 `20` |

### Cloudflare Worker (`ntfy-worker.js`) 端
| 环境变量名 | 默认值 | 作用说明 |
| :--- | :--- | :--- |
| `NTFY_TOPIC` | **无 (必填)** | 接收推送的 ntfy Topic 名称 |
| `NTFY_SERVER` | `https://ntfy.tedomum.fr` | ntfy 服务器根地址 |
| `NTFY_TOKEN` | `空` | ntfy Bearer 鉴权 Token |
| `TIMEZONE` | `Asia/Shanghai` | 计算时间与周几所依赖的时区 |
| `HABIT_DIGEST_TIME`| `21:00` | 每日未完成习惯汇总推送时间（格式 `HH:mm`） |

---

## 🔒 安全口令与多端访问

1. **初始默认密码**：`admin`
2. **修改安全密码**：
   * 登录后点击左侧底部或右上角个人头像，选择「修改密码」。
   * 输入当前密码及新密码，系统将实时同步更新到 D1 数据库及本地安全缓存。
3. **数据导入导出**：
   * 点击导航栏「云端同步」，可随时一键导出全量数据或下载 D1 SQL 迁移备份文件。

---

## 🛠️ 技术栈与目录架构

```text
├── functions/api/[[route]].ts   # Cloudflare Pages Functions 全功能 REST 路由
├── public/
│   ├── schema.sql               # Cloudflare D1 完整数据库建表与初始数据 SQL
│   └── favicon.svg              # 站点矢量图标
├── src/
│   ├── components/
│   │   ├── AppSidebar.tsx       # 侧边导航与自律生命境界展示
│   │   ├── TodayHabits.tsx      # 今日自律打卡看板与快捷操作
│   │   ├── HabitsOverview.tsx   # 习惯总览、卡片与完成率
│   │   ├── RemindersView.tsx    # 提醒中心看板主视图
│   │   ├── ReminderModal.tsx    # 新建/编辑提醒与智能联动配置弹窗
│   │   ├── CustomSelect.tsx     # 高定制现代下拉选择组件
│   │   ├── ChallengesView.tsx   # 极限挑战专区
│   │   ├── PointsShop.tsx       # 自律集市与心愿卡包兑换
│   │   ├── HabitTimelineModal.tsx # 习惯历史足迹月历弹窗
│   │   ├── HabitLeaveModal.tsx  # 习惯申请请假弹窗
│   │   ├── LoginPage.tsx        # 安全口令验证界面
│   │   └── ChangePasswordModal.tsx # 口令修改弹窗
│   ├── services/
│   │   ├── authService.ts       # 权限与密码验证服务
│   │   └── cloudflareD1.ts      # Cloudflare D1 客户端 SDK
│   ├── storage.ts               # 本地存储适配、业务状态机与聚合计算
│   ├── types.ts                 # 领域模型 TypeScript 类型定义
│   ├── App.tsx                  # 顶层状态与路由入口
│   └── main.tsx                 # React DOM 渲染入口
├── ntfy-worker.js               # Cloudflare Worker 后台定时扫描与 ntfy 智能推送引擎
├── server.ts                    # 本地全栈开发与生产 Node.js 服务
├── package.json                 # 项目依赖配置
└── README.md                    # 项目说明与实战部署指南
```

---

## 📄 开源许可证

本项目采用 [MIT License](LICENSE) 开源协议。祝你在自然流动的节律中，轻松养成受益一生的好习惯！🌿
