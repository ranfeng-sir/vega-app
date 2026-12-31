import {ZH_MANUAL} from './manual';
import {ZH_PART1} from './part1';
import {ZH_PART2} from './part2';
import {ZH_PART3} from './part3';
import {ZH_PART4} from './part4';
import {ZH_PART5} from './part5';
import {ZH_PART6} from './part6';
import {ZH_PART7} from './part7';

/**
 * 以英文原文为键的简体中文词典。
 * 合并顺序：自动提取的词条 → 手工校对条目（可覆盖前者）。
 */
export const ZH_CATALOG: Record<string, string> = {
  ...ZH_PART1,
  ...ZH_PART2,
  ...ZH_PART3,
  ...ZH_PART4,
  ...ZH_PART5,
  ...ZH_PART6,
  ...ZH_PART7,
  ...ZH_MANUAL,
};
