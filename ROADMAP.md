# Faith Companion — Release 2.0.0 Roadmap

> **Active Branch:** `Release-2.0.0` · **Baseline:** `v1.3.0` (`master`) · **Philosophy:** Quality-first, Spotify-scale architecture built right the first time

Release `2.0.0` transforms Faith Companion from a songbook-first app into a cohesive 5-tab daily Christian companion — built on an extensible, Spotify-scale media architecture (`artists`, `streams` Edge Resolver, native `Media3`, cloud playlists & synced-lyrics hooks) while keeping bundled songbooks and offline worship fast and reliable.

---

## 1. Navigation & Core Architecture

### 5-Tab Information Architecture
- **`Home`** — Calm Daily Hub (`Morning Hero` + quick shortcuts, **Verse of the Day**, paired **Streams + Daily Bread**, **Continue** carousel, **Active Reading Plan**, **Prayer Wall** pulse) + **Customize Home** (reorderable/hideable widgets + optional Songbooks quick strip).
- **`Discover`** — Atmospheric `Discover` hub (`Prayer Wall` spotlight, artistic scenic **Bible Topics** grid + drill-down, **Literature**, **6 Reading Plans**, **Daily Devotionals**, **Kids Zone ("Little Lambs")** with Illustrated Bedtime Stories, Kids Songs & **Kid-Safe Parent Lock**, and **Saved Verses**).
- **`Songs`** — Clean split between **Songbooks (Lyrics)** (existing 5 books + custom books + playlists + favorites + `"Listen Audio"` bridge) and Spotify-grade **Audio Streaming** (Quick-Play grid, Albums, **Artists & Ministries** with `Follow`, cloud **Playlists & Church Setlists** with `.pptx` slide export, **"Other Songs You May Like"** for `IndividualSongs`, interactive circular waveform **Now Playing** with 3 selectable styles + **Synced Lyrics `.lrc`** & **Scripture** peek cards, drag-to-reorder `Up Next` + **Autoplay Radio**, sleep timer, and native Android `Media3` gapless background/lock-screen controls).
- **`Bible`** — Standalone **Bible Reader** with **Version Picker** (online per-book read + offline 66-book JSON download), **Parallel / Compare Any 2 Versions**, universal shorthand quick-jump (`jn 3 16`, `ps 23`), **`.pptx` Export & Verse Share Cards**, plus **`My Collections`** & **Memory Verse Trainer**.
- **`Me`** — Consolidated Profile (`Library`, `Settings`, `Streaks & Badges`, `My Collections`, `Bookmarks & Sticky Notes`, **Offline Downloads Manager**, `Themes & Light Mode`, and optional **Google Sign-In**).

### Bottom Navigation & Audio Continuity
- **Floating Glass Pill Dock (`BottomNav`):** 5 core tabs (`Home | Discover | Songs | Bible | Me`) with soft active tint capsule, clean safe-area insets, and no tap focus-ring artifact.
- **Persistent Audio Mini-Player:** Floating player bar decoupled from tab state, stacking cleanly above the floating Bottom Nav.

### Theme & Light Mode System (`Option 1 — Theme Accent + Dark/Light Toggle`)
- Preserves all **20 existing themes** (15 Classic + 5 Christmas) plus `pure-amoled` (`lowPowerMode`).
- Toggling **Dark ↔ Light** (`Aa` display sheet or `Me`) transitions canvases, overlapping sheets, and hero/card surfaces to daylight colors while preserving the user's chosen theme accent palette (`--accent-primary`, `--accent-secondary`, `--accent-glow`).

---

## 2. Backend, Storage & Content Decisions

- **Audio Albums & Individual Songs (10–20 GB+ scale):** Tag-first `.mp3` prep workflow (ID3 tags + optional embedded art -> automated CLI transcoding to `AAC/M4A +faststart` + extracted `WebP` covers) on **Cloudflare R2** using unified flat versioned track storage (`/public/audio/tracks/{trackId}/v1/...`, `/protected/...` reserved for future paid entitlements) + R2 catalog JSON snapshots (`catalog/manifest.json`) synced from canonical Firestore `audio_*` metadata (`audio_tracks` supporting `primaryAlbumId: null` / `albumIds[]` for **"Other Songs You May Like"**, `audio_home_sections` OTA shelves, `searchAliases`), and optional per-track/album offline download (`@capacitor/filesystem` `Directory.Data` on Android, IndexedDB/Cache fallback on Web).
- **Spiritual Books (`Literature`):** PDFs converted via build-time script into **structured chaptered JSON + Page 1 `cover.webp` + inline WebP illustrations** on Cloudflare R2 — enabling instant per-chapter online reading, optional full-book offline caching, and graceful offline fallbacks in a **Shared Reader UI**.
- **Bible Translations (`Option A`):** Split 66-book JSON per translation (online read per book + full-version offline download + Web Worker search) keyed by canonical verse IDs (`PSA.3.3`) across translations.
- **Devotionals (`Streams in the Desert` + `Daily Bread`):** Full-screen calm readers replacing v1.3.0 modals, auto-highlighting opening Scripture focus, natural left-aligned typography with clean poetry/author formatting, `‹ Prev | Date ▾ | Next ›` stepper, shared Past Dates Calendar for both devotionals, `EN / తెలుగు` switch, `Mark Read` streaks, WhatsApp & visual Share Card export.
- **Reading Plans (Initial 6):** *Bible in 365 Days*, *New Testament in 90 Days*, *Worship Through the Psalms*, *30 Days of Prayer*, *Faith in Daily Life*, and *Following Christ at Work* — with checkable daily Scripture assignments (`Read →` into Bible Reader), optional short reflections, `Catch Me Up`, and daily reminders.
- **Prayer Wall & Auth (`Option B`):** Free read & `"I Prayed"` counter participation without login; **Google Sign-In** required for account-bound actions (posting Prayer Requests, Cloud Backup, future purchases). MVP features 8 Categories + `Urgent` flag, Name or Anonymous posting, **no comments** (`I Prayed` counter only), author `Mark Answered` + optional Testimony with **3-day main-wall TTL** (preserved in supporters' **`Prayed For`** history), and **Admin Pre-Moderation**.

---

## 3. Release 2.0.0 Implementation Checklist

- [x] Architecture & UI Prototypes locked across all 9 flows (`Home`, `BottomNav`, `Discover`, `Literature`, `Devotionals`, `Reading Plans`, `Bible`, `Songs & Audio`, `Prayer Wall`, `Me`)
- [x] **Phase 1 (Specs Locked):** Firestore & R2 schemas + Tag-First Audio & PDF-to-JSON pipeline specs defined *(confirming Bible JSON source files & implementing batch CLI scripts next)*
- [ ] **Phase 2:** Core Shell (`5-tab BottomNav`, semantic Light/Dark theme tokens, persistent Audio Mini-Player slot, `Home` + `Customize Home`)
- [ ] **Phase 3:** Full-screen `Devotional Reader` redesign (`Streams EN/TE` & `Daily Bread` + unified Calendar)
- [ ] **Phase 4:** `Songs & Audio` (Songbooks separation, Spotify-grade Audio Home, Artists & Ministries, Playlists & Setlists + `.pptx` export, **"Other Songs You May Like"**, Waveform Player + 3 Styles + Synced Lyrics `.lrc`, `Up Next` + Autoplay Radio, Android `Media3` gapless background audio & offline downloads)
- [ ] **Phase 5:** Standalone `Bible` tab (`Version Picker`, `Compare 2 Versions`, universal quick-jump & search, `.pptx`/Card export, `My Collections` & Memory Verse Trainer)
- [ ] **Phase 6:** `Discover` hub (`Bible Topics`, `6 Reading Plans`, `Literature` shelf & Shared Reader, **Kids Zone ("Little Lambs")** with Bedtime Stories + Audio, Kids Songs, Memory Verses & **Kid-Safe Parent Lock**)
- [ ] **Phase 7:** `Me` tab & `Prayer Wall` MVP (Google Sign-In, Pre-moderation in `Admin.jsx`, 3-day Answered TTL + `Prayed For` continuity, Offline Storage Manager)
- [ ] **Phase 8:** Android QA (Telugu/multi-language text, font scaling, Light/Dark themes, offline resilience, safe areas, Play Store bundle) → Merge `Release-2.0.0` → `master`

### Pre-Play Store Release Blockers (Must Complete Before Production Rollout)
- [ ] **Bible `v1` Source Text Corrections (Before Go-Live):** Review and apply all needed verse/heading corrections across source XML Bibles (e.g., Psalm superscriptions like Psalm 58:1 `"To the Chief Musician..."` in NKJV) cleanly into `v1` before go-live, then regenerate `prepare-bibles.mjs`, upload final `v1` bundles to R2, re-publish `catalog-seed.json`, and re-bundle offline NKJV into the release APK.
- [ ] **Cloudflare R2 Custom Domain (Replace `r2.dev`):** `pub-*.r2.dev` does not use full Cloudflare CDN caching and is rate-limited. Before wide Play Store release, attach a custom domain (e.g., `cdn.yourdomain.com`) under R2 **Custom Domains**, re-publish `catalog-seed.json` / `.env` with the custom domain as `VITE_R2_PUBLIC_URL`, and disable the temporary `r2.dev` Public Development URL.
- [ ] **Firestore Rules Verification:** Replace global `match /{document=**} { allow write: if request.auth != null; }` with scoped rules so `bibleConfig/{docId}`, `songbooks`, `system`, and `streams_in_the_desert` allow `read: if true` and `write` **only** for your admin account (`request.auth != null && request.auth.token.email == 'boddupraveen99@gmail.com'`), rather than any Google-signed-in user.

---

## 4. Post-2.0.0 Backlog (`2.0.x`)

- [ ] **Admin-Curated Daily Verse (Replacing OurManna):** Replace the temporary OurManna daily verse feed with a custom Firestore/Admin scheduler (`dailyVerses` / `Admin → Bible OTA` or Devotionals) so the church can publish/curate its own daily or monthly Verse of the Day schedule (pre-synced for consistent offline + online reading across NKJV/KJV/తెలుగు).
- [ ] **Immersive Daily Scripture Experience (Today's Walk Story Cards):** Upgrade the 3-step `Today's Walk` modal into a scenic 4-page full-screen story experience (`01 · Read` with **"Listen to Scripture"** audio playback → `02 · Understand` short devotional insight/meaning for the day's verse → `03 · Reflect` personal reflection prompt & private journal entry → `04 · Pray` guided verse-tailored prayer & completion), with distinct scenic photography and color moods per page.
- [ ] **Reading Plan Streaks & Encouragement Milestones:** Add streak tracking for daily Reading Plan completion inside the `Plans` tab and completion screen (`fc_reading_plans_progress` consecutive-day tracker).
- [ ] **Games** plugging cleanly into `Discover` & Streaks: Bible Quiz / `"Who Am I?"`, Verse Builder, Daily Bible Word, Bible Crossword
- [ ] **Paid Audio Albums** (`/protected/...` R2 signed URLs via Worker + Firestore entitlements + Google Play Billing)
- [ ] **Bible:** `"Worship This Passage"` (Related Hymns & Devotionals), `"Pray This Verse"` (Bible → Prayer Wall), **Ambient Worship** background audio toggle, & Sanctuary Mode
- [ ] **Sermon Notes Journal** with auto-linked verse pills, Audio Bible chapters, and Christian Comics
