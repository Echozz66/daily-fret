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

## 2026-12-23

- Reworked practice recording into a three-step session: tune, metronome + record, save as check-in.
- Recording source bitrate is capped (video 400kbps, audio 96kbps) instead of transcoding after the fact; the realtime re-encode path and its 100MB upload ceiling are gone.
- Recordings are stored as files under `.data/practice-recordings/`; the database keeps only metadata (existing bytea rows still readable).
- Recording survives in-app navigation via a global session store and a floating indicator, with a beforeunload guard against losing unsaved takes.
- Rebuilt tuner pitch detection on a YIN-style algorithm with clarity gating and median smoothing; low strings no longer jump octaves.

## 2026-12-24

- Fixed production data loss: PGlite no longer falls back to an in-memory database in production mode, so accounts, recordings, and replica secrets survive restarts.
- Unified auth token expiry (login, registration, refresh) into one constant and extended it to 30 days so personal use stays signed in.
- Recording page opens the camera directly; tuning is now an optional panel instead of a mandatory first step.
- Hardened recorder lifecycle: refuse unsupported browsers up front, recover when devices are pulled or encoders fail, release chunk buffers after finalize, and confirm before discarding a take.
- Server hardening: login rate limiting, a 7-day refresh window, temp-file cleanup on rejected uploads, and an atomic check-in upsert.
- Android manifest declares CAMERA and RECORD_AUDIO so recording and tuning work inside the APK.
- Logged-out home and record pages share a centered login gate instead of corner buttons.
- Headings no longer fall back to thin serif fonts; one sans stack across the app.
- Replaced the "乐" app icon with a minimal strings-and-fret-dot mark (favicon, apple touch icon, source asset).
