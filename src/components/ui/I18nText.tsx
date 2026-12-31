import React from 'react';
import {Text as NativeText, TextProps} from 'react-native';
import {translateChildren, useLanguage} from '../../lib/i18n';

/**
 * 对应 react-native 原生 Text 的本地化包装：样式与 props 完全沿用调用方传入值，
 * 仅把字符串子节点交由 i18n 词典翻译，并在切换语言时自动重新渲染。
 */
export const I18nText = ({children, ...props}: TextProps) => {
  useLanguage();
  return <NativeText {...props}>{translateChildren(children)}</NativeText>;
};
I18nText.displayName = 'I18nText';

export default I18nText;
