import type {ReactNode} from 'react';
import {NativeModules} from 'react-native';
import {create} from 'zustand';
import {SettingsKeys} from '../storage/settingsKeys';
import {translateToZh} from './translate';

export type LanguagePreference = 'system' | 'zh' | 'en';
export type ResolvedLanguage = 'zh' | 'en';

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  value: LanguagePreference;
  label: string;
  description: string;
}> = [
  {
    value: 'system',
    label: 'System default',
    description: 'Follow your device language',
  },
  {value: 'zh', label: '简体中文', description: '简体中文界面'},
  {value: 'en', label: 'English', description: 'English interface'},
];

function normalizePreference(value: unknown): LanguagePreference {
  return value === 'zh' || value === 'en' || value === 'system' ? value : 'system';
}

type StorageLike = {
  getString: (key: string) => string | undefined;
  setString: (key: string, value: string) => void;
};

/**
 * 延迟加载主存储：单元测试环境不一定安装 MMKV 原生模块，
 * 加载失败时按默认语言处理，避免整个模块导入崩溃。
 */
function getMainStorage(): StorageLike | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('../storage/StorageService');
    return mod?.mainStorage as StorageLike | undefined;
  } catch {
    return undefined;
  }
}

function readStoredPreference(): LanguagePreference {
  try {
    return normalizePreference(getMainStorage()?.getString(SettingsKeys.LANGUAGE));
  } catch {
    return 'system';
  }
}

/** 读取系统语言；只需要判断是否中文环境。 */
export function detectSystemLanguage(): ResolvedLanguage {
  // 单元测试统一使用英文，避免测试结果依赖运行机器的系统语言
  if (process.env.NODE_ENV === 'test') {
    return 'en';
  }
  let locale = '';
  try {
    const manager = NativeModules?.I18nManager;
    locale =
      manager?.localeIdentifier ??
      manager?.getConstants?.()?.localeIdentifier ??
      manager?.constants?.localeIdentifier ??
      '';
    if (!locale) {
      const settings = NativeModules?.SettingsManager?.settings;
      locale = settings?.AppleLocale ?? settings?.AppleLanguages?.[0] ?? '';
    }
    if (!locale && typeof Intl !== 'undefined') {
      locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    }
  } catch {
    // 读取失败时退回英文
  }
  return /^zh/i.test(locale) ? 'zh' : 'en';
}

function resolveLanguage(preference: LanguagePreference): ResolvedLanguage {
  if (preference === 'system') {
    return detectSystemLanguage();
  }
  return preference;
}

interface LanguageState {
  preference: LanguagePreference;
  language: ResolvedLanguage;
  setPreference: (preference: LanguagePreference) => void;
}

const initialPreference = readStoredPreference();

export const useLanguageStore = create<LanguageState>(set => ({
  preference: initialPreference,
  language: resolveLanguage(initialPreference),
  setPreference: preference => {
    const next = normalizePreference(preference);
    try {
      getMainStorage()?.setString(SettingsKeys.LANGUAGE, next);
    } catch {
      // 写入失败仅影响持久化，不阻止本次切换
    }
    set({preference: next, language: resolveLanguage(next)});
  },
}));

/** 订阅当前生效的语言；组件调用后可在切换语言时自动刷新。 */
export function useLanguage(): ResolvedLanguage {
  return useLanguageStore(state => state.language);
}

/** 在非 React 代码（Toast、搜索索引等）中读取当前语言。 */
export function getLanguage(): ResolvedLanguage {
  return useLanguageStore.getState().language;
}

/** 把英文文案翻译为当前语言；无需响应式刷新时使用。 */
export function translate(text: string): string {
  if (getLanguage() !== 'zh' || !text) {
    return text;
  }
  return translateToZh(text);
}

/** 仅在中文界面下翻译，英文界面直接返回原文。 */
export function translateProp<T extends string | undefined>(value: T): T {
  if (value === undefined || value === null) {
    return value;
  }
  return translate(value) as T;
}

/** 递归翻译 React children 中的纯文本片段。 */
export function translateChildren(children: ReactNode): ReactNode {
  if (typeof children === 'string') {
    return translate(children);
  }
  if (Array.isArray(children)) {
    let changed = false;
    const mapped = children.map(child => {
      if (typeof child === 'string') {
        const next = translate(child);
        if (next !== child) {
          changed = true;
        }
        return next;
      }
      return child;
    });
    return changed ? mapped : children;
  }
  return children;
}

/** 组件内使用：返回 t 函数与当前语言偏好，切换语言时组件自动重渲染。 */
export function useI18n() {
  const preference = useLanguageStore(state => state.preference);
  const language = useLanguageStore(state => state.language);
  const setPreference = useLanguageStore(state => state.setPreference);
  return {preference, language, setPreference, t: translate};
}

export {translateToZh, catalogSize} from './translate';
