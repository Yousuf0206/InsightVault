import { Redirect } from 'expo-router';

import { isOnboarded } from '@/features/onboarding/state';
import { useOnboarding } from '@/features/onboarding/store';

// Entry route: first-time users go to onboarding (which resumes at their saved step),
// everyone else to Today.
export default function Index() {
  const onboarding = useOnboarding();
  return <Redirect href={isOnboarded(onboarding) ? '/today' : '/welcome'} />;
}
