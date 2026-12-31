/**
 * 手工维护的动态文案模板（相对时间、搜索框无障碍标签等）。
 * 源串与译文都用 {0}、{1} 表示依次出现的变量。
 */
export const ZH_MANUAL_PATTERNS: ReadonlyArray<readonly [string, string]> = [
  ['{0}d ago', '{0} 天前'],
  ['{0}h ago', '{0} 小时前'],
  ['{0}m ago', '{0} 分钟前'],
  ['{0}s ago', '{0} 秒前'],
  ['In {0}h {1}m', '{0} 小时 {1} 分钟后'],
  ['In {0}h', '{0} 小时后'],
  ['In {0}m', '{0} 分钟后'],
  ['{0} minutes', '{0} 分钟'],
  ['Search query: {0}', '搜索关键词：{0}'],
];
