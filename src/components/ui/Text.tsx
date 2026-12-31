import React from 'react';
import {Text as NativeText, TextProps} from 'react-native';
import {M3_TYPE, M3TypeRole} from '../../theme/typography';
import {translateChildren, useLanguage} from '../../lib/i18n';

export const RawText = NativeText;

interface AppTextProps extends Omit<TextProps, 'role'> {
  role?: M3TypeRole;
}

const AppText = ({role = 'bodyMedium', style, children, ...props}: AppTextProps) => {
  // 订阅语言变化，切换语言后所有文本自动重新渲染
  useLanguage();
  return (
    <NativeText {...props} style={[M3_TYPE[role], style]}>
      {translateChildren(children)}
    </NativeText>
  );
};

export default AppText;
