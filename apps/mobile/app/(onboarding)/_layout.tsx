// T041–T049: onboarding flow. The persisted store decides the step; this layout keeps the
// visible route in step with it, so reopening the app resumes where the user left (FR-005).
import { Stack, useRouter, useSegments, type Href } from 'expo-router';
import { useEffect } from 'react';

import { trackStepViewed } from '@/features/onboarding/analytics';
import type { Step } from '@/features/onboarding/state';
import { useOnboarding } from '@/features/onboarding/store';

const ROUTES: Record<Exclude<Step, 'done'>, Href> = {
  welcome: '/welcome',
  goals: '/goals',
  time: '/time',
  format: '/format',
  ready: '/ready',
  session: '/session',
  complete: '/complete',
};

export default function OnboardingLayout() {
  const { step } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();
  const current = segments[segments.length - 1];

  useEffect(() => {
    if (step !== 'done' && current !== step) router.replace(ROUTES[step]);
  }, [step, current, router]);

  useEffect(() => trackStepViewed(step), [step]);

  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
