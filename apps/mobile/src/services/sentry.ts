import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

// T112: screen transactions carry the app start (cold/warm) measurement, and screens mark
// time to full display, so the < 3 s cold start and < 2 s Today targets can be read in Sentry.
export const navigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: !isRunningInExpoGo(),
});

/** Initialise crash reporting once at startup. A no-op until a DSN is configured. */
export function initSentry(): void {
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: __DEV__ ? 'development' : 'production',
    tracesSampleRate: 0.1,
    integrations: [navigationIntegration],
    // Principle VIII: no IP addresses or other default PII.
    sendDefaultPii: false,
  });
}

export { Sentry };
