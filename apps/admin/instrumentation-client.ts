import * as Sentry from '@sentry/nextjs';

import { sentryOptions } from './sentry.options';

// Browser error reporting for the CMS. Disabled until a DSN is set.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init(sentryOptions(dsn));
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
