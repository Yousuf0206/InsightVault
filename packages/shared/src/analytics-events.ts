// Analytics event catalogue (FR-051, plan.md "Analytics plan").
// FR-052: properties must never carry personal data. Use IDs and enums only: no names,
// emails, free text typed by the user, or device identifiers beyond the pseudonymous user ID.
import type { DailyMinutes, GoalSlug, LearningFormat, SessionType } from './constants';

/** Added to every event by the client helper (apps/mobile/src/services/analytics.ts). */
export interface CommonEventProperties {
  /** Pseudonymous Supabase user ID. Never an email or store account ID. */
  user_id: string;
  platform: 'ios' | 'android' | 'web';
  app_version: string;
}

export const ONBOARDING_STEPS = [
  'welcome',
  'goals',
  'time',
  'format',
  'ready',
  'complete',
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export type SubscriptionPlan = 'monthly' | 'yearly';
export type NotificationType = 'daily' | 'streak_at_risk' | 'trial_ending';

/** Event name → event-specific properties. */
export interface AnalyticsEvents {
  onboarding_step_viewed: { step: OnboardingStep };
  onboarding_completed: {
    goal_ids: GoalSlug[];
    daily_minutes: DailyMinutes;
    format: LearningFormat;
    /** Milliseconds from first app open to first session content shown (US1, 90-second rule). */
    time_to_first_content_ms: number;
  };
  session_started: {
    session_id: string;
    piece_id: string;
    session_type: SessionType;
    is_first_session: boolean;
  };
  session_completed: {
    session_id: string;
    piece_id: string;
    session_type: SessionType;
    minutes_credited: number;
    offline: boolean;
  };
  quiz_answered: { piece_id: string; question_id: string; is_correct: boolean };
  item_saved: { item_type: 'piece' | 'card'; item_id: string };
  save_limit_reached: { limit_type: 'saves' | 'collections'; limit: number };
  streak_updated: { current_streak: number; longest_streak: number; freezes_available: number };
  /** Fired server-side by the streak-rollover job. */
  streak_freeze_used: { local_date: string; freezes_remaining: number };
  paywall_viewed: { source: string };
  trial_started: { plan: SubscriptionPlan };
  subscription_started: { plan: SubscriptionPlan };
  subscription_cancelled: { plan: SubscriptionPlan };
  audio_played: { piece_id: string; from_today_session: boolean; speed: number };
  download_completed: { piece_id: string; includes_audio: boolean };
  /** Fired server-side by send-notifications, once per notification (not per device). */
  notification_sent: { notification_type: NotificationType; device_count: number };
  notification_opened: { notification_type: NotificationType };
}

export type AnalyticsEventName = keyof AnalyticsEvents;

export const ANALYTICS_EVENT_NAMES = [
  'onboarding_step_viewed',
  'onboarding_completed',
  'session_started',
  'session_completed',
  'quiz_answered',
  'item_saved',
  'save_limit_reached',
  'streak_updated',
  'streak_freeze_used',
  'paywall_viewed',
  'trial_started',
  'subscription_started',
  'subscription_cancelled',
  'audio_played',
  'download_completed',
  'notification_sent',
  'notification_opened',
] as const satisfies readonly AnalyticsEventName[];
