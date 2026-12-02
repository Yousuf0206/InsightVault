# Notification copy review against Principle V (T110)

Source of truth: `supabase/functions/send-notifications/plan.ts`. The `BANNED_PHRASES` test in
`test.ts` fails the build if guilt or urgency wording appears.

| Type | Title | Body | Review |
| --- | --- | --- | --- |
| Daily | Today’s insight is ready | A few minutes, picked for your goals. Open it whenever suits you. | Useful and calm; no obligation |
| Streak at risk (freeze available) | Your N-day streak is still open today | A short session keeps it going. If today doesn’t work, a streak freeze has you covered. | States a fact; offers recovery (Principle V, streak freezes) |
| Streak at risk (no freeze) | Your N-day streak is still open today | A short session keeps it going, whenever suits you before midnight. | No loss or shame framing |
| Trial ending, 48h | Your free trial ends in 2 days | Your yearly plan starts on {day} and you’ll be charged then. To cancel, go to Settings → Subscription before {day}. | Honest billing (Principle IV); explains how to cancel |
| Trial ending, 24h | Your free trial ends tomorrow | (same body) | Same |

Rules checked:

- [x] No guilt or shame ("you missed", "don’t lose", "falling behind", "last chance", "hurry")
- [x] Capped at 2 a day; nothing after today's session is done (FR-049)
- [x] Daily and streak reminders can each be turned off; the time is user-chosen (FR-047)
- [x] Trial reminders always go out during a trial and are explained in Settings → Notifications
- [x] No personal data in the payload (type and route only)

Reviewed: 2026-11-26 (agent). Product owner sign-off: ______
