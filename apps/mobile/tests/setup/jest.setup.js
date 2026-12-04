/* global jest */
// Reanimated 4 can't start its worklet runtime under Jest, and its bundled mock still loads the
// real module. This covers the small API surface the app uses; animations resolve instantly.
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView, Image } = require('react-native');
  const identity = (v) => v;
  const layoutAnim = () => {
    const chain = new Proxy({}, { get: () => () => chain });
    return chain;
  };
  const Animated = {
    View,
    Text,
    ScrollView,
    Image,
    createAnimatedComponent: (C) => C,
  };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: (v) => {
      const sv = {
        value: v,
        get: () => sv.value,
        set: (n) => {
          sv.value = n;
        },
      };
      return sv;
    },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    withSpring: identity,
    withTiming: identity,
    withDelay: (_d, v) => v,
    withSequence: (...v) => v[v.length - 1],
    Easing: new Proxy({}, { get: () => identity }),
    FadeIn: layoutAnim(),
    FadeInDown: layoutAnim(),
    FadeInUp: layoutAnim(),
    ZoomIn: layoutAnim(),
    LinearTransition: layoutAnim(),
  };
});
