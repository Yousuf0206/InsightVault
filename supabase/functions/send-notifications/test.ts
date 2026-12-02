// T109: cap, priority, reserved trial slot and skip rules for planNotifications (plan.ts).
// Runs under Node (`node --test supabase/functions/send-notifications/test.ts`, Node ≥ 23 strips
// types) and Deno (`deno test`); it uses only node:test and node:assert.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BANNED_PHRASES, planNotifications, type Candidate } from './plan.ts';

const TZ = 'Asia/Karachi'; // UTC+5, no DST

/** Local wall-clock time in Karachi → UTC instant. */
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:00`);

function candidate(over: Partial<Candidate> = {}, now = at('2026-11-26', '20:05')): Candidate {
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return {
    user_id: 'u1',
    timezone: TZ,
    local_date: '2026-11-26',
    local_time: local,
    reminder_time: '20:00',
    daily_enabled: true,
    streak_enabled: true,
    session_done_today: false,
    streak_current: 0,
    freezes_available: 0,
    streak_at_risk: false,
    trial_ends_at: null,
    sent_today: [],
    sent_trial_keys: [],
    devices: [{ id: 'd1', token: 'ExponentPushToken[a]' }],
    ...over,
  };
}

const types = (c: Candidate, now: Date) => planNotifications(c, now).map((p) => p.type);

test('daily reminder at the chosen time', () => {
  const now = at('2026-11-26', '20:05');
  assert.deepEqual(types(candidate({}, now), now), ['daily']);
});

test('no daily reminder before the chosen time or after the 2-hour window', () => {
  const early = at('2026-11-26', '19:55');
  assert.deepEqual(types(candidate({}, early), early), []);
  const late = at('2026-11-26', '22:01');
  assert.deepEqual(types(candidate({}, late), late), []);
});

test('no daily or streak reminder once today’s session is complete', () => {
  const now = at('2026-11-26', '21:10');
  const c = candidate({ session_done_today: true, streak_current: 5, streak_at_risk: true }, now);
  assert.deepEqual(types(c, now), []);
});

test('daily and streak reminders can each be turned off', () => {
  const now = at('2026-11-26', '21:10');
  const base = { streak_current: 5, streak_at_risk: true, reminder_time: '21:00' };
  assert.deepEqual(types(candidate({ ...base, streak_enabled: false }, now), now), ['daily']);
  assert.deepEqual(
    types(candidate({ ...base, streak_enabled: false, daily_enabled: false }, now), now),
    [],
  );
});

test('streak-at-risk beats daily, and only one of them per run', () => {
  const now = at('2026-11-26', '21:10');
  const c = candidate({ streak_current: 5, streak_at_risk: true, reminder_time: '21:00' }, now);
  assert.deepEqual(types(c, now), ['streak_at_risk']);
});

test('not sent twice: the same key is skipped', () => {
  const now = at('2026-11-26', '20:20');
  const c = candidate({ sent_today: [{ type: 'daily', key: 'daily:2026-11-26' }] }, now);
  assert.deepEqual(types(c, now), []);
});

test('cap: nothing once 2 notifications went out today', () => {
  const now = at('2026-11-26', '21:10');
  const c = candidate(
    {
      streak_current: 5,
      streak_at_risk: true,
      sent_today: [
        { type: 'daily', key: 'daily:2026-11-26' },
        { type: 'trial_ending', key: 'trial_48h:x' },
      ],
      trial_ends_at: at('2026-11-27', '09:00').toISOString(),
    },
    now,
  );
  assert.deepEqual(types(c, now), []);
});

test('trial reminder 48h before the first charge, and it can’t be turned off', () => {
  const end = at('2026-11-28', '20:00');
  const now = at('2026-11-26', '20:05'); // 47h55m before
  const c = candidate(
    { trial_ends_at: end.toISOString(), daily_enabled: false, streak_enabled: false },
    now,
  );
  const plan = planNotifications(c, now);
  assert.deepEqual(
    plan.map((p) => p.type),
    ['trial_ending'],
  );
  assert.match(plan[0]!.title, /2 days/);
  assert.equal(plan[0]!.key, `trial_48h:${end.toISOString()}`);
});

test('trial 24h reminder; a missed 48h reminder is not sent late', () => {
  const end = at('2026-11-27', '20:00');
  const now = at('2026-11-26', '20:30'); // 23.5h before; 48h reminder never went out
  const c = candidate({ trial_ends_at: end.toISOString(), daily_enabled: false }, now);
  const plan = planNotifications(c, now);
  assert.equal(plan.length, 1);
  assert.equal(plan[0]!.key, `trial_24h:${end.toISOString()}`);
  assert.match(plan[0]!.title, /tomorrow/);
});

test('no trial reminder after the trial ended or when it won’t renew', () => {
  const now = at('2026-11-26', '20:05');
  // trial_ends_at is null when cancelled (auto_renew off) — see notification_candidates.
  assert.deepEqual(types(candidate({ trial_ends_at: null, daily_enabled: false }, now), now), []);
  const past = at('2026-11-26', '19:00').toISOString();
  assert.deepEqual(types(candidate({ trial_ends_at: past, daily_enabled: false }, now), now), []);
});

test('all three due at once: trial first, then streak (cap 2)', () => {
  const end = at('2026-11-27', '21:00');
  const now = at('2026-11-26', '21:10'); // 23h50m before → 24h reminder due
  const c = candidate(
    {
      trial_ends_at: end.toISOString(),
      streak_current: 9,
      streak_at_risk: true,
      reminder_time: '21:00',
    },
    now,
  );
  assert.deepEqual(types(c, now), ['trial_ending', 'streak_at_risk']);
});

test('reserved slot: a trial reminder due later today leaves room for only one other', () => {
  // 48h reminder due at 22:00 local today; a daily went out at 08:00.
  const end = at('2026-11-28', '22:00');
  const morning = at('2026-11-26', '08:05');
  const c1 = candidate({ trial_ends_at: end.toISOString(), reminder_time: '08:00' }, morning);
  assert.deepEqual(types(c1, morning), ['daily'], 'one non-trial slot is still free');

  const evening = at('2026-11-26', '21:10');
  const c2 = candidate(
    {
      trial_ends_at: end.toISOString(),
      reminder_time: '08:00',
      streak_current: 4,
      streak_at_risk: true,
      sent_today: [{ type: 'daily', key: 'daily:2026-11-26' }],
    },
    evening,
  );
  assert.deepEqual(types(c2, evening), [], 'the last slot is held for the trial reminder');

  const later = at('2026-11-26', '22:00');
  const c3 = { ...c2, local_time: '22:00' };
  assert.deepEqual(types(c3, later), ['trial_ending'], 'the trial reminder gets its slot');
});

test('no devices → nothing to send', () => {
  const now = at('2026-11-26', '20:05');
  assert.deepEqual(types(candidate({ devices: [] }, now), now), []);
  assert.deepEqual(types(candidate({ devices: null }, now), now), []);
});

test('copy has no guilt-based wording (Principle V)', () => {
  const end = at('2026-11-27', '21:00');
  const now = at('2026-11-26', '21:10');
  const messages = [
    ...planNotifications(
      candidate(
        {
          trial_ends_at: end.toISOString(),
          streak_current: 3,
          streak_at_risk: true,
          freezes_available: 1,
        },
        now,
      ),
      now,
    ),
    ...planNotifications(candidate({ streak_current: 3, streak_at_risk: true }, now), now),
    ...planNotifications(candidate({}, at('2026-11-26', '20:05')), at('2026-11-26', '20:05')),
  ];
  assert.ok(messages.length >= 4);
  for (const m of messages) {
    const text = `${m.title} ${m.body}`.toLowerCase();
    for (const phrase of BANNED_PHRASES)
      assert.ok(!text.includes(phrase), `"${phrase}" in "${text}"`);
  }
});
