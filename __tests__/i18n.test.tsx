import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {translateToZh, catalogSize} from '../src/lib/i18n/translate';
import {
  detectSystemLanguage,
  translate,
  translateChildren,
  useLanguageStore,
  type LanguagePreference,
} from '../src/lib/i18n';
import AppText from '../src/components/ui/Text';
import {I18nText} from '../src/components/ui/I18nText';

const setPreference = (preference: LanguagePreference) =>
  useLanguageStore.getState().setPreference(preference);

afterEach(() => setPreference('en'));

function collectText(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (typeof node === 'object' && 'children' in (node as any)) {
    return collectText((node as any).children);
  }
  return '';
}

function renderText(element: React.ReactElement): string {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  const text = collectText(tree!.toJSON());
  act(() => tree!.unmount());
  return text;
}

describe('i18n 词典', () => {
  test('加载了中英文词典与模板', () => {
    expect(catalogSize()).toBeGreaterThan(1000);
  });

  test('精确匹配常见界面文案', () => {
    expect(translateToZh('Settings')).toBe('设置');
    expect(translateToZh('Cancel')).toBe('取消');
    expect(translateToZh('Continue watching')).toBe('继续观看');
  });

  test('模板匹配带变量的文案', () => {
    expect(translateToZh('Season 2')).toBe('第 2 季');
    expect(translateToZh('3m left')).toBe('剩余 3 分钟');
    expect(translateToZh('2h ago')).toBe('2 小时前');
  });

  test('保留首尾空白，未知文案返回原文', () => {
    expect(translateToZh(' Settings ')).toBe(' 设置 ');
    expect(translateToZh('Some unknown brand string')).toBe('Some unknown brand string');
    expect(translateToZh('12345')).toBe('12345');
  });

  test('语言偏好为英文时不翻译，中文时翻译', () => {
    setPreference('en');
    expect(translate('Settings')).toBe('Settings');
    setPreference('zh');
    expect(translate('Settings')).toBe('设置');
  });

  test('detectSystemLanguage 返回有效语言', () => {
    expect(['zh', 'en']).toContain(detectSystemLanguage());
  });
});

describe('translateChildren', () => {
  test('翻译字符串与数组中的字符串片段', () => {
    expect(translateChildren('Settings')).toBe('Settings'); // 默认 en
    setPreference('zh');
    expect(translateChildren('Settings')).toBe('设置');
    expect(translateChildren(['Cancel', 3, 'Settings'])).toEqual(['取消', 3, '设置']);
  });
});

describe('文本组件渲染', () => {
  test('AppText 在中文界面渲染中文', () => {
    setPreference('zh');
    expect(renderText(<AppText>Continue watching</AppText>)).toBe('继续观看');
  });

  test('I18nText 在英文界面保留英文', () => {
    setPreference('en');
    expect(renderText(<I18nText>Continue watching</I18nText>)).toBe('Continue watching');
  });

  test('I18nText 在中文界面翻译文案', () => {
    setPreference('zh');
    expect(renderText(<I18nText>Cancel</I18nText>)).toBe('取消');
  });
});
