// Extends app.json with settings that come from the environment.
// Google Sign-In (T088) needs its iOS URL scheme baked into the native build; the plugin is added
// only when EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME is set (e.g. com.googleusercontent.apps.1234-abcd),
// so builds without Google credentials still prebuild.
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
  const plugins = [...(config.plugins ?? [])];
  if (iosUrlScheme) {
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  }
  return { ...(config as ExpoConfig), plugins };
};
