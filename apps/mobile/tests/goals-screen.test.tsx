import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import GoalsScreen from '../app/(onboarding)/goals';
import { dispatch, getOnboarding } from '../src/features/onboarding/store';

// No native SQLite under jest: use an in-memory localStorage instead of expo-sqlite's.
jest.mock('expo-sqlite/localStorage/install', () => {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    },
  });
  return {};
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View };
});

describe('Goal Selection screen (US1 scenario 2)', () => {
  it('disables Continue at 0 goals and blocks a 5th goal', async () => {
    dispatch({ type: 'start' });
    await render(<GoalsScreen />);

    const continueBtn = screen.getByRole('button', { name: 'Continue' });
    expect(continueBtn.props.accessibilityState?.disabled).toBe(true);

    for (const name of ['Productivity', 'Money & Career', 'Confidence', 'Relationships']) {
      await fireEvent.press(screen.getByRole('checkbox', { name }));
    }
    expect(getOnboarding().goals).toHaveLength(4);
    expect(
      screen.getByRole('checkbox', { name: 'Creativity' }).props.accessibilityState?.disabled,
    ).toBe(true);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Creativity' }));
    expect(getOnboarding().goals).not.toContain('creativity');

    expect(
      screen.getByRole('button', { name: 'Continue' }).props.accessibilityState?.disabled,
    ).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(getOnboarding().step).toBe('time');
  });
});
