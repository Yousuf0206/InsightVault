# Device test log (T086)

Status: **not run yet.** Needs a development build (`eas build --profile development`) on real devices.

Devices to cover:

- Low-end Android: ≤ 3 GB RAM, Android 10–12 (for example a Samsung Galaxy A-series)
- Older iPhone: the oldest model the current iOS minimum supports (for example iPhone XR or SE 2nd gen)

## Audio checks (US7, FR-030 to FR-033)

| # | Check | Android | iPhone |
|---|-------|---------|--------|
| 1 | Play/pause, −15 s / +15 s, each speed 0.75x–2x | | |
| 2 | Lock the screen: playback continues; lock-screen play/pause and seek work | | |
| 3 | Switch to another app for 10+ minutes: playback continues (Android: no stop after ~3 min) | | |
| 4 | Incoming call: audio pauses; after the call it stays paused until Play | | |
| 5 | Start music in another app: our audio pauses | | |
| 6 | Leave the piece and reopen it: playback resumes from the saved position | | |
| 7 | Kill the app and reopen the piece: the position is restored | | |
| 8 | "Listening" user, 10-minute Summary session: opens with the player and doesn't autoplay | | |
| 9 | "Listening" user, 5-minute Cards session: opens in text with "Listen to the full summary (X min)" | | |
| 10 | Free user: yesterday's piece shows the Premium audio note; today's piece plays | | |

## Results

| Date | Device / OS | Build | Result | Notes |
|------|-------------|-------|--------|-------|
| | | | | |
