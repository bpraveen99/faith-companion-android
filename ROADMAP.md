# Faith Companion — Release 2.0.0 Roadmap

> **Active Branch:** `Release-2.0.0` · **Baseline:** `v1.3.0` (`master`)

Release `2.0.0` transforms Faith Companion from a songbook-first app into a cohesive 5-tab daily Christian companion while keeping bundled songbooks and offline worship fast and reliable.

---

## 1. Navigation & Core Architecture

### 5-Tab Information Architecture
- **`Home`** — Calm Daily Hub (`Morning Hero` + quick shortcuts, **Verse of the Day**, paired **Streams + Daily Bread**, **Continue** carousel, **Active Reading Plan**, **Prayer Wall** pulse) + **Customize Home** (reorderable/hideable widgets + optional Songbooks quick strip).
- **`Discover`** — Atmospheric `Discover` hub (`Prayer Wall` spotlight, artistic scenic **Bible Topics** grid + drill-down, **Literature**, **6 Reading Plans**, **Daily Devotionals**, **Saved Verses**).
- **`Songs`** — Clean split between **Songbooks (Lyrics)** (existing 5 books + custom books + playlists + favorites) and **Audio Albums** (streaming browser, album details, interactive waveform **Now Playing** with 3 selectable player styles, drag-to-reorder `Up Next` queue, sleep timer, and native Android Media3 background/lock-screen controls).
- **`Bible`** — Standalone **Bible Reader** with **Version Picker** (online per-book read + offline 66-book JSON download), **Parallel / Compare Any 2 Versions**, universal shorthand quick-jump (`jn 3 16`, `ps 23`), **Ambient Worship** background audio toggle, **`.pptx` Export & Verse Share Cards**, plus **`My Collections`** & **Memory Verse Trainer**.
- **`Me`** — Consolidated Profile (`Library`, `Settings`, `Streaks & Badges`, `My Collections`, `Bookmarks & Sticky Notes`, **Offline Downloads Manager**, `Themes & Light Mode`, and optional **Google Sign-In**).

### Bottom Navigation & Audio Continuity
- **Floating Glass Pill Dock (`BottomNav`):** 5 core tabs (`Home | Discover | Songs | Bible | Me`) with soft active tint capsule, clean safe-area insets, and no tap focus-ring artifact.
- **Persistent Audio Mini-Player:** Floating player bar decoupled from tab state, stacking cleanly above the floating Bottom Nav.

### Theme & Light Mode System (`Option 1 — Theme Accent + Dark/Light Toggle`)
- Preserves all **20 existing themes** (15 Classic + 5 Christmas) plus `pure-amoled` (`lowPowerMode`).
- Toggling **Dark ↔ Light** (`Aa` display sheet or `Me`) transitions canvases, overlapping sheets, and hero/card surfaces to daylight colors while preserving the user's chosen theme accent palette (`--accent-primary`, `--accent-secondary`, `--accent-glow`).

---

## 2. Backend, Storage & Content Decisions

- **Audio Albums (10–20 GB+ scale):** Online-first streaming (`AAC/M4A` + `WebP` covers) on **Cloudflare R2** (`/public/...` free; `/protected/...` reserved for future paid entitlements), Firestore catalog metadata (`system/metadata` version sync), and optional per-track/album offline download (`@capacitor/filesystem` `Directory.Data` on Android, IndexedDB/Cache fallback on Web).
- **Spiritual Books (`Literature`):** PDFs converted via build-time script into **structured chaptered JSON + Page 1 `cover.webp` + inline WebP illustrations** on Cloudflare R2 — enabling instant per-chapter online reading, optional full-book offline caching, and graceful offline fallbacks in a **Shared Reader UI**.
- **Bible Translations (`Option A`):** Split 66-book JSON per translation (online read per book + full-version offline download + Web Worker search) keyed by canonical verse IDs (`PSA.3.3`) across translations.
- **Devotionals (`Streams in the Desert` + `Daily Bread`):** Full-screen calm readers replacing v1.3.0 modals, auto-highlighting opening Scripture focus, natural left-aligned typography with clean poetry/author formatting, `‹ Prev | Date ▾ | Next ›` stepper, shared Past Dates Calendar for both devotionals, `EN / తెలుగు` switch, `Mark Read` streaks, WhatsApp & visual Share Card export.
- **Reading Plans (Initial 6):** *Bible in 365 Days*, *New Testament in 90 Days*, *Worship Through the Psalms*, *30 Days of Prayer*, *Faith in Daily Life*, and *Following Christ at Work* — with checkable daily Scripture assignments (`Read →` into Bible Reader), optional short reflections, `Catch Me Up`, and daily reminders.
- **Prayer Wall & Auth (`Option B`):** Free read & `"I Prayed"` counter participation without login; **Google Sign-In** required for account-bound actions (posting Prayer Requests, Cloud Backup, future purchases). MVP features 8 Categories + `Urgent` flag, Name or Anonymous posting, **no comments** (`I Prayed` counter only), author `Mark Answered` + optional Testimony with **3-day main-wall TTL** (preserved in supporters' **`Prayed For`** history), and **Admin Pre-Moderation**.

---

## 3. Release 2.0.0 Implementation Checklist

- [x] Architecture & UI Prototypes locked across all 9 flows (`Home`, `BottomNav`, `Discover`, `Literature`, `Devotionals`, `Reading Plans`, `Bible`, `Songs & Audio`, `Prayer Wall`, `Me`)
- [ ] **Phase 1:** Define Firestore & R2 schemas + Bible JSON sources + PDF-to-JSON conversion script
- [ ] **Phase 2:** Core Shell (`5-tab BottomNav`, semantic Light/Dark theme tokens, persistent Audio Mini-Player slot, `Home` + `Customize Home`)
- [ ] **Phase 3:** Full-screen `Devotional Reader` redesign (`Streams EN/TE` & `Daily Bread` + unified Calendar)
- [ ] **Phase 4:** `Songs & Audio` (Songbooks separation, Audio Albums, Waveform Player + 3 Styles, `Up Next` queue, Android Media3 background audio & offline downloads)
- [ ] **Phase 5:** Standalone `Bible` tab (`Version Picker`, `Compare 2 Versions`, universal quick-jump & search, `Ambient Worship`, `.pptx`/Card export, `My Collections` & Memory Verse Trainer)
- [ ] **Phase 6:** `Discover` hub (`Bible Topics`, `6 Reading Plans`, `Literature` shelf & Shared Reader)
- [ ] **Phase 7:** `Me` tab & `Prayer Wall` MVP (Google Sign-In, Pre-moderation in `Admin.jsx`, 3-day Answered TTL + `Prayed For` continuity, Offline Storage Manager)
- [ ] **Phase 8:** Android QA (Telugu/multi-language text, font scaling, Light/Dark themes, offline resilience, safe areas, Play Store bundle) → Merge `Release-2.0.0` → `master`

---

## 4. Post-2.0.0 Backlog (`2.0.x`)

- [ ] **Games** plugging cleanly into `Discover` & Streaks: Bible Quiz / `"Who Am I?"`, Verse Builder, Daily Bible Word, Bible Crossword
- [ ] **Paid Audio Albums** (`/protected/...` R2 signed URLs via Worker + Firestore entitlements + Google Play Billing)
- [ ] **Bible Cross-Linking:** `"Worship This Passage"` (Related Hymns & Devotionals) & `"Pray This Verse"` (Bible → Prayer Wall) + Sanctuary Mode
- [ ] **Sermon Notes Journal** with auto-linked verse pills, Audio Bible chapters, and Christian Comics
