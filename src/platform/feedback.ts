import {dismissToast, postToast} from './toastChannel';
import {Alert, NativeModules, Platform} from 'react-native';
import {translate} from '../lib/i18n';
export const Toast = {
  SHORT: 0,
  LONG: 1,
  show(message: string, duration = 0) {
    const localized = translate(message);
    if (Platform.OS === 'android')
      postToast(localized, duration === 1 ? 4000 : 2200);
    else if (NativeModules.VegaIOS?.showToast) {
      dismissToast();
      NativeModules.VegaIOS.showToast(localized, duration === 1 ? 4 : 2);
    } else {
      dismissToast();
      Alert.alert('Vega', localized);
    }
  },
};
