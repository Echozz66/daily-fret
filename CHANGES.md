# Changes in this unofficial replica

This repository is an unofficial replica of MoonBox / TwoMoons.
Original project: https://github.com/moayuisuda/two-moons
Original author: moayuisuda
License: GPL-3.0
Upstream commit: 0137b600d010138115c7ae23bc8dfe12ccfe400a (main)

This copy is not the original author's official site.

## 2026-12-20

- Copied the public GPL-3.0 source, including `LICENSE` and copyright notices.
- Added a local Postgres/PGlite substitute for Supabase-backed APIs (login, registration, market, share, posts, sync).
- Generate replica invitation codes at runtime instead of shipping fixed codes.
- Stored uploads on local disk when Aliyun OSS keys are absent.
- Made AI endpoints report that the original Zhipu service is unavailable when `AI_API_KEY` is absent.
- Generated replica-local `AUTH_SECRET` and `PASSWORD_SALT` when those env vars are unset.
- Marked the UI as an unofficial replica.
- Removed the original site's Google Analytics tags so this copy does not send traffic to the original author's property.
- Defaulted API calls to the same origin so login, market, and share work without a separate backend host.
- Restored login state after mount to avoid a hydration mismatch in the header.
- Persisted replica-local auth secrets in the replica database.
- Stopped sending AI provider tokens to the browser; AI routes sign requests on the server.
- Limited user lookup and deletion to the signed-in account, and omitted password hashes from user responses.
- Removed the sample plaintext password from `scripts/genUser.ts`.
- Restricted editor links, images, and Bilibili embeds to safe URL schemes.
- Required a signed-in account before AI routes call the paid provider.
- Limited user sync updates to `user_data` and `plan_data`.
- Restricted uploads to common image types and a size limit.
- Required ownership checks before updating a shared collection, and stopped serving unpublished market items by numeric id.
- Rate-limited anonymous share and market writes, and keyed AI limits on the signed-in account.
- Merged a personal guitar check-in flow: today, calendar, video or audio recording, metronome, and tuner.
- Counted a theory, ear-training, chord, or rhythm session as that day's check-in after about 45 seconds, without a recording or manual entry.
- Used FreePats CC0 classical guitar samples for tuner reference tones.
- Added a first practice plan from stored check-in history, and from the model only when `AI_API_KEY` is set.
- Hid the market from this personal version's navigation.
- Fixed a phone hydration error from the global piano, and added a bottom practice bar for today, calendar, recording, metronome, and tuner.
- Let a checked-in day keep an optional practice note.
- Split the practice screens into a phone layout and a desktop layout, and replaced instructional paragraphs with short controls and state.
- Stopped the Android build and the web download links from sending installs or sign-in traffic to the original author's site.
- Returned unused invitation codes before the first account only to a signed-in viewer.
- Counted a guitar day only after a 10-minute foreground practice session, and stopped theory dwell or a recording from completing that day.
- Added optional C major 0-12 logging with BPM and clean/noisy self-report, plus two-way fretboard detection with accuracy and reaction time.
- Counted practice time from foreground timestamps, paused the session and metronome when the page hides, and split fretboard stats by naming and finding.
- Limited practice heartbeats to elapsed wall time with an idempotent beat id, kept the timer running across the session, tuner, and fretboard pages, and asked for a named note on one specified string.
- Opened the home practice day instead of jumping back to the last tool page, kept the session clock visible while tuning, and put all 0-12 frets on screen for the phone drill.
- Kept hidden-page flushes from dropping the last foreground seconds, wrote each practice beat in one transaction, and labeled metronome speed and volume on the session page.
- Showed 今天练琴 on the phone home header so the title and the 练琴 link are not the same word.
- Started the practice clock on entering the session page, kept one metronome across tuning, hid the count-up clock while playing, and showed elapsed time after pause plus a 10-minute cue.
- Asked fretboard questions to be answered on the guitar first, then confirmed on the phone.
