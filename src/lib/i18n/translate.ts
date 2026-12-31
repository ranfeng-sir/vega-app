import {ZH_CATALOG} from './zh';
import {ZH_PATTERNS} from './zhPatterns';
import {ZH_MANUAL_PATTERNS} from './zhManualPatterns';

const ALL_PATTERNS = [...ZH_PATTERNS, ...ZH_MANUAL_PATTERNS];

let catalogMap: Map<string, string> | null = null;
let normalizedMap: Map<string, string> | null = null;
let compiledPatterns: Array<{regex: RegExp; replacement: string}> | null = null;

function getCatalog(): Map<string, string> {
  if (!catalogMap) {
    catalogMap = new Map(Object.entries(ZH_CATALOG));
  }
  return catalogMap;
}

function getNormalizedCatalog(): Map<string, string> {
  if (!normalizedMap) {
    normalizedMap = new Map();
    for (const [key, value] of getCatalog()) {
      normalizedMap.set(key.replace(/\s+/g, ' ').trim(), value);
    }
  }
  return normalizedMap;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 把 `Season {0}` 这样的模板编译成整串匹配的正则；`{0}` 对应捕获组。
 * 捕获组使用惰性匹配，并且不能跨行。
 */
function compilePattern(template: string): RegExp {
  const parts = template.split(/\{(\d+)\}/);
  let source = '^';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      source += escapeRegExp(parts[i]).replace(/\s+/g, '\\s+');
    } else {
      source += '([\\s\\S]+?)';
    }
  }
  source += '$';
  return new RegExp(source);
}

function getPatterns(): Array<{regex: RegExp; replacement: string}> {
  if (!compiledPatterns) {
    compiledPatterns = ALL_PATTERNS.map(([source, target]) => ({
      regex: compilePattern(source),
      replacement: target,
    }));
    // 更具体（模板更长）的规则优先，避免 `Open {0}` 抢在 `Open {0} in browser` 前面。
    compiledPatterns.sort((a, b) => b.regex.source.length - a.regex.source.length);
  }
  return compiledPatterns;
}

function lookupCore(core: string): string | undefined {
  const direct = getCatalog().get(core);
  if (direct !== undefined) {
    return direct;
  }
  const normalized = core.replace(/\s+/g, ' ').trim();
  if (normalized !== core) {
    return getNormalizedCatalog().get(normalized);
  }
  return undefined;
}

function applyPatterns(core: string): string | undefined {
  for (const {regex, replacement} of getPatterns()) {
    const match = regex.exec(core);
    if (match) {
      // 替换 {0}、{1} ……
      return replacement.replace(
        /\{(\d+)\}/g,
        (_m, index) => match[Number(index) + 1] ?? '',
      );
    }
  }
  return undefined;
}

/** 把单个英文文案翻译为中文；没有命中词典时返回原文。 */
export function translateToZh(text: string): string {
  if (!text || !/[A-Za-z]/.test(text)) {
    return text;
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return text;
  }
  // 保留首尾空白（JSX 中 "Hello {name}" 之类的片段）。
  const leading = text.slice(0, text.indexOf(trimmed[0]));
  const trailing = text.slice(text.lastIndexOf(trimmed[trimmed.length - 1]) + 1);
  const core = trimmed;
  const hit = lookupCore(core) ?? applyPatterns(core);
  if (hit === undefined) {
    return text;
  }
  return leading + hit + trailing;
}

/** 测试/调试用：词典条目数量。 */
export function catalogSize(): number {
  return getCatalog().size + ZH_PATTERNS.length;
}
