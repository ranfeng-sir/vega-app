import {} from 'react-native';
import {I18nText as Text} from './ui/I18nText';
import {SvgUri} from 'react-native-svg';
import {FLAGS} from '../lib/constants';
import React from 'react';

const RenderProviderFlagIcon = ({type}: {type: string}) => {
  const uri = FLAGS[type.toLocaleUpperCase() as keyof typeof FLAGS] || '';
  return (
    <Text>
      <SvgUri width={28} height={28} uri={uri} />
    </Text>
  );
};

export default RenderProviderFlagIcon;
