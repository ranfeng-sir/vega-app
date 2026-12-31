import React from 'react';
import {} from 'react-native';
import {I18nText as Text} from './ui/I18nText';
import {useM3Colors} from '../theme/M3PaletteContext';

export default function ProviderAdultBadge() {
  const colors = useM3Colors();
  return (
    <Text
      accessibilityLabel="18 plus provider"
      style={{
        alignSelf: 'center',
        backgroundColor: colors.errorContainer,
        color: colors.onErrorContainer,
        borderRadius: 4,
        paddingHorizontal: 4,
        paddingVertical: 2,
        marginLeft: 4,
        fontSize: 10,
        fontWeight: '700',
      }}>
      18+
    </Text>
  );
}
