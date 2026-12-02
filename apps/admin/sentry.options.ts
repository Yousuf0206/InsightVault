import type * as Sentry from '@sentry/nextjs';

type SentryOptions = Parameters<typeof Sentry.init>[0];

/**
 * Shared Sentry options for the CMS. Principle VIII (privacy by default): the v11 SDK
 * collects user info, cookies, headers, query params and request bodies by default,
 * so every category is switched off explicitly.
 */
export function sentryOptions(dsn: string): SentryOptions {
  return {
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 0.1,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
  };
}
