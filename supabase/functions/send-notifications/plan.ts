// T108: what to send to one user in this run. Pure: no I/O, so test.ts covers every rule.
//
// Rules (FR-047..FR-050, plan.md "Notification priority"):
//   * At most 2 notifications per user per local date, counted once however many devices.
//   * Priority: trial-ending > streak-at-risk > daily.
//   * Trial reminders go out 48h and 24h before the first charge, while a trial is active and
//     set to renew; they cannot be turned off. Only the latest due window is sent (a missed 48h
//     reminder is not sent late once the 24h one is due).
//   * On a local date when a trial reminder is due (now or later today), one slot is reserved for
//     it, so at most one other notification is sent that day.
//   * No daily or streak reminder once today's session is complete, or when turned off.
//   * At most one daily/streak reminder per run, so two never arrive back to back.
//
// No guilt-based wording (Principle V, T110): see docs/notification-copy-review.md.

export type NotificationType = 'daily' | 'streak_at_risk' | 'trial_ending';

export interface Candidate {
  user_id: string;
  timezone: string;
  local_date: string; // YYYY-MM-DD
  local_time: string; // HH:MM
  reminder_time: string; // HH:MM
  daily_enabled: boolean;
  streak_enabled: boolean;
  session_done_today: boolean;
  streak_current: number;
  freezes_available: number;
  streak_at_risk: boolean;
  trial_ends_at: string | null;
  sent_today: { type: NotificationType; key: string | null }[];
  sent_trial_keys: (string | null)[];
  devices: { id: string; token: string }[] | null;
}

export interface Planned {
  type: NotificationType;
  key: string;
  title: string;
  body: string;
  /** Opened by the app to route the tap (notification_opened, T108). */
  data: { type: NotificationType; route: string };
}

export const DAILY_CAP = 2;
/** Streak-at-risk reminders go out from this local time until midnight. */
export const STREAK_AT_RISK_TIME = '21:00';
/** A daily reminder is sent only in the 2 hours after the chosen time (never stale). */
export const DAILY_WINDOW_MINUTES = 120;
export const TRIAL_OFFSETS_HOURS = [48, 24] as const;

const HOUR = 60 * 60 * 1000;

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** The local calendar date of an instant in a time zone (YYYY-MM-DD). */
export function localDateOf(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function formatDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(instant);
}

interface TrialReminder {
  offset: number;
  key: string;
  dueAt: Date;
}

function trialReminders(c: Candidate): TrialReminder[] {
  if (!c.trial_ends_at) return [];
  const end = new Date(c.trial_ends_at);
  return TRIAL_OFFSETS_HOURS.map((offset) => ({
    offset,
    key: `trial_${offset}h:${end.toISOString()}`,
    dueAt: new Date(end.getTime() - offset * HOUR),
  }));
}

export function planNotifications(c: Candidate, now: Date): Planned[] {
  if (!c.devices || c.devices.length === 0) return [];
  const sentKeys = new Set(c.sent_today.map((s) => s.key));
  const sentTrial = new Set(c.sent_trial_keys);
  let slots = DAILY_CAP - c.sent_today.length;
  if (slots <= 0) return [];

  const out: Planned[] = [];

  // 1. Trial ending.
  const reminders = trialReminders(c);
  const end = c.trial_ends_at ? new Date(c.trial_ends_at) : null;
  let trialPendingToday = false;
  if (end && now < end) {
    const due = reminders.filter((r) => now >= r.dueAt).sort((a, b) => a.offset - b.offset)[0];
    if (due && !sentTrial.has(due.key)) {
      out.push(trialCopy(due, end, c.timezone));
      slots -= 1;
    }
    // Reserve a slot for a reminder that comes due later today (local date of its due time).
    trialPendingToday = reminders.some(
      (r) =>
        !sentTrial.has(r.key) && r.dueAt > now && localDateOf(r.dueAt, c.timezone) === c.local_date,
    );
  }
  const available = slots - (trialPendingToday ? 1 : 0);
  if (available <= 0 || c.session_done_today) return out;

  // 2. Streak at risk, else 3. daily (one per run).
  const nowMin = toMinutes(c.local_time);
  const streakKey = `streak:${c.local_date}`;
  const dailyKey = `daily:${c.local_date}`;
  if (
    c.streak_enabled &&
    c.streak_at_risk &&
    c.streak_current > 0 &&
    nowMin >= toMinutes(STREAK_AT_RISK_TIME) &&
    !sentKeys.has(streakKey)
  ) {
    out.push(streakCopy(c, streakKey));
    return out;
  }
  const start = toMinutes(c.reminder_time);
  if (
    c.daily_enabled &&
    nowMin >= start &&
    nowMin < start + DAILY_WINDOW_MINUTES &&
    !sentKeys.has(dailyKey)
  ) {
    out.push(dailyCopy(dailyKey));
  }
  return out;
}

// ---------------------------------------------------------------------------- copy

function trialCopy(r: TrialReminder, end: Date, timeZone: string): Planned {
  const day = formatDay(end, timeZone);
  return {
    type: 'trial_ending',
    key: r.key,
    title: r.offset === 48 ? 'Your free trial ends in 2 days' : 'Your free trial ends tomorrow',
    body: `Your yearly plan starts on ${day} and you’ll be charged then. To cancel, go to Settings → Subscription before ${day}.`,
    data: { type: 'trial_ending', route: '/settings/subscription' },
  };
}

function streakCopy(c: Candidate, key: string): Planned {
  const days = `${c.streak_current}-day streak`;
  return {
    type: 'streak_at_risk',
    key,
    title: `Your ${days} is still open today`,
    body:
      c.freezes_available > 0
        ? 'A short session keeps it going. If today doesn’t work, a streak freeze has you covered.'
        : 'A short session keeps it going, whenever suits you before midnight.',
    data: { type: 'streak_at_risk', route: '/today' },
  };
}

function dailyCopy(key: string): Planned {
  return {
    type: 'daily',
    key,
    title: 'Today’s insight is ready',
    body: 'A few minutes, picked for your goals. Open it whenever suits you.',
    data: { type: 'daily', route: '/today' },
  };
}

/** Words the copy must never use (T110, Principle V). test.ts checks every message. */
export const BANNED_PHRASES = [
  'don’t lose',
  "don't lose",
  'you missed',
  'last chance',
  'hurry',
  'before it’s too late',
  'disappointed',
  'you’ll lose',
  'failing',
  'guilt',
  'shame',
];
