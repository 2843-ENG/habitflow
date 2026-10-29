export interface MotivationalQuote {
  id: string;
  category: string;
  quote: string;
  author: string;
  source?: string;
  icon?: string;
}

export const MOTIVATIONAL_QUOTES: MotivationalQuote[] = [
  {
    id: 'q1',
    category: '微习惯的力量',
    quote: '每天进步1%，一年后你将比现在优秀37倍；每天退步1%，一年后你将几乎降为零。',
    author: '詹姆斯·克利尔',
    source: '《原子习惯》',
  },
  {
    id: 'q2',
    category: '日拱一卒',
    quote: '日拱一卒无有尽，功不唐捐终入海。微小的坚持，终将汇聚成难以逾越的壁垒。',
    author: '曾国藩',
    source: '修身家书',
  },
  {
    id: 'q3',
    category: '弹性自律',
    quote: '自律不是冷酷的苛责，而是温柔的节律。允许偶尔请假休整，次日蓄力再发，才是走完全程的智慧。',
    author: '习惯心理学',
    source: '弹性自律法则',
  },
  {
    id: 'q4',
    category: '战胜拖延',
    quote: '种一棵树最好的时间是十年前，其次是现在。开启一个好习惯，最不需要的就是等待“良辰吉日”。',
    author: '非洲谚语',
  },
  {
    id: 'q5',
    category: '内在动机',
    quote: '你不是在完成某项打卡任务，你是在投票决定你未来想成为的那种人。',
    author: '詹姆斯·克利尔',
    source: '《原子习惯》',
  },
  {
    id: 'q6',
    category: '复利效应',
    quote: '人生大部分伟大的成果，都来自于复利。习惯就是自我提升的复利。',
    author: '纳瓦尔·拉维肯',
    source: '《纳瓦尔宝典》',
  },
  {
    id: 'q7',
    category: '心流专注',
    quote: '别去管远方模糊的愿景，专注做好手头清晰可见的这一件事。',
    author: '托马斯·卡莱尔',
  },
  {
    id: 'q8',
    category: '克服阻力',
    quote: '把门槛降到不可能失败为止：只读1页书、只做1个俯卧撑。先开启，再卓越。',
    author: '斯蒂芬·盖斯',
    source: '《微习惯》',
  },
  {
    id: 'q9',
    category: '意志力与心性',
    quote: '自律的顶端不是痛苦的忍受，而是把健康与高效化作如呼吸般自然的本能。',
    author: '稻盛和夫',
    source: '《活法》',
  },
  {
    id: 'q10',
    category: '行动主义',
    quote: '知是行之始，行是知之成。凡事只有真正去做了，身体和大脑才算真正懂了。',
    author: '王阳明',
    source: '传习录',
  },
  {
    id: 'q11',
    category: '坚持的艺术',
    quote: '许多人以为坚持靠的是钢铁般的毅力，其实真正长久的坚持靠的是对自己的体恤与正反馈。',
    author: '行为设计学',
  },
  {
    id: 'q12',
    category: '长期主义',
    quote: '人们总是高估一年能做的事，却往往低估十年能达成的奇迹。',
    author: '比尔·盖茨',
  },
  {
    id: 'q13',
    category: '精神韧性',
    quote: '那些听不见音乐的人，以为跳舞的人疯了。不必在意他人眼光，守好自己的成长时区。',
    author: '尼采',
  },
  {
    id: 'q14',
    category: '两分钟定律',
    quote: '当你不想开始时，告诉自己只要专注两分钟。大部分时候，最难的一步仅仅是拉开序幕。',
    author: '戴维·艾伦',
    source: '《搞定》',
  },
  {
    id: 'q15',
    category: '自我接纳',
    quote: '哪怕今天只完成了10%，也胜过完美的0%。在自律的道路上，不中断比大跨步更珍贵。',
    author: '福格行为模型',
    source: 'B.J. Fogg',
  },
  {
    id: 'q16',
    category: '心智觉醒',
    quote: '痛苦不会凭空消失，要么转化为自律的汗水，要么沉淀为遗憾的泪水。',
    author: '吉姆·罗恩',
  },
  {
    id: 'q17',
    category: '知行合一',
    quote: '不要用战术上的勤奋掩盖战略上的懒惰，也不要用无休止的计划替代当下的行动。',
    author: '现代成长论',
  },
  {
    id: 'q18',
    category: '觉察当下',
    quote: '过去已去，未来未至。你唯一能掌控的就是此时此刻你的每一次选择。',
    author: '埃克哈特·托利',
    source: '《当下的力量》',
  },
  {
    id: 'q19',
    category: '习惯触发器',
    quote: '好习惯是环境设计的产物。把有益的事物摆在触手可及之处，让自律变得阻力最小。',
    author: '行为心理学',
  },
  {
    id: 'q20',
    category: '能量管理',
    quote: '重要的不是时间管理，而是能量管理。保持好睡眠与好心情，才是自律最坚实的基石。',
    author: '吉姆·洛尔',
    source: '《精力管理》',
  }
];

export function getRandomQuote(excludeId?: string): MotivationalQuote {
  const pool = excludeId
    ? MOTIVATIONAL_QUOTES.filter((q) => q.id !== excludeId)
    : MOTIVATIONAL_QUOTES;
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex] || MOTIVATIONAL_QUOTES[0];
}
