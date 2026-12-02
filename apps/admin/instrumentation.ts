import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from './sentry.options';

// Server and edge error reporting. Sentry stays disabled until a DSN is set,
// so local development and CI run without a Sentry project.
export function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init(sentryOptions(dsn));
}

export const onRequestError = Sentry.captureRequestError;
